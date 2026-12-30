import {
  createContext,
  isValidElement,
  useContext,
  memo,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowRight,
  Box,
  ChevronDown,
  ChevronUp,
  List,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import type { ResultsData, ThemeMode, VolumeId } from '../data/types';
import { ClusterHeatmap, ClusterPerformance } from './vol4/ClusterInsights';
import { ClusterRoster3D } from './vol4/ClusterRoster3D';
import {
  ARTWORK_URLS,
  AUTHOR_SIGNATURE,
  BRAND_SIGNATURE,
  LUXURY_PALETTE,
  VOLUME_MARKDOWN_URLS,
  VOLUMES_METADATA,
} from '../data/volumes';
import { LuxuryArtworkStage } from './LuxuryArtworkStage';
import { rehypePersianTypography, textOf, type HNode } from '../reader/typography';
import { rehypeCloudSlot, rehypeTableTitles } from '../reader/rehypeSlots';
import { TableChart, type TablePeriod } from '../reader/TableChart';
import { CombinedEquityChart, UnifiedMonthlyChart } from '../reader/Vol3MergedCharts';
import { ReaderRoster, WindowCards, type ReaderRosterData } from '../reader/ReaderRoster';
import { ReaderWindowComparison } from '../reader/ReaderWindowComparison';
import type { DaraniyaDatasets } from '../data/types';

const CloudContext = createContext<ReactNode>(null);
const Vol3Context = createContext<(ReaderRosterData & { gray2y: TablePeriod | null; monthly2026: ReactNode }) | null>(null);
const REMARK = [remarkGfm];
const REHYPE_BASE = [rehypePersianTypography];
const REHYPE_VOL3 = [rehypeTableTitles, rehypePersianTypography];
const REHYPE_VOL4 = [rehypeCloudSlot, rehypePersianTypography];

function CloudSlot({ kind }: { kind: string }) {
  const cloud = useContext(CloudContext);
  if (kind === 'true') return <>{cloud}</>;
  // The other clustering charts reuse the data handed to the cloud.
  const results = isValidElement<{ data?: { results: ResultsData } | null; theme?: ThemeMode }>(cloud) ? cloud.props.data?.results : null;
  if (!results) return null;
  if (kind === 'roster3d') {
    const theme = isValidElement<{ theme?: ThemeMode }>(cloud) ? cloud.props.theme ?? 'dark' : 'dark';
    return <ClusterRoster3D id="reader-cluster-roster3d" results={results} theme={theme} />;
  }
  return kind === 'heatmap' ? <ClusterHeatmap id="reader-cluster-heatmap" results={results} /> : <ClusterPerformance id="reader-cluster-performance" results={results} />;
}

function jumpToCloud() {
  document.getElementById('reader-cluster-3d')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const onlyEls = (n?: HNode) => (n?.children ?? []).filter((c) => c.type === 'element');
const clean = (s: string) => s.replace(/\u00a0/g, ' ').trim();

function reactChildren(node: ReactNode): ReactNode[] {
  if (!isValidElement<{ children?: ReactNode }>(node)) return [];
  const c = node.props.children;
  return (Array.isArray(c) ? c : [c]).filter((x) => isValidElement(x));
}

interface VolumeMarkdownReaderProps {
  volumeId: VolumeId;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onBack: () => void;
  onSelectVolume: (nextId: VolumeId) => void;
  cloud?: ReactNode;
  roster?: ReaderRosterData;
  rosterAnchor?: string | null;
}

interface TocHeading {
  id: string;
  level: 1 | 2 | 3;
  text: string;
}

/** Module-level cache so revisiting a volume opens instantaneously */
const markdownCache = new Map<VolumeId, string>();

const VOLUME_ACCENTS: Record<VolumeId, string> = {
  vol1: LUXURY_PALETTE.iceCyan,
  vol2: LUXURY_PALETTE.emeraldJade,
  vol3: LUXURY_PALETTE.champagneGold,
  vol4: LUXURY_PALETTE.amethyst,
};

function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\s+#+\s*$/, '')
    .trim();
}

function normalizeHeadingKey(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function extractReactText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractReactText).join('');
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractReactText(node.props.children);
  }
  return '';
}

