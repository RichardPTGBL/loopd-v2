import Fastify from "fastify";
import multipart from "@fastify/multipart";
import { z } from "zod";
import { registerAccount } from "./account";
import { registerAuthoryContract } from "./authory";
import { createPool, type Pool } from "./db";
import { registerProduct, type ProductOptions } from "./events";
import { registerGuest } from "./guest";
import { createMemoryStore, type ObjectStore } from "./objects";
import { sessionCookie, signSession } from "./session";

const healthCheck = z.object({
  status: z.literal("ok"),
});

const defaultDatabaseUrl = "postgres://loopd:loopd@localhost:5432/loopd";

export type ServerOptions = {
  pool?: Pool;
  databaseUrl?: string;
  sessionSecret?: string;
  publicApiUrl?: string;
  objectStore?: ObjectStore;
  plans?: ProductOptions["plans"];
  enqueueThumbnail?: ProductOptions["enqueueThumbnail"];
  enqueueVideo?: ProductOptions["enqueueVideo"];
  publicWebUrl?: string;
  inviteMailer?: ProductOptions["inviteMailer"];
  inviteSms?: ProductOptions["inviteSms"];
};

export async function createServer(options: ServerOptions = {}) {
  const pool =
    options.pool ??
    createPool(options.databaseUrl ?? process.env.DATABASE_URL ?? defaultDatabaseUrl);
  const sessionSecret =
    options.sessionSecret ?? process.env.LOOPD_SESSION_SECRET ?? "local-dev-session-secret";
  const publicApiUrl = (options.publicApiUrl ?? process.env.PUBLIC_API_URL ?? "http://127.0.0.1:3001").replace(
    /\/$/,
    "",
  );
  const objectStore = options.objectStore ?? createMemoryStore();
  const app = Fastify({ logger: process.env.LOG_LEVEL !== "silent" });
  await app.register(multipart, {
    limits: { fileSize: 200_000_000, files: 1 },
    attachFieldsToBody: true,
  });
  app.addContentTypeParser(
    "application/x-www-form-urlencoded",
    { parseAs: "string" },
    (_request, body, done) => {
      const raw = typeof body === "string" ? body : body.toString("utf8");
      const params = new URLSearchParams(raw);
      done(null, Object.fromEntries(params));
    },
  );
  app.get("/health-check", async () => {
    return healthCheck.parse({ status: "ok" });
  });
  registerAuthoryContract(app, {
    pool,
    sessionSecret,
    publicApiUrl,
    objectStore,
  });
  registerProduct(app, {
    pool,
    sessionSecret,
    objectStore,
    plans: options.plans,
    enqueueThumbnail: options.enqueueThumbnail,
    enqueueVideo: options.enqueueVideo,
    publicWebUrl: options.publicWebUrl,
    inviteMailer: options.inviteMailer,
    inviteSms: options.inviteSms,
  });
  registerAccount(app, {
    pool,
    sessionSecret,
    objectStore,
  });
  registerGuest(app, {
    pool,
    objectStore,
    plans: options.plans,
    enqueueThumbnail: options.enqueueThumbnail,
    enqueueVideo: options.enqueueVideo,
  });
  if (process.env.NODE_ENV !== "production" && sessionSecret === "local-dev-session-secret") {
    app.post("/dev/session", async (_request, reply) => {
      const accountId = "00000000-0000-4000-8000-000000000001";
      await pool.query(
        `insert into account (id, account_name, given_name, family_name)
         values ($1, 'Local', 'Local', 'User')
         on conflict (id) do update set
           account_name = excluded.account_name,
           given_name = excluded.given_name,
           family_name = excluded.family_name`,
        [accountId],
      );
      return reply.header("set-cookie", sessionCookie(signSession(accountId, sessionSecret))).send({
        account_name: "Local",
      });
    });
  }
  if (!options.pool) {
    app.addHook("onClose", async () => {
      await pool.end();
    });
  }
  return app;
}
