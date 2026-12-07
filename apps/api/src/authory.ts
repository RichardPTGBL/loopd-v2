import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  authoryScopes,
  eventListResponseSchema,
  mediaListResponseSchema,
  tokenResponseSchema,
} from "@loopd/domain";
import { z } from "zod";
import { hashSecret, newToken, secretsMatch, type Pool } from "./db";
import type { ObjectStore } from "./objects";
import type { LoopdAuth } from "./auth/create-auth";
import { resolveAccountId } from "./session";

const accessTtlSeconds = 24 * 60 * 60;
const refreshTtlMs = 90 * 24 * 60 * 60 * 1000;
const codeTtlMs = 10 * 60 * 1000;

const authorizeQuery = z.object({
  response_type: z.literal("code"),
  client_id: z.string().min(1),
  redirect_uri: z.url(),
  scope: z.string().min(1),
  state: z.string().min(1),
  consent: z.enum(["0", "1"]).optional(),
});

const codeGrant = z.object({
  grant_type: z.literal("authorization_code"),
  code: z.string().min(1),
  redirect_uri: z.url(),
  client_id: z.string().min(1),
  client_secret: z.string().min(1),
});

const refreshGrant = z.object({
  grant_type: z.literal("refresh_token"),
  refresh_token: z.string().min(1),
  client_id: z.string().min(1),
  client_secret: z.string().min(1),
});

const tokenRequest = z.discriminatedUnion("grant_type", [codeGrant, refreshGrant]);

const revokeRequest = z.object({
  token: z.string().min(1),
  token_type_hint: z.enum(["access_token", "refresh_token"]).optional(),
  client_id: z.string().min(1),
  client_secret: z.string().min(1),
});

