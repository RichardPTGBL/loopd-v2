import { Worker } from "bullmq";
import { z } from "zod";
import { createPool } from "@loopd/api/db";
import { createObjectPresignerFromEnv, createObjectStoreFromEnv } from "@loopd/api/objects";
import { processThumbnail } from "@loopd/api/thumbnail";
import { processVideo } from "@loopd/api/video";

export const queuePrefix = "loopd";

const env = z
  .object({
    VALKEY_URL: z.string().default("redis://localhost:6379"),
    DATABASE_URL: z.string().default("postgres://loopd:loopd@localhost:5432/loopd"),
  })
  .parse(process.env);

const pool = createPool(env.DATABASE_URL);
const objectStore = createObjectStoreFromEnv();
const presigner = createObjectPresignerFromEnv();

const thumbnails = new Worker(
  "thumbnails",
  async (job) => {
    const assetId = z.uuid().parse((job.data as { assetId?: unknown }).assetId);
    await processThumbnail(pool, objectStore, assetId);
  },
  {
    connection: { url: env.VALKEY_URL },
    prefix: queuePrefix,
  },
);

const videos = new Worker(
  "videos",
  async (job) => {
    const assetId = z.uuid().parse((job.data as { assetId?: unknown }).assetId);
    await processVideo(
      {
        pool,
        objectStore,
        presigner,
        valkeyUrl: env.VALKEY_URL,
      },
      assetId,
    );
  },
  {
    connection: { url: env.VALKEY_URL },
    prefix: queuePrefix,
  },
);

await Promise.all([thumbnails.waitUntilReady(), videos.waitUntilReady()]);
console.log("worker ready");

async function close() {
  await thumbnails.close();
  await videos.close();
  await pool.end();
  process.exit(0);
}

process.on("SIGINT", () => {
  void close();
});
process.on("SIGTERM", () => {
  void close();
});
