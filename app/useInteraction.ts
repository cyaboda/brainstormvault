import { useCallback, useEffect, useRef } from "react";

export type Interaction = {
  x: number;
  y: number;
  localX: number;
  localY: number;
  inside: boolean;
  pendingTouch: boolean;
  takeTouch(): boolean;
};

export function useInteraction() {
  const guide = useRef<SVGCircleElement>(null);
  const surface = useRef<HTMLDivElement | HTMLAnchorElement>(null);
  const pointer = useRef<Interaction>({
    x: 0,
    y: 0,
    localX: 0,
    localY: 0,
    inside: false,
    pendingTouch: false,
    takeTouch() {
      const tap = this.pendingTouch;
      this.pendingTouch = false;
      return tap;
    },
  });
  const surfaceRef = useCallback(
    (element: HTMLDivElement | HTMLAnchorElement | null) => {
      surface.current = element;
    },
    [],
  );
  useEffect(() => {
    const input = pointer.current;
    if (!surface.current) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const ring = guide.current!,
      area = surface.current!;
    let angle = 0,
      speed = 0,
      target = 0,
      frame = 0,
      last = 0;
    function update(now: number) {
      const dt = Math.max(0, (now - last) / 1000);
      last = now;
      // Exact integral of exponentially damped angular velocity.
      const delta = (target - speed) * (1 - Math.exp(-4 * dt));
      angle += target * dt - delta / 4;
      speed += delta;
      ring.style.transform = "rotate(" + angle + "deg)";
      frame = 0;
      if (target || Math.abs(speed) > 0.0001)
        frame = requestAnimationFrame(update);
      else speed = 0;
    }
    function clear() {
      input.x = input.y = target = 0;
      input.inside = false;
      if (motion.matches || document.hidden) {
        input.pendingTouch = false;
        cancelAnimationFrame(frame);
        speed = frame = 0;
      }
    }
    function move(e: PointerEvent) {
      if (!e.isPrimary || motion.matches || document.hidden) return;
      if (e.pointerType === "touch" && e.target !== area) return;
      input.x = Math.max(-1, Math.min(1, (2 * e.clientX) / innerWidth - 1));
      input.y = Math.max(-1, Math.min(1, 1 - (2 * e.clientY) / innerHeight));
      const r = area.getBoundingClientRect();
      input.localX = (2 * (e.clientX - r.left)) / r.width - 1;
      input.localY = 1 - (2 * (e.clientY - r.top)) / r.height;
      input.inside = Math.hypot(input.localX, input.localY) <= 1;
      if (e.pointerType === "touch" && e.type === "pointerdown" && input.inside)
        input.pendingTouch = true;
      // Normalized coordinates span [-1,1], so +/- .08 covers 8% of the window.
      target =
        (3 * Math.sign(input.x) * Math.max(0, Math.abs(input.x) - 0.08)) / 0.92;
      if (!frame && target) {
        last = performance.now();
        frame = requestAnimationFrame(update);
      }
    }
    function release(e: PointerEvent) {
      if (e.pointerType !== "mouse") clear();
    }
    const ctrl = new AbortController();
    const opts = { signal: ctrl.signal, passive: true };
    window.addEventListener("pointermove", move, opts);
    window.addEventListener("pointerdown", move, opts);
    window.addEventListener("pointerup", release, opts);
    window.addEventListener("pointercancel", clear, opts);
    window.addEventListener("blur", clear, opts);
    document.documentElement.addEventListener("pointerleave", clear, opts);
    document.addEventListener("visibilitychange", clear, opts);
    motion.addEventListener("change", clear, opts);
    return () => {
      ctrl.abort();
      cancelAnimationFrame(frame);
    };
  }, []);
  return { guide, surface: surfaceRef, input: pointer };
}
