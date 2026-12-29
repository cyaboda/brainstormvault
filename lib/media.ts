import "server-only";
import sharp from "sharp";
import { anonymous, authorized } from "./supabase";
import { z } from "zod";
export const bucket = "brainstorm-library";
type DB = NonNullable<Awaited<ReturnType<typeof authorized>>>;
export async function upload(db: DB, file: File) {
  if (!file?.size || file.size > 10485760 || file.name.length > 230)
    throw Error("Choose a file up to 10 MB.");
  let data = Buffer.from(await file.arrayBuffer());
  const mime = file.type;
  if (mime === "application/pdf") {
    if (
      !/\.pdf$/i.test(file.name) ||
      data.subarray(0, 5).toString() !== "%PDF-" ||
      !data.subarray(-1024).includes("%%EOF")
    )
      throw Error("Invalid PDF.");
  } else {
    const image = sharp(data, { limitInputPixels: 40000000, failOn: "error" });
    const { format } = await image.metadata();
    if (
      !["jpeg", "png", "webp"].includes(format) ||
      mime !== "image/" + format ||
      !(
        format === "jpeg" ? /\.jpe?g$/i : new RegExp("\\." + format + "$", "i")
      ).test(file.name)
    )
      throw Error("Invalid image type.");
    data = Buffer.from(await image.rotate().toBuffer());
  }
  if (data.length > 10485760) throw Error("File exceeds 10 MB.");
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
