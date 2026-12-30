export const social = {
  Spotify:
    "https://open.spotify.com/intl-es/artist/3Gjn0RM0X3NttIJItEhEMD?si=MNU_VwF_T8O0-dFAo0RbQw",
  Instagram: "https://www.instagram.com/itsmebrainstorm",
  YouTube: "https://www.youtube.com/channel/UC1Z9P8SHv3y462LKX7_5vyg",
  SoundCloud: "https://soundcloud.com/itsmebrainstorm",
  X: "https://x.com/itsmebrainstorm",
};
export const sections = [
  "Music",
  "Latest",
  "Visuals",
  "Archive",
  "About",
  "Contact",
] as const;
export type Section = (typeof sections)[number];
export type LinkItem = { label: string; url: string };
export type ImageAsset = { src: string; alt: string };
export type Release = {
  slug: string;
  title: string;
  type: "Single" | "EP" | "Album" | "Remix";
  date: string;
  artwork?: ImageAsset;
  artist?: string;
  genre?: string;
  subgenre?: string;
  tracks: string[];
  credits?: string;
  description?: string;
  platforms: LinkItem[];
};
export type News = {
  kind: "Featured release" | "Upcoming release" | "Announcement";
  title: string;
  date?: string;
  artwork?: ImageAsset;
  description?: string;
  preSave?: string;
  platforms?: LinkItem[];
};
export type Visual = {
  description?: string;
  date?: string;
  related?: string;
  title: string;
  kind:
    | "Official video"
    | "Visualizer"
    | "Release animation"
    | "Digital art"
    | "Audiovisual experiment";
  thumbnail?: ImageAsset;
  thumbnailFallback?: ImageAsset;
  url: string;
};

export function youtubeVideoId(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return;
    let id: string | undefined;
    if (url.hostname === "youtu.be") id = url.pathname.split("/")[1];
    else if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(url.hostname)) {
      id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
    }
    return id && /^[\w-]{11}$/.test(id) ? id : undefined;
  } catch {
    return undefined;
  }
}

export function youtubeThumbnail(value: string): ImageAsset | undefined {
  const id = youtubeVideoId(value);
  return id
    ? { src: `https://img.youtube.com/vi/${id}/maxresdefault.jpg`, alt: "YouTube video thumbnail" }
    : undefined;
}
export type EventEntry = {
  order?: number;
  links?: LinkItem[];
  gallery?: ImageAsset[];
  document?: string;
  date: string;
  kind:
    | "Release"
    | "Project"
    | "Demo"
    | "Unreleased"
    | "Visual identity"
    | "Photography"
    | "Song story"
    | "Era";
  title: string;
  story?: string;
  photo?: ImageAsset;
  link?: LinkItem;
};
export type Profile = {
  name?: string;
  short?: string;
  gallery?: ImageAsset[];
  portrait?: ImageAsset;
  biography?: string;
  origin?: string;
  philosophy?: string;
  influences?: string;
  career?: string;
  pressKit?: string;
};
export const inquiries = [
  "General inquiries",
  "Collaborations",
  "Licensing",
  "Press & media",
] as const;
export type Catalog = {
  social: typeof social;
  disabled: string[];
  meta?: Record<string, string>;
  releases: Release[];
  news: News[];
  visuals: Visual[];
  history: EventEntry[];
  profile: Profile;
  emails: Partial<Record<(typeof inquiries)[number], string>>;
  contact: {
    manager?: string;
    phone?: string;
    whatsapp?: string;
    email?: string;
  };
};
export const catalog: Catalog = {
  social,
  disabled: [],
  releases: [],
  news: [],
  visuals: [],
  history: [],
  profile: {},
  emails: {},
  contact: {},
};

export function resolveRoute(path: string, catalogData: Catalog = catalog) {
  const section = sections.find((s) => "/" + s.toLowerCase() === path);
  if (section) return { section, release: undefined };
  const release = catalogData.releases.find((r) => "/music/" + r.slug === path);
  if (release) return { section: "Music" as const, release };
}