const mediaQuery = z.object({
  folder: z.string().min(1).optional(),
  added_since: z.iso.datetime().optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

type Access = {
  accountId: string;
  scope: string;
};

type ContractOptions = {
  pool: Pool;
  sessionSecret: string;
  publicApiUrl: string;
  webUrl: string;
  objectStore?: ObjectStore;
  auth?: LoopdAuth;
};

export function registerAuthoryContract(app: FastifyInstance, options: ContractOptions) {
  app.get("/oauth/authorize", async (request, reply) => {
    const parsed = authorizeQuery.safeParse(singleQuery(request.query));
    if (!parsed.success) {
      return reply.code(400).send(errorBody("invalid_request"));
    }
    const query = parsed.data;
    const client = await loadClient(options.pool, query.client_id);
    if (!client || !client.redirect_uris.includes(query.redirect_uri)) {
      return reply.code(400).send(errorBody("invalid_request", "Unknown client or redirect URI"));
    }
    const scope = canonicalScope(query.scope);
    if (!scope) {
      return redirect(reply, query.redirect_uri, { error: "invalid_scope", state: query.state });
    }
    const accountId = await resolveAccountId({
      cookieHeader: request.headers.cookie,
      sessionSecret: options.sessionSecret,
      auth: options.auth,
    });
    if (!accountId) {
      return redirectToSignIn(reply, options, request);
    }
    const account = await loadAccount(options.pool, accountId);
    if (!account) {
      return redirectToSignIn(reply, options, request);
    }
    if (account.suspended) {
      return reply.code(403).send(errorBody("account_suspended"));
    }
    if (query.consent === "0") {
      return redirect(reply, query.redirect_uri, { error: "access_denied", state: query.state });
    }
    if (query.consent !== "1") {
      return reply.type("text/html; charset=utf-8").send(consentPage(account.account_name, query));
    }

    const code = newToken();
    await options.pool.query(
      `insert into oauth_code (code_hash, client_id, account_id, redirect_uri, scope, expires_at)
       values ($1, $2, $3, $4, $5, $6)`,
      [
        hashSecret(code),
        query.client_id,
        account.id,
        query.redirect_uri,
        scope,
        new Date(Date.now() + codeTtlMs),
      ],
    );
    return redirect(reply, query.redirect_uri, { code, state: query.state });
  });

  app.post("/oauth/token", async (request, reply) => {
    const parsed = tokenRequest.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send(errorBody("invalid_request"));
    }
    const body = parsed.data;
    const client = await authenticateClient(options.pool, body.client_id, body.client_secret);
    if (!client) {
      return reply.code(401).send(errorBody("invalid_client"));
    }

    if (body.grant_type === "authorization_code") {
      const code = await options.pool.query<{
        account_id: string;
        redirect_uri: string;
        scope: string;
        expires_at: Date;
        used_at: Date | null;
      }>(
        `select account_id, redirect_uri, scope, expires_at, used_at
         from oauth_code where code_hash = $1 and client_id = $2`,
        [hashSecret(body.code), body.client_id],
      );
      const row = code.rows[0];
      if (
        !row ||
        row.used_at ||
        row.expires_at.getTime() <= Date.now() ||
        row.redirect_uri !== body.redirect_uri
      ) {
        return reply.code(400).send(errorBody("invalid_grant"));
      }
      await options.pool.query(`update oauth_code set used_at = now() where code_hash = $1`, [
        hashSecret(body.code),
      ]);
      const issued = await issueGrant(options.pool, {
        clientId: body.client_id,
        accountId: row.account_id,
        scope: row.scope,
        createdAt: new Date(),
      });
      return tokenResponseSchema.parse(issued);
    }

    const grant = await options.pool.query<{
      id: string;
      account_id: string;
      scope: string;
      created_at: Date;
      expires_at: Date;
      revoked_at: Date | null;
    }>(
      `select id, account_id, scope, created_at, expires_at, revoked_at
       from oauth_grant where refresh_hash = $1 and client_id = $2`,
      [hashSecret(body.refresh_token), body.client_id],
    );
    const row = grant.rows[0];
    if (!row || row.revoked_at || row.expires_at.getTime() <= Date.now()) {
      return reply.code(401).send(errorBody("invalid_grant"));
    }
    const issued = await issueGrant(options.pool, {
      clientId: body.client_id,
      accountId: row.account_id,
      scope: row.scope,
      createdAt: row.created_at,
      grantId: row.id,
    });
    return tokenResponseSchema.parse(issued);
  });

  app.post("/oauth/revoke", async (request, reply) => {
    const parsed = revokeRequest.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(401).send(errorBody("invalid_client"));
    }
    const body = parsed.data;
    const client = await authenticateClient(options.pool, body.client_id, body.client_secret);
    if (!client) {
      return reply.code(401).send(errorBody("invalid_client"));
    }
    const tokenHash = hashSecret(body.token);
    const access = await options.pool.query<{ grant_id: string }>(
      `select grant_id from oauth_access_token where token_hash = $1`,
      [tokenHash],
    );
    const refresh = await options.pool.query<{ id: string }>(
      `select id from oauth_grant where refresh_hash = $1 and client_id = $2`,
      [tokenHash, body.client_id],
    );
    const grantId = access.rows[0]?.grant_id ?? refresh.rows[0]?.id;
    if (grantId) {
      await options.pool.query(
        `update oauth_grant set revoked_at = now() where id = $1 and revoked_at is null`,
        [grantId],
      );
      await options.pool.query(
        `update oauth_access_token set revoked_at = now() where grant_id = $1 and revoked_at is null`,
        [grantId],
      );
    }
    return reply.code(200).send();
  });

  app.get("/v1/events", async (request, reply) => {
    const access = await requireAccess(options.pool, request, reply);
    if (!access) {
      return;
    }
    if (!hasScope(access.scope, "events.read")) {
      return reply.code(403).send(errorBody("insufficient_scope"));
    }
    const events = await options.pool.query<{
      event_uuid: string;
      event_name: string;
      event_date: string | null;
      media_count: number;
    }>(
      `select e.event_uuid, e.event_name, e.event_date,
              (select count(*)::int from user_asset a
                where a.event_uuid = e.event_uuid and a.deleted = 0 and a.asset_visible = 1) as media_count
       from event e
       where e.owner_uuid = $1
       order by e.event_date nulls last, e.event_name`,
      [access.accountId],
    );
    const items = [];
    for (const event of events.rows) {
      const folders = await options.pool.query<{ name: string; count: number }>(
        `select f.name, count(a.id)::int as count
         from event_folder f
         left join user_asset a
           on a.folder_id = f.id and a.deleted = 0 and a.asset_visible = 1
         where f.event_uuid = $1
         group by f.name
         order by f.name`,
        [event.event_uuid],
      );
      items.push({
        event_id: event.event_uuid,
        name: event.event_name,
        event_date: event.event_date,
        media_count: event.media_count,
        folders: folders.rows,
      });
    }
    return eventListResponseSchema.parse({ items });
  });

  app.get("/v1/events/:event_id/media", async (request, reply) => {
    const access = await requireAccess(options.pool, request, reply);
    if (!access) {
      return;
    }
    if (!hasScope(access.scope, "media.read")) {
      return reply.code(403).send(errorBody("insufficient_scope"));
    }
    const params = z.object({ event_id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send(errorBody("invalid_request"));
    }
    const query = mediaQuery.safeParse(singleQuery(request.query));
    if (!query.success) {
      return reply.code(400).send(errorBody("invalid_request"));
    }
    const event = await options.pool.query(
      `select event_uuid from event where event_uuid = $1 and owner_uuid = $2`,
      [params.data.event_id, access.accountId],
    );
    if (!event.rows[0]) {
      return reply.code(404).send(errorBody("not_found"));
    }
    const cursor = query.data.cursor ? decodeCursor(query.data.cursor) : null;
    if (query.data.cursor && !cursor) {
      return reply.code(400).send(errorBody("invalid_request"));
    }
    const assets = await options.pool.query<{
      id: string;
      content_type: "photo" | "video" | "text_post";
      filename: string | null;
      mime_type: string;
      bytes: number | null;
      width: number | null;
      height: number | null;
      taken_at: Date | null;
      guest_name: string | null;
      folder: string | null;
      created_at: Date;
    }>(
      `select a.id, a.content_type, a.filename, a.mime_type, a.bytes, a.width, a.height,
              a.taken_at, a.guest_name, f.name as folder, a.created_at
       from user_asset a
       left join event_folder f on f.id = a.folder_id
       where a.event_uuid = $1
         and a.deleted = 0
         and a.asset_visible = 1
         and a.object_key is not null
         and ($2::text is null or f.name = $2)
         and ($3::timestamptz is null or a.created_at > $3)
         and ($4::timestamptz is null or (a.created_at, a.id) > ($4::timestamptz, $5::uuid))
       order by a.created_at, a.id
       limit $6`,
      [
        params.data.event_id,
        query.data.folder ?? null,
        query.data.added_since ?? null,
        cursor?.createdAt ?? null,
        cursor?.id ?? null,
        query.data.limit + 1,
      ],
    );
    const page = assets.rows.slice(0, query.data.limit);
    const last = page.at(-1);
    const body = {
      items: page.map((asset) => ({
        external_id: asset.id,
        kind: asset.content_type,
        filename: asset.filename,
        mime_type: asset.mime_type,
        bytes: asset.bytes,
        width: asset.width,
        height: asset.height,
        taken_at: asset.taken_at ? asset.taken_at.toISOString() : null,
        contributor_name: asset.guest_name,
        folder: asset.folder,
        source_url: `${options.publicApiUrl}/v1/media/${asset.id}/source`,
        source_url_requires_auth: true,
        thumbnail_url: `${options.publicApiUrl}/v1/media/${asset.id}/thumbnail`,
        thumbnail_url_requires_auth: false,
      })),
      next_cursor:
        assets.rows.length > query.data.limit && last
          ? encodeCursor(last.created_at, last.id)
          : null,
    };
    return mediaListResponseSchema.parse(body);
  });

  app.get("/v1/media/:id/source", async (request, reply) => {
    const access = await requireAccess(options.pool, request, reply);
    if (!access) {
      return;
    }
    const params = z.object({ id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send(errorBody("invalid_request"));
    }
    const asset = await options.pool.query<{ object_key: string | null; mime_type: string }>(
      `select object_key, mime_type from user_asset
       where id = $1 and account_id = $2 and deleted = 0 and asset_visible = 1`,
      [params.data.id, access.accountId],
    );
    const row = asset.rows[0];
    if (!row) {
      return reply.code(404).send(errorBody("not_found"));
    }
    return sendStored(reply, options.objectStore, row.object_key, row.mime_type);
  });

  app.get("/v1/media/:id/thumbnail", async (request, reply) => {
    const params = z.object({ id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send(errorBody("invalid_request"));
    }
    const asset = await options.pool.query<{ thumbnail_key: string | null }>(
      `select thumbnail_key from user_asset where id = $1 and deleted = 0 and asset_visible = 1`,
      [params.data.id],
    );
    const row = asset.rows[0];
    if (!row) {
      return reply.code(404).send(errorBody("not_found"));
    }
    return sendStored(reply, options.objectStore, row.thumbnail_key, "image/jpeg");
  });
}

async function sendStored(
  reply: FastifyReply,
  objectStore: ObjectStore | undefined,
  key: string | null,
  contentType: string,
) {
  if (!objectStore || !key) {
    return reply.code(404).send(errorBody("not_stored"));
  }
  const stored = await objectStore.get(key);
  if (!stored) {
    return reply.code(404).send(errorBody("not_stored"));
  }
  return reply.type(stored.contentType || contentType).send(stored.body);
}

async function issueGrant(
  pool: Pool,
  grant: {
    clientId: string;
    accountId: string;
    scope: string;
    createdAt: Date;
    grantId?: string;
  },
) {
  const expiresAt = new Date(grant.createdAt.getTime() + refreshTtlMs);
  const accessExpiresAt = new Date(
    Math.min(Date.now() + accessTtlSeconds * 1000, expiresAt.getTime()),
  );
  const expiresIn = Math.floor((accessExpiresAt.getTime() - Date.now()) / 1000);
  if (expiresIn < 1) {
    throw Object.assign(new Error("Grant expired"), { statusCode: 401 });
  }
  const refreshToken = newToken();
  const accessToken = newToken();
  const client = await pool.connect();
  try {
    await client.query("begin");
    let grantId = grant.grantId;
    if (grantId) {
      await client.query(`update oauth_grant set refresh_hash = $2 where id = $1`, [
        grantId,
        hashSecret(refreshToken),
      ]);
    } else {
      grantId = crypto.randomUUID();
      await client.query(
        `insert into oauth_grant (id, client_id, account_id, refresh_hash, scope, created_at, expires_at)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [
          grantId,
          grant.clientId,
          grant.accountId,
          hashSecret(refreshToken),
          grant.scope,
          grant.createdAt,
          expiresAt,
        ],
      );
    }
    await client.query(
      `insert into oauth_access_token (token_hash, grant_id, expires_at) values ($1, $2, $3)`,
      [hashSecret(accessToken), grantId, accessExpiresAt],
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
  return {
    access_token: accessToken,
    token_type: "Bearer" as const,
    expires_in: expiresIn,
    refresh_token: refreshToken,
    scope: grant.scope,
    loopd_account_id: grant.accountId,
  };
}

async function requireAccess(
  pool: Pool,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<Access | null> {
  const header = request.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
  if (!token) {
    await reply.code(401).send(errorBody("invalid_token"));
    return null;
  }
  const found = await pool.query<{ account_id: string; scope: string }>(
    `select g.account_id, g.scope
     from oauth_access_token t
     join oauth_grant g on g.id = t.grant_id
     where t.token_hash = $1
       and t.revoked_at is null
       and t.expires_at > now()
       and g.revoked_at is null
       and g.expires_at > now()`,
    [hashSecret(token)],
  );
  const row = found.rows[0];
  if (!row) {
    await reply.code(401).send(errorBody("invalid_token"));
    return null;
  }
  return { accountId: row.account_id, scope: row.scope };
}

async function loadClient(pool: Pool, clientId: string) {
  const result = await pool.query<{ client_id: string; secret_hash: string; redirect_uris: string[] }>(
    `select client_id, secret_hash, redirect_uris from oauth_client where client_id = $1`,
    [clientId],
  );
  return result.rows[0] ?? null;
}

async function authenticateClient(pool: Pool, clientId: string, clientSecret: string) {
  const client = await loadClient(pool, clientId);
  if (!client || !secretsMatch(clientSecret, client.secret_hash)) {
    return null;
  }
  return client;
}

async function loadAccount(pool: Pool, accountId: string) {
  const result = await pool.query<{ id: string; account_name: string; suspended: boolean }>(
    `select id, account_name, suspended from account where id = $1`,
    [accountId],
  );
  return result.rows[0] ?? null;
}

function hasScope(scope: string, name: string): boolean {
  return scope.split(" ").includes(name);
}

function canonicalScope(scope: string): string | null {
  const presented = scope.split(" ").filter(Boolean).sort();
  const expected = authoryScopes.split(" ").sort();
  const same =
    presented.length === expected.length && presented.every((part, index) => part === expected[index]);
  return same ? authoryScopes : null;
}

function errorBody(error: string, error_description?: string) {
  return error_description ? { error, error_description } : { error };
}

function redirectToSignIn(reply: FastifyReply, options: ContractOptions, request: FastifyRequest) {
  const authorizeUrl = new URL(request.url, `${options.publicApiUrl}/`);
  const signIn = new URL("/sign-in", `${options.webUrl}/`);
  signIn.searchParams.set("next", authorizeUrl.toString());
  return reply.code(302).header("location", signIn.toString()).send();
}

function redirect(reply: FastifyReply, redirectUri: string, params: Record<string, string>) {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return reply.code(302).header("location", url.toString()).send();
}

function singleQuery(query: unknown): Record<string, unknown> {
  if (!query || typeof query !== "object") {
    return {};
  }
  return Object.fromEntries(
    Object.entries(query).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
}

function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(`${createdAt.toISOString()}|${id}`).toString("base64url");
}

function decodeCursor(cursor: string): { createdAt: string; id: string } | null {
  try {
    const decoded = Buffer.from(cursor, "base64url").toString("utf8");
    const separator = decoded.lastIndexOf("|");
    if (separator <= 0) {
      return null;
    }
    const createdAt = decoded.slice(0, separator);
    const id = decoded.slice(separator + 1);
    if (Number.isNaN(Date.parse(createdAt)) || !z.uuid().safeParse(id).success) {
      return null;
    }
    return { createdAt, id };
  } catch {
    return null;
  }
}

function consentPage(
  accountName: string,
  query: z.infer<typeof authorizeQuery>,
): string {
  const fields = Object.entries({ ...query, consent: "1" })
    .filter((entry): entry is [string, string] => typeof entry[1] === "string")
    .map(
      ([name, value]) =>
        `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`,
    )
    .join("");
  const deny = Object.entries({ ...query, consent: "0" })
    .filter((entry): entry is [string, string] => typeof entry[1] === "string")
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join("&");
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Connect Loopd</title></head>
<body>
  <p>Connect <strong>${escapeHtml(accountName)}</strong> to Authory.</p>
  <p>Authory will be able to read events and media.</p>
  <form method="get" action="/oauth/authorize">
    ${fields}
    <button type="submit">Allow</button>
  </form>
  <p><a href="/oauth/authorize?${deny}">Deny</a></p>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
