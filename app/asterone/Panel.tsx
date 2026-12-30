"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BiGridAlt, BiDisc, BiImage, BiArchive, BiUser, BiEnvelope, BiCog, BiLink, BiLogOut, BiChevronRight, BiChevronLeft, BiPlus, BiSearch, BiDotsHorizontalRounded, BiTimeFive } from "react-icons/bi";
import { blank, visible, type Data, type Doc } from "./model";
import Editor from "./Editor";
const home = "/asterone/";
function activityMessage(action: string, label: string) {
  const [verb, area] = action.split(" ", 2);
  const nouns: Record<string, string> = { admin_users: "la cuenta administrativa", content_items: "el contenido", releases: "el lanzamiento", latest: "la novedad", visuals: "el visual", archive: "el archivo", media_assets: "el recurso", tracks: "la pista", content_links: "el enlace", content_assets: "la portada", profile: "el perfil", settings: "la configuración", contact: "el contacto" };
  const verbs: Record<string, string> = { INSERT: "creó", UPDATE: "actualizó", DELETE: "eliminó" };
  const title = nouns[area] || "un elemento";
  if (area === "admin_users") return `${verbs[verb] || "actualizó"} ${title}`;
  return `${verbs[verb] || "actualizó"} ${title}${label ? ` · ${label}` : ""}`;
}
export default function Panel({
  page,
  data,
  configured,
  quick,
  userEmail,
}: {
  quick?: boolean;
  page: string;
  data?: Data;
  configured: boolean;
  userEmail?: string;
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
  const [collapsed, setCollapsed] = useState(false);
  const [releaseView, setReleaseView] = useState<"table" | "grid">("table");
  const [releaseFilter, setReleaseFilter] = useState("All");
  const [releaseQuery, setReleaseQuery] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
              ? (payload as Doc).status === "Published" ? "Changes published." : "Changes saved."
              : "Deleted.",
        );
        router.refresh();
      } catch {
        setMessage("Request failed. Please try again.");
      }
    });
  }
  const brand = <img className="aster-logo" src="/aster-one/aster-one-white-800.png" alt="Aster One Records" />;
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
          <p className="login-kicker">PRIVATE WORKSPACE</p>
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
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                required
              />
              <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button>
            </label>
            <button className="primary" disabled={!configured || busy}>
              Sign in →
            </button>
          </form>
          {!configured && (
            <p>Supabase connection required. Sign-in is unavailable.</p>
          )}
          {feedback}
          <p className="login-foot">Access restricted to authorized staff</p>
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
    <div className={`shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="sidebar-brand">{brand}<span className="workspace-tag">PRIVATE WORKSPACE</span></div>
        <nav aria-label="Workspace navigation">
          {([
            ["WORKSPACE", [["dashboard", "Dashboard", BiGridAlt]]],
            ["CONTENT", [["releases", "Releases", BiDisc], ["latest", "Latest", BiTimeFive], ["visuals", "Visuals", BiImage], ["archive", "Archive", BiArchive]]],
            ["ARTIST", [["profile", "Artist Profile", BiUser], ["contact", "Contact", BiEnvelope]]],
            ["RESOURCES", [["media", "Media Library", BiImage]]],
            ["SYSTEM", [["integrations", "Integrations", BiLink], ["settings", "Settings", BiCog]]],
          ] as const).map(([group, entries]) => <section className="nav-group" key={group}><div className="nav-heading">{group}</div>{entries.map(([m, label, Icon]) => <Link className="nav-link" key={m} title={collapsed ? label : undefined} aria-current={page === m ? "page" : undefined} href={home + m}><Icon/><span>{label}</span></Link>)}</section>)}
        </nav>
        <div className="sidebar-bottom"><div className="account"><BiUser/><span><b>{userEmail?.split("@")[0] || "Workspace admin"}</b><small>{userEmail || "Administrator"}</small></span><button aria-label="Sign out" title="Sign out" disabled={busy} onClick={() => run("logout", {})}><BiLogOut/></button></div><div className="version">ASTER ONE CMS <span>0.4.1 BETA</span></div></div>
      </aside>
      <main className="workspace-main">
        <header className="topbar"><button className="icon-button collapse-toggle" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <BiChevronRight/> : <BiChevronLeft/>}</button><div className="crumb"><span>Aster One Records</span><BiChevronRight/><b>{page === "profile" ? "Artist Profile" : page}</b></div><div className="topbar-user"><BiUser/><span>{userEmail}</span></div></header>
        <div className="workspace-content">
        <div className="bar page-heading">
          <div><div className="eyebrow">WORKSPACE / {page === "dashboard" ? "OVERVIEW" : page.toUpperCase()}</div>
          <h1>{page === "profile" ? "Artist profile" : page === "dashboard" ? "Overview" : page}</h1>
          {page === "dashboard" && <p className="page-subtitle">Your label operations at a glance. <span>{new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",timeZone:"UTC"})}</span></p>}</div>
          {draft ? (
            <button
              onClick={() => {
                if (confirm("Discard unsaved changes?")) edit(null);
              }}
            >
              Close editor
            </button>
          ) : page === "dashboard" ? (
            <Link className="primary" href={home+"releases?edit=1"}><BiPlus/> New Release</Link>
          ) : (
            !["media", "integrations"].includes(page) && (
              <button
                className="primary"
                onClick={() => startDoc(single ? list[0] : undefined)}
              >
                {single ? "Edit" : <><BiPlus/> {page === "releases" ? "New Release" : "New entry"}</>}
              </button>
            )
          )}
        </div>
        {feedback}
        {page === "dashboard" ? (
          <>
            <div className="metrics">
              {Object.entries(stats).map(([key, n]) => <div className="metric-card" key={key}><div className="metric-label">{key}<span>↗</span></div><strong>{n}</strong><small>From your catalog</small></div>)}
            </div>
            <div className="dashboard-grid">
              <section className="dash-panel"><div className="section-title"><div><span className="eyebrow">SPOTLIGHT</span><h2>Featured release</h2></div>{featured&&<span className="status-pill published">Published</span>}</div>
                {featured ? <div className="featured-content">{featured.assets.find(a=>a.slot==="image")&&<img src={home+"file/"+featured.assets.find(a=>a.slot==="image")!.id} alt=""/>}<div><h3>{featured.title}</h3><p>{String(featured.fields.kind||"Release")} {featured.fields.date?`· ${featured.fields.date}`:""}</p><Link href={home+"releases"}>Manage release <BiChevronRight/></Link></div></div>:<div className="empty-state"><BiDisc/><b>No featured release yet</b><p>Feature a release from the catalog.</p><Link href={home+"releases"}>Open releases <BiChevronRight/></Link></div>}
              </section>
              <section className="dash-panel"><div className="section-title"><div><span className="eyebrow">SCHEDULE</span><h2>Upcoming releases</h2></div><Link href={home+"releases"}>View all <BiChevronRight/></Link></div>
                {rel.filter(r=>r.status==="Scheduled"||(r.status!=="Archived"&&String(r.fields.date)>today)).sort((a,b)=>String(a.fields.date).localeCompare(String(b.fields.date))).slice(0,4).map(r=><div className="upcoming-item" key={r.id}><span className="upcoming-date">{String(r.fields.date||"TBA").slice(5)||"TBA"}</span><div><b>{r.title}</b><small>{String(r.fields.kind||"Release")}</small></div><span className={`status-pill ${r.status.toLowerCase()}`}>{r.status}</span></div>)}
                {!rel.some(r=>r.status==="Scheduled"||(r.status!=="Archived"&&String(r.fields.date)>today))&&<div className="empty-state compact"><p>No upcoming releases scheduled.</p></div>}
              </section>
            </div>
            <div className="dashboard-grid lower-grid"><section className="dash-panel"><div className="section-title"><div><span className="eyebrow">CATALOG</span><h2>Recent releases</h2></div><Link href={home+"releases"}>View catalog <BiChevronRight/></Link></div>
              {rel.slice(0,5).map(r=><Link className="recent-release" key={r.id} href={home+"releases"}><span className="mini-cover">{r.assets.find(a=>a.slot==="image")&&<img src={home+"file/"+r.assets.find(a=>a.slot==="image")!.id} alt=""/>}</span><span><b>{r.title}</b><small>{String(r.fields.kind||"Release")}</small></span><span className={`status-pill ${r.status.toLowerCase()}`}>{r.status}</span><BiChevronRight/></Link>)}
              {!rel.length&&<div className="empty-state compact"><p>Your catalog is ready for its first release.</p></div>}
            </section><section className="dash-panel"><div className="section-title"><div><span className="eyebrow">SHORTCUTS</span><h2>Quick actions</h2></div></div><div className="actions quick-actions">{Object.entries({releases:"New release",media:"Upload media",latest:"Create announcement",profile:"Edit artist profile"}).map(([m,text])=><Link key={m} href={home+m+"?edit=1"}><BiPlus/>{text}<BiChevronRight/></Link>)}</div></section></div>
            <section className="dash-panel activity-panel"><div className="section-title"><div><span className="eyebrow">AUDIT TRAIL</span><h2>Recent activity</h2></div><BiTimeFive/></div>{!data.activity.length&&<div className="empty-state compact"><p>No changes recorded.</p></div>}{data.activity.map((a,i)=><div key={i} className="row"><span>{activityMessage(a.action,a.label)}</span><time>{new Date(a.created_at).toLocaleString("en-GB",{timeZone:zone})}</time></div>)}</section>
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
            {page === "releases" && <div className="release-toolbar"><label className="search-field"><BiSearch/><input type="search" placeholder="Search releases" value={releaseQuery} onChange={e=>setReleaseQuery(e.target.value)}/></label><select aria-label="Filter releases" value={releaseFilter} onChange={e=>setReleaseFilter(e.target.value)}><option>All</option>{["Published","Draft","Scheduled","Archived"].map(s=><option key={s}>{s}</option>)}</select><div className="view-switch"><button aria-pressed={releaseView==="table"} onClick={()=>setReleaseView("table")} aria-label="Table view">☷</button><button aria-pressed={releaseView==="grid"} onClick={()=>setReleaseView("grid")} aria-label="Grid view">▦</button></div></div>}
            {page === "settings" && (
              <Link href={home + "contact"}>Manage contact categories →</Link>
            )}
            {!list.length ? (
              <div className="empty-state"><BiDisc/><b>No {page} yet</b><p>Entries you create will appear here.</p>{!single&&<button className="secondary" onClick={()=>startDoc()}><BiPlus/> Create first entry</button>}</div>
            ) : page === "releases" && releaseView === "grid" ? (
              <div className="release-grid">{list.filter(i=>(releaseFilter==="All"||i.status===releaseFilter)&&i.title.toLowerCase().includes(releaseQuery.toLowerCase())).map(item=><article className="release-card" key={item.id}><div className="release-cover">{item.assets.find(a=>a.slot==="image")?<img src={home+"file/"+item.assets.find(a=>a.slot==="image")!.id} alt=""/>:<BiDisc/>}<span className={`status-pill ${item.status.toLowerCase()}`}>{item.status}</span><button className="card-edit" aria-label={`Edit ${item.title}`} onClick={()=>startDoc(item)}><BiDotsHorizontalRounded/></button></div><h3>{item.title}</h3><p>{String(item.fields.kind||"Release")} {item.fields.date?`· ${item.fields.date}`:""}</p><div className="card-actions"><button onClick={()=>startDoc(item)}>Edit details</button><button onClick={()=>confirm(`Permanently delete ${item.title}?`)&&run("delete",{id:item.id,updated_at:item.updated_at})}>Delete</button></div></article>)}</div>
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
                    {list.filter(i=>page!=="releases"||((releaseFilter==="All"||i.status===releaseFilter)&&i.title.toLowerCase().includes(releaseQuery.toLowerCase()))).map((item) => (
                      <tr key={item.id}>
                        <td><span className="release-table-title">{page==="releases"&&<span className="mini-cover">{item.assets.find(a=>a.slot==="image")&&<img src={home+"file/"+item.assets.find(a=>a.slot==="image")!.id} alt=""/>}</span>}<span><b>{item.title}</b><small>{item.slug||"Content entry"}</small></span></span></td>
                        <td><span className={`status-pill ${item.status.toLowerCase()}`}>{visible(item) ? "Published" : item.status}</span></td>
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
        </div>
      </main>
    </div>
  );
}
