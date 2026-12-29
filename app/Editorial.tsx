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
} from "./catalog";

function Art({ image }: { image?: ImageAsset }) {
  return image ? <img src={image.src} alt={image.alt} /> : null;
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
    b.date.localeCompare(a.date),
  );
  const filtered = list.filter(
    (r) => r.date.startsWith(year) && (!type || type === r.type),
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
          values={list.map((r) => r.date.slice(0, 4))}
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
      <div className="covers">
        {filtered.map((r) => (
          <Link key={r.slug} href={"/music/" + r.slug}>
            <Art image={r.artwork} />
            <h2>{r.title}</h2>
            <small>
              {r.type} · {r.date}
            </small>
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
  return (
    <>
      <Link href="/music">← Discography</Link>
      <Art image={r.artwork} />
      <small>
        {r.type} · {r.date}
      </small>
      <p>{r.description}</p>
      <ol>
        {r.tracks.map((track, i) => (
          <li key={i}>{track}</li>
        ))}
      </ol>
      {r.credits && <p>Credits · {r.credits}</p>}
      <Platforms items={r.platforms} />
    </>
  );
}
function Latest() {
  const catalog = useCatalog();
  return catalog.news.length ? (
    catalog.news.map((n, i) => (
      <article key={i}>
        <small>
          {n.kind} {n.date}
        </small>
        <h2>{n.title}</h2>
        <Art image={n.artwork} />
        <p>{n.description}</p>
        {n.preSave && <External label="Pre-save" url={n.preSave} />}
        <Platforms items={n.platforms} />
      </article>
    ))
  ) : (
    <Empty text="No announcements yet." links={["Instagram", "X"]} />
  );
}
function Visuals() {
  const catalog = useCatalog();
  return catalog.visuals.length ? (
    <div className="films">
      {catalog.visuals.map((v) => (
        <div key={v.url}>
          <a href={v.url} target="_blank" rel="noopener noreferrer">
            <Art image={v.thumbnail} />
            <small>{v.kind}</small>
            <h2>
              {v.title} <Arrow />
            </h2>
          </a>
          <p>{v.date}</p>
          <p>{v.description}</p>
          {v.related && (
            <Link href={"/music/" + v.related}>Related release</Link>
          )}
        </div>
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
  return (
    <>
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
      {!Object.keys(catalog.emails).length && (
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
      <Link className="return" href="/" scroll={false}>
        ← Home
      </Link>
      <h1 tabIndex={-1}>{release?.title ?? section}</h1>
      {release ? <Detail record={release} /> : <View />}
    </>
  );
}
