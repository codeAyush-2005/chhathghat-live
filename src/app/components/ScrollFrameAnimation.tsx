"use client";

import { useEffect, useRef, useState, useCallback } from "react";

const TOTAL_FRAMES = 300;

/** Generate the frame URL for a given 1-based index */
function frameUrl(index: number): string {
  return `/frames/frame_${String(index).padStart(4, "0")}.webp`;
}

export default function ScrollFrameAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const currentFrameRef = useRef(0);
  const rafRef = useRef<number>(0);

  const [loadedCount, setLoadedCount] = useState(0);
  const [isReady, setIsReady] = useState(false);

  // ── Preload all frames ──────────────────────────────────────────────
  useEffect(() => {
    let loaded = 0;
    const images: HTMLImageElement[] = new Array(TOTAL_FRAMES);

    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image();
      img.src = frameUrl(i + 1);
      img.onload = () => {
        loaded++;
        setLoadedCount(loaded);
        if (loaded === TOTAL_FRAMES) {
          setIsReady(true);
        }
      };
      img.onerror = () => {
        console.warn(`Failed to load frame ${i + 1}`);
        loaded++;
        setLoadedCount(loaded);
        if (loaded === TOTAL_FRAMES) setIsReady(true);
      };
      images[i] = img;
    }

    imagesRef.current = images;
  }, []);

  // ── Draw a specific frame onto the canvas ───────────────────────────
  const drawFrame = useCallback((frameIndex: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const img = imagesRef.current[frameIndex];
    if (!canvas || !ctx || !img || !img.complete || img.naturalWidth === 0)
      return;

    // Size canvas to viewport
    const dpr = window.devicePixelRatio || 1;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (canvas.width !== vw * dpr || canvas.height !== vh * dpr) {
      canvas.width = vw * dpr;
      canvas.height = vh * dpr;
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      ctx.scale(dpr, dpr);
    }

    // Cover-fit the image (like CSS object-fit: cover)
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = vw / vh;

    let drawW: number, drawH: number, drawX: number, drawY: number;
    if (imgRatio > canvasRatio) {
      drawH = vh;
      drawW = vh * imgRatio;
      drawX = (vw - drawW) / 2;
      drawY = 0;
    } else {
      drawW = vw;
      drawH = vw / imgRatio;
      drawX = 0;
      drawY = (vh - drawH) / 2;
    }

    ctx.clearRect(0, 0, vw, vh);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  }, []);

  // ── Scroll handler: map scroll position → frame index ───────────────
  useEffect(() => {
    if (!isReady) return;

    // Draw first frame immediately
    drawFrame(0);

    const handleScroll = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const container = containerRef.current;
        if (!container) return;

        const rect = container.getBoundingClientRect();
        const scrollableHeight = container.scrollHeight - window.innerHeight;

        // How far into the container we've scrolled (0 → 1)
        const progress = Math.min(
          Math.max(-rect.top / scrollableHeight, 0),
          1
        );

        const frameIndex = Math.min(
          Math.floor(progress * TOTAL_FRAMES),
          TOTAL_FRAMES - 1
        );

        if (frameIndex !== currentFrameRef.current) {
          currentFrameRef.current = frameIndex;
          drawFrame(frameIndex);
        }
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", () => drawFrame(currentFrameRef.current));

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", () =>
        drawFrame(currentFrameRef.current)
      );
      cancelAnimationFrame(rafRef.current);
    };
  }, [isReady, drawFrame]);

  const loadProgress = Math.round((loadedCount / TOTAL_FRAMES) * 100);

  return (
    <div
      ref={containerRef}
      className="relative"
      style={{ height: `${TOTAL_FRAMES * 12}px` }} /* scrollable height */
    >
      {/* ── Loading overlay ─────────────────────────────────────────── */}
      {!isReady && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black">
          <div className="relative mb-6 h-1 w-64 overflow-hidden rounded-full bg-white/10">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-200 ease-out"
              style={{ width: `${loadProgress}%` }}
            />
          </div>
          <p className="font-mono text-sm tracking-widest text-white/50">
            LOADING FRAMES {loadedCount}/{TOTAL_FRAMES}
          </p>
        </div>
      )}

      {/* ── Sticky canvas that fills the viewport ──────────────────── */}
      <canvas
        ref={canvasRef}
        className="sticky top-0 left-0 h-screen w-screen"
        style={{ display: isReady ? "block" : "none" }}
      />
    </div>
  );
}
