import { Queue } from "bullmq";
import { z } from "zod";
import { createServer } from "./server";
import { createPool, migrate, seedOauthClient } from "./db";
import { createObjectStoreFromEnv } from "./objects";
import { initSentry } from "./sentry";

initSentry();

const env = z
  .object({
    PORT: z.coerce.number().int().positive().default(3001),
    DATABASE_URL: z.string().default("postgres://loopd:loopd@localhost:5432/loopd"),
    VALKEY_URL: z.string().default("redis://localhost:6379"),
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

const thumbnails = new Queue("thumbnails", {
  connection: { url: env.VALKEY_URL },
  prefix: "loopd",
});
const videos = new Queue("videos", {
  connection: { url: env.VALKEY_URL },
  prefix: "loopd",
});
const app = await createServer({
  pool,
  objectStore: createObjectStoreFromEnv(),
  enqueueThumbnail: async (assetId) => {
    await thumbnails.add("thumbnail", { assetId }, { jobId: assetId, removeOnComplete: 100 });
  },
  enqueueVideo: async (assetId) => {
    await videos.add("video", { assetId }, { jobId: assetId, removeOnComplete: 100 });
  },
});
app.addHook("onClose", async () => {
  await thumbnails.close();
  await videos.close();
});
await app.listen({ port: env.PORT, host: "0.0.0.0" });
