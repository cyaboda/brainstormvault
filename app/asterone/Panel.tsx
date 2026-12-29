"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { modules, blank, visible, type Data, type Doc } from "./model";
import Editor from "./Editor";
const home = "/asterone/";
export default function Panel({
  page,
  data,
  configured,
  quick,
}: {
  quick?: boolean;
  page: string;
  data?: Data;
  configured: boolean;
}) {
  const router = useRouter();
  const [draft, edit] = useState<Doc | null>(() =>
    quick && ["profile", "latest", "releases"].includes(page)
      ? ((page === "profile"
          ? data?.items.find((i) => i.module === "profile")
          : null) ?? blank(page as Doc["module"]))
      : null,
  );
  const [message, setMessage] = useState("");
  const [busy, start] = useTransition();
  const [search, find] = useState("");
  const [format, filter] = useState("");
  function run(action: string, payload: unknown) {
    if (busy) return;
    start(async () => {
      setMessage("");
      try {
        const upload = payload instanceof FormData;
        const res = await fetch(home + "api?action=" + action, {
          method: "POST",
          headers: {
            "X-CMS": "1",
            ...(!upload && { "Content-Type": "application/json" }),
          },
          body: upload ? payload : JSON.stringify(payload),
        });
        const result = await res.json();
        if (!res.ok) {
          setMessage(result.error);
          return;
        }
        if (action === "logout" || action === "login") {
          window.location.replace(
            home + (action === "login" ? "dashboard" : "login"),
          );
          return;
        }
        edit(null);
        setMessage(
          action === "upload"
            ? "File uploaded."
            : action === "save"
              ? "Content saved."
              : "Deleted.",
        );
        router.refresh();
      } catch {
        setMessage("Request failed. Please try again.");
      }
    });
  }
  const brand = (
    <div className="brand">
      ASTER ONE<span>RECORDS</span>
    </div>
  );
  const feedback = (
    <div role="status" className="feedback">
      {busy ? "Working…" : message}
    </div>
  );
  if (!data)
    return (
      <main className="login">
        <div>
          {brand}
          <h1>Private access</h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run("login", Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <label>
              Email address
              <input
                type="email"
                name="email"
                autoComplete="username"
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button className="primary" disabled={!configured || busy}>
              Sign in →
            </button>
          </form>
          {!configured && (
            <p>Supabase connection required. Sign-in is unavailable.</p>
          )}
          {feedback}
        </div>
      </main>
    );
  const list = data.items.filter((i) => i.module === page);
  const single = ["profile", "contact", "settings"].includes(page);
  const rel = data.items.filter((i) => i.module === "releases");
  const zone = String(
    data.items.find((i) => i.module === "settings" && visible(i))?.fields
      .timezone || "America/Guayaquil",
  );
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(
    new Date(),
  );
  const stats = {
    "Total releases": rel.length,
    Published: rel.filter(visible).length,
    "Release drafts": rel.filter((r) => r.status === "Draft").length,
    Upcoming: rel.filter(
      (r) => r.status !== "Archived" && String(r.fields.date) > today,
    ).length,
    "Published visuals": data.items.filter(
      (i) => i.module === "visuals" && visible(i),
    ).length,
  };
  const media = data.media.filter(
    (a) =>
      a.name.toLowerCase().includes(search.toLowerCase()) &&
      a.mime.startsWith(format),
  );
  const featured = data.items
    .filter(visible)
    .sort((a, b) => a.sort_order - b.sort_order)
    .find(
      (i) =>
        i.fields.featured ||
        (i.module === "latest" && i.fields.kind === "Featured release"),
    );
  const startDoc = (item?: Doc) => {
    setMessage("");
    edit(item ?? blank(page as Doc["module"]));
    window.scrollTo(0, 0);
  };
  return (
    <div className="shell">
      <aside>
        {brand}
        <nav>
          {modules.map((m) => (
            <Link
              key={m}
              aria-current={page === m ? "page" : undefined}
              href={home + m}
            >
              {m === "profile" ? "Artist profile" : m}
            </Link>
          ))}
        </nav>
        <button disabled={busy} onClick={() => run("logout", {})}>
          Sign out
        </button>
      </aside>
      <main>
        <div className="eyebrow">Brainstorm / Private CMS</div>
        <div className="bar">
          <h1>{page === "profile" ? "Artist profile" : page}</h1>
          {draft ? (
            <button
              onClick={() => {
                if (confirm("Discard unsaved changes?")) edit(null);
              }}
            >
              Close editor
            </button>
          ) : (
            !["dashboard", "media", "integrations"].includes(page) && (
              <button
                className="primary"
                onClick={() => startDoc(single ? list[0] : undefined)}
              >
                {single ? "Edit" : "+ New"}
              </button>
            )
          )}
        </div>
        {feedback}
        {page === "dashboard" ? (
          <>
            <div className="metrics">
              {Object.entries(stats).map(([key, n]) => (
                <div key={key}>
                  {key}
                  <strong>{n}</strong>
                </div>
              ))}
            </div>
            <h2>Featured release</h2>
            <p>{featured?.title ?? "None selected"}</p>
            <h2>Quick actions</h2>
            <div className="actions">
              {Object.entries({
                releases: "New release",
                media: "Upload media",
                latest: "Create announcement",
                profile: "Edit artist profile",
              }).map(([m, text]) => (
                <Link key={m} href={home + m + "?edit=1"}>
                  {text} ↗
                </Link>
              ))}
            </div>
            <h2>Recent activity</h2>
            {!data.activity.length && <p>No changes recorded.</p>}
            {data.activity.map((a, i) => (
              <div key={i} className="row">
                <span>
                  {a.action} · {a.label}
                </span>
                <time>
                  {new Date(a.created_at).toLocaleString("en-GB", {
                    timeZone: zone,
                  })}
                </time>
              </div>
            ))}
          </>
        ) : page === "integrations" ? (
          <>
            <div className="row">
              <b>Symphonic</b>
              <span>{data.integration}</span>
            </div>
            <p>
              Manual publishing is available independently. No distributor
              synchronization is active.
            </p>
          </>
        ) : page === "media" ? (
          <>
            <form
              className="actions"
              onSubmit={(e) => {
                e.preventDefault();
                run("upload", new FormData(e.currentTarget));
              }}
            >
              <label>
                JPEG, PNG, WebP or PDF · 10 MB max
                <input
                  type="file"
                  name="file"
                  required
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                />
              </label>
              <button disabled={busy} className="primary">
                Upload
              </button>
            </form>
            <div className="actions">
              <input
                type="search"
                placeholder="Search library"
                aria-label="Search library"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              <select
                aria-label="Format"
                value={format}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">All formats</option>
                <option value="image">Images</option>
                <option value="application/pdf">PDF</option>
              </select>
            </div>
            {!media.length && <p>No matching media.</p>}
            {media.map((a) => (
              <div className="row" key={a.id}>
                <a
                  href={home + "file/" + a.id}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {a.mime.startsWith("image") && (
                    <img className="thumb" src={home + "file/" + a.id} alt="" />
                  )}
                  {a.name}
                </a>
                <small>
                  {a.mime} · {Math.ceil(a.bytes / 1024)} KB ·{" "}
                  {a.created_at.slice(0, 10)}
                </small>
                <button
                  disabled={busy || a.used}
                  onClick={() =>
                    confirm("Delete this unused asset?") &&
                    run("remove", { id: a.id })
                  }
                >
                  {a.used ? "In use" : "Delete"}
                </button>
              </div>
            ))}
          </>
        ) : draft ? (
          <Editor
            key={draft.id ?? "create"}
            initial={draft}
            data={data}
            zone={zone}
            busy={busy}
            save={(d) => run("save", d)}
          />
        ) : (
          <>
            {page === "settings" && (
              <Link href={home + "contact"}>Manage contact categories →</Link>
            )}
            {!list.length ? (
              <p>No entries yet.</p>
            ) : (
              <div className="table">
                <table>
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Visibility</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((item) => (
                      <tr key={item.id}>
                        <td>{item.title}</td>
                        <td>{visible(item) ? "Published" : item.status}</td>
                        <td>
                          <div className="actions">
                            <button onClick={() => startDoc(item)}>Edit</button>
                            {page === "releases" && (
                              <button
                                onClick={() =>
                                  startDoc({
                                    ...item,
                                    id: undefined,
                                    updated_at: undefined,
                                    status: "Draft",
                                    title: item.title + " (copy)",
                                    slug: item.slug + "-copy",
                                    publish_at: null,
                                    private: {},
                                    tracks: item.tracks.map((t) => ({
                                      ...t,
                                      isrc: "",
                                    })),
                                  })
                                }
                              >
                                Duplicate
                              </button>
                            )}
                            <button
                              disabled={busy}
                              onClick={() => {
                                const next =
                                  visible(item) || item.status === "Scheduled"
                                    ? "Draft"
                                    : "Published";
                                if (
                                  confirm(
                                    "Change website status to " + next + "?",
                                  )
                                )
                                  run("save", {
                                    ...item,
                                    status: next,
                                    publish_at: null,
                                  });
                              }}
                            >
                              {visible(item)
                                ? "Unpublish"
                                : item.status === "Scheduled"
                                  ? "Unschedule"
                                  : "Publish"}
                            </button>
                            <button
                              disabled={busy}
                              onClick={() =>
                                confirm(
                                  "Permanently delete " + item.title + "?",
                                ) &&
                                run("delete", {
                                  id: item.id,
                                  updated_at: item.updated_at,
                                })
                              }
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
