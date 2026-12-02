import Fastify from "fastify";
import multipart from "@fastify/multipart";
import { z } from "zod";
import { registerAuthoryContract } from "./authory";
import { createPool, type Pool } from "./db";
import { registerProduct, type ProductOptions } from "./events";
import { createMemoryStore, type ObjectStore } from "./objects";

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
  });
  if (!options.pool) {
    app.addHook("onClose", async () => {
      await pool.end();
    });
  }
  return app;
}
