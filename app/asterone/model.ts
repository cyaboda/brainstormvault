import { z } from "zod";
import { social, youtubeVideoId } from "../catalog";
export const modules = [
  "dashboard",
  "releases",
  "latest",
  "visuals",
  "archive",
  "profile",
  "contact",
  "media",
  "integrations",
  "settings",
] as const;
export const editors = [
  "releases",
  "latest",
  "visuals",
  "archive",
  "profile",
  "contact",
  "settings",
] as const;
export const statuses = [
  "Draft",
  "Scheduled",
  "Published",
  "Archived",
] as const;
export const platforms = [
  "Spotify",
  "Apple Music",
  "YouTube Music",
  "YouTube",
  "SoundCloud",
  "Beatport",
  "Amazon Music",
  "Deezer",
  "Tidal",
  "Bandcamp",
  "Smart Link",
  "Pre-save",
];
export const addresses = {
  general: "General inquiries",
  collab: "Collaborations",
  license: "Licensing",
  press: "Press & media",
};
export const kinds = {
  releases: ["Single", "EP", "Album", "Remix"],
  latest: ["Featured release", "Upcoming release", "Announcement"],
  visuals: [
    "Official video",
    "Visualizer",
    "Release animation",
    "Digital art",
    "Audiovisual experiment",
  ],
  archive: [
    "Historical Releases",
    "Unreleased Projects",
    "Visual Identity",
    "Memories",
    "Artistic Evolution",
    "Behind the Music",
  ],
};
export const forms = {
  releases: [
    "artist",
    "collaborators",
    "kind",
    "genre",
    "subgenre",
    "date",
    "year",
    "language",
    "description",
    "credits",
    "copyright",
    "explicit",
    "music",
    "featured",
    "presave",
  ],
  latest: ["kind", "date", "description", "presave"],
  visuals: ["kind", "date", "description", "url"],
  archive: ["kind", "date", "description"],
  profile: [
    "city",
    "country",
    "short",
    "bio",
    "philosophy",
    "influences",
    "career",
    "shortEs",
    "bioEs",
    "philosophyEs",
    "influencesEs",
    "careerEs",
  ],
  contact: [...Object.keys(addresses).flatMap((k) => [k + "On", k]), "manager", "phone", "whatsapp", "email"],
  settings: [
    "seo",
    "keywords",
    "ogTitle",
    "ogDescription",
    "language",
    "timezone",
    ...Object.keys(social),
  ],
};
export const privateKeys = [
  "catalog_number",
  "upc",
  "distribution",
  "distribution_status",
  "notes",
];
const line = z.string().trim().max(300);
const text = z.string().trim().max(16000);
const url = z.url({ protocol: /^https$/ }).max(2048);
const track = z.object({
  title: line.min(1),
  collaborators: line,
  duration: line.regex(/^([0-9]+:)?[0-5]?\d:[0-5]\d$/).or(z.literal("")),
  isrc: line.regex(/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/i).or(z.literal("")),
  composers: line,
  producers: line,
  credits: text,
});
export const schema = z
  .object({
    id: z.uuid().optional(),
    updated_at: z.iso.datetime({ offset: true }).optional(),
    module: z.enum(editors),
    status: z.enum(statuses),
    title: line.min(1),
    slug: z
      .string()
      .max(150)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      .nullable(),
    publish_at: z.iso.datetime({ offset: true }).nullable(),
    sort_order: z.number().int().min(0).max(100000),
    related_id: z.uuid().nullable(),
    fields: z.record(z.string(), z.union([text, z.boolean()])),
    private: z.record(z.enum([...privateKeys, "preferences"]), text),
    tracks: z.array(track).max(200),
    links: z.array(z.object({ label: line.min(1), url })).max(60),
    assets: z
      .array(
        z.object({ slot: z.enum(["image", "gallery", "pdf"]), id: z.uuid() }),
      )
      .max(100),
  })
  .superRefine((d, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    const f = d.fields,
      m = d.module;
    if (m === "releases" ? !d.slug : d.slug !== null)
      fail("Check the release slug.");
    if (d.status === "Scheduled" && !d.publish_at)
      fail("Choose a publication date and time.");
    if (d.id && !d.updated_at) fail("Reload this item.");
    if (m in kinds && !kinds[m as keyof typeof kinds].includes(String(f.kind)))
      fail("Select a category.");
    if (m !== "releases" && d.tracks.length)
      fail("Tracks belong to a release.");
    if (
      m === "releases" &&
      d.status !== "Draft" &&
      d.status !== "Archived" &&
      (!f.date || !d.assets.some((a) => a.slot === "image"))
    )
      fail("Add a release date and cover before publishing.");
    if (
      m === "visuals" &&
      d.status !== "Draft" &&
      (!f.url || (!youtubeVideoId(String(f.url)) && !d.assets.some((a) => a.slot === "image")))
    )
      fail("Add a resource URL and an image for non-YouTube videos.");
    if (
      f.date &&
      !(m === "archive" && /^\d{4}$/.test(String(f.date))) &&
      !z.iso.date().safeParse(f.date).success
    )
      fail("Check the date.");
    if (f.year && !/^\d{4}$/.test(String(f.year))) fail("Check the year.");
    if (d.private.upc && !/^\d{12,14}$/.test(d.private.upc))
      fail("Check UPC / EAN.");
    if (m === "settings") {
      try {
        new Intl.DateTimeFormat("en", {
          timeZone: String(f.timezone),
        }).format();
      } catch {
        fail("Invalid time zone.");
      }
      if (!["en", "es"].includes(String(f.language))) fail("Choose en or es.");
    }
    for (const [k, v] of Object.entries(f)) {
      if (!forms[m].includes(k)) fail("Unknown field.");
      if (
        k.endsWith("On") ||
        ["music", "featured", "presave", "explicit"].includes(k)
      ) {
        if (typeof v !== "boolean") fail("Invalid switch.");
      } else if (typeof v !== "string") fail("Invalid text.");
      if (
        ((k === "url" && v) || Object.hasOwn(social, k)) &&
        !url.safeParse(v).success
      )
        fail("Use an HTTPS URL.");
      if (Object.hasOwn(addresses, k) && v && !z.email().safeParse(v).success)
        fail("Invalid email address.");
      if (k === "email" && v && !z.email().safeParse(v).success)
        fail("Invalid manager email address.");
    }
  });
