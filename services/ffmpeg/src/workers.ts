import { UnrecoverableError, Worker, type Job } from "bullmq";
import { ZodError } from "zod";
import { ffmpegJobSchema, ffmpegQueueName, type FfmpegPrefix, type FfmpegResult } from "./contract";
import { transcode } from "./transcode";

export function startFfmpegWorkers(valkeyUrl: string, prefixes: readonly FfmpegPrefix[] = ["loopd", "authory"]) {
  const connection = { url: valkeyUrl };
  return prefixes.map(
    (prefix) =>
      new Worker(ffmpegQueueName, processJob, {
        connection,
        prefix,
        concurrency: 1,
      }),
  );
}

async function processJob(job: Job): Promise<FfmpegResult> {
  try {
    return await transcode(ffmpegJobSchema.parse(job.data));
  } catch (error) {
    if (error instanceof UnrecoverableError) {
      throw error;
    }
    if (error instanceof ZodError) {
      throw new UnrecoverableError("invalid_request");
    }
    throw error;
  }
}
