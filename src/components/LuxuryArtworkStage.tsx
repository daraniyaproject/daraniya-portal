import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BRAND_SIGNATURE } from '../data/volumes';

interface LuxuryArtworkStageProps {
  src: string;
  alt: string;
  caption?: string;
  accentHex?: string;
  priority?: boolean;
  className?: string;
}

interface DustSpec {
  id: number;
  left: string;
  top: string;
  size: number;
  color: string;
  dur: string;
  delay: string;
  dx: string;
  dy: string;
}

const DUST_PARTICLES: DustSpec[] = [
  { id: 1, left: '12%', top: '76%', size: 2.5, color: '#D4AF37', dur: '10.5s', delay: '0s', dx: '14px', dy: '-44px' },
  { id: 2, left: '26%', top: '62%', size: 2, color: '#38BDF8', dur: '12.2s', delay: '1.8s', dx: '-10px', dy: '-38px' },
  { id: 3, left: '41%', top: '82%', size: 3, color: '#CBD5E1', dur: '11.4s', delay: '3.1s', dx: '18px', dy: '-52px' },
  { id: 4, left: '58%', top: '70%', size: 2, color: '#10B981', dur: '9.8s', delay: '0.9s', dx: '-14px', dy: '-40px' },
  { id: 5, left: '74%', top: '78%', size: 2.5, color: '#D4AF37', dur: '13.0s', delay: '2.4s', dx: '12px', dy: '-48px' },
  { id: 6, left: '86%', top: '58%', size: 2, color: '#A78BFA', dur: '10.8s', delay: '4.2s', dx: '-12px', dy: '-36px' },
  { id: 7, left: '34%', top: '36%', size: 1.8, color: '#38BDF8', dur: '14.0s', delay: '5.0s', dx: '16px', dy: '-30px' },
  { id: 8, left: '67%', top: '42%', size: 2.2, color: '#D4AF37', dur: '12.6s', delay: '3.7s', dx: '-16px', dy: '-34px' },
];

