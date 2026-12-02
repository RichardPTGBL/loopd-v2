# W3. Loopd video through ffmpeg

## Outcome

When videos are allowed on an event, a member or guest can upload a video. Loopd stores the source, sends a transcode job on the `loopd` / `ffmpeg` queue, and keeps the MP4 and JPEG poster under the event prefix.

## Acceptance

- [x] `POST /file/upload` accepts `video/*` when `videos_allowed` is on and the plan size cap allows it. It stores a source object and enqueues video processing.
- [x] Guest upload accepts video the same way when the event allows videos.
- [x] The Loopd worker (or an inline test processor) finishes the asset with an MP4 `object_key`, poster `thumbnail_key`, bytes, width, height, and duration.
- [x] Plan duration and output size caps are passed to ffmpeg as `maxDurationSeconds` and `maxOutputBytes`.
- [x] Guest list and the wall only include videos that already have an `object_key`.
- [x] The member upload screen accepts video files.

## Tests

`pnpm --filter @loopd/api test` covers a Plus event video upload through the local processor. The ffmpeg container path is used when S3 signing and Valkey are configured.

## Owns

`apps/api` video ingest and processor, `apps/worker` video jobs, `db/migrations`, `apps/web` upload accept list

## Depends on

Wave 2 upload and the shared ffmpeg service.
