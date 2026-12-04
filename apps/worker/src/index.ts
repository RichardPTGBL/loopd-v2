import { Queue, Worker } from "bullmq";
import { z } from "zod";
import { runAgencyBillingLifecycle } from "@loopd/api/agency-billing-lifecycle";
import { runEventDuration } from "@loopd/api/event-duration";
import { createAgencyBillingMailFromEnv } from "@loopd/api/agency-billing-mail";
import { createPool } from "@loopd/api/db";
import { createObjectPresignerFromEnv, createObjectStoreFromEnv } from "@loopd/api/objects";
import { runRetention } from "@loopd/api/retention";
import { captureException, initSentry } from "@loopd/api/sentry";
import { createStripeBillingFromEnv } from "@loopd/api/stripe-billing";
import { processThumbnail } from "@loopd/api/thumbnail";
import { processVideo } from "@loopd/api/video";

export const queuePrefix = "loopd";

initSentry();

process.on("uncaughtException", (error) => {
  captureException(error);
  console.error(error);
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  captureException(reason);
  console.error(reason);
});

const env = z
  .object({
    VALKEY_URL: z.string().default("redis://localhost:6379"),
    DATABASE_URL: z.string().default("postgres://loopd:loopd@localhost:5432/loopd"),
    WEB_URL: z.string().default("http://127.0.0.1:3000"),
    RETENTION_EVERY_MS: z.coerce.number().int().positive().default(60 * 60 * 1000),
    RETENTION_SOFT_DELETE_TTL_MS: z.coerce.number().int().positive().default(7 * 24 * 60 * 60 * 1000),
    RETENTION_TEMP_UPLOAD_TTL_MS: z.coerce.number().int().positive().default(24 * 60 * 60 * 1000),
    AGENCY_BILLING_EVERY_MS: z.coerce.number().int().positive().default(24 * 60 * 60 * 1000),
    EVENT_DURATION_EVERY_MS: z.coerce.number().int().positive().default(24 * 60 * 60 * 1000),
  })
  .parse(process.env);

const pool = createPool(env.DATABASE_URL);
const objectStore = createObjectStoreFromEnv();
const presigner = createObjectPresignerFromEnv();
const agencyMail = createAgencyBillingMailFromEnv();
const stripe = createStripeBillingFromEnv();
const connection = { url: env.VALKEY_URL };

const thumbnails = new Worker(
  "thumbnails",
  async (job) => {
    const assetId = z.uuid().parse((job.data as { assetId?: unknown }).assetId);
    await processThumbnail(pool, objectStore, assetId);
  },
  { connection, prefix: queuePrefix },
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
  { connection, prefix: queuePrefix },
);

const retention = new Worker(
  "retention",
  async () => {
    const result = await runRetention({
      pool,
      objectStore,
      softDeleteTtlMs: env.RETENTION_SOFT_DELETE_TTL_MS,
      tempUploadTtlMs: env.RETENTION_TEMP_UPLOAD_TTL_MS,
    });
    return result;
  },
  { connection, prefix: queuePrefix },
);

const agencyBilling = new Worker(
  "agency-billing",
  async () => {
    const result = await runAgencyBillingLifecycle({
      pool,
      objectStore,
      mail: agencyMail,
      webUrl: env.WEB_URL,
      cancelSubscription: stripe
        ? (subscriptionId) => stripe.cancelSubscription(subscriptionId)
        : undefined,
    });
    return result;
  },
  { connection, prefix: queuePrefix },
);

const retentionQueue = new Queue("retention", { connection, prefix: queuePrefix });
await retentionQueue.upsertJobScheduler(
  "retention-sweep",
  { every: env.RETENTION_EVERY_MS },
  {
    name: "sweep",
    data: {},
    opts: {
      removeOnComplete: 20,
      removeOnFail: 50,
    },
  },
);

const eventDuration = new Worker(
  "event-duration",
  async () => {
    return runEventDuration({ pool, objectStore });
  },
  { connection, prefix: queuePrefix },
);

const agencyBillingQueue = new Queue("agency-billing", { connection, prefix: queuePrefix });
await agencyBillingQueue.upsertJobScheduler(
  "agency-billing-daily",
  { every: env.AGENCY_BILLING_EVERY_MS },
  {
    name: "lifecycle",
    data: {},
    opts: {
      removeOnComplete: 20,
      removeOnFail: 50,
    },
  },
);

const eventDurationQueue = new Queue("event-duration", { connection, prefix: queuePrefix });
await eventDurationQueue.upsertJobScheduler(
  "event-duration-daily",
  { every: env.EVENT_DURATION_EVERY_MS },
  {
    name: "lifecycle",
    data: {},
    opts: {
      removeOnComplete: 20,
      removeOnFail: 50,
    },
  },
);

await Promise.all([
  thumbnails.waitUntilReady(),
  videos.waitUntilReady(),
  retention.waitUntilReady(),
  agencyBilling.waitUntilReady(),
  eventDuration.waitUntilReady(),
]);
console.log("worker ready");

async function close() {
  await thumbnails.close();
  await videos.close();
  await retention.close();
  await agencyBilling.close();
  await eventDuration.close();
  await retentionQueue.close();
  await agencyBillingQueue.close();
  await eventDurationQueue.close();
  await pool.end();
  process.exit(0);
}

process.on("SIGINT", () => {
  void close();
});
process.on("SIGTERM", () => {
  void close();
});
