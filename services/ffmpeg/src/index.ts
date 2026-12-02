import { writeFileSync } from "node:fs";
import { z } from "zod";
import { ffmpegPrefixes, type FfmpegPrefix } from "./contract";
import { startFfmpegWorkers } from "./workers";

const env = z
  .object({
    VALKEY_URL: z.string().default("redis://localhost:6379"),
    FFMPEG_QUEUES: z.string().default(ffmpegPrefixes.join(",")),
  })
  .parse(process.env);

const prefixes = env.FFMPEG_QUEUES.split(",")
  .map((prefix) => prefix.trim())
  .filter((prefix): prefix is FfmpegPrefix => prefix === "loopd" || prefix === "authory");

if (prefixes.length === 0) {
  throw new Error("FFMPEG_QUEUES must include loopd, authory, or both");
}

const workers = startFfmpegWorkers(env.VALKEY_URL, prefixes);
await Promise.all(workers.map((worker) => worker.waitUntilReady()));
writeFileSync("/tmp/ready", "ok");
console.log(`ffmpeg ready (${prefixes.join(", ")})`);

async function close() {
  await Promise.all(workers.map((worker) => worker.close()));
  process.exit(0);
}

process.on("SIGINT", () => {
  void close();
});
process.on("SIGTERM", () => {
  void close();
});