export function LuxuryArtworkStage({
  src,
  alt,
  caption,
  accentHex = '#38BDF8',
  priority = false,
  className = '',
}: LuxuryArtworkStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);

  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  // Smooth GPU-accelerated 60fps spring-lerp 3D perspective tilt without React re-renders
  useEffect(() => {
    const stage = stageRef.current;
    const tilt = tiltRef.current;
    const sheen = sheenRef.current;
    if (!stage || !tilt || !sheen) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let targetRx = 0;
    let targetRy = 0;
    let curRx = 0;
    let curRy = 0;
    let targetGlareX = 50;
    let targetGlareY = 45;
    let curGlareX = 50;
    let curGlareY = 45;
    let targetSheenOpacity = 0;
    let curSheenOpacity = 0;
    let rafId = 0;
    let running = false;

    const tick = () => {
      curRx += (targetRx - curRx) * 0.12;
      curRy += (targetRy - curRy) * 0.12;
      curGlareX += (targetGlareX - curGlareX) * 0.14;
      curGlareY += (targetGlareY - curGlareY) * 0.14;
      curSheenOpacity += (targetSheenOpacity - curSheenOpacity) * 0.12;

      tilt.style.transform = `perspective(1200px) rotateX(${curRx.toFixed(3)}deg) rotateY(${curRy.toFixed(3)}deg)`;
      sheen.style.background = `radial-gradient(520px circle at ${curGlareX.toFixed(1)}% ${curGlareY.toFixed(1)}%, rgba(255,255,255,0.14), rgba(212,175,55,0.05) 36%, transparent 68%)`;
      sheen.style.opacity = curSheenOpacity.toFixed(3);

      const settled =
        Math.abs(targetRx - curRx) < 0.015 &&
        Math.abs(targetRy - curRy) < 0.015 &&
        Math.abs(targetSheenOpacity - curSheenOpacity) < 0.008;

      if (settled) {
        running = false;
        rafId = 0;
        if (targetSheenOpacity === 0) {
          tilt.style.transform = 'perspective(1200px) rotateX(0deg) rotateY(0deg)';
          sheen.style.opacity = '0';
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const ensureRunning = () => {
      if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const updateFromClientPos = (clientX: number, clientY: number) => {
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      targetRy = (nx - 0.5) * 9.5;
      targetRx = (0.5 - ny) * 9.5;
      targetGlareX = nx * 100;
      targetGlareY = ny * 100;
      targetSheenOpacity = 1;
      ensureRunning();
    };

    const onPointerMove = (e: PointerEvent) => {
      updateFromClientPos(e.clientX, e.clientY);
    };

    const onPointerLeave = () => {
      targetRx = 0;
      targetRy = 0;
      targetSheenOpacity = 0;
      ensureRunning();
    };

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      updateFromClientPos(touch.clientX, touch.clientY);
    };

    stage.addEventListener('pointermove', onPointerMove, { passive: true });
    stage.addEventListener('pointerleave', onPointerLeave, { passive: true });
    stage.addEventListener('touchmove', onTouchMove, { passive: true });
    stage.addEventListener('touchend', onPointerLeave, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerleave', onPointerLeave);
      stage.removeEventListener('touchmove', onTouchMove);
      stage.removeEventListener('touchend', onPointerLeave);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className={`group relative w-full aspect-video overflow-hidden rounded-2xl bg-[#070B14] border border-slate-300/70 dark:border-slate-700/70 shadow-[0_24px_60px_-24px_rgba(2,6,23,0.65)] ${className}`}
    >
      {/* Brushed Titanium Inner Hairline Rim */}
      <div
        className="pointer-events-none absolute inset-0 z-30 rounded-2xl ring-1 ring-inset ring-white/10"
        aria-hidden="true"
      />

      {/* 3D Perspective Tilt Container (GPU transform only) */}
      <div
        ref={tiltRef}
        className="relative flex h-full w-full items-center justify-center p-1.5 sm:p-2 will-change-transform"
        style={{ transform: 'perspective(1200px) rotateX(0deg) rotateY(0deg)' }}
      >
        {/* Ambient Obsidian Glow Backplate */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at 50% 48%, ${accentHex}18 0%, #070B14 74%)`,
          }}
          aria-hidden="true"
        />

        {/* Loading Shimmer Before Studio Render Appears */}
        {!loaded && !failed && (
          <div className="absolute inset-0 z-10 shimmer-bar" aria-hidden="true" />
        )}

        {/* Full Uncropped 16:9 Studio Render (object-contain centered on #070B14) */}
        {!failed ? (
          <img
            src={src}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`relative z-10 h-full w-full object-contain object-center select-none artwork-breathe transition-opacity duration-700 ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : (
          /* Graceful Obsidian Metallic Fallback if Asset Cannot Be Reached */
          <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-3 p-8 text-center">
            <div
              className="h-14 w-14 rounded-2xl border border-white/15 flex items-center justify-center"
              style={{
                background: `radial-gradient(circle at 30% 30%, ${accentHex}44, rgba(15,23,42,0.85))`,
              }}
            >
              <span className="font-signature text-sm font-bold text-slate-100">
                {BRAND_SIGNATURE.slice(0, 2)}
              </span>
            </div>
            <p className="text-sm font-semibold text-slate-200 max-w-xs">{alt}</p>
          </div>
        )}

        {/* Ultra-Subtle Floating Dust / Titanium Light Shimmer Particles */}
        <div
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
          aria-hidden="true"
        >
          {DUST_PARTICLES.map((p) => (
            <span
              key={p.id}
              className="dust-particle absolute rounded-full"
              style={
                {
                  left: p.left,
                  top: p.top,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  backgroundColor: p.color,
                  boxShadow: `0 0 ${p.size * 3.5}px ${p.color}`,
                  '--dur': p.dur,
                  '--delay': p.delay,
                  '--dx': p.dx,
                  '--dy': p.dy,
                } as CSSProperties
              }
            />
          ))}
        </div>

        {/* Cursor-Following Specular Glass Sheen */}
        <div
          ref={sheenRef}
          className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-200"
          style={{ opacity: 0 }}
          aria-hidden="true"
        />
      </div>

      {/* Subtle Bottom Edge Caption (does not obscure artwork content) */}
      {caption && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 bg-gradient-to-t from-[#070B14]/85 via-[#070B14]/30 to-transparent px-4 py-2.5 text-[11px] text-slate-200/90">
          <span className="truncate">{caption}</span>
          <span
            className="h-1 w-7 rounded-full shrink-0 opacity-85"
            style={{ backgroundColor: accentHex }}
            aria-hidden="true"
          />
        </div>
      )}
    </div>
  );
}
