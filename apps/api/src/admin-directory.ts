import { agencyDirectoryMrrGbp } from "@loopd/domain";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { closeAgencyAccount, type AccountOptions } from "./account";
import { hasSessionCookie, resolveAccountId } from "./session";

const directoryQuery = z.object({
  agencies: z.enum(["0", "1"]).default("1"),
  standalone: z.enum(["0", "1"]).default("1"),
  status: z.enum(["active", "suspended", "cancelled"]).optional(),
  q: z.string().trim().max(200).optional(),
  sort: z.enum(["account_name", "agency_name", "event_name", "event_end_at"]).default("account_name"),
  direction: z.enum(["asc", "desc"]).default("asc"),
});

export function registerAdminDirectory(app: FastifyInstance, options: AccountOptions) {
  app.get("/admin/summary", async (request, reply) => {
    if (!(await requireStaff(options, request, reply))) {
      return;
    }
    const counts = await options.pool.query<{
      open_agencies: string;
      open_sub_accounts: string;
      suspended_agencies: string;
    }>(
      `select
         count(*) filter (where kind = 'agency' and closed_at is null)::text as open_agencies,
         count(*) filter (where parent_account_id is not null and closed_at is null)::text as open_sub_accounts,
         count(*) filter (
           where kind = 'agency' and parent_account_id is null and closed_at is null
             and (billing_past_due_at is not null or suspension_reason = 'billing')
         )::text as suspended_agencies
       from account`,
    );
    const bundles = await options.pool.query<{
      bundle_size: number | null;
      bundle_interval: string | null;
      stripe_subscription_id: string | null;
      suspension_reason: string | null;
    }>(
      `select bundle_size, bundle_interval, stripe_subscription_id, suspension_reason
       from account
       where kind = 'agency' and parent_account_id is null and closed_at is null`,
    );
    const mrr = bundles.rows.reduce(
      (total, row) =>
        total +
        agencyDirectoryMrrGbp({
          bundleSize: row.bundle_size,
          interval: row.bundle_interval,
          stripeSubscriptionId: row.stripe_subscription_id,
          suspensionReason: row.suspension_reason,
        }),
      0,
    );
    const row = counts.rows[0];
    return {
      open_agencies: Number(row?.open_agencies ?? 0),
      open_sub_accounts: Number(row?.open_sub_accounts ?? 0),
      suspended_agencies: Number(row?.suspended_agencies ?? 0),
      mrr_gbp: Math.round(mrr * 100) / 100,
    };
  });

  app.get("/admin/accounts", async (request, reply) => {
    if (!(await requireStaff(options, request, reply))) {
      return;
    }
    const query = directoryQuery.safeParse(request.query);
    if (!query.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const agencies = query.data.agencies === "1";
    const standalone = query.data.standalone === "1";
    const search = query.data.q ? `%${query.data.q.replace(/[\\%_]/g, "\\$&")}%` : null;
    const sortColumn = {
      account_name: "account_name",
      agency_name: "agency_name",
      event_name: "event_name",
      event_end_at: "event_end_at",
    }[query.data.sort];
    const direction = query.data.direction === "desc" ? "desc" : "asc";
    const rows = await options.pool.query(
      `select a.id as account_id,
              a.account_name,
              a.kind,
              a.suspended,
              a.suspension_reason,
              a.closed_at,
              agency.id as agency_id,
              agency.account_name as agency_name,
              e.event_uuid,
              e.event_id as event_public_id,
              e.event_name,
              e.event_status,
              e.event_end_at,
              e.event_closed_at,
              coalesce(storage.bytes, 0)::text as storage_bytes
       from account a
       left join account agency on agency.id = a.parent_account_id
       left join event e on e.owner_uuid = a.id
       left join (
         select event_uuid, sum(coalesce(bytes, 0)) as bytes
         from user_asset
         where deleted = 0
         group by event_uuid
       ) storage on storage.event_uuid = e.event_uuid
       where (
           ($1::boolean and (a.kind = 'agency' or a.parent_account_id is not null))
           or ($2::boolean and a.kind = 'owner' and a.parent_account_id is null)
         )
         and ($3::text is null or e.event_status = $3)
         and (
           $4::text is null
           or a.account_name ilike $4 escape '\\'
           or coalesce(agency.account_name, '') ilike $4 escape '\\'
           or coalesce(e.event_name, '') ilike $4 escape '\\'
         )
       order by ${sortColumn} ${direction} nulls last, a.id, e.event_uuid`,
      [agencies, standalone, query.data.status ?? null, search],
    );
    return { items: rows.rows };
  });

  app.get("/admin/accounts/:id", async (request, reply) => {
    if (!(await requireStaff(options, request, reply))) {
      return;
    }
    const params = z.object({ id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const account = await options.pool.query(
      `select id, account_name, kind, email, suspended, suspension_reason, closed_at, parent_account_id
       from account where id = $1`,
      [params.data.id],
    );
    if (!account.rows[0]) {
      return reply.code(404).send({ error: "not_found" });
    }
    const events = await options.pool.query(
      `select event_uuid, event_id, event_name, event_status, event_end_at, event_closed_at
       from event where owner_uuid = $1
       order by event_name`,
      [params.data.id],
    );
    return { account: account.rows[0], events: events.rows };
  });

  app.post("/admin/accounts/:id/suspend", async (request, reply) => {
    if (!(await requireStaff(options, request, reply))) {
      return;
    }
    const account = await loadAccount(options, request, reply);
    if (!account) {
      return;
    }
    if (account.suspension_reason === "billing") {
      return reply.code(409).send({ error: "billing_suspended" });
    }
    if (account.kind === "agency" && !account.parent_account_id) {
      if (account.suspended && account.suspension_reason === "voluntary") {
        return { id: account.id, suspended: true, suspension_reason: "voluntary" };
      }
      const client = await options.pool.connect();
      try {
        await client.query("begin");
        await client.query(
          `update account
           set suspended = true, suspension_reason = 'voluntary', updated_at = now()
           where id = $1 and closed_at is null and kind = 'agency'`,
          [account.id],
        );
        await client.query(
          `update account
           set suspended = true, suspension_reason = 'parent', updated_at = now()
           where parent_account_id = $1 and closed_at is null and suspended = false`,
          [account.id],
        );
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
      return { id: account.id, suspended: true, suspension_reason: "voluntary" };
    }
    await options.pool.query(
      `update account
       set suspended = true, updated_at = now()
       where id = $1 and closed_at is null`,
      [account.id],
    );
    return { id: account.id, suspended: true, suspension_reason: account.suspension_reason };
  });

  app.post("/admin/accounts/:id/restore", async (request, reply) => {
    if (!(await requireStaff(options, request, reply))) {
      return;
    }
    const account = await loadAccount(options, request, reply);
    if (!account) {
      return;
    }
    if (account.suspension_reason === "billing") {
      return reply.code(409).send({ error: "billing_suspended" });
    }
    if (account.kind === "agency" && !account.parent_account_id) {
      if (!account.suspended || account.suspension_reason !== "voluntary") {
        return reply.code(409).send({ error: "not_suspended" });
      }
      const client = await options.pool.connect();
      try {
        await client.query("begin");
        await client.query(
          `update account
           set suspended = false, suspension_reason = null, updated_at = now()
           where id = $1 and suspension_reason = 'voluntary'`,
          [account.id],
        );
        await client.query(
          `update account
           set suspended = false, suspension_reason = null, updated_at = now()
           where parent_account_id = $1 and closed_at is null and suspension_reason = 'parent'`,
          [account.id],
        );
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
      return { id: account.id, suspended: false };
    }
    const updated = await options.pool.query(
      `update account
       set suspended = false, suspension_reason = null, updated_at = now()
       where id = $1 and closed_at is null and suspended = true
         and suspension_reason is distinct from 'billing'`,
      [account.id],
    );
    if (updated.rowCount !== 1) {
      return reply.code(409).send({ error: "not_suspended" });
    }
    return { id: account.id, suspended: false };
  });

  app.post("/admin/accounts/:id/close", async (request, reply) => {
    if (!(await requireStaff(options, request, reply))) {
      return;
    }
    const account = await loadAccount(options, request, reply);
    if (!account) {
      return;
    }
    if (account.kind === "agency" && !account.parent_account_id) {
      const closed = await closeAgencyAccount(options, account);
      if (closed === "not_found") {
        return reply.code(404).send({ error: "not_found" });
      }
      if (closed === "stripe_cancel_failed") {
        return reply.code(502).send({ error: "stripe_cancel_failed" });
      }
      return reply.code(204).send();
    }
    const updated = await options.pool.query(
      `update account
       set closed_at = now(), suspended = true, updated_at = now()
       where id = $1 and closed_at is null`,
      [account.id],
    );
    if (updated.rowCount !== 1) {
      return reply.code(404).send({ error: "not_found" });
    }
    return reply.code(204).send();
  });

  app.get("/admin/events/:id", async (request, reply) => {
    if (!(await requireStaff(options, request, reply))) {
      return;
    }
    const event = await loadEvent(options, request, reply);
    if (!event) {
      return;
    }
    return event;
  });

  app.post("/admin/events/:id/suspend", async (request, reply) => {
    if (!(await requireStaff(options, request, reply))) {
      return;
    }
    const event = await loadEvent(options, request, reply);
    if (!event) {
      return;
    }
    if (event.event_status !== "active") {
      return reply.code(409).send({ error: "not_active" });
    }
    await options.pool.query(
      `update event set event_status = 'suspended', updated_at = now() where event_uuid = $1`,
      [event.event_uuid],
    );
    return { event_uuid: event.event_uuid, event_status: "suspended" };
  });

  app.post("/admin/events/:id/restore", async (request, reply) => {
    if (!(await requireStaff(options, request, reply))) {
      return;
    }
    const event = await loadEvent(options, request, reply);
    if (!event) {
      return;
    }
    if (event.event_status === "cancelled" || event.event_closed_at) {
      return reply.code(409).send({ error: "event_cancelled" });
    }
    if (event.event_end_at && event.event_end_at.getTime() <= Date.now()) {
      return reply.code(409).send({ error: "duration_elapsed" });
    }
    if (event.event_status !== "suspended") {
      return reply.code(409).send({ error: "not_suspended" });
    }
    await options.pool.query(
      `update event set event_status = 'active', updated_at = now() where event_uuid = $1`,
      [event.event_uuid],
    );
    return { event_uuid: event.event_uuid, event_status: "active" };
  });

  app.post("/admin/events/:id/cancel", async (request, reply) => {
    if (!(await requireStaff(options, request, reply))) {
      return;
    }
    const event = await loadEvent(options, request, reply);
    if (!event) {
      return;
    }
    if (event.event_status === "cancelled") {
      return reply.code(409).send({ error: "event_cancelled" });
    }
    await options.pool.query(
      `update event
       set event_status = 'cancelled', event_closed_at = now(), updated_at = now()
       where event_uuid = $1`,
      [event.event_uuid],
    );
    return reply.code(204).send();
  });
}

async function requireStaff(
  options: AccountOptions,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<boolean> {
  if (!hasSessionCookie(request.headers.cookie)) {
    await reply.code(401).send({ error: "no_authorization" });
    return false;
  }
  const accountId = await resolveAccountId({
    cookieHeader: request.headers.cookie,
    sessionSecret: options.sessionSecret,
    auth: options.auth,
  });
  if (!accountId) {
    await reply.code(403).send({ error: "token_invalid" });
    return false;
  }
  const found = await options.pool.query<{ role: string; closed_at: Date | null }>(
    `select role, closed_at from account where id = $1`,
    [accountId],
  );
  const account = found.rows[0];
  if (!account || account.closed_at || account.role !== "admin") {
    await reply.code(403).send({ error: "forbidden" });
    return false;
  }
  return true;
}

async function loadAccount(options: AccountOptions, request: FastifyRequest, reply: FastifyReply) {
  const params = z.object({ id: z.uuid() }).safeParse(request.params);
  if (!params.success) {
    await reply.code(400).send({ error: "invalid_request" });
    return null;
  }
  const found = await options.pool.query<{
    id: string;
    kind: "owner" | "agency";
    parent_account_id: string | null;
    suspended: boolean;
    suspension_reason: string | null;
    closed_at: Date | null;
    stripe_subscription_id: string | null;
    bundle_period_end: Date | null;
  }>(
    `select id, kind, parent_account_id, suspended, suspension_reason, closed_at,
            stripe_subscription_id, bundle_period_end
     from account where id = $1`,
    [params.data.id],
  );
  const account = found.rows[0];
  if (!account || account.closed_at) {
    await reply.code(404).send({ error: "not_found" });
    return null;
  }
  return account;
}

async function loadEvent(options: AccountOptions, request: FastifyRequest, reply: FastifyReply) {
  const params = z.object({ id: z.uuid() }).safeParse(request.params);
  if (!params.success) {
    await reply.code(400).send({ error: "invalid_request" });
    return null;
  }
  const found = await options.pool.query<{
    event_uuid: string;
    event_id: string;
    event_name: string;
    event_status: string;
    event_end_at: Date | null;
    event_closed_at: Date | null;
    owner_uuid: string;
  }>(
    `select event_uuid, event_id, event_name, event_status, event_end_at, event_closed_at, owner_uuid
     from event where event_uuid = $1`,
    [params.data.id],
  );
  const event = found.rows[0];
  if (!event) {
    await reply.code(404).send({ error: "not_found" });
    return null;
  }
  return event;
}
