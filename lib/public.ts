import "server-only";
import { cache } from "react";
import { anonymous, configured } from "./supabase";
import {
  catalog,
  social,
  inquiries,
  type Catalog,
  type LinkItem,
  type ImageAsset,
  type Release,
  type News,
  type Visual,
  type EventEntry,
  youtubeThumbnail,
} from "../app/catalog";
type Row = {
  order: number;
  id: string;
  module: string;
  title: string;
  slug: string;
  related_id: string;
  tracks: string[];
  links: LinkItem[];
  fields: Record<string, string>;
  assets: { slot: string; id: string }[];
};
const src = (id: string) => "/assets/" + id;
const image = (r?: Row): ImageAsset | undefined => {
  const asset = r?.assets.find((a) => a.slot === "image");
  if (asset) return { src: src(asset.id), alt: r.title };
};
function gallery(r: Row) {
  return r.assets
    .filter((a) => a.slot === "gallery")
    .map((a) => ({ src: src(a.id), alt: r.title }));
}
function pdf(r: Row) {
  const doc = r.assets.find((a) => a.slot === "pdf");
  return doc ? src(doc.id) : undefined;
}
function publicLink(url: string) {
  return /^https:\/\//i.test(url);
}
export const currentCatalog = cache(async (): Promise<Catalog> => {
  if (!configured) return catalog;
  const { data, error } = await anonymous().rpc("read_catalog");
  if (error) {
    console.error("Catalog unavailable", error.code);
    return catalog;
  }
  const rows: Row[] = data;
  const items = (module: string) => rows.filter((r) => r.module === module);
  const site = items("settings")[0];
  const f = site?.fields ?? {};
  const c: Catalog = {
    ...catalog,
    emails: {},
    disabled: [],
    news: [],
    social: { ...social },
    meta: {
      title: site?.title,
      description: f.seo,
      keywords: f.keywords,
      og: f.ogTitle,
      summary: f.ogDescription,
      image: image(site)?.src,
      language: f.language || "en",
    },
  };
  for (const k of Object.keys(social)) if (publicLink(f[k])) c.social[k] = f[k];
  for (const r of rows) r.links = r.links.filter((l) => publicLink(l.url));
  const all = items("releases");
  c.releases = all
    .filter((r) => r.fields.music)
    .map((r) => ({
      title: r.title,
      slug: r.slug,
      type: r.fields.kind as Release["type"],
      date: r.fields.date,
      artwork: image(r),
      artist: r.fields.artist,
      genre: r.fields.genre,
      subgenre: r.fields.subgenre,
      description: r.fields.description,
      credits: r.fields.credits,
      tracks: r.tracks,
      platforms: r.links,
    }));
  const featured = new Set<string>();
  for (const n of items("latest")) {
    const r = all.find((r) => r.id === n.related_id);
    if (r) featured.add(r.id);
    c.news.push({
      title: n.title,
      kind: n.fields.kind as News["kind"],
      artwork: image(n) ?? image(r),
      date: n.fields.date || r?.fields.date,
      description: n.fields.description || r?.fields.description,
      platforms: [...n.links, ...(r?.links ?? [])],
    });
  }
  for (const r of all.filter((r) => r.fields.featured && !featured.has(r.id)))
    c.news.push({
      title: r.title,
      kind: "Featured release",
      artwork: image(r),
      date: r.fields.date,
      description: r.fields.description,
      platforms: r.links,
    });
  c.visuals = items("visuals")
    .filter((r) => publicLink(r.fields.url))
    .map((r) => ({
      title: r.title,
      kind: r.fields.kind as Visual["kind"],
      url: r.fields.url,
      thumbnail: youtubeThumbnail(r.fields.url) ?? image(r),
      thumbnailFallback: youtubeThumbnail(r.fields.url) ? image(r) : undefined,
      description: r.fields.description,
      date: r.fields.date,
      related: c.releases.find((x) =>
        all.some((t) => t.id === r.related_id && t.slug === x.slug),
      )?.slug,
    }));
  c.history = items("archive").map((r) => ({
    title: r.title,
    kind: r.fields.kind as EventEntry["kind"],
    story: r.fields.description,
    date: r.fields.date || "",
    photo: image(r),
    gallery: gallery(r),
    links: r.links,
    document: pdf(r),
    order: Number(r.order ?? 0),
  }));
  const p = items("profile")[0];
  if (p) {
    const local = (k: string) =>
      (f.language === "es" && p.fields[k + "Es"]) ||
      p.fields[k] ||
      p.fields[k + "Es"];
    c.profile = {
      name: p.title,
      portrait: image(p),
      gallery: gallery(p),
      pressKit: pdf(p),
      origin: [p.fields.city, p.fields.country].filter(Boolean).join(", "),
      short: local("short"),
      biography: local("bio"),
      philosophy: local("philosophy"),
      influences: local("influences"),
      career: local("career"),
    };
  }
  const contact = items("contact")[0]?.fields;
  if (contact)
    ["general", "collab", "license", "press"].forEach((k, i) => {
      if (!contact[k + "On"]) c.disabled.push(inquiries[i]);
      else if (contact[k]) c.emails[inquiries[i]] = contact[k];
    });
  if (contact) {
    c.contact = {
      manager: contact.manager,
      phone: contact.phone,
      whatsapp: contact.whatsapp,
      email: contact.email,
    };
  }
  return c;
});
