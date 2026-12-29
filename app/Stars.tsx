import { useEffect, useRef } from "react";
export default function Stars({
  active,
  depth,
}: {
  active: boolean;
  depth: { value: number };
}) {
  const ref = useRef<HTMLCanvasElement>(null!);
  useEffect(() => {
    const c = ref.current!,
      ctx = c.getContext("2d")!;
    const stars = Array.from({ length: 450 }, () => [
      Math.random(),
      Math.random(),
      Math.random(),
    ]);
    let frame = 0,
      x = 0,
      y = 0,
      px = 0,
      py = 0;
    function move(e: PointerEvent) {
      x = e.clientX / innerWidth - 0.5;
      y = e.clientY / innerHeight - 0.5;
    }
    function draw(time: number) {
      const w = innerWidth,
        h = innerHeight,
        t = time / 1000;
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      px += (x - px) * 0.04;
      py += (y - py) * 0.04;
      ctx.fillStyle = "white";
      for (const [a, b, z] of stars.slice(0, (w * h) / 4200)) {
        ctx.globalAlpha =
          (active ? Math.max(0, Math.min(1, depth.value * 2 - z)) : 1) *
          (0.24 + 0.62 * z + 0.09 * Math.sin(t + a * 90));
        ctx.beginPath();
        ctx.arc(
          (a * w + t * z + px * z * 22 + w) % w,
          (b * h + py * z * 22 + h) % h,
          0.54 + z ** 6 * 0.92,
          0,
          7,
        );
        ctx.fill();
      }
      const f = (t % 19) - 12;
      if (f > 0 && f < 1) {
        const X = w * 0.8 - f * 240,
          Y = h * 0.13 + f * 125;
        const gradient = ctx.createLinearGradient(X, Y, X + 80, Y - 42);
        gradient.addColorStop(0, "white");
        gradient.addColorStop(1, "transparent");
        ctx.strokeStyle = gradient;
        ctx.globalAlpha = 0.25 * Math.sin(Math.PI * f);
        ctx.beginPath();
        ctx.moveTo(X, Y);
        ctx.lineTo(X + 80, Y - 42);
        ctx.stroke();
      }
      if (active) frame = requestAnimationFrame(draw);
    }
    draw(0);
    const resize = () => {
      if (!active) draw(0);
    };
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
    };
  }, [active, depth]);
  return <canvas ref={ref} aria-hidden />;
}
