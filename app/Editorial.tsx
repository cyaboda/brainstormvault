import { useCatalog } from "./PublicData";
import Link from "next/link";
import { useState } from "react";
import {
  social,
  inquiries,
  resolveRoute,
  type ImageAsset,
  type LinkItem,
  type Release,
  youtubeVideoId,
} from "./catalog";

function Art({ image }: { image?: ImageAsset }) {
  return image ? <img src={image.src} alt={image.alt} /> : null;
}
function ReleaseArt({ image, eager }: { image?: ImageAsset; eager?: boolean }) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  return (
    <div className="music-art">
      {status !== "ready" && (
        <span className="music-art-fallback" role="img" aria-label={image && status === "loading" ? "Loading artwork" : "Artwork unavailable"} />
      )}
      {image && status !== "failed" && (
        <img src={image.src} alt={image.alt} loading={eager ? "eager" : "lazy"} data-ready={status === "ready"}
          onLoad={() => setStatus("ready")} onError={() => setStatus("failed")} />
      )}
    </div>
  );
}
function Arrow() {
  return (
    <svg
      aria-hidden="true"
      width="12"
      height="12"
      viewBox="0 0 12 12"
      className="inline-block align-baseline"
      fill="none"
      stroke="currentColor"
    >
      <path d="M2 10 10 2M2 2H10V10" />
    </svg>
  );
}
function External({ label, url }: LinkItem) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {label} <Arrow />
    </a>
  );
}
function Platforms({ items = [] }: { items?: LinkItem[] }) {
  return (
    <div className="outlets">
      {items.map((item) => (
        <External key={item.url} {...item} />
      ))}
    </div>
  );
}
function Filter({
  name,
  values,
  value,
  change,
}: {
  name: string;
  values: string[];
  value: string;
  change: (v: string) => void;
}) {
  return (
    <select
      aria-label={name}
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      <option value="">All {name}</option>
      {Array.from(new Set(values)).map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  );
}
function Music() {
  const catalog = useCatalog();
  const [year, setYear] = useState("");
  const [type, setType] = useState("");
  const list = [...catalog.releases].sort((a, b) =>
    (b.date ?? "").localeCompare(a.date ?? ""),
  );
  const filtered = list.filter(
    (r) => (r.date ?? "").startsWith(year) && (!type || type === r.type),
  );
  if (!list.length)
    return (
      <Empty text="No releases listed yet." links={["Spotify", "SoundCloud"]} />
    );
  return (
    <>
      <div className="filters">
        <Filter
          name="years"
          values={list.map((r) => r.date?.slice(0, 4)).filter(Boolean)}
          value={year}
          change={setYear}
        />
        <Filter
          name="types"
          values={list.map((r) => r.type)}
          value={type}
          change={setType}
        />
      </div>
      <div className="release-list">
        {filtered.map((r) => (
          <Link className="release-row" key={r.slug} href={"/music/" + r.slug} scroll={false}>
            <div className="release-row-art" aria-hidden="true">
              <ReleaseArt key={r.artwork?.src} image={r.artwork} />
            </div>
            <div className="release-row-name">
              <h2>{r.title}</h2>
              <p>{r.artist || "Brainstorm"}</p>
            </div>
            <div className="release-row-meta">
              <span>{r.type}</span>
              {r.date && <time dateTime={r.date}>{r.date.slice(0, 4)}</time>}
            </div>
            <svg className="release-row-arrow" width="16" height="16" viewBox="0 0 16 16"
              fill="none" stroke="currentColor" aria-hidden="true">
              <path d="M3 8h10m-4-4 4 4-4 4" />
            </svg>
          </Link>
        ))}
      </div>
      {!filtered.length && (
        <p role="status">No releases match these filters.</p>
      )}
    </>
  );
}
function Detail({ record: r }: { record: Release }) {
  const releaseDate = new Date(r.date + "T00:00:00Z");
  const date = Number.isFinite(releaseDate.getTime()) && new Intl.DateTimeFormat("en", {
    dateStyle: "long", timeZone: "UTC",
  }).format(releaseDate);
  return (
    <div className="music-detail">
      <div className="music-release">
        <ReleaseArt key={r.artwork?.src} image={r.artwork} eager />
        <div className="music-release-info">
          <p className="music-artist">{r.artist || "Brainstorm"}</p>
          <p className="music-meta">{r.type}{date && <> · <time dateTime={r.date}>{date}</time></>}</p>
          {(r.genre || r.subgenre) && <p className="music-meta">{[r.genre, r.subgenre].filter(Boolean).join(" / ")}</p>}
          {r.description && <p className="music-copy">{r.description}</p>}
          {r.platforms.length > 0 && <Platforms items={r.platforms} />}
        </div>
      </div>
      {r.tracks.length > 0 && <section className="music-detail-section">
        <h2>Tracklist</h2>
        <ol>{r.tracks.map((track, i) => <li key={i}>{track}</li>)}</ol>
      </section>}
      {r.credits && <section className="music-detail-section">
        <h2>Credits</h2>
        <p className="music-copy">{r.credits}</p>
      </section>}
    </div>
  );
}
function Latest() {
  const catalog = useCatalog();
  return catalog.news.length ? (
    catalog.news.map((n, i) => (
      <article className={`latest-entry${n.artwork ? "" : " without-artwork"}`} key={i}>
        <Art image={n.artwork} />
        <div className="latest-copy">
          <small>
            {n.kind} {n.date}
          </small>
          <h2>{n.title}</h2>
          <p>{n.description}</p>
          {n.preSave && <External label="Pre-save" url={n.preSave} />}
          <Platforms items={n.platforms} />
        </div>
      </article>
    ))
  ) : (
    <Empty text="No announcements yet." links={["Instagram", "X"]} />
  );
}
function VisualArt({
  image,
  fallback,
  url,
}: {
  image?: ImageAsset;
  fallback?: ImageAsset;
  url: string;
}) {
  const id = youtubeVideoId(url);
  const [source, setSource] = useState(image?.src);
  return source ? (
    <img
      src={source}
      alt={image?.alt || "YouTube video thumbnail"}
      onError={() =>
        setSource((current) =>
          id && current?.includes("maxresdefault")
            ? `https://img.youtube.com/vi/${id}/hqdefault.jpg`
            : current?.includes("hqdefault") && fallback?.src
              ? fallback.src
              : undefined,
        )
      }
    />
  ) : null;
}
function Visuals() {
  const catalog = useCatalog();
  return catalog.visuals.length ? (
    <div className="films">
      {catalog.visuals.map((v) => (
        <article className="film-row" key={v.url}>
          <a className="film-thumbnail" href={v.url} target="_blank" rel="noopener noreferrer" aria-label={`Play ${v.title}`}>
            <VisualArt key={v.url} image={v.thumbnail} fallback={v.thumbnailFallback} url={v.url} />
            <span className="film-play" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor">
                <path d="M6 3.8v10.4L14 9 6 3.8Z" />
              </svg>
            </span>
          </a>
          <div className="film-info">
            <small>{v.kind}</small>
            <h2>
              <a href={v.url} target="_blank" rel="noopener noreferrer">
                {v.title} <Arrow />
              </a>
            </h2>
            {v.date && <p className="film-date">{v.date}</p>}
            {v.description && <p>{v.description}</p>}
            {v.related && (
              <Link className="film-related" href={"/music/" + v.related}>Related release</Link>
            )}
          </div>
        </article>
      ))}
    </div>
  ) : (
    <Empty text="No visual works listed yet." links={["YouTube"]} />
  );
}
function Archive() {
  const catalog = useCatalog();
  return catalog.history.length ? (
    [...catalog.history]
      .sort(
        (a, b) =>
          (a.order || 0) - (b.order || 0) || b.date.localeCompare(a.date),
      )
      .map((e, i) => (
        <article className="entry" key={i}>
          <time>{e.date}</time>
          <div>
            <small>{e.kind}</small>
            <h2>{e.title}</h2>
            <Art image={e.photo} />
            <p>{e.story}</p>
            {e.gallery?.map((i) => (
              <Art key={i.src} image={i} />
            ))}
            <Platforms items={e.links} />
            {e.document && <a href={e.document}>Download PDF</a>}
            {e.link && <External {...e.link} />}
          </div>
        </article>
      ))
  ) : (
    <p>No archive entries yet.</p>
  );
}
function About() {
  const catalog = useCatalog();
  const p = catalog.profile;
  return (
    <>
      <h2>{p.name || "Brainstorm"}</h2>
      <p>{p.short || "Independent electronic artist"}</p>
      <Art image={p.portrait} />
      {(
        ["biography", "origin", "philosophy", "influences", "career"] as const
      ).map(
        (key) =>
          p[key] && (
            <article key={key}>
              <small>{key}</small>
              <p>{p[key]}</p>
            </article>
          ),
      )}
      {p.gallery?.map((i) => (
        <Art key={i.src} image={i} />
      ))}
      {p.pressKit && (
        <a download href={p.pressKit}>
          Download electronic press kit ↓
        </a>
      )}
    </>
  );
}
function Contact() {
  const catalog = useCatalog();
  const contact = catalog.contact;
  const phone = contact.phone?.replace(/[^\d+]/g, "");
  const whatsapp = contact.whatsapp?.replace(/\D/g, "");
  return (
    <>
      {(contact.manager || phone || whatsapp || contact.email) && (
        <div className="manager-contact">
          {contact.manager && <h2>{contact.manager}</h2>}
          {phone && <a href={`tel:${phone}`}>{contact.phone}</a>}
          {whatsapp && (
            <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          )}
          {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
        </div>
      )}
      {inquiries
        .filter((name) => !catalog.disabled.includes(name))
        .map((name) => (
          <div className="inquiry" key={name}>
            {name}
            {catalog.emails[name] && (
              <a href={"mailto:" + catalog.emails[name]}>
                {catalog.emails[name]}
              </a>
            )}
          </div>
        ))}
      {!Object.keys(catalog.emails).length && !contact.manager && !phone && !whatsapp && !contact.email && (
        <p>Contact addresses are not yet available.</p>
      )}
    </>
  );
}

function Empty({
  text,
  links,
}: {
  text: string;
  links: (keyof typeof social)[];
}) {
  const profiles = useCatalog().social;
  return (
    <>
      <p>{text}</p>
      <Platforms
        items={links.map((label) => ({ label, url: profiles[label] }))}
      />
    </>
  );
}
const views = { Music, Latest, Visuals, Archive, About, Contact };
export default function Editorial({ path }: { path: string }) {
  const route = resolveRoute(path, useCatalog());
  if (!route) return null;
  const { section, release } = route;
  const View = views[section];
  return (
    <>
      <Link className={release ? "return music-back" : "return"} href={release ? "/music" : "/"} scroll={false}>
        {release ? "← Discography" : "← Home"}
      </Link>
      <h1 tabIndex={-1}>{release?.title ?? section}</h1>
      {release ? <Detail record={release} /> : <View />}
    </>
  );
}
