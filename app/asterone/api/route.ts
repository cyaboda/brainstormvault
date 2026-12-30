import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorized, session, configured } from "../../../lib/supabase";
import { bucket, upload } from "../../../lib/media";
import { schema } from "../model";
import { createHash } from "node:crypto";

const attempts = new Map<string, { count: number; until: number }>();
function blocked(identifier: string, limit: number) {
  const now = Date.now();
  for (const [key, v] of attempts) if (v.until <= now) attempts.delete(key);
  if (attempts.size > 5000) return true;
  const key = createHash("sha256").update(identifier).digest("hex");
  const value = attempts.get(key) ?? { count: 0, until: now + 600000 };
  attempts.set(key, value);
  return ++value.count > limit;
}
const fail = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });
const success = (id?: string) => NextResponse.json({ ok: true, id });
export async function POST(req: NextRequest) {
  if (
    req.headers.get("x-cms") !== "1" ||
    (req.headers.get("sec-fetch-site") &&
      !["same-origin", "none"].includes(req.headers.get("sec-fetch-site")!))
  )
    return fail("Forbidden", 403);
  if (!configured) return fail("Database connection required.", 503);
  const action = req.nextUrl.searchParams.get("action");
  const length = Number(req.headers.get("content-length"));
  if (!length || length > (action === "upload" || action === "artwork" ? 10600000 : 512000))
    return fail("Check request size.", 413);
  try {
    if (action === "login") {
      const credentials = z
        .object({
          email: z.email().max(254),
          password: z.string().min(1).max(512),
        })
        .parse(await req.json());
      if (blocked("global", 80) || blocked(credentials.email.toLowerCase(), 8))
        return fail("Try again in 10 minutes.", 429);
      const db = await session();
      const { error } = await db.auth.signInWithPassword(credentials);
      if (error) return fail("Access denied.", 401);
      const admin = await db.rpc("cms_admin");
      if (admin.data !== true) {
        await db.auth.signOut({ scope: "local" });
        return fail("Access denied.", 403);
      }
      return success();
    }
    if (action === "logout") {
      const db = await session();
      const result = await db.auth.signOut({ scope: "local" });
      return result.error ? fail("Sign out failed.", 503) : success();
    }
    const db = await authorized();
    if (!db) return fail("Sign in with an authorized account.", 403);
    if (action === "upload" || action === "artwork") {
      try {
        const file = (await req.formData()).get("file");
        if (!(file instanceof File)) return fail("Choose a file to upload.");
        if (action === "artwork" && !["image/jpeg", "image/png", "image/webp"].includes(file.type))
          return fail("Artwork must be JPEG, PNG or WebP.");
        return NextResponse.json({ ok: true, asset: await upload(db, file) });
      } catch {
        return fail(
          "Upload rejected. Check file type, size and Storage configuration.",
        );
      }
    }
    const body = await req.json();
    if (action === "save") {
      const doc = schema.parse(body);
      if (doc.module === "releases") {
        doc.fields.year = typeof doc.fields.date === "string" ? doc.fields.date.slice(0, 4) : "";
      }
      if (doc.related_id) {
        const { data } = await db
          .from("content_items")
          .select("id")
          .eq("id", doc.related_id)
          .eq("module", "releases")
          .maybeSingle();
        if (!data) return fail("Select a valid release.");
      }
      if (doc.assets.length) {
        const { data } = await db
          .from("media_assets")
          .select("id,mime")
          .in(
            "id",
            doc.assets.map((a) => a.id),
          );
        if (
          doc.assets.some(
            (a) =>
              !data?.some(
                (f) =>
                  a.id === f.id &&
                  (a.slot === "pdf") === (f.mime === "application/pdf"),
              ),
          )
        )
          return fail("Check selected media.");
      }
      const { data, error } = await db.rpc("save_content", { doc });
      if (error)
        return fail(
          error.code === "23505"
            ? doc.module === "releases" ? "This release slug is already in use." : "This item already exists."
            : "Save failed. Reload and check references.",
          409,
        );
      return success(data);
    }
    const id = z.uuid().parse(body.id);
    if (action === "delete" || action === "remove") {
      const media = action === "remove";
      let query = db
        .from(media ? "media_assets" : "content_items")
        .delete()
        .eq("id", id);
      if (!media)
        query = query.eq(
          "updated_at",
          z.iso.datetime({ offset: true }).parse(body.updated_at),
        );
      const result = await query.select("id").single();
      if (result.error)
        return fail(
          "Item is in use or has changed. Reload before deleting.",
          409,
        );
      if (media && (await db.storage.from(bucket).remove([id])).error)
        return fail("Metadata removed. Check the private Storage object.", 502);
      return success();
    }
    return fail("Unknown operation.");
  } catch (e) {
    return fail(
      e instanceof z.ZodError
        ? e.issues.map((i) => i.path.join(".") + " " + i.message).join(" · ")
        : "Operation failed. Check the connection.",
    );
  }
}
