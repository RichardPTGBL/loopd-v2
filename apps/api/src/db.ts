import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import pg from "pg";

const defaultDatabaseUrl = "postgres://loopd:loopd@localhost:5432/loopd";

pg.types.setTypeParser(1082, (value: string) => value);

export function createPool(databaseUrl = process.env.DATABASE_URL ?? defaultDatabaseUrl) {
  return new pg.Pool({ connectionString: databaseUrl });
}

export function hashSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function secretsMatch(presented: string, storedHash: string): boolean {
  const actual = Buffer.from(hashSecret(presented));
  const expected = Buffer.from(storedHash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function migrate(pool: pg.Pool): Promise<void> {
  const directory = fileURLToPath(new URL("../../../db/migrations/", import.meta.url));
  const files = readdirSync(directory)
    .filter((name) => /^\d.*\.sql$/.test(name))
    .sort();
  for (const name of files) {
    await pool.query(readFileSync(path.join(directory, name), "utf8"));
  }
}

export async function seedOauthClient(
  pool: pg.Pool,
  client: { clientId: string; clientSecret: string; redirectUris: string[] },
): Promise<void> {
  await pool.query(
    `insert into oauth_client (client_id, secret_hash, redirect_uris)
     values ($1, $2, $3)
     on conflict (client_id) do update
       set secret_hash = excluded.secret_hash,
           redirect_uris = excluded.redirect_uris`,
    [client.clientId, hashSecret(client.clientSecret), client.redirectUris],
  );
}

export type Pool = pg.Pool;