export type Doc = z.infer<typeof schema>;
export type Asset = {
  id: string;
  name: string;
  bytes: number;
  mime: string;
  created_at: string;
  used: boolean;
};
export type ArtworkAsset = Omit<Asset, "created_at">;
export function releaseSlug(title: string) {
  return title.normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 150)
    .replace(/-$/, "");
}
export type Data = {
  items: Doc[];
  media: Asset[];
  activity: { action: string; label: string; created_at: string }[];
  integration: string;
};
export function blank(module: Doc["module"]): Doc {
  const kind = kinds[module as keyof typeof kinds]?.[0];
  return {
    module,
    status: "Draft",
    title:
      module === "settings" || module === "profile"
        ? "Brainstorm"
        : module === "contact"
          ? "Contact"
          : "",
    slug: module === "releases" ? "" : null,
    sort_order: 0,
    publish_at: null,
    related_id: null,
    fields:
      module === "settings"
        ? { ...social, timezone: "America/Guayaquil", language: "en" }
        : module === "contact"
          ? Object.fromEntries(
              Object.keys(addresses).map((k) => [k + "On", true]),
            )
          : module === "releases"
            ? { artist: "Brainstorm", kind, music: true }
            : kind
              ? { kind }
              : {},
    private: Object.fromEntries(
      [...privateKeys, "preferences"].map((key) => [key, ""]),
    ),
    tracks: [],
    links: [],
    assets: [],
  };
}
export function visible(d: Doc) {
  return (
    d.status === "Published" ||
    (d.status === "Scheduled" &&
      !!d.publish_at &&
      Date.parse(d.publish_at) <= Date.now())
  );
}
