import { z } from "zod";
import { createServer } from "./server";
import { createPool, migrate, seedOauthClient } from "./db";

const env = z
  .object({
    PORT: z.coerce.number().int().positive().default(3001),
    DATABASE_URL: z.string().default("postgres://loopd:loopd@localhost:5432/loopd"),
    LOOPD_OAUTH_CLIENT_ID: z.string().optional(),
    LOOPD_OAUTH_CLIENT_SECRET: z.string().optional(),
    LOOPD_OAUTH_REDIRECT_URIS: z.string().optional(),
  })
  .parse(process.env);

const pool = createPool(env.DATABASE_URL);
await migrate(pool);
if (env.LOOPD_OAUTH_CLIENT_ID && env.LOOPD_OAUTH_CLIENT_SECRET && env.LOOPD_OAUTH_REDIRECT_URIS) {
  await seedOauthClient(pool, {
    clientId: env.LOOPD_OAUTH_CLIENT_ID,
    clientSecret: env.LOOPD_OAUTH_CLIENT_SECRET,
    redirectUris: env.LOOPD_OAUTH_REDIRECT_URIS.split(",").map((uri) => uri.trim()).filter(Boolean),
  });
}

const app = await createServer({ pool });
await app.listen({ port: env.PORT, host: "0.0.0.0" });
