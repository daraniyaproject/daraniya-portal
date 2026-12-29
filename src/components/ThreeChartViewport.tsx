import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Lock, Pause, Play, RotateCcw, Unlock, ZoomIn, ZoomOut } from 'lucide-react';
import type { ThemeMode } from '../data/types';
import {
  createSceneRuntime,
  type SceneBuilder,
  type SceneRuntimeController,
} from '../three/createSceneRuntime';

interface ThreeChartViewportProps {
  sceneKey: string;
  builder: SceneBuilder;
  theme: ThemeMode;
  cameraPosition: [number, number, number];
  cameraTarget?: [number, number, number];
  fov?: number;
  minDistance?: number;
  maxDistance?: number;
  maxPolarAngle?: number;
  autoRotateDefault?: boolean;
  autoRotateSpeed?: number;
  ariaLabel: string;
  className?: string;
  tooltip?: {
    screenX: number;
    screenY: number;
    content: ReactNode;
  } | null;
}

export function ThreeChartViewport({
  sceneKey,
  builder,
  theme,
  cameraPosition,
  cameraTarget = [0, 0, 0],
  fov = 42,
  minDistance = 4.2,
  maxDistance = 26,
  maxPolarAngle = Math.PI * 0.88,
  autoRotateDefault = false,
  autoRotateSpeed = 0.4,
  ariaLabel,
  className = '',
  tooltip = null,
}: ThreeChartViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SceneRuntimeController | null>(null);
  const builderRef = useRef<SceneBuilder>(builder);
  const themeRef = useRef<ThemeMode>(theme);
  const camRef = useRef(cameraPosition);
  const targetRef = useRef(cameraTarget);

  const [autoRotate, setAutoRotate] = useState(autoRotateDefault);
  const [wheelZoom, setWheelZoom] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  builderRef.current = builder;
  themeRef.current = theme;
  camRef.current = cameraPosition;
  targetRef.current = cameraTarget;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    setWheelZoom(false);
    setAutoRotate(autoRotateDefault);
    setContextLost(false);

    const controller = createSceneRuntime({
      container: mount,
      theme: themeRef.current,
      cameraPosition: camRef.current,
      cameraTarget: targetRef.current,
      fov,
      autoRotate: autoRotateDefault,
      autoRotateSpeed,
      minDistance,
      maxDistance,
      maxPolarAngle,
      enableZoom: false,
      build: (ctx) => builderRef.current(ctx),
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
    });

    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [sceneKey, fov, minDistance, maxDistance, maxPolarAngle, autoRotateDefault, autoRotateSpeed]);

  useEffect(() => {
    controllerRef.current?.setTheme(theme);
  }, [theme]);

  const toggleAutoRotate = () => {
    setAutoRotate((prev) => {
      const next = !prev;
      controllerRef.current?.setAutoRotate(next);
      return next;
    });
  };

  const toggleWheelZoom = () => {
    setWheelZoom((prev) => {
      const next = !prev;
      controllerRef.current?.setWheelZoom(next);
      return next;
    });
  };

  // Clamp tooltip position safely inside viewport container
  const boxWidth = containerRef.current?.clientWidth ?? 640;
  const boxHeight = containerRef.current?.clientHeight ?? 480;
  const tooltipStyle = tooltip
    ? {
        left: `${Math.min(Math.max(tooltip.screenX + 14, 12), Math.max(12, boxWidth - 252))}px`,
        top: `${Math.min(Math.max(tooltip.screenY - 12, 12), Math.max(12, boxHeight - 172))}px`,
      }
    : undefined;

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-[#eef3fa] dark:bg-[#070b14] ${className}`}
      role="region"
      aria-label={ariaLabel}
    >
      {/* Isolated WebGL canvas container */}
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Crisp Persian RTL Raycaster Tooltip (solid/rgba surface, zero backdrop-filter over WebGL) */}
      {tooltip && tooltipStyle && (
        <div
          style={tooltipStyle}
          className="pointer-events-none absolute z-20 w-[238px] rounded-xl border border-slate-300/90 dark:border-slate-700/90 bg-white/95 dark:bg-[#0a101d]/95 p-3 text-xs text-slate-800 dark:text-slate-100 shadow-lg"
        >
          {tooltip.content}
        </div>
      )}

      {/* WebGL Context Lost Graceful Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#eef3fa]/95 dark:bg-[#070b14]/95 px-6 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            ارتباط گرافیکی نمودار سه‌بعدی موقتاً قطع شد.
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            در حال بازیابی خودکار صحنهٔ WebGL…
          </p>
        </div>
      )}

      {/* Compact Bottom Camera Dock */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <span className="pointer-events-auto select-none rounded-lg bg-white/90 dark:bg-slate-950/85 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800/90 whitespace-nowrap">
          چرخش سه‌بعدی با لمس یا ماوس · لمس نقاط برای جزئیات
        </span>

        <div className="pointer-events-auto flex items-center gap-1 rounded-lg bg-white/90 dark:bg-slate-950/85 p-1 border border-slate-200/80 dark:border-slate-800/90">
          <button
            type="button"
            onClick={toggleWheelZoom}
            title={wheelZoom ? 'قفل زوم اسکرول (اسکرول آزاد صفحه)' : 'فعال‌سازی زوم با اسکرول ماوس'}
            aria-label={wheelZoom ? 'قفل زوم اسکرول' : 'فعال‌سازی زوم با اسکرول ماوس'}
            className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              wheelZoom
                ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            {wheelZoom ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            <span className="hidden sm:inline">زوم اسکرول</span>
          </button>
          <button
            type="button"
            onClick={toggleAutoRotate}
            title={autoRotate ? 'توقف چرخش خودکار' : 'چرخش خودکار'}
            aria-label={autoRotate ? 'توقف چرخش خودکار' : 'چرخش خودکار'}
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => controllerRef.current?.zoomBy(0.82)}
            title="بزرگ‌نمایی"
            aria-label="بزرگ‌نمایی"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => controllerRef.current?.zoomBy(1.22)}
            title="کوچک‌نمایی"
            aria-label="کوچک‌نمایی"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => controllerRef.current?.resetCamera()}
            title="بازنشانی دوربین"
            aria-label="بازنشانی دوربین"
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">بازنشانی</span>
          </button>
        </div>
      </div>
    </div>
  );
}
