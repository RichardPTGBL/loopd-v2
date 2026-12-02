import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export type ObjectStore = {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<{ body: Buffer; contentType: string } | null>;
  delete(key: string): Promise<void>;
};

export function createMemoryStore(): ObjectStore {
  const objects = new Map<string, { body: Buffer; contentType: string }>();
  return {
    async put(key, body, contentType) {
      objects.set(key, { body, contentType });
    },
    async get(key) {
      return objects.get(key) ?? null;
    },
    async delete(key) {
      objects.delete(key);
    },
  };
}

export function objectKey(accountId: string, eventUuid: string, assetId: string): string {
  return `loopd/accounts/${accountId}/events/${eventUuid}/${assetId}`;
}

export function thumbnailKey(accountId: string, eventUuid: string, assetId: string): string {
  return `loopd/accounts/${accountId}/events/${eventUuid}/${assetId}-thumb.jpg`;
}

export function brandingKey(
  accountId: string,
  eventUuid: string,
  kind: "logo" | "album_background" | "wall_background" | "welcome_background",
): string {
  return `loopd/accounts/${accountId}/events/${eventUuid}/branding/${kind}`;
}

export function avatarKey(accountId: string): string {
  return `loopd/accounts/${accountId}/profile/avatar`;
}

export function createObjectStoreFromEnv(env: NodeJS.ProcessEnv = process.env): ObjectStore {
  if (!env.S3_ENDPOINT || !env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
    return createMemoryStore();
  }
  return createS3Store({
    endpoint: env.S3_ENDPOINT,
    bucket: env.S3_BUCKET,
    region: env.S3_REGION || "auto",
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  });
}

export function createS3Store(config: {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
}): ObjectStore {
  const client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  return {
    async put(key, body, contentType) {
      await client.send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        }),
      );
    },
    async get(key) {
      try {
        const response = await client.send(
          new GetObjectCommand({
            Bucket: config.bucket,
            Key: key,
          }),
        );
        if (!response.Body) {
          return null;
        }
        const bytes = await response.Body.transformToByteArray();
        return {
          body: Buffer.from(bytes),
          contentType: response.ContentType ?? "application/octet-stream",
        };
      } catch (error) {
        if (isMissingObject(error)) {
          return null;
        }
        throw error;
      }
    },
    async delete(key) {
      await client.send(
        new DeleteObjectCommand({
          Bucket: config.bucket,
          Key: key,
        }),
      );
    },
  };
}

function isMissingObject(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("name" in error)) {
    return false;
  }
  return error.name === "NoSuchKey" || error.name === "NotFound";
}
