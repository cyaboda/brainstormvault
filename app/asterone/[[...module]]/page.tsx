import { redirect, notFound } from "next/navigation";
import { authorized, configured } from "../../../lib/supabase";
import { modules, type Data, type Doc } from "../model";
import Panel from "../Panel";
export const dynamic = "force-dynamic";
export default async function Admin({
  params,
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
  params: Promise<{ module?: string[] }>;
}) {
  const path = (await params).module ?? [];
  const name = path[0];
  if (
    path.length > 1 ||
    (name && name !== "login" && !modules.some((k) => k === name))
  )
    notFound();
  const db = await authorized();
  if (!db) {
    if (name !== "login") redirect("/asterone/login");
    return <Panel page="login" configured={configured} />;
  }
  if (!name || name === "login") redirect("/asterone/dashboard");
  const { data: { user } } = await db.auth.getUser();
  const [items, assets, activity, integration] = await Promise.all([
    db
      .from("content_items")
      .select(
        "*,release_private_details(*),tracks(*,track_codes(isrc)),content_links(*),content_assets(*)",
      )
      .order("updated_at", { ascending: false }),
    db
      .from("media_assets")
      .select("id,name,mime,bytes,created_at,content_assets(item_id)")
      .order("created_at", { ascending: false }),
    db
      .from("audit_logs")
      .select("action,label,created_at")
      .order("created_at", { ascending: false })
      .limit(15),
    db.from("integrations").select("status").eq("name", "Symphonic").single(),
  ]);
  if (items.error || assets.error || activity.error || integration.error)
    throw Error("Check migrations and permissions.");
  const data: Data = {
    items: items.data.map((row) => {
      const {
        release_private_details: details,
        tracks,
        content_links,
        content_assets,
        ...base
      } = row;
      const order = (a: { position: number }, b: { position: number }) =>
        a.position - b.position;
      const priv = Object.fromEntries(
        Object.entries(details || {}).filter(
          ([k, v]) => k !== "item_id" && v != null,
        ),
      );
      return {
        ...base,
        private: priv,
        tracks: tracks
          .sort(order)
          .map(
            (t: Doc["tracks"][number] & { track_codes: { isrc: string } }) => ({
              ...t,
              isrc: t.track_codes?.isrc ?? "",
            }),
          ),
        links: content_links
          .sort(order)
          .map(({ label, url }: { label: string; url: string }) => ({
            label,
            url,
          })),
        assets: content_assets
          .sort(order)
          .map(({ asset_id, slot }: { asset_id: string; slot: string }) => ({
            id: asset_id,
            slot,
          })),
      };
    }),
    media: assets.data.map(({ content_assets, ...a }) => ({
      ...a,
      used: content_assets.length > 0,
    })),
    activity: activity.data,
    integration: integration.data.status,
  };
  const quick = (await searchParams).edit === "1";
  return <Panel quick={quick} key={name} page={name} data={data} userEmail={user?.email} configured />;
}
