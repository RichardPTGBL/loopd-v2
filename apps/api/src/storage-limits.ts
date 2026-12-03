import {
  agencyBundles,
  type AgencyBundle,
  type AgencyBundleSize,
} from "@loopd/domain";
import type pg from "pg";

type PoolClient = pg.PoolClient;

export type AgencyBundleMap = Record<AgencyBundleSize, AgencyBundle>;

/** Plan storageBytes plus active add-on bytes; null means uncapped (Pro). */
export async function effectiveEventStorageCap(
  client: PoolClient,
  eventUuid: string,
  planStorageBytes: number | null,
): Promise<number | null> {
  if (planStorageBytes === null) {
    return null;
  }
  const addons = await client.query<{ bytes: string }>(
    `select coalesce(sum(bytes), 0)::text as bytes
     from event_addon
     where event_uuid = $1 and ends_at > now()`,
    [eventUuid],
  );
  return planStorageBytes + Number(addons.rows[0]?.bytes ?? 0);
}

/**
 * When the event owner is an agency sub-account, enforce the parent bundle storage
 * across all sibling sub-accounts (E-15e). Agencies do not own events themselves.
 */
export async function agencyBundleStorageAllows(
  client: PoolClient,
  ownerUuid: string,
  additionalBytes: number,
  bundles?: AgencyBundleMap,
): Promise<boolean> {
  const bundleMap = bundles ?? agencyBundles;
  const owner = await client.query<{ parent_account_id: string | null }>(
    `select parent_account_id from account where id = $1`,
    [ownerUuid],
  );
  const parentId = owner.rows[0]?.parent_account_id;
  if (!parentId) {
    return true;
  }

  const parent = await client.query<{ bundle_size: number | null }>(
    `select bundle_size from account where id = $1`,
    [parentId],
  );
  const size = parent.rows[0]?.bundle_size;
  const bundle =
    size === 5 || size === 10 || size === 20 ? bundleMap[size] : null;
  if (!bundle) {
    return true;
  }

  const usage = await client.query<{ storage_bytes: string }>(
    `select coalesce(sum(ua.bytes), 0)::text as storage_bytes
     from user_asset ua
     join event e on e.event_uuid = ua.event_uuid
     join account a on a.id = e.owner_uuid
     where a.parent_account_id = $1
       and ua.deleted = 0`,
    [parentId],
  );
  const used = Number(usage.rows[0]?.storage_bytes ?? 0);
  return used + additionalBytes <= bundle.storageBytes;
}
