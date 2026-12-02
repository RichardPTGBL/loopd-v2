import sharp from "sharp";
import { limitsFor, type PlanLimits } from "@loopd/domain";

export async function storePhoto(
  input: Buffer,
  level: string,
  limits: PlanLimits = limitsFor(level),
  sourceMime = "image/jpeg",
): Promise<{ body: Buffer; mimeType: string }> {
  if (limits.photoDpi === null) {
    return { body: input, mimeType: sourceMime };
  }
  const density = limits.photoDpi;
  let width: number | undefined;
  let quality = 90;
  let body = await render(input, density, quality, width);
  const maxBytes = limits.photoMaxBytes;
  while (maxBytes !== null && body.length > maxBytes && (quality > 30 || (width ?? 10_000) > 400)) {
    if (quality > 30) {
      quality -= 10;
    } else {
      const metadata = await sharp(body).metadata();
      width = Math.floor((metadata.width ?? 800) * 0.8);
    }
    body = await render(input, density, quality, width);
  }
  return { body, mimeType: "image/jpeg" };
}

async function render(
  input: Buffer,
  density: number,
  quality: number,
  width: number | undefined,
): Promise<Buffer> {
  let image = sharp(input).rotate();
  if (width) {
    image = image.resize({ width, withoutEnlargement: true });
  }
  return image.withMetadata({ density }).jpeg({ quality }).toBuffer();
}

export async function thumbnail(input: Buffer): Promise<Buffer> {
  return sharp(input)
    .rotate()
    .resize({ width: 480, withoutEnlargement: true })
    .withMetadata()
    .jpeg()
    .toBuffer();
}
