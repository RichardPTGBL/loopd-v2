import type { Pool } from "./db";
import { avatarKey, type ObjectStore } from "./objects";

export type RetentionOptions = {
  pool: Pool;
  objectStore: ObjectStore;
  /** Soft-deleted assets older than this are hard-purged. Default 7 days. */
  softDeleteTtlMs?: number;
  /** Abandoned video sources older than this are removed. Default 24 hours. */
  tempUploadTtlMs?: number;
  now?: Date;
};

export type RetentionResult = {
  purgedAssets: number;
  clearedTempSources: number;
};

export type PurgeAccountResult = {
  closedEvents: number;
  softDeletedAssets: number;
  purgedObjects: number;
};

const dayMs = 24 * 60 * 60 * 1000;

/**
 * Retention jobs (Wave 4):
 * - Hard-delete soft-deleted assets after softDeleteTtlMs (objects + row).
 * - Clear abandoned video sources (source_key set, object_key null) after tempUploadTtlMs.
 */
export async function runRetention(options: RetentionOptions): Promise<RetentionResult> {
  const now = options.now ?? new Date();
  const softDeleteBefore = new Date(now.getTime() - (options.softDeleteTtlMs ?? 7 * dayMs));
  const tempBefore = new Date(now.getTime() - (options.tempUploadTtlMs ?? dayMs));

  const purgedAssets = await purgeSoftDeleted(options, softDeleteBefore);
  const clearedTempSources = await clearAbandonedSources(options, tempBefore);
  return { purgedAssets, clearedTempSources };
}

/**
 * Account delete cleanup (Wave 6 / I-6):
 * Soft-delete the member's assets (retention-friendly), remove owned events,
 * delete object keys immediately, close the account, and clear Better Auth rows.
 */
export async function purgeAccountResources(options: {
  pool: Pool;
  objectStore: ObjectStore;
  accountId: string;
}): Promise<PurgeAccountResult> {
  const { pool, objectStore, accountId } = options;
  const keys = new Set<string>();

  const ownedEvents = await pool.query<{
    event_uuid: string;
    event_logo: string | null;
    album_background: string | null;
    wall_background: string | null;
    welcome_background: string | null;
  }>(
    `select event_uuid, event_logo, album_background, wall_background, welcome_background
     from event where owner_uuid = $1`,
    [accountId],
  );

  for (const event of ownedEvents.rows) {
    for (const key of [
      event.event_logo,
      event.album_background,
      event.wall_background,
      event.welcome_background,
    ]) {
      if (key) {
        keys.add(key);
      }
    }
  }

  const ownedEventIds = ownedEvents.rows.map((row) => row.event_uuid);
  const assetFilter =
    ownedEventIds.length > 0
      ? `account_id = $1 or event_uuid = any($2::uuid[])`
      : `account_id = $1`;
  const assetParams: unknown[] =
    ownedEventIds.length > 0 ? [accountId, ownedEventIds] : [accountId];

  const assets = await pool.query<{
    id: string;
    object_key: string | null;
    thumbnail_key: string | null;
    source_key: string | null;
  }>(
    `select id, object_key, thumbnail_key, source_key
     from user_asset
     where ${assetFilter}`,
    assetParams,
  );

  for (const asset of assets.rows) {
    for (const key of [asset.object_key, asset.thumbnail_key, asset.source_key]) {
      if (key) {
        keys.add(key);
      }
    }
  }

  const avatar = avatarKey(accountId);
  keys.add(avatar);

  const softDeleted = await pool.query(
    `update user_asset
     set deleted = 1, updated_at = now()
     where ${assetFilter}`,
    assetParams,
  );

  const client = await pool.connect();
  try {
    await client.query("begin");

    if (ownedEventIds.length > 0) {
      await client.query(`delete from user_asset where event_uuid = any($1::uuid[])`, [
        ownedEventIds,
      ]);
      await client.query(`delete from event_folder where event_uuid = any($1::uuid[])`, [
        ownedEventIds,
      ]);
      await client.query(`delete from event where event_uuid = any($1::uuid[])`, [ownedEventIds]);
    }

    // Soft-deleted uploads on other people's events stay for retention, but drop editor seats.
    await client.query(`delete from event_editor where account_id = $1`, [accountId]);

    await client.query(
      `delete from oauth_access_token
       where grant_id in (select id from oauth_grant where account_id = $1)`,
      [accountId],
    );
    await client.query(`delete from oauth_grant where account_id = $1`, [accountId]);
    await client.query(`delete from oauth_code where account_id = $1`, [accountId]);

    await client.query(
      `update account
       set closed_at = coalesce(closed_at, now()),
           suspended = true,
           updated_at = now()
       where parent_account_id = $1 and closed_at is null`,
      [accountId],
    );

    await client.query(
      `update account
       set closed_at = coalesce(closed_at, now()),
           suspended = true,
           email = null,
           avatar_key = null,
           given_name = '',
           family_name = '',
           account_name = 'Deleted',
           updated_at = now()
       where id = $1`,
      [accountId],
    );

    await client.query(`delete from auth_session where "userId" = $1`, [accountId]);
    await client.query(`delete from auth_account where "userId" = $1`, [accountId]);
    await client.query(`delete from auth_user where id = $1`, [accountId]);

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  let purgedObjects = 0;
  for (const key of keys) {
    await objectStore.delete(key);
    purgedObjects += 1;
  }

  return {
    closedEvents: ownedEventIds.length,
    softDeletedAssets: softDeleted.rowCount ?? assets.rows.length,
    purgedObjects,
  };
}

async function purgeSoftDeleted(options: RetentionOptions, before: Date): Promise<number> {
  const found = await options.pool.query<{
    id: string;
    object_key: string | null;
    thumbnail_key: string | null;
    source_key: string | null;
  }>(
    `select id, object_key, thumbnail_key, source_key
     from user_asset
     where deleted = 1 and updated_at < $1
     order by updated_at asc
     limit 200`,
    [before.toISOString()],
  );

  let purged = 0;
  for (const asset of found.rows) {
    for (const key of [asset.object_key, asset.thumbnail_key, asset.source_key]) {
      if (key) {
        await options.objectStore.delete(key);
      }
    }
    await options.pool.query(`delete from user_asset where id = $1 and deleted = 1`, [asset.id]);
    purged += 1;
  }
  return purged;
}

async function clearAbandonedSources(options: RetentionOptions, before: Date): Promise<number> {
  const found = await options.pool.query<{
    id: string;
    source_key: string;
  }>(
    `select id, source_key
     from user_asset
     where deleted = 0
       and source_key is not null
       and object_key is null
       and updated_at < $1
     order by updated_at asc
     limit 200`,
    [before.toISOString()],
  );

  let cleared = 0;
  for (const asset of found.rows) {
    await options.objectStore.delete(asset.source_key);
    await options.pool.query(
      `delete from user_asset where id = $1 and object_key is null and source_key is not null`,
      [asset.id],
    );
    cleared += 1;
  }
  return cleared;
}
