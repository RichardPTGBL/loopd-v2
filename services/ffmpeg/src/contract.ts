import { z } from "zod";

export const ffmpegPrefixes = ["loopd", "authory"] as const;
export type FfmpegPrefix = (typeof ffmpegPrefixes)[number];
export const ffmpegQueueName = "ffmpeg";

export const defaultMaxInputBytes = 500_000_000;

export const ffmpegJobSchema = z.object({
  inputUrl: z.url(),
  outputUrl: z.url(),
  posterUrl: z.url(),
  maxDurationSeconds: z.number().positive().optional(),
  maxOutputBytes: z.number().int().positive().optional(),
  maxInputBytes: z.number().int().positive().optional(),
});

export const ffmpegResultSchema = z.object({
  durationSeconds: z.number().positive(),
  videoCodec: z.literal("h264"),
  audioCodec: z.enum(["aac", "none"]),
  bytes: z.number().int().positive(),
  posterBytes: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export type FfmpegJob = z.infer<typeof ffmpegJobSchema>;
export type FfmpegResult = z.infer<typeof ffmpegResultSchema>;
