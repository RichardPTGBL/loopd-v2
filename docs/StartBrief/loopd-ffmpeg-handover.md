# ffmpeg service handover

Authory consumes this service from its own worker. Loopd does not change Authory's code. The service transcodes one video to MP4 (H.264, and AAC when the source has audio) and writes a JPEG poster. Both products enqueue jobs. The service never receives storage credentials and never chooses an object key.

## What is delivered

- Image built from `services/ffmpeg/Dockerfile` in the Loopd repo. Debian's `ffmpeg` package supplies `ffmpeg` and `ffprobe`. Node 24 runs the consumer.
- Compose service `ffmpeg` on the Loopd network. It has no published port. It becomes ready when `/tmp/ready` exists.
- Two BullMQ queues on the Valkey instance in `VALKEY_URL`:
  - prefix `loopd`, queue name `ffmpeg`
  - prefix `authory`, queue name `ffmpeg`
- The Loopd Compose file sets `FFMPEG_QUEUES=loopd,authory`, so one container consumes both. A product that runs its own copy sets `FFMPEG_QUEUES` to its own prefix.

Loopd's photo upload path does not use this queue. Loopd video upload still rejects a video until Loopd's worker sends a job here.

## What you run

On a shared host, point this container and Authory's worker at the same Valkey. If Loopd's `ffmpeg` container is already running with `FFMPEG_QUEUES=loopd,authory`, do not start a second consumer for `authory`. BullMQ will not double-process a job, but one consumer is the operating setup.

If Authory runs the image itself:

```bash
docker build -t ffmpeg -f services/ffmpeg/Dockerfile services/ffmpeg
docker run --rm \
  -e VALKEY_URL=redis://valkey:6379 \
  -e FFMPEG_QUEUES=authory \
  ffmpeg
```

The GET and PUT URLs in the job must resolve from this container. A presigned URL that says `127.0.0.1` points at the container, not at MinIO. On Compose, sign the URL with the MinIO service hostname both networks can resolve.

## Job

Queue name `ffmpeg`. Prefix `authory`. Job name `transcode`. Use the asset id as both `jobId` and `deduplication.id`, with a deduplication ttl of a day. A second add with that id during the ttl returns the existing job and does not upload again. The output URL is the object. A later run after the ttl overwrites that same URL, which is still one object. Keep the completed job with `removeOnComplete: false` or a retention window so you can read the result.

Give the job three attempts. `duration_exceeded`, `output_too_large`, `input_too_large`, `invalid_media`, and `invalid_request` do not retry. `download_failed` and `upload_failed` do.

Sign the PUT URLs for these headers and do not pin `Content-Length`. The size is known only after the transcode.

| URL | Request the service sends |
| --- | --- |
| `outputUrl` | `PUT` with `Content-Type: video/mp4` |
| `posterUrl` | `PUT` with `Content-Type: image/jpeg` |
| `inputUrl` | `GET` with no extra headers |

The URLs are the only credential. Keep them out of logs. Fifteen minutes is long enough for a Pro-sized clip, including the queue wait.

```ts
import { Queue, QueueEvents } from "bullmq";

const connection = { url: process.env.VALKEY_URL };
const prefix = "authory";
const ffmpeg = new Queue("ffmpeg", { connection, prefix });
const events = new QueueEvents("ffmpeg", { connection, prefix });

const job = await ffmpeg.add(
  "transcode",
  {
    inputUrl,
    outputUrl,
    posterUrl,
    maxDurationSeconds: 120,
    maxOutputBytes: 120_000_000,
  },
  {
    jobId: assetId,
    attempts: 3,
    removeOnComplete: false,
    deduplication: { id: assetId, ttl: 24 * 60 * 60 * 1000 },
    backoff: { type: "exponential", delay: 2000 },
  },
);

const result = await job.waitUntilFinished(events, 10 * 60 * 1000);
```

| Field | Required | Meaning |
| --- | --- | --- |
| `inputUrl` | yes | Presigned GET of the source video |
| `outputUrl` | yes | Presigned PUT for the MP4 |
| `posterUrl` | yes | Presigned PUT for the JPEG poster, one frame from the stored MP4 |
| `maxDurationSeconds` | no | Source duration above this fails with `duration_exceeded` and nothing is uploaded |
| `maxOutputBytes` | no | MP4 above this fails with `output_too_large` and nothing is uploaded. 1 MB is 1,000,000 bytes |
| `maxInputBytes` | no | Download stops above this and fails with `input_too_large`. Default 500,000,000 |

Loopd's own caps, when its worker starts sending jobs, are Free 15 seconds and 15 MB, Plus 30 seconds and 30 MB, Pro 2 minutes and 120 MB. Authory passes whatever caps it wants. The service does not know which product owns the object.

## Result

`waitUntilFinished` resolves to:

| Field | Value |
| --- | --- |
| `durationSeconds` | Duration of the stored MP4 |
| `videoCodec` | `h264` |
| `audioCodec` | `aac` when the source has audio, otherwise `none` |
| `bytes` | MP4 size |
| `posterBytes` | JPEG size |
| `width`, `height` | Stored frame size |

A failed job's reason is the code above. The service does not write your database. After a successful result, record the object that `outputUrl` points at. The poster is the object `posterUrl` points at.

## Checked here

The image test generates a one-second clip, sends it through prefix `loopd` and queue `ffmpeg`, and checks H.264, AAC, the JPEG poster, and that a second add with the same deduplication id does not upload again. A clip over the duration cap and a clip over the size cap leave no object.
