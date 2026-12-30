import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { anonymous, authorized } from "./supabase";
import { z } from "zod";
export const bucket = "brainstorm-library";
type DB = NonNullable<Awaited<ReturnType<typeof authorized>>>;
const maxBytes = 10 * 1024 * 1024;
const maxPixels = 40_000_000;

async function normalizeImage(file: File) {
  const mime = file.type;
  if (
    !(
      (mime === "image/jpeg" && /\.jpe?g$/i.test(file.name)) ||
      (mime === "image/png" && /\.png$/i.test(file.name)) ||
      (mime === "image/webp" && /\.webp$/i.test(file.name))
    )
  )
    throw Error("Invalid image type.");

  const { env } = await getCloudflareContext({ async: true });
  const images = env.CMS_IMAGES;
  if (!images) throw Error("Image processing unavailable.");

  const info = await images.info(file.stream());
  if (info.format !== mime) throw Error("Invalid image type.");
  if (
    !("width" in info) ||
    !Number.isSafeInteger(info.width) ||
    !Number.isSafeInteger(info.height) ||
    info.width <= 0 ||
    info.height <= 0 ||
    info.width * info.height > maxPixels
  )
    throw Error("Image exceeds 40 megapixels or has invalid dimensions.");

  // Cloudflare applies embedded orientation when re-encoding the image.
  const output = await images.input(file.stream()).output({ format: mime, anim: false, quality: 80 });
  const response = output.response();
  if (!response.ok || response.headers.get("Content-Type") !== mime || !response.body)
    throw Error("Invalid image output.");

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw Error("File exceeds 10 MB.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) throw Error("Invalid image output.");
  return Buffer.concat(chunks, size);
}

export async function upload(db: DB, file: File) {
  if (!file?.size || file.size > maxBytes || file.name.length > 230)
    throw Error("Choose a file up to 10 MB.");
  let data: Buffer;
  const mime = file.type;
  if (mime === "application/pdf") {
    data = Buffer.from(await file.arrayBuffer());
    if (
      !/\.pdf$/i.test(file.name) ||
      data.subarray(0, 5).toString() !== "%PDF-" ||
      !data.subarray(-1024).includes("%%EOF")
    )
      throw Error("Invalid PDF.");
  } else {
    data = await normalizeImage(file);
  }
  const id = crypto.randomUUID();
  const storage = db.storage.from(bucket);
  const result = await storage.upload(id, data, {
    contentType: mime,
    cacheControl: "0",
  });
  if (result.error) throw Error("Storage rejected the upload.");
  const { error } = await db
    .from("media_assets")
    .insert({ id, name: file.name, path: id, mime, bytes: data.length });
  if (error) {
    await storage.remove([id]);
    throw Error("Could not register the asset.");
  }
  return { id, name: file.name, mime, bytes: data.length, used: false };
}
export async function serve(id: string, preview: boolean) {
  const unavailable = () =>
    new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  if (!z.uuid().safeParse(id).success) return unavailable();
  const db = preview ? await authorized() : anonymous();
  if (!db) return unavailable();
  const store = db.storage.from(bucket);
  let file: Blob;
  if (preview) {
    const { data, error } = await store.createSignedUrl(id, 60);
    if (error) return unavailable();
    const res = await fetch(data.signedUrl, { cache: "no-store" });
    if (!res.ok) return unavailable();
    file = await res.blob();
  } else {
    const { data, error } = await store.download(id);
    if (error) return unavailable();
    file = data;
  }
  const mime = file.type.split(";")[0];
  if (
    !["image/webp", "image/png", "image/jpeg", "application/pdf"].includes(mime)
  )
    return unavailable();
  return new Response(file, {
    headers: {
      "Content-Type": mime,
      "Content-Disposition":
        mime === "application/pdf"
          ? 'attachment; filename="document.pdf"'
          : "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
