"use client";
import { useEffect, useState } from "react";
import {
  FaSpotify,
  FaInstagram,
  FaYoutube,
  FaSoundcloud,
  FaXTwitter,
} from "react-icons/fa6";
import gsap from "gsap";
import dynamic from "next/dynamic";
import Stars from "./Stars";
const Sphere = dynamic(() => import("./Sphere"), { ssr: false });
const sections = [
  ["Music", "M3 10v4M7 6v12M12 2v20M17 7v10M21 9v6"],
  ["Latest", "M12 1Q13 11 23 12Q13 13 12 23Q11 13 1 12Q11 11 12 1Z"],
  [
    "Visuals",
    "M1 12Q12 -2 23 12Q12 26 1 12ZM16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0",
  ],
  ["Archive", "M2 8L12 3L22 8L12 13ZM2 12L12 17L22 12M2 16L12 21L22 16"],
  ["About", "M12 2a10 10 0 1 0 .01 0M12 8v.5M12 11v6"],
  ["Contact", "M2 5H22V19H2ZM2 5L12 13L22 5"],
];
function Header() {
  return (
    <header className="flex items-center justify-between">
      <img src="/brand/logo.png" alt="Brainstorm" />
      <ul className="flex items-center">
        {Object.entries({
          Spotify: FaSpotify,
          Instagram: FaInstagram,
          YouTube: FaYoutube,
          SoundCloud: FaSoundcloud,
          X: FaXTwitter,
        }).map(([name, Icon]) => (
          <li key={name}>
            <Icon title={name} aria-label={name} />
          </li>
        ))}
      </ul>
    </header>
  );
}
export default function Home() {
  const [live, setLive] = useState(false);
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
    let skip = motion.matches;
    try {
      skip ||= !!sessionStorage.getItem("entered");
    } catch {}
    const timeline = gsap
      .timeline({
        onComplete() {
          try {
            sessionStorage.setItem("entered", "1");
          } catch {}
        },
      })
      .to(".bolt", { opacity: 1, duration: 0.5 }, 0.5)
      .to(
        ".core",
        { opacity: 1, "--growth": 1, duration: 1, ease: "power2.inOut" },
        1,
      )
      .to(".sky,.paths", { opacity: 1, duration: 0.5 }, 2)
      .to("header,footer,nav", { opacity: 1, duration: 0.5 }, 2.5);
    if (skip) timeline.progress(1);
    function visibility() {
      setPaused(document.hidden);
      timeline.paused(document.hidden);
    }
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      timeline.revert();
      motion.removeEventListener("change", setup);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  return (
    <main>
      <div className="sky">
        <Stars active={live && !paused} />
      </div>
      <Header />
      <section>
        <div className="stage">
          <div className="core">
            {!ready && <img src="/sphere.svg" alt="" />}
            {live && <Sphere paused={paused} ready={setReady} />}
          </div>
          <div className="paths">
            {[
              [245, 76, -20],
              [213, 104, 35],
              [187, 128, -57],
            ].map(([rx, ry, a], i) => (
              <svg key={a} viewBox="0 0 600 600">
                <g transform={"rotate(" + a + " 300 300)"}>
                  <ellipse cx="300" cy="300" rx={rx} ry={ry} />
                  <g
                    className="sat"
                    style={{
                      animationDuration: 38 + i * 17 + "s",
                      animationDelay: -[17, 4, 42][i] + "s",
                      animationPlayState: paused ? "paused" : "running",
                      offsetPath:
                        "ellipse(" + rx + "px " + ry + "px at 300px 300px)",
                    }}
                  >
                    <circle r="3.1" />
                  </g>
                </g>
              </svg>
            ))}
          </div>
          <img src="/brand/bolt.png" className="bolt" alt="" />
        </div>
        <nav aria-label="Main">
          {sections.map(([name, d]) => (
            <button key={name} aria-disabled="true">
              <svg viewBox="0 0 24 24">
                <path d={d} />
              </svg>
              {name}
            </button>
          ))}
        </nav>
      </section>
      <footer className="flex items-center justify-between">
        <span>Independent Electronic Artist</span>
        <i aria-hidden />
        <span>Est. Brainstorm</span>
      </footer>
    </main>
  );
}
