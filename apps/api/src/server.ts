import { Readable } from "node:stream";
import Fastify from "fastify";
import multipart from "@fastify/multipart";
import { z } from "zod";
import { registerAccount } from "./account";
import { registerAdminDirectory } from "./admin-directory";
import { registerAgencyDirectory } from "./agency-directory";
import { createAuth } from "./auth/create-auth";
import { createAuthMessagingFromEnv, type AuthMessaging } from "./auth/messaging";
import { registerAuthRoutes } from "./auth/routes";
import { registerAuthoryContract } from "./authory";
import { registerBilling, type StripeBilling } from "./billing";
import { createPool, type Pool } from "./db";
import { registerProduct, type ProductOptions } from "./events";
import { registerGuest } from "./guest";
import { createMemoryStore, type ObjectStore } from "./objects";
import { captureException } from "./sentry";
import { createStripeBillingFromEnv } from "./stripe-billing";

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
  agencyBundles?: ProductOptions["agencyBundles"];
  enqueueThumbnail?: ProductOptions["enqueueThumbnail"];
  enqueueVideo?: ProductOptions["enqueueVideo"];
  webUrl?: string;
  inviteMailer?: ProductOptions["inviteMailer"];
  inviteSms?: ProductOptions["inviteSms"];
  betterAuthSecret?: string;
  betterAuthUrl?: string;
  authMessaging?: AuthMessaging;
  stripe?: StripeBilling | null;
};

export async function createServer(options: ServerOptions = {}) {
  const pool =
    options.pool ??
    createPool(options.databaseUrl ?? process.env.DATABASE_URL ?? defaultDatabaseUrl);
  const sessionSecret =
    options.sessionSecret ?? process.env.LOOPD_SESSION_SECRET ?? "local-dev-session-secret";
  const publicApiUrl = (
    options.publicApiUrl ??
    process.env.PUBLIC_API_URL ??
    "http://127.0.0.1:3001"
  ).replace(/\/$/, "");
  const webUrl = (options.webUrl ?? process.env.WEB_URL ?? "http://127.0.0.1:3000").replace(
    /\/$/,
    "",
  );
  const objectStore = options.objectStore ?? createMemoryStore();
  const stripe = options.stripe === undefined ? createStripeBillingFromEnv() : options.stripe;
  const authMessaging = options.authMessaging ?? createAuthMessagingFromEnv();
  const auth = createAuth({
    pool,
    messaging: authMessaging,
    env: {
      betterAuthSecret: options.betterAuthSecret,
      betterAuthUrl: options.betterAuthUrl ?? publicApiUrl,
      webUrl,
    },
  });
  const app = Fastify({ logger: process.env.LOG_LEVEL !== "silent" });
  app.setErrorHandler((error, request, reply) => {
    captureException(error);
    request.log.error(error);
    if (reply.sent) {
      return;
    }
    const statusCode =
      typeof error === "object" &&
      error &&
      "statusCode" in error &&
      typeof (error as { statusCode?: unknown }).statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : 500;
    const message =
      statusCode >= 500
        ? "internal_error"
        : typeof error === "object" &&
            error &&
            "message" in error &&
            typeof (error as { message?: unknown }).message === "string"
          ? (error as { message: string }).message
          : "request_failed";
    return reply.code(statusCode).send({ error: message });
  });
  await app.register(multipart, {
    limits: { fileSize: 200_000_000, files: 1 },
    attachFieldsToBody: true,
  });
  app.addHook("preParsing", async (request, _reply, payload) => {
    if (request.url.split("?")[0] !== "/webhooks/stripe") {
      return payload;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of payload) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const raw = Buffer.concat(chunks);
    request.rawBody = raw;
    return Readable.from(raw);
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
  registerAuthRoutes(app, { pool, auth, webUrl });
  registerAuthoryContract(app, {
    pool,
    sessionSecret,
    publicApiUrl,
    webUrl,
    objectStore,
    auth,
  });
  registerProduct(app, {
    pool,
    sessionSecret,
    objectStore,
    plans: options.plans,
    agencyBundles: options.agencyBundles,
    enqueueThumbnail: options.enqueueThumbnail,
    enqueueVideo: options.enqueueVideo,
    webUrl: options.webUrl,
    inviteMailer: options.inviteMailer,
    inviteSms: options.inviteSms,
    auth,
  });
  registerAccount(app, {
    pool,
    sessionSecret,
    objectStore,
    auth,
    stripe,
    messaging: authMessaging,
    webUrl,
  });
  registerAdminDirectory(app, {
    pool,
    sessionSecret,
    objectStore,
    auth,
    stripe,
    messaging: authMessaging,
    webUrl,
  });
  registerAgencyDirectory(app, {
    pool,
    sessionSecret,
    objectStore,
    auth,
    stripe,
    messaging: authMessaging,
    webUrl,
  });
  registerGuest(app, {
    pool,
    objectStore,
    plans: options.plans,
    agencyBundles: options.agencyBundles,
    enqueueThumbnail: options.enqueueThumbnail,
    enqueueVideo: options.enqueueVideo,
  });
  registerBilling(app, {
    pool,
    sessionSecret,
    auth,
    webUrl,
    stripe,
    agencyBundles: options.agencyBundles,
  });
  if (!options.pool) {
    app.addHook("onClose", async () => {
      await pool.end();
    });
  }
  return app;
}
