import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { Queue, QueueEvents, type Worker } from "bullmq";
import { ffmpegQueueName } from "./contract";
import { startFfmpegWorkers } from "./workers";

const valkeyUrl = process.env.VALKEY_URL ?? "redis://127.0.0.1:6379";
const connection = { url: valkeyUrl };
const prefix = "loopd";

const store = new Map<string, { body: Buffer; contentType: string; puts: number }>();
let server: Server;
let baseUrl = "";
let workers: Worker[] = [];
let queue: Queue;
let events: QueueEvents;

test.before(async () => {
  server = createServer((request, response) => {
    const key = request.url ?? "/";
    if (request.method === "GET") {
      const found = store.get(key);
      if (!found) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, { "content-type": found.contentType }).end(found.body);
      return;
    }
    if (request.method === "PUT") {
      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        const current = store.get(key);
        const body = Buffer.concat(chunks);
        store.set(key, {
          body,
          contentType: String(request.headers["content-type"] ?? ""),
          puts: (current?.puts ?? 0) + 1,
        });
        response.writeHead(200).end();
      });
      return;
    }
    response.writeHead(405).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not bind");
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
  workers = startFfmpegWorkers(valkeyUrl);
  await Promise.all(workers.map((worker) => worker.waitUntilReady()));
  queue = new Queue(ffmpegQueueName, { connection, prefix });
  events = new QueueEvents(ffmpegQueueName, { connection, prefix });
  await events.waitUntilReady();
  await queue.obliterate({ force: true });
});

test.after(async () => {
  await queue.close();
  await events.close();
  await Promise.all(workers.map((worker) => worker.close()));
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

test("a short clip is stored once as H.264 AAC with a poster", async () => {
  const fixture = await sampleClip();
  store.set("/in", { body: fixture, contentType: "video/mp4", puts: 0 });
  const job = await queue.add(
    "transcode",
    {
      inputUrl: `${baseUrl}/in`,
      outputUrl: `${baseUrl}/out`,
      posterUrl: `${baseUrl}/poster`,
      maxDurationSeconds: 5,
      maxOutputBytes: 5_000_000,
    },
    { jobId: "clip-1", attempts: 1, removeOnComplete: false, deduplication: { id: "clip-1", ttl: 60_000 } },
  );
  const result = await job.waitUntilFinished(events, 60_000);
  assert.equal(result.videoCodec, "h264");
  assert.equal(result.audioCodec, "aac");
  assert.equal(result.durationSeconds < 5, true);
  assert.equal(result.bytes, store.get("/out")?.body.byteLength);
  assert.equal(store.get("/out")?.contentType, "video/mp4");
  assert.equal(store.get("/poster")?.contentType, "image/jpeg");
  assert.equal(store.get("/poster")?.body.subarray(0, 2).toString("hex"), "ffd8");
  const probed = await probeCodec(store.get("/out")?.body ?? Buffer.alloc(0));
  assert.equal(probed.video, "h264");
  assert.equal(probed.audio, "aac");

  const duplicate = await queue.add("transcode", job.data, {
    jobId: "clip-1-again",
    deduplication: { id: "clip-1", ttl: 60_000 },
  });
  await new Promise((resolve) => setTimeout(resolve, 1000));
  assert.equal(duplicate.id, "clip-1");
  assert.equal(store.get("/out")?.puts, 1);
  assert.equal(store.get("/poster")?.puts, 1);
});

test("a clip over the duration or size cap is not stored", async () => {
  const before = store.get("/out")?.puts ?? 0;
  const tooLong = await queue.add(
    "transcode",
    {
      inputUrl: `${baseUrl}/in`,
      outputUrl: `${baseUrl}/rejected-long`,
      posterUrl: `${baseUrl}/rejected-long-poster`,
      maxDurationSeconds: 0.2,
    },
    { jobId: "clip-long", attempts: 1 },
  );
  await assert.rejects(tooLong.waitUntilFinished(events, 60_000), /duration_exceeded/);
  assert.equal(store.has("/rejected-long"), false);

  const tooBig = await queue.add(
    "transcode",
    {
      inputUrl: `${baseUrl}/in`,
      outputUrl: `${baseUrl}/rejected-big`,
      posterUrl: `${baseUrl}/rejected-big-poster`,
      maxOutputBytes: 1,
    },
    { jobId: "clip-big", attempts: 1 },
  );
  await assert.rejects(tooBig.waitUntilFinished(events, 60_000), /output_too_large/);
  assert.equal(store.has("/rejected-big"), false);
  assert.equal(store.get("/out")?.puts, before);
});

async function sampleClip(): Promise<Buffer> {
  const directory = await mkdtemp(path.join(tmpdir(), "fixture-"));
  const filePath = path.join(directory, "clip.mp4");
  await run("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "color=c=red:s=160x120:d=1",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:sample_rate=44100:duration=1",
    "-shortest",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    filePath,
  ]);
  const body = await readFile(filePath);
  await rm(directory, { recursive: true, force: true });
  return body;
}

async function probeCodec(body: Buffer): Promise<{ video: string; audio: string }> {
  const directory = await mkdtemp(path.join(tmpdir(), "probe-"));
  const filePath = path.join(directory, "clip.mp4");
  const { writeFile } = await import("node:fs/promises");
  await writeFile(filePath, body);
  const { stdout } = await run("ffprobe", [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_streams",
    filePath,
  ]);
  await rm(directory, { recursive: true, force: true });
  const parsed = JSON.parse(stdout) as {
    streams?: Array<{ codec_type?: string; codec_name?: string }>;
  };
  return {
    video: parsed.streams?.find((stream) => stream.codec_type === "video")?.codec_name ?? "",
    audio: parsed.streams?.find((stream) => stream.codec_type === "audio")?.codec_name ?? "",
  };
}

function run(command: string, args: string[]): Promise<{ stdout: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    const stdout: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`${command} failed`));
        return;
      }
      resolve({ stdout: Buffer.concat(stdout).toString("utf8") });
    });
  });
}
