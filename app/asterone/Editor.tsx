import { useEffect, useState } from "react";
import Artwork from "./Artwork";
import {
  statuses,
  forms,
  kinds,
  platforms,
  addresses,
  privateKeys,
  releaseSlug,
  schema,
  type ArtworkAsset,
  type Data,
  type Doc,
} from "./model";
import { youtubeThumbnail } from "../catalog";
const names: Record<string, string> = {
  ...addresses,
  artist: "Main artist",
  music: "Show in Music",
  featured: "Feature in Latest",
  presave: "Enable pre-save",
  upc: "UPC / EAN",
  url: "Resource URL",
  short: "Short biography",
  bio: "Full biography",
  seo: "SEO description",
  ogDescription: "Open Graph description",
  ogTitle: "Open Graph title",
  timezone: "Time zone",
  manager: "Manager name",
  phone: "Phone number",
  whatsapp: "WhatsApp number",
  email: "Manager email",
  notes: "Internal notes",
  preferences: "Administrative preferences",
  distribution_status: "Distribution status",
  catalog_number: "Catalog number",
  isrc: "ISRC",
};
const emptyTrack = {
  title: "",
  collaborators: "",
  duration: "",
  isrc: "",
  composers: "",
  producers: "",
  credits: "",
};
const labels = (k: string) =>
  names[k] || k.replace(/Es$/, " · ES").replace(/_/g, " ");
