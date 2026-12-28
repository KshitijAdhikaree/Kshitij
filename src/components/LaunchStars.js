import { useEffect, useRef } from "react";

export const launchDuration = 4000;

export default function LaunchStars({ flight }) {
  const surface = useRef(null);
  useEffect(() => {
    const canvas = surface.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const stars = Array.from({ length: 1000 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.015 + Math.random() ** 1.6 * 0.78;
      return {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        depth: Math.random(),
        brightness: 0.25 + Math.random() * 0.75,
        color: Math.random() < 0.08 ? "#ffdbb4" : Math.random() < 0.5 ? "#93caff" : "#edfaff",
      };
    });

    function resize() {
      const ratio = Math.min(window.devicePixelRatio, 1.5);
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      ctx.lineCap = "round";
      ctx.globalCompositeOperation = "lighter";
    }
    resize();
    window.addEventListener("resize", resize);
    let frame;
    const start = performance.now();
    function draw(now) {
      const t = Math.min(1, Math.max(0, now - start) / launchDuration);
      const { width, height } = canvas;
      const focal = Math.max(width, height);
      // Smooth acceleration and braking. Trail length follows camera speed.
      const travel = 4 * t * t * (3 - 2 * t);
      const exposure = 0.075 * Math.sin(Math.PI * t) ** 2;
      ctx.clearRect(0, 0, width, height);
      const origin = flight.current.launchOrigin;
      const align = Math.min(1, t * 2);
      const x = (1 + (origin?.x ?? 0) * align) * width / 2;
      const y = (1 - (origin?.y ?? 0) * align) * height / 2;
      ctx.setTransform(1, 0, 0, 1, x, y);
      for (const star of stars) {
        const z = 0.02 + ((star.depth + 4 - travel) % 1);
        const head = focal / z;
        const tail = focal / (z + exposure);
        if (Math.abs(star.x * tail) > width || Math.abs(star.y * tail) > height) continue;
        ctx.globalAlpha = star.brightness * Math.min(1, (1.02 - z) * 3, t * 6);
        ctx.strokeStyle = star.color;
        ctx.lineWidth = Math.min(3, 0.45 + 0.32 / z) * star.brightness;
        ctx.beginPath();
        ctx.moveTo(star.x * tail, star.y * tail);
        ctx.lineTo(star.x * head, star.y * head);
        ctx.stroke();
      }
      ctx.resetTransform();
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [flight]);

  return <canvas className="flight-loader__launch-trails" ref={surface} aria-hidden="true" />;
}
