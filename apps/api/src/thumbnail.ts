import type { Pool } from "./db";
import { thumbnailKey, type ObjectStore } from "./objects";
import { thumbnail } from "./photos";

export async function processThumbnail(
  pool: Pool,
  objectStore: ObjectStore,
  assetId: string,
): Promise<void> {
  const asset = await pool.query<{
    id: string;
    account_id: string;
    event_uuid: string;
    object_key: string | null;
    thumbnail_key: string | null;
    content_type: string;
  }>(
    `select id, account_id, event_uuid, object_key, thumbnail_key, content_type
     from user_asset where id = $1 and deleted = 0`,
    [assetId],
  );
  const row = asset.rows[0];
  if (!row || row.content_type !== "photo" || !row.object_key || row.thumbnail_key) {
    return;
  }
  const stored = await objectStore.get(row.object_key);
  if (!stored) {
    return;
  }
  const body = await thumbnail(stored.body);
  const key = thumbnailKey(row.account_id, row.event_uuid, row.id);
  await objectStore.put(key, body, "image/jpeg");
  await pool.query(
    `update user_asset set thumbnail_key = $2, updated_at = now()
     where id = $1 and thumbnail_key is null`,
    [row.id, key],
  );
}
