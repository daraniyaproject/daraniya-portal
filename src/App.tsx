import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChartsStudioSheet } from './components/ChartsStudioSheet';
import { ClusteringStudioSheet } from './components/ClusteringStudioSheet';
import { HeroSheet } from './components/HeroSheet';
import { TopNav } from './components/TopNav';
import { Volume3EquityCard2D } from './components/Volume3EquityCard2D';
import { VolumeMarkdownReader } from './components/VolumeMarkdownReader';
import { VolumeSheet } from './components/VolumeSheet';
import { ARTWORK_URLS, AUTHOR_SIGNATURE, BRAND_SIGNATURE, LUXURY_PALETTE, VOLUMES_METADATA } from './data/volumes';
import type { ThemeMode, VolumeId } from './data/types';
import { useDaraniyaData } from './hooks/useDaraniyaData';

interface VolumeLayoutConfig {
  artworkUrl: string;
  artworkAccentHex: string;
  visualHeaderNote: string;
  zIndexClass: string;
  surfaceClass: string;
  reverseColumns: boolean;
}

const VOLUME_LAYOUT_CONFIG: VolumeLayoutConfig[] = [
  {
    artworkUrl: ARTWORK_URLS.vol1,
    artworkAccentHex: LUXURY_PALETTE.iceCyan,
    visualHeaderNote: 'رندر استودیویی ۱۶:۹ با پارالاکس تعاملی',
    zIndexClass: 'z-20',
    surfaceClass: 'bg-[#ffffff] dark:bg-[#090E1A]',
    reverseColumns: false,
  },
  {
    artworkUrl: ARTWORK_URLS.vol2,
    artworkAccentHex: LUXURY_PALETTE.emeraldJade,
    visualHeaderNote: 'رندر استودیویی ۱۶:۹ با پارالاکس تعاملی',
    zIndexClass: 'z-30',
    surfaceClass: 'bg-[#f1f5fb] dark:bg-[#0C1220]',
    reverseColumns: true,
  },
  {
    artworkUrl: ARTWORK_URLS.vol3,
    artworkAccentHex: LUXURY_PALETTE.champagneGold,
    visualHeaderNote: 'اثر استودیویی ۱۶:۹ + منحنی زندهٔ دوبعدی و نقاط عطف',
    zIndexClass: 'z-40',
    surfaceClass: 'bg-[#ffffff] dark:bg-[#090E1A]',
    reverseColumns: false,
  },
  {
    artworkUrl: ARTWORK_URLS.vol4,
    artworkAccentHex: LUXURY_PALETTE.amethyst,
    visualHeaderNote: 'رندر استودیویی ۱۶:۹ با پارالاکس تعاملی',
    zIndexClass: 'z-50',
    surfaceClass: 'bg-[#f1f5fb] dark:bg-[#0C1220]',
    reverseColumns: true,
  },
];

