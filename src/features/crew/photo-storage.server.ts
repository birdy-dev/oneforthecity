import type { Blob as WorkerBlob, ImagesBinding, R2Bucket } from "@cloudflare/workers-types";
import { env } from "cloudflare:workers";

import { crewPhotoSize, maxUploadBytes } from "@/src/features/crew/crew-photo-limits";

const maxStoredBytes = 2_000_000;

export function photoKey(crewId: string, memberId?: string) {
  return memberId ? `${crewId}/members/${memberId}.webp` : `${crewId}/crew.webp`;
}

export function getPhotoBucket() {
  if (!env.CREW_PHOTOS) throw new Error("Missing CREW_PHOTOS R2 binding.");
  return env.CREW_PHOTOS as R2Bucket;
}

function getImages() {
  if (!env.IMAGES) throw new Error("Missing IMAGES binding.");
  return env.IMAGES as ImagesBinding;
}

export class PhotoInputError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function preparePhoto(request: Request) {
  if (request.headers.get("content-type") !== "image/jpeg") {
    throw new PhotoInputError("Choose a JPEG photo.", 415);
  }
  // A browser uploading a Blob supplies its length. Do not buffer unbounded streams.
  const length = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length < 1) {
    throw new PhotoInputError("Missing photo size. Please select the photo again.", 411);
  }
  if (length > maxUploadBytes) {
    throw new PhotoInputError("Cropped photo exceeds 8 MB. Try another photo.", 413);
  }
  const photo = (await request.blob()) as unknown as WorkerBlob;
  const signature = new Uint8Array(await photo.slice(0, 3).arrayBuffer());
  if (
    photo.size !== length ||
    signature[0] !== 0xff ||
    signature[1] !== 0xd8 ||
    signature[2] !== 0xff
  ) {
    throw new PhotoInputError("This photo is not a valid JPEG.", 415);
  }
  const images = getImages();
  const info = await images.info(photo.stream()).catch(() => {
    throw new PhotoInputError("Could not read this photo. Try a different one.", 422);
  });
  if (
    info.format !== "image/jpeg" ||
    !("width" in info) ||
    info.width !== crewPhotoSize ||
    info.height !== crewPhotoSize
  ) {
    throw new PhotoInputError(`Crop the photo to ${crewPhotoSize} × ${crewPhotoSize} pixels.`, 422);
  }
  for (const quality of [90, 75]) {
    const output = await images.input(photo.stream()).output({ format: "image/webp", quality });
    const bytes = await output.response().arrayBuffer();
    if (bytes.byteLength > 0 && bytes.byteLength <= maxStoredBytes) return bytes;
  }
  throw new PhotoInputError("The cropped photo exceeds 2 MB. Try a different photo.", 413);
}

export async function readPhoto(key: string, width?: number) {
  const object = await getPhotoBucket().get(key);
  if (!object) return null;
  if (!width) return object.arrayBuffer();
  const resized = await getImages()
    .input(object.body)
    .transform({ width })
    .output({ format: "image/webp", quality: 80 });
  return resized.response().arrayBuffer();
}
