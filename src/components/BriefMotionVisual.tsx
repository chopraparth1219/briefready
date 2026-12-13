"use client";

import { useEffect, useRef } from "react";

const PARTICLE_COUNT = 380;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const PARTICLES = Array.from({ length: PARTICLE_COUNT }, (_, index) => {
  const y = 1 - (index / (PARTICLE_COUNT - 1)) * 2;
  const radius = Math.sqrt(1 - y * y);
  const angle = GOLDEN_ANGLE * index;
  return {
    x: Math.cos(angle) * radius,
    y,
    z: Math.sin(angle) * radius,
    phase: index * 0.173,
  };
});

export function BriefMotionVisual() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !context) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.max(1, Math.round(width * pixelRatio));
      canvas.height = Math.max(1, Math.round(height * pixelRatio));
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const render = (time: number) => {
      context.clearRect(0, 0, width, height);
      const centerX = width * (width < 680 ? 0.5 : 0.68);
      const centerY = height * 0.49;
      const radius = Math.min(width * (width < 680 ? 0.38 : 0.245), height * 0.39, 260);
      const rotation = motionPreference.matches ? 0.25 : time * 0.00013;
      const pulse = motionPreference.matches ? 1 : 1 + Math.sin(time * 0.00055) * 0.025;
      const projected: Array<{ x: number; y: number; z: number; alpha: number; hue: number }> = [];

      const glow = context.createRadialGradient(centerX, centerY, radius * 0.04, centerX, centerY, radius * 1.42);
      glow.addColorStop(0, "rgba(68, 233, 210, 0.17)");
      glow.addColorStop(0.42, "rgba(54, 149, 186, 0.12)");
      glow.addColorStop(0.75, "rgba(117, 73, 191, 0.08)");
      glow.addColorStop(1, "rgba(117, 73, 191, 0)");
      context.fillStyle = glow;
      context.beginPath();
      context.arc(centerX, centerY, radius * 1.42, 0, Math.PI * 2);
      context.fill();

      for (const particle of PARTICLES) {
        const wobble = motionPreference.matches ? 1 : 1 + Math.sin(time * 0.0008 + particle.phase) * 0.025;
        const x0 = particle.x * wobble;
        const z0 = particle.z * wobble;
        const x = x0 * Math.cos(rotation) - z0 * Math.sin(rotation);
        const z = x0 * Math.sin(rotation) + z0 * Math.cos(rotation);
        const perspective = 1.18 / (1.58 - z * 0.42);
        const depth = (z + 1) / 2;
        const hue = 164 + (Math.sin(particle.phase + time * 0.00018) + 1) * 44;
        projected.push({
          x: centerX + x * radius * perspective * pulse,
          y: centerY + particle.y * radius * perspective * pulse,
          z,
          alpha: 0.16 + depth * 0.72,
          hue,
        });
      }

      context.lineWidth = 0.65;
      for (let index = 0; index < projected.length; index += 1) {
        const point = projected[index];
        for (const offset of [1, 9]) {
          const next = projected[(index + offset) % projected.length];
          const dx = point.x - next.x;
          const dy = point.y - next.y;
          const distance = Math.hypot(dx, dy);
          const maxDistance = offset === 1 ? radius * 0.23 : radius * 0.16;
          if (distance > maxDistance || point.z < -0.15 || next.z < -0.15) continue;
          context.strokeStyle = `hsla(${point.hue}, 86%, 67%, ${Math.min(point.alpha, next.alpha) * (1 - distance / maxDistance) * 0.42})`;
          context.beginPath();
          context.moveTo(point.x, point.y);
          context.lineTo(next.x, next.y);
          context.stroke();
        }
      }

      for (const point of projected) {
        const size = 0.65 + ((point.z + 1) / 2) * 1.65;
        context.fillStyle = `hsla(${point.hue}, 94%, 72%, ${point.alpha})`;
        context.beginPath();
        context.arc(point.x, point.y, size, 0, Math.PI * 2);
        context.fill();
      }

      context.save();
      context.translate(centerX, centerY);
      context.rotate(-0.16);
      context.strokeStyle = "rgba(110, 229, 217, 0.2)";
      context.lineWidth = 0.8;
      context.setLineDash([2, 7]);
      context.beginPath();
      context.ellipse(0, 0, radius * 1.22, radius * 0.36, 0, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      context.restore();

      if (!motionPreference.matches) frame = window.requestAnimationFrame(render);
    };

    const observer = new ResizeObserver(() => {
      resize();
      if (motionPreference.matches) render(0);
    });
    observer.observe(canvas);
    resize();
    render(0);
    const onMotionChange = () => {
      window.cancelAnimationFrame(frame);
      if (!motionPreference.matches) frame = window.requestAnimationFrame(render);
      else render(0);
    };
    motionPreference.addEventListener("change", onMotionChange);

    return () => {
      observer.disconnect();
      motionPreference.removeEventListener("change", onMotionChange);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="brief-motion-art" aria-hidden="true">
      <canvas ref={canvasRef} className="brief-motion-canvas" />
      <div className="brief-motion-halo" />
    </div>
  );
}
