import Fastify from "fastify";
import { z } from "zod";
import { registerAuthoryContract } from "./authory";
import { createPool, type Pool } from "./db";

const healthCheck = z.object({
  status: z.literal("ok"),
});

const defaultDatabaseUrl = "postgres://loopd:loopd@localhost:5432/loopd";

export type ServerOptions = {
  pool?: Pool;
  databaseUrl?: string;
  sessionSecret?: string;
  publicApiUrl?: string;
};

export async function createServer(options: ServerOptions = {}) {
  const pool =
    options.pool ??
    createPool(options.databaseUrl ?? process.env.DATABASE_URL ?? defaultDatabaseUrl);
  const app = Fastify({ logger: true });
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
    sessionSecret: options.sessionSecret ?? process.env.LOOPD_SESSION_SECRET ?? "local-dev-session-secret",
    publicApiUrl: (options.publicApiUrl ?? process.env.PUBLIC_API_URL ?? "http://127.0.0.1:3001").replace(
      /\/$/,
      "",
    ),
  });
  if (!options.pool) {
    app.addHook("onClose", async () => {
      await pool.end();
    });
  }
  return app;
}
