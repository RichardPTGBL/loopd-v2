import { eventDeletionDelayDays } from "@loopd/domain";
import type { Pool } from "./db";
import type { ObjectStore } from "./objects";

export type EventDurationResult = {
  activated: number;
  suspended: number;
  deleted: number;
};

export async function runEventDuration(options: {
  pool: Pool;
  objectStore: ObjectStore;
}): Promise<EventDurationResult> {
  const deleted = await deleteExpiredEvents(options);
  const suspended = await options.pool.query(
    `update event
     set event_status = 'suspended', updated_at = now()
     where event_status in ('active', 'scheduled')
       and event_closed_at is null
       and event_end_at is not null
       and event_end_at <= now()
       and event_end_at > now() - make_interval(days => $1)`,
    [eventDeletionDelayDays],
  );
  const activated = await options.pool.query(
    `update event
     set event_status = 'active', updated_at = now()
     where event_status = 'scheduled'
       and event_closed_at is null
       and event_start_at is not null
       and event_start_at <= now()
       and (event_end_at is null or event_end_at > now())`,
  );
  return {
    activated: activated.rowCount ?? 0,
    suspended: suspended.rowCount ?? 0,
    deleted,
  };
}

async function deleteExpiredEvents(options: {
  pool: Pool;
  objectStore: ObjectStore;
}): Promise<number> {
  const due = await options.pool.query<{
    event_uuid: string;
    event_logo: string | null;
    album_background: string | null;
    wall_background: string | null;
    welcome_background: string | null;
  }>(
    `select event_uuid, event_logo, album_background, wall_background, welcome_background
     from event
     where event_end_at is not null
       and event_end_at <= now() - make_interval(days => $1)
       and event_status <> 'cancelled'
       and event_closed_at is null`,
    [eventDeletionDelayDays],
  );
  const ids = due.rows.map((row) => row.event_uuid);
  if (ids.length === 0) {
    return 0;
  }
  const assets = await options.pool.query<{
    object_key: string | null;
    thumbnail_key: string | null;
    source_key: string | null;
  }>(
    `select object_key, thumbnail_key, source_key
     from user_asset
     where event_uuid = any($1::uuid[])`,
    [ids],
  );
  const keys = [
    ...due.rows.flatMap((row) => [
      row.event_logo,
      row.album_background,
      row.wall_background,
      row.welcome_background,
    ]),
    ...assets.rows.flatMap((asset) => [asset.object_key, asset.thumbnail_key, asset.source_key]),
  ].filter((key): key is string => Boolean(key));

  const client = await options.pool.connect();
  try {
    await client.query("begin");
    await client.query(`delete from user_asset where event_uuid = any($1::uuid[])`, [ids]);
    await client.query(`delete from event_folder where event_uuid = any($1::uuid[])`, [ids]);
    await client.query(`delete from event where event_uuid = any($1::uuid[])`, [ids]);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  for (const key of keys) {
    await options.objectStore.delete(key);
  }
  return ids.length;
}
