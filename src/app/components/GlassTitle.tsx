"use client";

interface GlassTitleProps {
  /** Scroll progress 0–1 across the entire frame sequence */
  scrollProgress: number;
}

export default function GlassTitle({ scrollProgress }: GlassTitleProps) {
  // ── Fade out over the first ~12% of scroll (≈ frames 0–36) ──────────
  const FADE_END = 0.12;
  const opacity = scrollProgress >= FADE_END
    ? 0
    : 1 - scrollProgress / FADE_END;

  // Bail early if invisible — no DOM cost
  if (opacity <= 0) return null;

  // Slight upward drift as it fades (parallax feel)
  const translateY = -scrollProgress * 120;

  return (
    <div
      className="glass-title-wrap"
      style={{
        opacity,
        transform: `translate(-50%, ${translateY}px)`,
        pointerEvents: "none",
      }}
    >
      {/* Frosted glass backdrop pill */}
      <div className="glass-title-backdrop" />

      {/* Sheen text */}
      <h1 className="glass-title-text">
        Chhath Puja
      </h1>
    </div>
  );
}
