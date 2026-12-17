"use client";

import { useEffect, useRef, type RefObject } from "react";
import { createFrameCache } from "./solar-cache";

export type ScrubRenderer = (position: number | null) => boolean;

// The photographed composition is 1380×1036. Preserve the center at its
// original aspect ratio and progressively widen the outer scenery on desktop.
export function SolarFrame({ video, renderScrub }: {
  video: RefObject<HTMLVideoElement | null>;
  renderScrub: RefObject<ScrubRenderer | null>;
}) {
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const media = video.current!;
    const canvas = surface.current!;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx || !media.requestVideoFrameCallback || !window.createImageBitmap) return;
    const cache = createFrameCache();
    const blend = document.createElement("canvas");
    blend.width = 1280;
    blend.height = 648;
    const buffer = blend.getContext("2d", { alpha:false })!;
    let scrubbing = false;
    const width = 1336;
    const height = 1036;
    const left = (2048 - width) / 2;
    let callback = 0;
    let slices: number[][] = [];

    function paint(source: HTMLCanvasElement | HTMLVideoElement = media) {
      if (source === media && (scrubbing || media.readyState < 2)) return;
      if (!slices.length) {
        if (source === media) canvas.style.visibility = "hidden";
        else {
          ctx!.drawImage(source,0,0,canvas.width,canvas.height);
          canvas.style.visibility = "visible";
        }
        return;
      }
      const scale = source === media ? 1 : blend.width / 2048;
      for (const [x, w, dest, size] of slices) {
        ctx!.drawImage(source, x*scale, 0, w*scale, height*scale, dest, 0, size, canvas.height);
      }
      canvas.style.visibility = "visible";
    }

    renderScrub.current = position => {
      if (position === null) {
        scrubbing = false;
        return false;
      }
      const frame = position * 24;
      const first = Math.floor(frame);
      cache.move(first);
      const a = cache.get(first);
      const b = cache.get(first+1);
      if (!a && !b) {
        scrubbing = false;
        return false;
      }
      scrubbing = true;
      buffer.drawImage(a ?? b!,0,0);
      if (a && b) {
        buffer.globalAlpha = frame-first;
        buffer.drawImage(b,0,0);
        buffer.globalAlpha = 1;
      }
      paint(blend);
      return true;
    };

    function resize() {
      const ratio = canvas.clientWidth / canvas.clientHeight;
      slices = [];
      if (ratio <= width / height || !Number.isFinite(ratio)) {
        canvas.width = blend.width;
        canvas.height = blend.height;
        canvas.style.visibility = "hidden";
        return;
      }
      canvas.height = height;
      canvas.width = Math.round(height * ratio / 2) * 2;
      const mid = canvas.width / 2;
      const center = 365;
      const radius = width / 2 - center;
      const extra = mid - width / 2;
      slices.push([left + radius, center * 2, mid - center, center * 2]);
      // Share the same integer edges between strips to avoid hairline gaps.
      for (let p = 0; p < radius; p += 10) {
        const next = Math.min(p + 10, radius);
        const a = Math.round(p + extra * (p / radius) ** 2);
        const b = Math.round(next + extra * (next / radius) ** 2);
        slices.push([1024 + center + p, next - p, mid + center + a, b - a]);
        slices.push([1024 - center - next, next - p, mid - center - b, b - a]);
      }
      paint();
    }
    function draw() {
      // Prime the opening gesture without downloading the full sequence on autoplay.
      if (!scrubbing && !media.paused && media.currentTime < 3) {
        cache.move(Math.floor(media.currentTime * 24));
      }
      paint();
      callback = media.requestVideoFrameCallback(draw);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    draw();
    return () => {
      renderScrub.current = null;
      cache.dispose();
      observer.disconnect();
      media.cancelVideoFrameCallback(callback);
    };
  }, [video, renderScrub]);
  return <canvas className="sun-frame" ref={surface} aria-hidden="true" />;
}
