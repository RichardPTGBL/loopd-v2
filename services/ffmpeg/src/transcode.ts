import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { UnrecoverableError } from "bullmq";
import {
  defaultMaxInputBytes,
  ffmpegResultSchema,
  type FfmpegJob,
  type FfmpegResult,
} from "./contract";

const transferTimeoutMs = 5 * 60 * 1000;

export async function transcode(job: FfmpegJob): Promise<FfmpegResult> {
  const directory = await mkdtemp(path.join(tmpdir(), "ffmpeg-"));
  const inputPath = path.join(directory, "input");
  const outputPath = path.join(directory, "output.mp4");
  const posterPath = path.join(directory, "poster.jpg");
  try {
    await writeFile(inputPath, await download(job.inputUrl, job.maxInputBytes ?? defaultMaxInputBytes));
    const input = await probe(inputPath);
    if (job.maxDurationSeconds !== undefined && input.durationSeconds > job.maxDurationSeconds) {
      throw new UnrecoverableError("duration_exceeded");
    }
    await run("ffmpeg", [
      "-y",
      "-i",
      inputPath,
      "-map",
      "0:v:0",
      "-map",
      "0:a:0?",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-movflags",
      "+faststart",
      outputPath,
    ]);
    const output = await readFile(outputPath);
    if (job.maxOutputBytes !== undefined && output.byteLength > job.maxOutputBytes) {
      throw new UnrecoverableError("output_too_large");
    }
    await run("ffmpeg", ["-y", "-i", outputPath, "-map", "0:v:0", "-frames:v", "1", posterPath]);
    const poster = await readFile(posterPath);
    const stored = await probe(outputPath);
    if (stored.videoCodec !== "h264" || (stored.hasAudio && stored.audioCodec !== "aac")) {
      throw new UnrecoverableError("invalid_media");
    }
    await put(job.outputUrl, output, "video/mp4");
    await put(job.posterUrl, poster, "image/jpeg");
    return ffmpegResultSchema.parse({
      durationSeconds: stored.durationSeconds,
      videoCodec: "h264",
      audioCodec: stored.audioCodec,
      bytes: output.byteLength,
      posterBytes: poster.byteLength,
      width: stored.width,
      height: stored.height,
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function download(url: string, maxBytes: number): Promise<Buffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(transferTimeoutMs) });
  if (!response.ok || !response.body) {
    throw new Error("download_failed");
  }
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const step = await reader.read();
    if (step.done) {
      break;
    }
    total += step.value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new UnrecoverableError("input_too_large");
    }
    chunks.push(Buffer.from(step.value));
  }
  if (total === 0) {
    throw new UnrecoverableError("invalid_media");
  }
  return Buffer.concat(chunks);
}

async function put(url: string, body: Buffer, contentType: string): Promise<void> {
  const response = await fetch(url, {
    method: "PUT",
    headers: { "content-type": contentType },
    body,
    signal: AbortSignal.timeout(transferTimeoutMs),
  });
  if (!response.ok) {
    throw new Error("upload_failed");
  }
}

type Probe = {
  durationSeconds: number;
  hasAudio: boolean;
  audioCodec: "aac" | "none";
  width: number;
  height: number;
  videoCodec: string;
};

async function probe(filePath: string): Promise<Probe> {
  const { stdout } = await run("ffprobe", [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    filePath,
  ]);
  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
    }>;
  };
  const video = parsed.streams?.find((stream) => stream.codec_type === "video");
  const audio = parsed.streams?.find((stream) => stream.codec_type === "audio");
  const durationSeconds = Number(parsed.format?.duration);
  if (!video?.codec_name || !video.width || !video.height || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new UnrecoverableError("invalid_media");
  }
  return {
    durationSeconds,
    hasAudio: Boolean(audio),
    audioCodec: audio?.codec_name === "aac" ? "aac" : "none",
    width: video.width,
    height: video.height,
    videoCodec: video.codec_name,
  };
}

function run(command: string, args: string[]): Promise<{ stdout: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    const stdout: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on("data", () => undefined);
    child.on("error", () => reject(new UnrecoverableError("invalid_media")));
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new UnrecoverableError("invalid_media"));
        return;
      }
      resolve({ stdout: Buffer.concat(stdout).toString("utf8") });
    });
  });
}