function ChapterDwell() {
  return <div aria-hidden="true" className="chapter-dwell" />;
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = window.localStorage.getItem('daraniya-theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [activeReaderVolumeId, setActiveReaderVolumeId] =
    useState<VolumeId | null>(null);
  const [readerAnchor, setReaderAnchor] = useState<string | null>(null);

  // #charts-23 used to be its own section; it now lives inside the Volume 3 reader.
  useEffect(() => {
    const open = () => {
      if (window.location.hash === '#charts-23') {
        setReaderAnchor('charts-23');
        setActiveReaderVolumeId('vol3');
      }
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
  const savedScrollYRef = useRef<number>(0);
  const mainRef = useRef<HTMLElement>(null);

  // Let tall chapters scroll through all of their content before they stick.
  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const chapters = Array.from(
      main.querySelectorAll<HTMLElement>(':scope > section'),
    ).filter((chapter) => chapter.classList.contains('sticky'));

    const update = () => {
      const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
      for (const chapter of chapters) {
        const height = chapter.getBoundingClientRect().height;
        const top = Math.min(0, viewportHeight - height);
        chapter.style.top = String(top) + 'px';
      }
    };

    update();
    const observer = new ResizeObserver(update);
    chapters.forEach((chapter) => observer.observe(chapter));
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    document.fonts?.ready.then(update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, [activeReaderVolumeId]);

  const { data, loading, error, retry } = useDaraniyaData();

  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('daraniya-theme', theme);
    } catch {
      // Ignore storage restrictions in sandboxed iframes
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleOpenVolumeReader = useCallback((volumeId: VolumeId) => {
    savedScrollYRef.current = window.scrollY;
    setActiveReaderVolumeId(volumeId);
  }, []);

  const handleCloseVolumeReader = useCallback(() => {
    const restoreY = savedScrollYRef.current;
    setReaderAnchor(null);
    if (window.location.hash === '#charts-23') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setActiveReaderVolumeId(null);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: restoreY, behavior: 'auto' });
    });
  }, []);

  // Full-Page Persian RTL Markdown Volume Reader
  if (activeReaderVolumeId) {
    return (
      <VolumeMarkdownReader
        volumeId={activeReaderVolumeId}
        theme={theme}
        onToggleTheme={toggleTheme}
        onBack={handleCloseVolumeReader}
        onSelectVolume={(nextId) => setActiveReaderVolumeId(nextId)}
        roster={{ data, loading, error, onRetry: retry, theme }}
        rosterAnchor={readerAnchor}
        cloud={
          <ClusteringStudioSheet
            embedded
            theme={theme}
            data={data}
            loading={loading}
            error={error}
            onRetry={retry}
          />
        }
      />
    );
  }

  return (
    <div className="portal-root min-h-screen bg-[#f5f7fb] text-[#0b1120] dark:bg-[#070B14] dark:text-[#f1f5f9]">
      <TopNav theme={theme} onToggleTheme={toggleTheme} />

      <main ref={mainRef} className="relative">
        {/* Chapter 1: Hero Obsidian Studio Render (Uncropped 16:9) */}
        <HeroSheet
          data={data}
          loading={loading}
          error={error}
          onRetry={retry}
          onOpenRoster={() => {
            savedScrollYRef.current = window.scrollY;
            setReaderAnchor('charts-23');
            setActiveReaderVolumeId('vol3');
          }}
        />
        <ChapterDwell />

        {/* Chapters 2–5: Four Volumes with Uncropped 16:9 Studio Renders & Full Markdown Reader */}
        {VOLUMES_METADATA.map((volume, idx) => {
          const cfg = VOLUME_LAYOUT_CONFIG[idx];
          return (
            <Fragment key={volume.id}>
              <VolumeSheet
                volume={volume}
                artworkUrl={cfg.artworkUrl}
                artworkAccentHex={cfg.artworkAccentHex}
                visualHeaderNote={cfg.visualHeaderNote}
                secondaryVisual={
                  volume.id === 'vol3' ? (
                    <Volume3EquityCard2D
                      vol3={data?.vol3 ?? null}
                      loading={loading}
                    />
                  ) : undefined
                }
                zIndexClass={cfg.zIndexClass}
                surfaceClass={cfg.surfaceClass}
                data={data}
                reverseColumns={cfg.reverseColumns}
                onReadFullVolume={handleOpenVolumeReader}
              />
              <ChapterDwell />
              {volume.id === 'vol3' && (
                <>
                  {/* Volume 3 companions: performance charts 2–4 and the 23 live charts roster */}
                  <ChartsStudioSheet
                    theme={theme}
                    data={data}
                    loading={loading}
                    error={error}
                    onRetry={retry}
                  />
                </>
              )}
              {volume.id === 'vol4' && (
                <>
                  {/* Volume 4 companion: Engine 1 clustering point cloud */}
                  <ClusteringStudioSheet
                    theme={theme}
                    data={data}
                    loading={loading}
                    error={error}
                    onRetry={retry}
                  />
                  <ChapterDwell />
                </>
              )}
            </Fragment>
          );
        })}

        <footer className="relative z-[60] flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200/85 dark:border-slate-800/85 bg-[#f5f7fb] dark:bg-[#070B14] px-4 sm:px-6 lg:px-8 py-7 text-xs text-slate-500 dark:text-slate-400">
          <div className="mx-auto flex w-full max-w-[1380px] flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-signature text-sm font-bold text-slate-950 dark:text-[#D4AF37]">
              {BRAND_SIGNATURE}
            </span>
            <span aria-hidden="true">·</span>
            <span>پورتال مستندات حسابرسی‌شده و تحلیل کمی چهار موتور</span>
          </div>
          <div className="flex items-center gap-2">
            <span>طراحی، معماری و پژوهش:</span>
            <span className="font-signature text-sm font-semibold text-slate-900 dark:text-slate-100">
              {AUTHOR_SIGNATURE}
            </span>
          </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
