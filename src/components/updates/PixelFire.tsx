"use client";

import { useEffect, useRef } from "react";

const FRAME_MS = 60;
type Rgba = [number, number, number, number];
/** Cold to hot: nothing, then embers in the flame's colour, then a paler core at the very base. */
const ramp = (...rgb: [number, number, number][]): Rgba[] => [[0, 0, 0, 0], ...rgb.map(([r, g, b], i): Rgba => [r, g, b, [90, 150, 200, 235][i] ?? 255])];

export const FIRE = {
  ember: ramp([60, 6, 10], [96, 8, 14], [138, 12, 18], [178, 18, 22], [214, 28, 28], [238, 44, 36], [255, 66, 44], [255, 104, 48], [255, 150, 58], [255, 205, 84]),
  blaze: ramp([50, 12, 0], [90, 25, 0], [130, 40, 0], [175, 58, 0], [215, 80, 0], [240, 110, 5], [255, 140, 15], [255, 175, 35], [255, 210, 70], [255, 240, 160]),
  frost: ramp([10, 20, 70], [14, 32, 110], [18, 48, 150], [24, 68, 190], [34, 92, 225], [56, 126, 245], [96, 165, 250], [140, 200, 255], [190, 230, 255], [235, 250, 255]),
  toxic: ramp([4, 40, 18], [6, 66, 28], [10, 96, 40], [16, 128, 52], [24, 160, 66], [40, 192, 82], [74, 222, 128], [130, 240, 150], [190, 250, 170], [240, 255, 215]),
  gold: ramp([60, 35, 0], [95, 58, 0], [135, 85, 0], [175, 115, 0], [210, 145, 0], [235, 172, 8], [250, 204, 21], [253, 224, 90], [254, 240, 150], [255, 250, 220]),
  violet: ramp([35, 10, 60], [58, 18, 100], [84, 28, 140], [112, 40, 180], [140, 60, 215], [168, 85, 247], [192, 132, 252], [214, 170, 255], [234, 205, 255], [248, 238, 255]),
} as const;
export type FireColour = keyof typeof FIRE;
const MAX = FIRE.ember.length - 1;

/**
 * Pixel flames along the bottom of a card: the old "fire" effect, where each cell takes the heat of the one below it, a
 * little cooler and pushed sideways. Decorative. It stops while off screen or `paused`, and holds one still frame for
 * students who prefer reduced motion.
 */
export function PixelFire({
  className,
  colour = "ember",
  rows = 26,
  cell = 5,
  reach = 1,
  sparks = 0,
  paused = false,
}: {
  className?: string;
  colour?: FireColour;
  rows?: number;
  cell?: number;
  /** Above 1, flames climb higher. */
  reach?: number;
  /** Loose embers that float up past the flames. */
  sparks?: number;
  paused?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hold = useRef(paused);
  useEffect(() => {
    hold.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const palette = FIRE[colour];
    let cols = 0;
    let heat = new Float32Array(0);
    let image: ImageData;
    let tick = 0;
    let embers: { x: number; y: number; v: number }[] = [];
    const step = () => {
      tick++;
      for (let x = 0; x < cols; x++) heat[(rows - 1) * cols + x] = MAX - Math.random() * 2.5;
      for (let x = 0; x < cols; x++) {
        // Slow waves of cooling along the card: where it cools less, a tongue of flame stands up.
        const cooling = (1.45 + 0.5 * Math.sin(x * 0.31 + tick * 0.07) + 0.38 * Math.sin(x * 0.13 - tick * 0.045)) / reach;
        for (let y = 0; y < rows - 1; y++) {
          const from = (y + 1) * cols + ((x + Math.floor(Math.random() * 3) - 1 + cols) % cols);
          heat[y * cols + x] = Math.max(0, heat[from]! - Math.random() * cooling);
        }
      }
      embers = embers.map((e) => ({ ...e, x: e.x + Math.floor(Math.random() * 3) - 1, y: e.y - e.v })).filter((e) => e.y > 0);
      while (embers.length < sparks && Math.random() < 0.5) embers.push({ x: Math.floor(Math.random() * cols), y: rows - 4, v: 0.5 + Math.random() * 0.8 });
    };
    const draw = () => {
      for (let i = 0; i < heat.length; i++) image.data.set(palette[Math.round(heat[i]!)]!, i * 4);
      for (const e of embers) {
        const x = Math.min(cols - 1, Math.max(0, e.x));
        image.data.set(palette[MAX - 2]!, (Math.floor(e.y) * cols + x) * 4);
      }
      ctx.putImageData(image, 0, 0);
    };
    const size = () => {
      const next = Math.max(1, Math.ceil(canvas.clientWidth / cell));
      if (next === cols) return;
      cols = next;
      canvas.width = cols;
      canvas.height = rows;
      heat = new Float32Array(cols * rows);
      image = ctx.createImageData(cols, rows);
      for (let i = 0; i < rows * 2; i++) step();
      draw();
    };
    size();

    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (hold.current || t - last < FRAME_MS) return;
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
  }, [colour, rows, cell, reach, sparks]);
  return <canvas ref={ref} aria-hidden className={className} style={{ height: rows * cell, imageRendering: "pixelated" }} />;
}
