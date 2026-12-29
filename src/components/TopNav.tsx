import { useState } from 'react';
import { scrollToChapter } from '../hooks/scrollToChapter';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { BRAND_SIGNATURE } from '../data/volumes';
import type { ThemeMode } from '../data/types';

interface TopNavProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const NAV_LINKS = [
  { href: '#hero', label: 'خانه' },
  { href: '#vol1', label: 'جلد ۱ · داستان موتورها' },
  { href: '#vol2', label: 'جلد ۲ · منطق موتورها' },
  { href: '#vol3', label: 'جلد ۳ · کارنامه و نمودارها' },
  { href: '#vol4', label: 'جلد ۴ · خوشه‌بندی' },
] as const;

export function TopNav({ theme, onToggleTheme }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (href: string) => {
    setMobileOpen(false);
    const target = document.querySelector(href);
    if (target) {
      scrollToChapter(target);
    }
  };

  return (
    <header className="fixed inset-x-0 top-0 z-[90] border-b border-slate-200/80 dark:border-slate-800/80 bg-[#f5f7fb]/88 dark:bg-[#070B14]/88 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('#hero');
          }}
          className="font-signature text-lg font-bold tracking-wider text-slate-950 dark:text-slate-50 whitespace-nowrap shrink-0 hover:text-sky-600 dark:hover:text-[#D4AF37] transition-colors"
        >
          {BRAND_SIGNATURE}
        </a>

        {/* Zone 2: 5 Concise Single-Line RTL Nav Links */}
        <nav
          aria-label="ناوبری اصلی"
          className="hidden md:flex items-center gap-6 text-[13px] font-medium text-slate-600 dark:text-slate-300"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(link.href);
              }}
              className="relative py-1 whitespace-nowrap shrink-0 hover:text-slate-950 dark:hover:text-white transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:origin-right after:scale-x-0 after:bg-[#D4AF37] after:transition-transform hover:after:scale-x-100"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Light/Dark Theme Toggle + Mobile Drawer Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تیره'}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300/90 dark:border-slate-700/90 bg-white dark:bg-slate-900 px-3.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-sky-500/70 dark:hover:border-[#D4AF37]/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>تم روشن</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-slate-700" />
                <span>تم تیره</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'بستن منو' : 'باز کردن منو'}
            aria-expanded={mobileOpen}
            className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-300/90 dark:border-slate-700/90 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200/80 dark:border-slate-800/80 bg-[#f5f7fb]/98 dark:bg-[#070B14]/98 px-4 py-3">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(link.href);
                }}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
