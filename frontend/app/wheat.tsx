import { useEffect, useRef } from "react";
import styles from "./landing.module.css";
import { createRenderer } from "./wheat-renderer";

const { sin, cos, PI } = Math;
const slope = 0.72;
const start = 8.6;
const growth = 5.4;

// Coordinates are in grain lengths, with the ground in the XZ plane.
// Sort by the radius of the smallest cone containing each resting grain.
function harvest() {
  let seed = 587;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const angle = () => random() * 2 * PI;
  const grains: { radius: number; values: number[] }[] = [];
  for (let y = 0.27; y < 10.3; y += 0.43) {
    const width = 14 - y / slope;
    for (let x = -width; x <= width; x += 0.72) {
      for (let z = -width; z <= width; z += 0.73) {
        const r = Math.hypot(x, z);
        if (r > width) continue;
        grains.push({
          radius: r + y / slope,
          values: [
            x + random() * 0.42,
            y + random() * 0.22,
            z + random() * 0.42,
            0.83 + random() * 0.32,
            angle(),
            random() - 0.5,
            angle(),
            random(),
          ],
        });
      }
    }
  }
  grains.sort((a, b) => a.radius - b.radius);
  const loose = Array.from({ length: 43 }, () => {
    const a = angle(),
      r = 8.5 + random() * 7;
    return [
      r * cos(a),
      0.27,
      r * sin(a),
      0.78 + random() * 0.42,
      angle(),
      0,
      angle(),
      random(),
    ];
  });
  const stream = Array.from({ length: 410 }, (_, i) => ({
    end: (i / 410) * 1.26 - 0.26,
    duration: 0.18 + random() * 0.11,
    a: angle(),
    spread: 2 + random() * 11,
    impact: random() ** 2 * 0.64,
    turn: angle(),
    spin: (random() - 0.5) * 12,
    size: 0.85 + random() * 0.47,
    tint: random(),
  }));
  const data = new Float32Array(
    (grains.length + stream.length + loose.length) * 8,
  );
  return (progress: number, top: number) => {
    let count = 0;
    const add = (values: number[]) => {
      data.set(values, count++ * 8);
    };
    const radius = start + progress * growth;
    for (const g of grains) {
      if (g.radius > radius) break;
      if (g.radius > radius - 2.1) add(g.values);
    }
    for (const g of loose) if (Math.hypot(g[0], g[2]) > radius - 0.6) add(g);
    for (const g of stream) {
      const t = 1 + (progress - g.end) / g.duration;
      if (t < 0 || t >= 1) continue;
      const fall = Math.min(1, t / 0.8),
        roll = Math.max(0, (t - 0.8) * 5);
      const r =
        g.spread * (1 - fall) + radius * (g.impact * fall + 0.29 * roll);
      const x = cos(g.a) * r,
        z = sin(g.a) * r;
      const surface = (radius - r) * slope + 0.35;
      const y =
        top +
        (surface - top) * fall * fall +
        0.85 * Math.abs(sin(roll * PI * 2)) * (1 - roll);
      add([
        x,
        y,
        z,
        g.size,
        g.a,
        g.turn + g.spin * t,
        g.spin * (t - 0.55) * 1.35,
        g.tint,
      ]);
    }
    return { data: data.subarray(0, count * 8), radius };
  };
}

export default function Wheat() {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = stage.current!;
    const canvas = document.createElement("canvas");
    host.appendChild(canvas);
    const render = createRenderer(canvas);
    const frame = harvest();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let progress = -0.11,
      animation = 0,
      last = 0;
    function draw(now: number) {
      animation = 0;
      const story = host.parentElement!;
      const target = Math.min(
        1,
        Math.max(
          0,
          window.scrollY /
            Math.max(
              1,
              story.offsetHeight - window.innerHeight + story.offsetTop,
            ),
        ),
      );
      const dt = Math.min(64, now - last);
      last = now;
      progress = reduced.matches
        ? 1
        : progress + (target - progress) * (1 - Math.exp(-dt / 115));
      if (Math.abs(target - progress) < 0.0001) progress = target;
      const width = host.clientWidth,
        height = host.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(width / 35, height / 21);
      const base = height * 0.73;
      const { data, radius } = frame(progress, base / scale + 5);
      render.draw(data, radius, width, height, scale, base);
      if (progress !== target) request();
    }
    function request() {
      if (!animation && !document.hidden)
        animation = requestAnimationFrame(draw);
    }
    const resize = new ResizeObserver(request);
    resize.observe(host);
    resize.observe(host.parentElement!);
    window.addEventListener("scroll", request, { passive: true });
    document.addEventListener("visibilitychange", request);
    reduced.addEventListener("change", request);
    request();
    return () => {
      resize.disconnect();
      cancelAnimationFrame(animation);
      window.removeEventListener("scroll", request);
      document.removeEventListener("visibilitychange", request);
      reduced.removeEventListener("change", request);
      render.dispose();
      canvas.remove();
    };
  }, []);
  return <div ref={stage} className={styles.stage} aria-hidden="true" />;
}
