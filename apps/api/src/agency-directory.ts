import { agencyBundleFor, agencyBundlePriceGbp } from "@loopd/domain";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { AccountOptions } from "./account";
import { hasSessionCookie, resolveAccountId } from "./session";

const directoryQuery = z.object({
  status: z.enum(["active", "suspended", "cancelled"]).optional(),
  q: z.string().trim().max(200).optional(),
  sort: z.enum(["account_name", "event_name", "event_end_at"]).default("account_name"),
  direction: z.enum(["asc", "desc"]).default("asc"),
});

type AgencySession = {
  id: string;
  bundle_size: number | null;
  bundle_interval: string | null;
};

export function registerAgencyDirectory(app: FastifyInstance, options: AccountOptions) {
  app.get("/agency/directory", async (request, reply) => {
    const agency = await requireAgency(options, request, reply);
    if (!agency) {
      return;
    }
    const query = directoryQuery.safeParse(request.query);
    if (!query.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const search = query.data.q ? `%${query.data.q.replace(/[\\%_]/g, "\\$&")}%` : null;
    const sortColumn = {
      account_name: "account_name",
      event_name: "event_name",
      event_end_at: "event_end_at",
    }[query.data.sort];
    const direction = query.data.direction === "desc" ? "desc" : "asc";
    const rows = await options.pool.query(
      `select a.id as account_id,
              a.account_name,
              a.kind,
              a.suspended,
              e.event_uuid,
              e.event_name,
              e.event_status,
              e.event_end_at,
              e.event_closed_at,
              coalesce(storage.bytes, 0)::text as storage_bytes
       from account a
       left join event e on e.owner_uuid = a.id
       left join (
         select event_uuid, sum(coalesce(bytes, 0)) as bytes
         from user_asset
         where deleted = 0
         group by event_uuid
       ) storage on storage.event_uuid = e.event_uuid
       where a.closed_at is null
         and (a.id = $1 or a.parent_account_id = $1)
         and ($2::text is null or e.event_status = $2)
         and (
           $3::text is null
           or a.account_name ilike $3 escape '\\'
           or coalesce(e.event_name, '') ilike $3 escape '\\'
         )
       order by ${sortColumn} ${direction} nulls last, a.account_name, e.event_uuid`,
      [agency.id, query.data.status ?? null, search],
    );
    const seats = await options.pool.query<{ used: string }>(
      `select count(*)::text as used
       from account
       where parent_account_id = $1 and closed_at is null`,
      [agency.id],
    );
    const storage = await options.pool.query<{ bytes: string }>(
      `select coalesce(sum(ua.bytes), 0)::text as bytes
       from user_asset ua
       join event e on e.event_uuid = ua.event_uuid
       join account a on a.id = e.owner_uuid
       where ua.deleted = 0
         and a.closed_at is null
         and (a.id = $1 or a.parent_account_id = $1)`,
      [agency.id],
    );
    const bundle = agency.bundle_size === null ? null : agencyBundleFor(agency.bundle_size);
    return {
      seats_used: Number(seats.rows[0]?.used ?? 0),
      seats: bundle?.seats ?? 0,
      storage_bytes: storage.rows[0]?.bytes ?? "0",
      storage_cap_bytes: String(bundle?.storageBytes ?? 0),
      bundle_price_gbp: agencyBundlePriceGbp({
        bundleSize: agency.bundle_size,
        interval: agency.bundle_interval,
      }),
      billing_interval: agency.bundle_interval,
      items: rows.rows,
    };
  });

  app.get("/agency/accounts/:id", async (request, reply) => {
    const agency = await requireAgency(options, request, reply);
    if (!agency) {
      return;
    }
    const params = z.object({ id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const account = await options.pool.query(
      `select id, account_name, kind, suspended, suspension_reason, closed_at, parent_account_id
       from account
       where id = $1
         and closed_at is null
         and (id = $2 or parent_account_id = $2)`,
      [params.data.id, agency.id],
    );
    if (!account.rows[0]) {
      return reply.code(404).send({ error: "not_found" });
    }
    const events = await options.pool.query(
      `select e.event_uuid, e.event_name, e.event_status, e.event_end_at, e.event_closed_at,
              coalesce(storage.bytes, 0)::text as storage_bytes
       from event e
       left join (
         select event_uuid, sum(coalesce(bytes, 0)) as bytes
         from user_asset
         where deleted = 0
         group by event_uuid
       ) storage on storage.event_uuid = e.event_uuid
       where e.owner_uuid = $1
       order by e.event_name`,
      [params.data.id],
    );
    return { account: account.rows[0], events: events.rows };
  });
}

async function requireAgency(
  options: AccountOptions,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<AgencySession | null> {
  if (!hasSessionCookie(request.headers.cookie)) {
    await reply.code(401).send({ error: "no_authorization" });
    return null;
  }
  const accountId = await resolveAccountId({
    cookieHeader: request.headers.cookie,
    sessionSecret: options.sessionSecret,
    auth: options.auth,
  });
  if (!accountId) {
    await reply.code(403).send({ error: "token_invalid" });
    return null;
  }
  const found = await options.pool.query<
    AgencySession & { kind: string; parent_account_id: string | null; suspended: boolean; closed_at: Date | null }
  >(
    `select id, kind, parent_account_id, bundle_size, bundle_interval, suspended, closed_at
     from account where id = $1`,
    [accountId],
  );
  const account = found.rows[0];
  if (!account) {
    await reply.code(403).send({ error: "token_invalid" });
    return null;
  }
  if (account.closed_at) {
    await reply.code(403).send({ error: "account_closed" });
    return null;
  }
  if (account.suspended) {
    await reply.code(403).send({ error: "account_suspended" });
    return null;
  }
  if (account.kind !== "agency" || account.parent_account_id) {
    await reply.code(403).send({ error: "forbidden" });
    return null;
  }
  return account;
}
