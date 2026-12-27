"use client";

import { useEffect, useRef } from "react";

const CELL = 5;
const ROWS = 26;
const FRAME_MS = 60;
/** Cold to hot, as RGBA: nothing, embers, red, then a little orange and yellow at the very base. */
const HEAT: [number, number, number, number][] = [
  [0, 0, 0, 0],
  [60, 6, 10, 90],
  [96, 8, 14, 150],
  [138, 12, 18, 200],
  [178, 18, 22, 235],
  [214, 28, 28, 255],
  [238, 44, 36, 255],
  [255, 66, 44, 255],
  [255, 104, 48, 255],
  [255, 150, 58, 255],
  [255, 205, 84, 255],
];
const MAX = HEAT.length - 1;

/**
 * Pixel flames along the bottom of a card: the old "fire" effect, where each cell takes the heat of the one below it, a
 * little cooler and pushed sideways. Decorative. It stops while off screen, and holds one still frame for students who
 * prefer reduced motion.
 */
export function PixelFire({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let cols = 0;
    let heat = new Float32Array(0);
    let image: ImageData;
    let tick = 0;
    const step = () => {
      tick++;
      for (let x = 0; x < cols; x++) heat[(ROWS - 1) * cols + x] = MAX - Math.random() * 2.5;
      for (let x = 0; x < cols; x++) {
        // Slow waves of cooling along the card: where it cools less, a tongue of flame stands up.
        const cooling = 1.45 + 0.5 * Math.sin(x * 0.31 + tick * 0.07) + 0.38 * Math.sin(x * 0.13 - tick * 0.045);
        for (let y = 0; y < ROWS - 1; y++) {
          const from = (y + 1) * cols + ((x + Math.floor(Math.random() * 3) - 1 + cols) % cols);
          heat[y * cols + x] = Math.max(0, heat[from]! - Math.random() * cooling);
        }
      }
    };
    const draw = () => {
      for (let i = 0; i < heat.length; i++) image.data.set(HEAT[Math.round(heat[i]!)]!, i * 4);
      ctx.putImageData(image, 0, 0);
    };
    const size = () => {
      const next = Math.max(1, Math.ceil(canvas.clientWidth / CELL));
      if (next === cols) return;
      cols = next;
      canvas.width = cols;
      canvas.height = ROWS;
      heat = new Float32Array(cols * ROWS);
      image = ctx.createImageData(cols, ROWS);
      for (let i = 0; i < ROWS * 2; i++) step();
      draw();
    };
    size();

    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < FRAME_MS) return;
      last = t;
      step();
      draw();
    };
    const resize = new ResizeObserver(size);
    resize.observe(canvas);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e?.isIntersecting && !still) raf = requestAnimationFrame(loop);
    });
    seen.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      seen.disconnect();
    };
  }, []);
  return <canvas ref={ref} aria-hidden className={className} style={{ height: ROWS * CELL, imageRendering: "pixelated" }} />;
}
