"use client";
import { useEffect, useState, useMemo } from "react";
import {
  FaSpotify,
  FaInstagram,
  FaYoutube,
  FaSoundcloud,
  FaXTwitter,
} from "react-icons/fa6";
import gsap from "gsap";
import dynamic from "next/dynamic";
import { useInteraction } from "./useInteraction";
import Link from "next/link";
import { useCatalog } from "./PublicData";
import Editorial from "./Editorial";
import { useNavigation } from "./useNavigation";
import Stars from "./Stars";
const Sphere = dynamic(() => import("./Sphere"), { ssr: false });
const sections = [
  ["Music", "M1 12 12 5l11 7-11 7ZM12 5v14"],
  ["Latest", "M1 12h22M12 1v22M4 4l16 16M4 20 20 4"],
  ["Visuals", "M1 10 12 4l11 6-11 5ZM1 15l11-5 11 5-11 6Z"],
  ["Archive", "M1 7h22M1 12h22M1 17h22"],
  ["About", "M12 4a8 8 0 1 1-.01 0M4 12h16M12 4v16"],
  ["Contact", "M2 6h20v12H2ZM2 6l10 6L22 6"],
];
function Header() {
  const { social } = useCatalog();
  return (
    <header className="flex items-center justify-between">
      <Link href="/" scroll={false} aria-label="Brainstorm home">
        <img src="/brand/logo.png" alt="Brainstorm" />
      </Link>
      <ul className="flex items-center">
        {Object.entries({
          Spotify: FaSpotify,
          Instagram: FaInstagram,
          YouTube: FaYoutube,
          SoundCloud: FaSoundcloud,
          X: FaXTwitter,
        }).map(([name, Icon]) => (
          <li key={name}>
            <a
              href={social[name as keyof typeof social]}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={name}
            >
              <Icon aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </header>
  );
}
export default function Scene() {
  const { open, shown, panel, section, path } = useNavigation();
  const { guide, surface, input } = useInteraction();
  const [live, setLive] = useState<boolean | null>(null);
  const depth = useMemo(() => ({ value: 0 }), []);
  const progress = useMemo(() => ({ value: 0 }), []);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function setup() {
      const gl = document.createElement("canvas").getContext("webgl2");
      setLive(!!gl && !motion.matches);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      setReady(false);
    }
    setup();
    motion.addEventListener("change", setup);
    return () => motion.removeEventListener("change", setup);
  }, []);
  useEffect(() => {
    if (live === null || (live && !ready)) return;
    let skip =
      location.pathname !== "/" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      skip ||= !!sessionStorage.getItem("entered-014");
    } catch {}
    const timeline = gsap
      .timeline({
        onComplete() {
          try {
            sessionStorage.setItem("entered-014", "1");
          } catch {}
        },
      })
      .to(".bolt", { opacity: 1, duration: 0.5, ease: "sine.inOut" }, 0.5)
      .to(progress, { value: 1, duration: 1, ease: "sine.inOut" }, 1)
      .to(".core", { "--radius": "33%", duration: 1, ease: "sine.inOut" }, 1)
      .to(
        ".orbit",
        {
          strokeDashoffset: 0,
          autoRound: false,
          duration: 0.5,
          ease: "sine.inOut",
        },
        2,
      )
      .to(depth, { value: 1, duration: 0.5 }, 2)
      .to(".sky,.guide,.sat", { opacity: 1, stagger: 0.04, duration: 0.34 }, 2)
      .to(
        "header,nav a,.links,footer",
        { opacity: 1, duration: 0.3, stagger: 0.022, ease: "sine.inOut" },
        2.5,
      );
    if (skip) timeline.progress(1);
    function visibility() {
      setPaused(document.hidden);
      timeline.paused(document.hidden);
    }
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      timeline.revert();

      document.removeEventListener("visibilitychange", visibility);
    };
  }, [ready, live, progress, depth]);
  if (path !== "/" && !open) return null;
  return (
    <main>
      <div className="sky">
        <Stars depth={depth} active={!!live && !paused} />
      </div>
      <Header />
      <section data-section={section}>
        <div className="motion">
          <div className="stage">
            <div className="core">
              {live === false && (
                <img className="fallback" src="/sphere.png" alt="" />
              )}
              {live && (
                <Sphere
                  input={input}
                  paused={paused}
                  ready={setReady}
                  progress={progress}
                />
              )}
            </div>
            <svg className="paths" viewBox="0 0 600 600" aria-hidden>
              <circle
                className="guide"
                ref={guide}
                cx="300"
                cy="300"
                r="192"
                strokeDasharray=".4 12.2"
              />
              <circle className="links inner" cx="300" cy="300" r="175" />{" "}
              <g transform="rotate(-35 300 300)">
                <ellipse
                  className="orbit"
                  cx="300"
                  cy="300"
                  rx="255"
                  ry="71"
                  pathLength="1"
                  strokeDasharray="1"
                />
                {[0, 1].map((i) => (
                  <g
                    key={i}
                    className="sat"
                    style={{
                      animationDelay: i ? "-36s" : "-2s",
                      animationPlayState: paused ? "paused" : "running",
                    }}
                  >
                    <circle r="4" />
                  </g>
                ))}
              </g>
              <path
                className="links"
                d="M300 169V118M300 431V479M169 300H37M431 300H563"
              />
            </svg>
            <img src="/brand/bolt.png" className="bolt" alt="" />
          </div>
          {open ? (
            <Link
              className="surface home-surface"
              href="/"
              scroll={false}
              ref={surface}
              aria-label="Return to home"
            />
          ) : (
            <div
              className="surface"
              ref={surface}
              aria-hidden
            />
          )}
        </div>
        <nav aria-label="Main" inert={open}>
          {sections.map(([name, d]) => (
            <Link
              className="option"
              key={name}
              href={"/" + name.toLowerCase()}
              scroll={false}
            >
              <svg viewBox="0 0 24 24">
                <path d={d} />
              </svg>
              {name}
            </Link>
          ))}
        </nav>
        <div className="editorial" ref={panel} inert={!open}>
          <Editorial key={shown} path={shown} />
        </div>
      </section>
      <footer className="flex items-center justify-between">
        <a href="mailto:info@itsmebrainstorm.com">info@itsmebrainstorm.com</a>
        <span>Est. Brainstorm</span>
      </footer>
    </main>
  );
}
