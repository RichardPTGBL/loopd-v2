import { Queue, QueueEvents } from "bullmq";
import sharp from "sharp";
import { limitsFor } from "@loopd/domain";
import type { Pool } from "./db";
import {
  objectKey,
  sourceKey,
  thumbnailKey,
  type ObjectPresigner,
  type ObjectStore,
} from "./objects";

export type VideoProcessorOptions = {
  pool: Pool;
  objectStore: ObjectStore;
  presigner?: ObjectPresigner | null;
  valkeyUrl?: string;
};

export async function processVideo(options: VideoProcessorOptions, assetId: string): Promise<void> {
  const found = await options.pool.query<{
    id: string;
    account_id: string;
    event_uuid: string;
    source_key: string | null;
    object_key: string | null;
    content_type: string;
    event_level: string;
  }>(
    `select a.id, a.account_id, a.event_uuid, a.source_key, a.object_key, a.content_type, e.event_level
     from user_asset a
     join event e on e.event_uuid = a.event_uuid
     where a.id = $1 and a.deleted = 0`,
    [assetId],
  );
  const asset = found.rows[0];
  if (!asset || asset.content_type !== "video" || !asset.source_key || asset.object_key) {
    return;
  }
  const limits = limitsFor(asset.event_level);
  const output = objectKey(asset.account_id, asset.event_uuid, asset.id);
  const poster = thumbnailKey(asset.account_id, asset.event_uuid, asset.id);

  if (options.presigner && options.valkeyUrl) {
    await processWithFfmpeg(options, asset, output, poster, limits.videoSeconds, limits.videoBytes);
    return;
  }
  await processLocally(options, asset.id, asset.source_key, output, poster);
}

async function processWithFfmpeg(
  options: VideoProcessorOptions,
  asset: { id: string; source_key: string | null },
  output: string,
  poster: string,
  maxDurationSeconds: number,
  maxOutputBytes: number,
) {
  if (!options.presigner || !options.valkeyUrl || !asset.source_key) {
    throw new Error("ffmpeg_unavailable");
  }
  const connection = { url: options.valkeyUrl };
  const queue = new Queue("ffmpeg", { connection, prefix: "loopd" });
  const events = new QueueEvents("ffmpeg", { connection, prefix: "loopd" });
  try {
    await events.waitUntilReady();
    const inputUrl = await options.presigner.getUrl(asset.source_key);
    const outputUrl = await options.presigner.putUrl(output, "video/mp4");
    const posterUrl = await options.presigner.putUrl(poster, "image/jpeg");
    const job = await queue.add(
      "transcode",
      {
        inputUrl,
        outputUrl,
        posterUrl,
        maxDurationSeconds,
        maxOutputBytes,
      },
      {
        jobId: asset.id,
        attempts: 3,
        removeOnComplete: false,
        deduplication: { id: asset.id, ttl: 24 * 60 * 60 * 1000 },
        backoff: { type: "exponential", delay: 2000 },
      },
    );
    const result = (await job.waitUntilFinished(events, 10 * 60 * 1000)) as {
      durationSeconds: number;
      bytes: number;
      width: number;
      height: number;
    };
    await finalizeAsset(options, asset.id, {
      objectKey: output,
      thumbnailKey: poster,
      bytes: result.bytes,
      width: result.width,
      height: result.height,
      durationSeconds: result.durationSeconds,
      sourceKey: asset.source_key,
    });
  } finally {
    await queue.close();
    await events.close();
  }
}

async function processLocally(
  options: VideoProcessorOptions,
  assetId: string,
  source: string,
  output: string,
  poster: string,
) {
  const stored = await options.objectStore.get(source);
  if (!stored) {
    return;
  }
  await options.objectStore.put(output, stored.body, "video/mp4");
  const posterBody = await sharp({
    create: { width: 320, height: 180, channels: 3, background: { r: 20, g: 20, b: 20 } },
  })
    .jpeg()
    .toBuffer();
  await options.objectStore.put(poster, posterBody, "image/jpeg");
  await finalizeAsset(options, assetId, {
    objectKey: output,
    thumbnailKey: poster,
    bytes: stored.body.length,
    width: 320,
    height: 180,
    durationSeconds: 1,
    sourceKey: source,
  });
}

async function finalizeAsset(
  options: VideoProcessorOptions,
  assetId: string,
  result: {
    objectKey: string;
    thumbnailKey: string;
    bytes: number;
    width: number;
    height: number;
    durationSeconds: number;
    sourceKey: string;
  },
) {
  await options.pool.query(
    `update user_asset
     set object_key = $2,
         thumbnail_key = $3,
         mime_type = 'video/mp4',
         bytes = $4,
         width = $5,
         height = $6,
         duration_seconds = $7,
         source_key = null,
         updated_at = now()
     where id = $1`,
    [
      assetId,
      result.objectKey,
      result.thumbnailKey,
      result.bytes,
      result.width,
      result.height,
      result.durationSeconds,
    ],
  );
  await options.objectStore.delete(result.sourceKey);
}

export { sourceKey };
