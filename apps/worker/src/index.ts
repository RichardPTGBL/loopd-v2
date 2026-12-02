import { Worker } from "bullmq";
import { z } from "zod";
import { createPool } from "@loopd/api/db";
import { createObjectStoreFromEnv } from "@loopd/api/objects";
import { processThumbnail } from "@loopd/api/thumbnail";

export const queuePrefix = "loopd";

const env = z
  .object({
    VALKEY_URL: z.string().default("redis://localhost:6379"),
    DATABASE_URL: z.string().default("postgres://loopd:loopd@localhost:5432/loopd"),
  })
  .parse(process.env);

const pool = createPool(env.DATABASE_URL);
const objectStore = createObjectStoreFromEnv();
const worker = new Worker(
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

await worker.waitUntilReady();
console.log("worker ready");

async function close() {
  await worker.close();
  await pool.end();
  process.exit(0);
}

process.on("SIGINT", () => {
  void close();
});
process.on("SIGTERM", () => {
  void close();
});
