import { useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { resolveRoute } from "./catalog";

import { useCatalog } from "./PublicData";
export function useNavigation() {
  const catalog = useCatalog();
  const path = usePathname();
  const route = resolveRoute(path, catalog);
  const panel = useRef<HTMLDivElement>(null);
  const [previous, remember] = useState(path);
  const last = useRef<string | null>(null);
  const homeFocus = useRef<HTMLAnchorElement | null>(null);
  const open = !!route;
  useLayoutEffect(() => {
    const prior = last.current;
    const direct = prior === null || prior === path;
    last.current = path;
    const article = panel.current!;
    if (!article) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const tl = gsap.timeline({ defaults: { ease: "sine.inOut" } });
    if (open) {
      const origin = document.querySelector<HTMLAnchorElement>(
        'nav a[href="' + path + '"]',
      );
      if (origin) homeFocus.current = origin;
      if (prior === "/" && origin) {
        tl.fromTo(
          origin.querySelector("path"),
          { opacity: 1 },
          { opacity: 0.45, duration: 0.1, repeat: 1, yoyo: true },
          0,
        );
      }
      const detail = !!resolveRoute(prior || "");
      tl.to("nav", { opacity: 0, duration: 0.31 }, 0.08)
        .to(
          ".motion",
          { "--travel": 1, duration: detail ? 0.35 : 0.72 },
          detail ? 0 : 0.16,
        )
        .fromTo(
          article,
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.45 },
          detail ? 0 : 0.57,
        );
      article.scrollTop = 0;
      if (!direct) article.querySelector("h1")?.focus({ preventScroll: true });
    } else {
      tl.to(article, { opacity: 0, y: 12, duration: 0.28 }, 0)
        .to(".motion", { "--travel": 0, duration: 0.72 }, 0.12)
        .to("nav", { opacity: 1, duration: 0.35 }, 0.61);
      if (!direct)
        (
          homeFocus.current ??
          document.querySelector<HTMLAnchorElement>("nav a")
        )?.focus({ preventScroll: true });
    }
    tl.eventCallback("onComplete", () => remember(path));
    function finish() {
      if (reduce.matches) tl.progress(1);
    }
    if (direct || reduce.matches) tl.progress(1);
    reduce.addEventListener("change", finish);
    return () => {
      tl.kill();
      gsap.set("nav path", { clearProps: "opacity" });
      reduce.removeEventListener("change", finish);
    };
  }, [path, open]);
  const shown = open ? path : previous;
  return {
    path,
    open,
    shown,
    panel,
    section: resolveRoute(shown, catalog)?.section,
  };
}
