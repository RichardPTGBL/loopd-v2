import type { Pool } from "./db";
import type { ObjectStore } from "./objects";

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