function extractHeadings(markdown: string): TocHeading[] {
  const lines = markdown.split(/\r?\n/);
  const headings: TocHeading[] = [];
  let inFence = false;
  let counter = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(`{3,}|~{3,})/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (!match) continue;

    const level = match[1].length as 1 | 2 | 3;
    const text = stripInlineMarkdown(match[2]);
    if (!text) continue;

    counter += 1;
    headings.push({
      id: `doc-h-${counter}`,
      level,
      text,
    });
  }

  return headings;
}

export function VolumeMarkdownReader({
  volumeId,
  theme,
  onToggleTheme,
  onBack,
  onSelectVolume,
  cloud,
  roster,
  rosterAnchor,
}: VolumeMarkdownReaderProps) {
  const [markdown, setMarkdown] = useState<string | null>(
    () => markdownCache.get(volumeId) ?? null,
  );
  const [loading, setLoading] = useState<boolean>(
    () => !markdownCache.has(volumeId),
  );
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);
  const [activeHeadingId, setActiveHeadingId] = useState<string>('');
  const [mobileTocOpen, setMobileTocOpen] = useState<boolean>(false);

  const volumeMeta =
    VOLUMES_METADATA.find((v) => v.id === volumeId) ?? VOLUMES_METADATA[0];
  const markdownUrl = VOLUME_MARKDOWN_URLS[volumeId];
  const artworkUrl = ARTWORK_URLS[volumeId];
  const accentHex = VOLUME_ACCENTS[volumeId];

  // Fetch complete original Markdown live from GitHub Raw URL
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setMobileTocOpen(false);

    const cached = markdownCache.get(volumeId);
    if (cached && reloadNonce === 0) {
      setMarkdown(cached);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(markdownUrl, {
      signal: controller.signal,
      cache: 'no-cache',
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.text();
      })
      .then((text) => {
        markdownCache.set(volumeId, text);
        setMarkdown(text);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof Error ? err.message : 'خطا در دریافت متن کامل جلد';
        setError(msg);
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [volumeId, markdownUrl, reloadNonce]);

  // Escape key returns smoothly to the portal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  const headings = useMemo(
    () => (markdown ? extractHeadings(markdown) : []),
    [markdown],
  );

  // Track active heading in viewport for sticky Table of Contents
  useEffect(() => {
    if (headings.length === 0) return;
    setActiveHeadingId(headings[0].id);

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveHeadingId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-88px 0px -70% 0px',
        threshold: 0,
      },
    );

    const elements: HTMLElement[] = [];
    for (const h of headings) {
      const el = document.getElementById(h.id);
      if (el) {
        observer.observe(el);
        elements.push(el);
      }
    }

    return () => {
      observer.disconnect();
    };
  }, [headings, markdown]);

  // Deep link (#charts-23): scroll to the roster once the volume text is rendered.
  useEffect(() => {
    if (!rosterAnchor || loading || markdown === null) return;
    let tries = 0;
    let timer = 0;
    const go = () => {
      const el = document.getElementById(rosterAnchor);
      if (el) {
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
        if (tries++ < 6) timer = window.setTimeout(go, 350);
      } else if (tries++ < 20) {
        timer = window.setTimeout(go, 150);
      }
    };
    timer = window.setTimeout(go, 200);
    return () => window.clearTimeout(timer);
  }, [rosterAnchor, loading, markdown, volumeId]);

  const scrollToHeading = (id: string) => {
    setMobileTocOpen(false);
    setActiveHeadingId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div
      dir="rtl"
      className="portal-root min-h-screen bg-[#f5f7fb] text-[#0b1120] dark:bg-[#070B14] dark:text-[#f1f5f9]"
    >
      {/* Sticky Top Reader Bar */}
      <header className="sticky top-0 z-50 border-b border-slate-200/85 dark:border-slate-800/85 bg-[#f5f7fb]/92 dark:bg-[#070B14]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300/90 dark:border-slate-700/90 bg-white dark:bg-slate-900 px-3.5 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:border-sky-500/70 dark:hover:border-[#D4AF37]/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>بازگشت به پورتال</span>
            </button>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
              <span className="font-bold text-slate-900 dark:text-[#D4AF37] shrink-0">
                {volumeMeta.numberFa}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate text-slate-700 dark:text-slate-200 font-medium">
                {volumeMeta.title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headings.length > 0 && (
              <button
                type="button"
                onClick={() => setMobileTocOpen((v) => !v)}
                className="inline-flex lg:hidden h-9 items-center gap-1.5 rounded-lg border border-slate-300/90 dark:border-slate-700/90 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
              >
                <List className="h-3.5 w-3.5" />
                <span>فهرست</span>
                {mobileTocOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تیره'}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300/90 dark:border-slate-700/90 bg-white dark:bg-slate-900 px-3.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-sky-500/70 dark:hover:border-[#D4AF37]/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span className="hidden sm:inline">تم روشن</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-700" />
                  <span className="hidden sm:inline">تم تیره</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile Table of Contents */}
        {mobileTocOpen && headings.length > 0 && (
          <div className="lg:hidden border-t border-slate-200/80 dark:border-slate-800/80 bg-[#f5f7fb] dark:bg-[#0B111E] px-4 py-3 max-h-[55vh] overflow-y-auto">
            <p className="mb-2 text-xs font-bold text-slate-900 dark:text-slate-100">
              فهرست مطالب ({headings.length})
            </p>
            <nav aria-label="فهرست مطالب جلد" className="space-y-1">
              {headings.map((h) => {
                const isActive = h.id === activeHeadingId;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => scrollToHeading(h.id)}
                    className={`block w-full rounded-lg py-1.5 text-right text-xs transition-colors cursor-pointer ${
                      h.level === 1
                        ? 'pr-2 font-bold'
                        : h.level === 2
                          ? 'pr-3 font-medium'
                          : 'pr-6 text-[11.5px]'
                    } ${
                      isActive
                        ? 'bg-slate-200/80 dark:bg-slate-800/90 text-slate-950 dark:text-[#D4AF37]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                    }`}
                  >
                    {h.text}
                  </button>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      {/* Main Reader Grid: Sticky TOC Sidebar + Full Original Markdown Article */}
      <div className="md-outer mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-start gap-8 lg:gap-10">
          {/* Sticky Table of Contents Sidebar (Desktop) */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-20">
            <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800/85 bg-white/90 dark:bg-[#0B111E] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 pb-2.5">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  فهرست مطالب
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {headings.length > 0 ? `${headings.length} سرفصل` : volumeMeta.numberFa}
                </span>
              </div>

              {loading && (
                <div className="space-y-2 py-1">
                  {Array.from({ length: 7 }).map((_, idx) => (
                    <div key={idx} className="h-4 w-full rounded shimmer-bar" />
                  ))}
                </div>
              )}

              {!loading && headings.length > 0 && (
                <nav
                  aria-label="فهرست مطالب جلد"
                  className="max-h-[calc(100vh-14rem)] overflow-y-auto space-y-1 pl-1"
                >
                  {headings.map((h) => {
                    const isActive = h.id === activeHeadingId;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => scrollToHeading(h.id)}
                        className={`block w-full rounded-lg py-1.5 text-right text-xs leading-relaxed transition-colors cursor-pointer ${
                          h.level === 1
                            ? 'pr-2.5 font-bold'
                            : h.level === 2
                              ? 'pr-3 font-medium'
                              : 'pr-6 text-[11.5px]'
                        } ${
                          isActive
                            ? 'bg-slate-100 dark:bg-[#131C30] text-slate-950 dark:text-[#D4AF37]'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-900/70 hover:text-slate-950 dark:hover:text-slate-100'
                        }`}
                      >
                        {h.text}
                      </button>
                    );
                  })}
                </nav>
              )}

              {/* Quick Switch Between Volumes 1-4 */}
              <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-3">
                <p className="mb-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  سایر جلدها
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {VOLUMES_METADATA.map((v) => {
                    const current = v.id === volumeId;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => onSelectVolume(v.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          current
                            ? 'bg-slate-950 dark:bg-[#D4AF37] text-white dark:text-[#070B14]'
                            : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800'
                        }`}
                      >
                        {v.numberFa}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </aside>

          {/* Main Full-Volume Editorial Article Column */}
          <article className="lg:col-span-9 min-w-0 space-y-8">
            {/* Editorial Top Metadata & Full Uncropped 16:9 Artwork */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-signature font-bold text-slate-900 dark:text-[#D4AF37]">
                  {BRAND_SIGNATURE}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {volumeMeta.numberFa}
                </span>
                <span aria-hidden="true">·</span>
                <span>{volumeMeta.dateLabel}</span>
              </div>

              <LuxuryArtworkStage
                src={artworkUrl}
                alt={`تصویر استودیویی ${volumeMeta.numberFa}: ${volumeMeta.title}`}
                caption={`${volumeMeta.numberFa} · ${volumeMeta.title}`}
                accentHex={accentHex}
                priority />
            {volumeId === 'vol4' && cloud && !loading && !error && (
              <button
                type="button"
                onClick={jumpToCloud}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 dark:bg-[#A78BFA] px-4 py-3 text-sm font-bold text-white dark:text-[#070B14] cursor-pointer"
              >
                <Box className="h-4 w-4 shrink-0" />
                <span>دیدن نمودار سه‌بعدی خوشه‌بندی</span>
              </button>
            )}
            </div>

            {/* Loading State */}
            {loading && (
              <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800/85 bg-white dark:bg-[#0B111E] p-6 sm:p-10 space-y-5">
                <div className="h-8 w-2/3 rounded-lg shimmer-bar" />
                <div className="h-4 w-full rounded shimmer-bar" />
                <div className="h-4 w-11/12 rounded shimmer-bar" />
                <div className="h-4 w-4/5 rounded shimmer-bar" />
                <div className="h-36 w-full rounded-xl shimmer-bar" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  در حال دریافت متن کامل و بدون حذفیات {volumeMeta.numberFa} از مخزن مستندات…
                </p>
              </div>
            )}

            {/* Error State */}
            {!loading && error && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-300/80 dark:border-rose-900/80 bg-rose-50/70 dark:bg-rose-950/25 p-8 text-center space-y-4"
              >
                <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
                  امکان بارگذاری متن کامل {volumeMeta.numberFa} فراهم نشد ({error}).
                </p>
                <button
                  type="button"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>تلاش مجدد</span>
                </button>
              </div>
            )}

            {/* Complete Original Markdown Content (Verbatim, Zero Omissions) */}
            {!loading && !error && markdown !== null && (
              <CloudContext.Provider value={volumeId === 'vol4' ? cloud : null}>
              <MarkdownArticleBody key={volumeId} volumeId={volumeId} markdown={markdown} headings={headings} roster={roster} />
            </CloudContext.Provider>
            )}

            {/* Bottom Volume Navigation & Editorial Credit */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200/85 dark:border-slate-800/85 pt-6 pb-8">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-white dark:text-[#070B14] hover:bg-slate-800 dark:hover:bg-[#e5c352] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>بازگشت به صفحهٔ اصلی پورتال</span>
              </button>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-signature font-bold text-slate-900 dark:text-[#D4AF37]">
                  {BRAND_SIGNATURE}
                </span>
                <span aria-hidden="true">·</span>
                <span>اثر {AUTHOR_SIGNATURE}</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}

/** Raw Markdown tables in document order, cells as plain text. */
function parseMarkdownTables(markdown: string): { headers: string[]; rows: string[][] }[] {
  const out: { headers: string[]; rows: string[][] }[] = [];
  const lines = markdown.split(/\r?\n/);
  const cells = (l: string) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.replace(/[`*]/g, '').replace(/\s+/g, ' ').trim());
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].trim().startsWith('|') || !/^\|[\s:|-]+\|?\s*$/.test(lines[i + 1].trim())) continue;
    const headers = cells(lines[i]);
    const rows: string[][] = [];
    let j = i + 2;
    for (; j < lines.length && lines[j].trim().startsWith('|'); j++) rows.push(cells(lines[j]));
    out.push({ headers, rows });
    i = j - 1;
  }
  return out;
}

function RawTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="md-table my-7 w-full max-w-full min-w-0 overflow-x-auto rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0B111E] shadow-xs">
      <table className="w-full min-w-[540px] border-collapse text-right text-sm tabular-nums">
        <thead className="bg-slate-100/85 dark:bg-[#11192B] border-b border-slate-200 dark:border-slate-800">
          <tr>{headers.map((h, i) => <th key={i} className="px-4 py-3.5 text-right text-xs sm:text-[13px] font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/75">
          {rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k} className="px-4 py-3 text-right text-[13px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300 align-top">{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

const MarkdownArticleBody = memo(function MarkdownArticleBody({
  volumeId,
  markdown,
  headings,
  roster,
}: {
  volumeId: VolumeId;
  roster?: ReaderRosterData;
  markdown: string;
  headings: TocHeading[];
}) {
  const buckets = new Map<string, string[]>();
  for (const h of headings) {
    const key = `${h.level}::${normalizeHeadingKey(h.text)}`;
    const list = buckets.get(key) ?? [];
    list.push(h.id);
    buckets.set(key, list);
  }

  const consumed = new Map<string, number>();
  const mdTables = useMemo(() => (volumeId === 'vol3' ? parseMarkdownTables(markdown) : []), [volumeId, markdown]);
  const gray2y = mdTables.find((t) => t.headers[0] === 'منطقهٔ ورود' && t.rows.length === 5 && t !== mdTables.find((u) => u.headers[0] === 'منطقهٔ ورود'));
  const t2026 = mdTables.find((t) => /۲۰۲۶/.test(t.headers[0] ?? '') && t.headers.some((h) => /معادل دلاری/.test(h)) && !t.headers.some((h) => /معاملات/.test(h)));
  const resolveHeadingId = (
    level: 1 | 2 | 3,
    children: ReactNode,
  ): string | undefined => {
    const text = normalizeHeadingKey(extractReactText(children));
    const key = `${level}::${text}`;
    const list = buckets.get(key);
    if (!list || list.length === 0) return undefined;
    const idx = consumed.get(key) ?? 0;
    consumed.set(key, idx + 1);
    return list[Math.min(idx, list.length - 1)];
  };

  const components: Components = {
    h1: ({ children }) => {
      const id = resolveHeadingId(1, children);
      return (
        <h1
          id={id}
          className="scroll-mt-24 text-[clamp(1.65rem,2.8vw,2.4rem)] font-extrabold leading-tight text-slate-950 dark:text-white mt-2 mb-6 pb-4 border-b border-slate-200/90 dark:border-slate-800/90 [text-wrap:balance]"
        >
          {children}
        </h1>
      );
    },
    h2: ({ children }) => {
      const id = resolveHeadingId(2, children);
      return (
        <h2
          id={id}
          className="scroll-mt-24 text-[clamp(1.25rem,2vw,1.65rem)] font-extrabold leading-snug text-slate-950 dark:text-[#f8fafc] mt-12 mb-4 pb-2.5 border-b border-slate-200/80 dark:border-slate-800/80"
        >
          {children}
        </h2>
      );
    },
    h3: ({ children }) => {
      const id = resolveHeadingId(3, children);
      return (
        <h3
          id={id}
          className="scroll-mt-24 text-lg sm:text-xl font-bold leading-snug text-slate-900 dark:text-slate-100 mt-8 mb-3"
        >
          {children}
        </h3>
      );
    },
    h4: ({ children }) => (
      <h4 className="scroll-mt-24 text-base font-bold text-slate-800 dark:text-slate-200 mt-6 mb-2.5">
        {children}
      </h4>
    ),
    p: ({ children }) => {
      if (volumeId === 'vol3' && /^در افق دو سالهٔ مشترک نیز همین پنج محله/.test(extractReactText(children).trim())) return null;
      return (
      <p className="my-5 text-[15.5px] sm:text-[16.5px] leading-[2.05] text-slate-700 dark:text-slate-300">
        {children}
      </p>
      );
    },
    ul: ({ children }) => (
      <ul className="my-5 pr-6 list-disc space-y-2.5 text-[15.5px] sm:text-[16px] leading-[1.95] text-slate-700 dark:text-slate-300 marker:text-sky-600 dark:marker:text-[#D4AF37]">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="my-5 pr-6 list-decimal space-y-2.5 text-[15.5px] sm:text-[16px] leading-[1.95] text-slate-700 dark:text-slate-300 marker:font-mono marker:font-semibold marker:text-slate-500 dark:marker:text-slate-400">
        {children}
      </ol>
    ),
    li: ({ children }) => <li className="pl-1">{children}</li>,
    blockquote: ({ children }) => (
      <blockquote className="my-6 rounded-2xl border border-slate-200/90 dark:border-slate-700/75 bg-slate-50/90 dark:bg-[#0B1220] px-5 py-4 text-slate-700 dark:text-slate-200 [&>p]:my-2 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0">
        {children}
      </blockquote>
    ),
    hr: () => (
      <hr className="my-10 border-t border-slate-200/90 dark:border-slate-800/90" />
    ),
    strong: ({ children }) => (
      <strong className="font-bold text-slate-950 dark:text-white">
        {children}
      </strong>
    ),
    em: ({ children }) => (
      <em className="italic text-slate-800 dark:text-slate-200">{children}</em>
    ),
      div: ({ node, children }) =>
        (node as HNode | undefined)?.properties?.dataCloudSlot ? <CloudSlot kind={String((node as HNode).properties!.dataCloudSlot)} /> : <div>{children}</div>,
      a: ({ href, children }) => volumeId === 'vol4' && href?.includes('cursor.com/canvas/') ? (
        <a href="#reader-cluster-3d" onClick={(e) => { e.preventDefault(); jumpToCloud(); }} className="font-medium text-sky-700 dark:text-[#38BDF8] underline decoration-sky-500/40 underline-offset-4">
          {children}
        </a>
      ) : (
      <a
        href={href}
        target={href?.startsWith('#') ? undefined : '_blank'}
        rel={href?.startsWith('#') ? undefined : 'noopener noreferrer'}
        className="font-medium text-sky-700 dark:text-[#38BDF8] underline decoration-sky-500/40 underline-offset-4 hover:text-sky-600 dark:hover:text-[#D4AF37] transition-colors"
      >
        {children}
      </a>
    ),
    table: ({ node, children }) => {
        const table = (
          <div className="md-table my-7 w-full max-w-full min-w-0 overflow-x-auto rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0B111E] shadow-xs">
            <table className="w-full min-w-[540px] border-collapse text-right text-sm tabular-nums">
              {children}
            </table>
          </div>
        );
        if (volumeId !== 'vol3' || !node) return table;
        const title = String((node as unknown as HNode).properties?.dataTitle ?? '');
        const note0 = String((node as unknown as HNode).properties?.dataNote ?? '');
        if (/پنج رنگ/.test(title) && /دو ساله/.test(note0)) return null;
        if (/ردپای ماه‌به‌ماهِ سال ۲۰۲۶/.test(title)) {
          return (
            <p className="rc-pointer" data-monthly-pointer="true">
              نقشهٔ ماه‌به‌ماهِ سال ۲۰۲۶ برای هر چهار موتور و سبد، همراه با معادل دلاری، در نمودار مشترکِ{' '}
              <a href="#vol3-monthly" onClick={(e) => { e.preventDefault(); document.getElementById('vol3-monthly')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="font-medium text-sky-700 dark:text-[#38BDF8] underline decoration-sky-500/40 underline-offset-4">«ماه‌به‌ماهِ دو سال مشترک ۲۰۲۵–۲۰۲۶»</a>
              {' '}آمده است؛ آن‌جا با انتخاب سال ۲۰۲۶ همین عددها دیده می‌شوند.
            </p>
          );
        }
        const n = node as unknown as HNode;
        const rowsOf = (tag: string) => onlyEls(onlyEls(n).find((c) => c.tagName === tag)).map((tr) => onlyEls(tr).map((c) => clean(textOf(c))));
        const headers = rowsOf('thead')[0] ?? [];
        const body = reactChildren((Array.isArray(children) ? children.filter(isValidElement)[1] : null) as ReactNode);
        const cells = body.map((tr) => reactChildren(tr).map((td) => (isValidElement<{ children?: ReactNode }>(td) ? td.props.children : null)));
        const rows = rowsOf('tbody');
        const chart = /پنج رنگ/.test(title) && gray2y ? (
          <TableChart headers={headers} rows={rows} title={title} note="" cells={cells} table={table}
            periods={[{ label: 'تمام تاریخچه', headers, rows, table }, { label: 'دو سالهٔ مشترک', headers: gray2y.headers, rows: gray2y.rows, table: <RawTable headers={gray2y.headers} rows={gray2y.rows} /> }]} />
        ) : /مسیر سرمایهٔ سادهٔ سبد/.test(title) ? (
          <CombinedEquityChart headers={headers} rows={rows} title={title} table={table} />
        ) : /ماه‌به‌ماهِ دو سال مشترک/.test(title) ? (
          <UnifiedMonthlyChart headers={headers} rows={rows} title={title} tables={<>{table}{t2026 && <RawTable headers={t2026.headers} rows={t2026.rows} />}</>} />
        ) : /تک‌تک چارت‌ها/.test(title) ? (
          roster ? <ReaderRoster src={roster} barView={<TableChart headers={headers} rows={rows} title={title} note={note0} cells={cells} table={table} />} />
            : <TableChart headers={headers} rows={rows} title={title} note={note0} cells={cells} table={table} />
        ) : (
          <TableChart headers={headers} rows={rows} title={title} note={note0} cells={cells} table={table} />
        );
        if (/چهار پنجرهٔ زمانی/.test(title)) {
          return (
            <>
              <WindowCards data={roster?.data ?? null} />
              <ReaderWindowComparison vol3={roster?.data?.vol3 ?? null} />
              {chart}
            </>
          );
        }
        return chart;
      },
    thead: ({ children }) => (
      <thead className="bg-slate-100/85 dark:bg-[#11192B] border-b border-slate-200 dark:border-slate-800">
        {children}
      </thead>
    ),
    tbody: ({ children }) => (
      <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/75">
        {children}
      </tbody>
    ),
    tr: ({ children }) => (
      <tr className="hover:bg-slate-50/90 dark:hover:bg-slate-900/55 transition-colors">
        {children}
      </tr>
    ),
    th: ({ children }) => (
      <th className="px-4 py-3.5 text-right text-xs sm:text-[13px] font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="px-4 py-3 text-right text-[13px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300 align-top">
        {children}
      </td>
    ),
    pre: ({ children }) => (
      <pre
        dir="ltr"
        className="my-6 overflow-x-auto rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-950 text-slate-100 p-4 sm:p-5 text-left font-mono text-xs sm:text-[13px] leading-relaxed"
      >
        {children}
      </pre>
    ),
    code: ({ node, children }) => {
        const p = (node as HNode | undefined)?.properties ?? {};
        const isBlock = !p.dataInline;
      if (isBlock) {
        return <code className="font-mono text-slate-100">{children}</code>;
      }
      return (
        <code
            dir={p.dir === 'rtl' ? 'rtl' : 'ltr'}
            data-inline="true"
            data-long={p.dataLong ? 'true' : undefined}
            className="inline-block max-w-full [overflow-wrap:anywhere] rounded-md bg-slate-200/75 dark:bg-slate-800/90 px-1.5 py-0.5 font-mono text-[0.86em] text-slate-900 dark:text-[#38BDF8]"
        >
          {children}
        </code>
      );
    },
  };

  return (
    <div className="md-body rounded-2xl border border-slate-200/85 dark:border-slate-800/85 bg-white dark:bg-[#0B111E] px-5 py-7 sm:px-9 sm:py-10 lg:px-12 lg:py-12">
      <ReactMarkdown
        remarkPlugins={REMARK}
        rehypePlugins={volumeId === 'vol3' ? REHYPE_VOL3 : volumeId === 'vol4' ? REHYPE_VOL4 : REHYPE_BASE}
        components={components}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
});