const tabs = ["Overview", "Artwork", "Tracklist", "Platforms", "Distribution", "Publishing"];
const publishingFields = ["music", "featured", "presave"];
function isoLocal(utc: string, zone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: zone,
    hourCycle: "h23",
  })
    .format(new Date(utc))
    .replace(" ", "T");
}
function toUtc(local: string, zone: string) {
  if (!local) return null;
  const time = Date.parse(local + "Z");
  let result = time;
  for (let i = 0; i < 3; i++)
    result +=
      time - Date.parse(isoLocal(new Date(result).toISOString(), zone) + "Z");
  return new Date(result).toISOString();
}
export default function Editor({
  initial,
  data,
  zone,
  busy,
  save,
}: {
  initial: Doc;
  data: Data;
  zone: string;
  busy: boolean;
  save: (d: Doc) => void;
}) {
  const [d, set] = useState(initial);
  const [preview, show] = useState(false);
  const [activeTab, setActiveTab] = useState("Overview");
  const [manualSlug, setManualSlug] = useState(!!initial.id);
  const [uploading, setUploading] = useState(false);
  const [localMedia, setLocalMedia] = useState<ArtworkAsset[]>([]);
  const [formError, setFormError] = useState("");
  const patch = (change: Partial<Doc>) => set((current) => ({ ...current, ...change }));
  const m = d.module;
  const release = m === "releases";
  const dirty = JSON.stringify(d) !== JSON.stringify(initial);
  const duplicate = release && !!d.slug && data.items.some((item) => item.id !== d.id && item.slug === d.slug);
  const year = String(d.fields.date ?? "").slice(0, 4);
  const tab = (label: string) => ({
    id: "editor-" + label,
    hidden: release && activeTab !== label,
    ...(release && { "aria-labelledby": "tab-" + label, role: "tabpanel" }),
  });
  function chooseArtwork(id?: string) {
    set((current) => ({
      ...current,
      assets: [
        ...current.assets.filter((asset) => asset.slot !== "image"),
        ...(id ? [{ id, slot: "image" as const }] : []),
      ],
    }));
  }
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const selected = data.items.find((i) => i.id === d.related_id);
  const youtubePreview = m === "visuals"
    ? youtubeThumbnail(String(d.fields.url ?? ""))
    : undefined;
  const cover =
    d.assets.find((a) => a.slot === "image") ??
    selected?.assets.find((a) => a.slot === "image");
  function field(k: string, priv = false) {
    const values = priv ? d.private : d.fields;
    const v = values[k];
    const change = (val: string | boolean) =>
      patch({ [priv ? "private" : "fields"]: { ...values, [k]: val } });
    const options =
      k === "kind"
        ? kinds[m as keyof typeof kinds]
        : k === "language" && m === "settings"
          ? ["en", "es"]
          : null;
    if (
      k.endsWith("On") ||
      ["music", "featured", "presave", "explicit"].includes(k)
    )
      return (
        <label key={k} className="switch">
          <input
            type="checkbox"
            checked={!!v}
            onChange={(e) => change(e.target.checked)}
          />
          {k.endsWith("On") ? "Enable " + labels(k.slice(0, -2)) : labels(k)}
        </label>
      );
    const props = {
      value: String(v ?? ""),
      onChange: (
        e: React.ChangeEvent<
          HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        >,
      ) => change(e.target.value),
    };
    return (
      <label key={k}>
        {labels(k)}
        {options ? (
          <select {...props}>
            {options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        ) : /description|bio|short|notes|philosophy|influences|credits|career|preferences|distribution$|seo/i.test(
            k,
          ) ? (
          <textarea {...props} />
        ) : (
          <input
            {...props}
            type={
              Object.hasOwn(addresses, k) || k === "email"
                ? "email"
                : k === "phone" || k === "whatsapp"
                  ? "tel"
                : k === "date" && m !== "archive"
                  ? "date"
                  : k === "url"
                    ? "url"
                    : "text"
            }
            placeholder={
              k === "date" && m === "archive" ? "YYYY or YYYY-MM-DD" : ""
            }
          />
        )}
      </label>
    );
  }
  function picker(slot: "image" | "pdf" | "gallery") {
    const items = d.assets.filter((a) => a.slot === slot);
    return (
      <label key={slot}>
        {slot === "image"
          ? release
            ? "Cover"
            : m === "visuals"
              ? "Thumbnail"
              : m === "settings"
                ? "Open Graph image"
                : "Image"
          : slot === "pdf"
            ? m === "profile"
              ? "Press kit PDF"
              : "Related PDF"
            : "Gallery · multiple"}
        <select
          multiple={slot === "gallery"}
          value={
            slot === "gallery" ? items.map((a) => a.id) : (items[0]?.id ?? "")
          }
          onChange={(e) =>
            patch({
              assets: [
                ...d.assets.filter((a) => a.slot !== slot),
                ...Array.from(e.target.selectedOptions)
                  .filter((o) => o.value)
                  .map((o) => ({ id: o.value, slot })),
              ],
            })
          }
        >
          {slot !== "gallery" && <option value="">None</option>}
          {data.media
            .filter((a) => (a.mime === "application/pdf") === (slot === "pdf"))
            .map((a) => (
              <option value={a.id} key={a.id}>
                {a.name}
              </option>
            ))}
        </select>
      </label>
    );
  }
  return (
    <form
      className="content-editor"
      noValidate={release}
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || uploading) return;
        const doc = {
          ...d,
          fields: release ? { ...d.fields, year } : d.fields,
          links: d.links.filter((l) => l.url || (release && l.label)),
          publish_at: d.status === "Scheduled" ? d.publish_at : null,
        };
        if (release) {
          const result = schema.safeParse(doc);
          if (duplicate || !result.success) {
            const issue = result.success ? undefined : result.error.issues[0];
            const location = String(issue?.path[0] ?? "");
            setActiveTab(({ tracks: "Tracklist", links: "Platforms", private: "Distribution",
              publish_at: "Publishing" } as Record<string, string>)[location]
              ?? (issue?.message.includes("cover") ? "Artwork"
                : issue?.message.includes("publication date") ? "Publishing" : "Overview"));
            setFormError(duplicate ? "This release slug is already in use."
              : [issue?.path.join(" "), issue?.message].filter(Boolean).join(": "));
            return;
          }
        }
        setFormError("");
        if (
          (d.status === "Published" || (release && d.status === "Scheduled")) &&
          !confirm(d.status === "Scheduled" ? "Schedule this release for publication?" : "Publish these changes on the website?")
        )
          return;
        if (
          initial.id &&
          initial.status === "Published" &&
          d.status !== "Published" &&
          !confirm("Remove current publication?")
        )
          return;
        save(doc);
      }}
    >
      {release && <div className="editor-tabs" role="tablist" aria-label="Release editor sections">
        {tabs.map((label, index) => <button type="button" key={label} role="tab" id={"tab-" + label}
          aria-controls={"editor-" + label} aria-selected={activeTab === label} tabIndex={activeTab === label ? 0 : -1}
          onClick={() => setActiveTab(label)}
          onKeyDown={(event) => {
            const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -index, End: tabs.length - 1 - index };
            if (!(event.key in offsets)) return;
            event.preventDefault();
            const next = tabs[(index + offsets[event.key] + tabs.length) % tabs.length];
            setActiveTab(next);
            document.getElementById("tab-" + next)?.focus();
          }}>{label}</button>)}
      </div>}
      {formError && <p role="alert">{formError}</p>}
      <div {...tab("Overview")}>
      <h2 id="overview-section">{release ? "Overview" : "Website publication"}</h2>
      <div className="grid">
        <label>
          {m === "settings"
            ? "Site name"
            : m === "profile"
              ? "Artist name"
              : "Title"}
          <input
            required
            value={d.title}
            onChange={(e) => patch({
              title: e.target.value,
              ...(release && !manualSlug && { slug: releaseSlug(e.target.value) }),
            })}
          />
        </label>
        {release && (
          <label>
            Slug
            <input
              value={d.slug || ""}
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              aria-invalid={duplicate || undefined}
              aria-describedby="slug-note"
              onChange={(e) => {
                setManualSlug(true);
                patch({ slug: e.target.value });
              }}
            />
            <small id="slug-note">{duplicate ? "This release slug is already in use." : "/music/" + (d.slug || "release-slug")}</small>
          </label>
        )}
        {!release && <><label id="publishing-section">
          Status
          <select
            value={d.status}
            onChange={(e) => patch({ status: e.target.value as Doc["status"] })}
          >
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {d.status === "Scheduled" && (
          <label>
            Publish at · {zone}
            <input
              required
              type="datetime-local"
              value={d.publish_at ? isoLocal(d.publish_at, zone) : ""}
              onChange={(e) =>
                patch({ publish_at: toUtc(e.target.value, zone) })
              }
            />
          </label>
        )}</>}
        {!["contact", "profile", "settings"].includes(m) && (
          <label>
            Display order
            <input
              type="number"
              min="0"
              value={d.sort_order}
              onChange={(e) => patch({ sort_order: Number(e.target.value) })}
            />
          </label>
        )}
        {["latest", "visuals", "archive"].includes(m) && (
          <label>
            Related release
            <select
              value={d.related_id || ""}
              onChange={(e) => {
                const r = data.items.find((i) => i.id === e.target.value);
                patch({
                  related_id: r?.id ?? null,
                  ...(m === "latest" && r
                    ? {
                        title: r.title,
                        fields: { ...d.fields, kind: "Featured release" },
                      }
                    : {}),
                });
              }}
            >
              <option value="">None</option>
              {data.items
                .filter((i) => i.module === "releases")
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.title} · {i.status}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
      {m === "latest" && selected && (
        <p>
          Only a published release can appear here. Unpublishing it hides this
          linked announcement.
        </p>
      )}
      <h2>Content</h2>
      <div className="grid">{forms[m].filter((key) => !release || (key !== "year" && !publishingFields.includes(key))).map((k) => field(k))}
        {release && <label>Year<input value={year} readOnly /></label>}
      </div>
      </div>
      {release && <div {...tab("Artwork")}>
        <h2>Artwork</h2>
        <Artwork id={cover?.id} media={[...localMedia, ...data.media.filter((entry) => !localMedia.some((asset) => asset.id === entry.id))]}
          disabled={busy} change={chooseArtwork} uploading={setUploading}
          uploaded={(asset) => {
            setLocalMedia((entries) => [asset, ...entries]);
            chooseArtwork(asset.id);
          }} />
      </div>}
      {!release && m !== "contact" && (
        <>
          <h2 id="artwork-section">{release ? "Artwork" : "Library"}</h2>
          <div className="grid">
            {picker("image")}
            {["profile", "archive"].includes(m) && [
              picker("gallery"),
              picker("pdf"),
            ]}
          </div>
          {m === "visuals" && (
            <p className="editor-hint">
              YouTube videos use their own thumbnail. The selected library image is only used when needed as a fallback.
            </p>
          )}
        </>
      )}
      {release && (
        <div {...tab("Tracklist")}>
          <h2 id="tracklist-section">Tracklist</h2>
          {d.tracks.map((t, i) => (
            <fieldset key={i}>
              <legend>Track {i + 1}</legend>
              <div className="grid">
                {Object.keys(emptyTrack).map((k) => (
                  <label key={k}>
                    {labels(k)}
                    {k === "isrc" ? " · Private" : ""}
                    <input
                      required={k === "title"}
                      value={t[k as keyof typeof t] ?? ""}
                      onChange={(e) =>
                        patch({
                          tracks: d.tracks.map((x, j) =>
                            j === i ? { ...x, [k]: e.target.value } : x,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="actions">
                {[-1, 1].map((n) => (
                  <button
                    type="button"
                    key={n}
                    disabled={!d.tracks[i + n]}
                    onClick={() => {
                      const tracks = [...d.tracks];
                      tracks.splice(i, 1);
                      tracks.splice(i + n, 0, t);
                      patch({ tracks });
                    }}
                  >
                    {n < 0 ? "Move up" : "Move down"}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    confirm("Remove track?") &&
                    patch({ tracks: d.tracks.filter((_, j) => j !== i) })
                  }
                >
                  Remove
                </button>
              </div>
            </fieldset>
          ))}
          <button
            type="button"
            onClick={() => patch({ tracks: [...d.tracks, emptyTrack] })}
          >
            + Add track
          </button>
        </div>
      )}
      {["releases", "latest", "archive"].includes(m) && (
        <div {...tab("Platforms")}>
          <h2 id="platforms-section">Platforms</h2>
          <datalist id="platforms">
            {platforms.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </datalist>
          {d.links.map((l, i) => (
            <div className="actions" key={i}>
              {(["label", "url"] as const).map((k) => (
                <input
                  key={k}
                  aria-label={k}
                  placeholder={k === "label" ? "Platform or label" : "https://"}
                  list={k === "label" ? "platforms" : undefined}
                  type={k === "url" ? "url" : "text"}
                  value={l[k]}
                  required
                  onChange={(e) =>
                    patch({
                      links: d.links.map((x, j) =>
                        i === j ? { ...l, [k]: e.target.value } : x,
                      ),
                    })
                  }
                />
              ))}
              <button
                type="button"
                onClick={() =>
                  confirm("Remove link?") &&
                  patch({ links: d.links.filter((_, j) => i !== j) })
                }
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              patch({ links: [...d.links, { label: "", url: "" }] })
            }
          >
            + Add platform or link
          </button>
        </div>
      )}
      {(release || m === "settings") && (
        <div {...tab("Distribution")}>
          <h2 id="distribution-section">Distribution · Private</h2>
          <div className="grid">
            {(release ? privateKeys : ["preferences"]).map((k) =>
              field(k, true),
            )}
          </div>
        </div>
      )}
      {release && <div {...tab("Publishing")}>
        <h2>Publishing</h2>
        <div className="grid">
          <label>Status<select value={d.status} onChange={(event) => patch({ status: event.target.value as Doc["status"] })}>
            {statuses.map((status) => <option key={status}>{status}</option>)}
          </select></label>
          {d.status === "Scheduled" && <label>Publish at · {zone}<input type="datetime-local" required
            value={d.publish_at ? isoLocal(d.publish_at, zone) : ""}
            onChange={(event) => patch({ publish_at: toUtc(event.target.value, zone) })} /></label>}
          {publishingFields.map((key) => field(key))}
        </div>
      </div>}
      {preview && (
        <article>
          <h2>Website preview</h2>
          {(youtubePreview || cover) && (
            <img
              src={youtubePreview?.src ?? (cover ? "/asterone/file/" + cover.id : "")}
              alt={youtubePreview ? "YouTube thumbnail preview" : ""}
              onError={(event) => {
                const image = event.currentTarget;
                if (youtubePreview && image.src.includes("maxresdefault")) {
                  const id = youtubePreview.src.split("/").at(-2);
                  if (id) image.src = `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
                } else if (youtubePreview && cover && !image.src.includes("/asterone/file/")) {
                  image.src = "/asterone/file/" + cover.id;
                } else {
                  image.hidden = true;
                }
              }}
            />
          )}
          <h1>{d.title}</h1>
          <p>
            {String(d.fields.kind || "")} {d.fields.date}
          </p>
          <p>{d.fields.description || d.fields.bio}</p>
          <ol>
            {d.tracks.map((t, i) => (
              <li key={i}>{t.title}</li>
            ))}
          </ol>
          <p>{d.fields.credits}</p>
          {d.links
            .filter(
              (l) => l.url && (l.label !== "Pre-save" || d.fields.presave),
            )
            .map((l, i) => (
              <span key={i}>{l.label} · </span>
            ))}
        </article>
      )}
      <div className="actions save">
        <button type="button" onClick={() => show(!preview)}>
          {preview ? "Hide preview" : "Preview"}
        </button>
        {release && <span role="status">{dirty ? "Unsaved changes" : "No unsaved changes"}</span>}
        <button className="primary" disabled={busy || uploading}>
          Save changes
        </button>
      </div>
    </form>
  );
}
