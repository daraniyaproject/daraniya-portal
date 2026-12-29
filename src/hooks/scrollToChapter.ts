export function scrollToChapter(target: Element | null): void {
  if (!target) return;
  const main = target.parentElement;
  if (main?.tagName !== 'MAIN' || target.tagName !== 'SECTION') {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  // Sticky elements report their current position, not their original place
  // in the document. Sum the normal-flow chapter and pause heights instead.
  let top = main.getBoundingClientRect().top + window.scrollY;
  for (const child of Array.from(main.children)) {
    if (child === target) break;
    top += child.getBoundingClientRect().height;
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({
    top: Math.max(0, top),
    left: 0,
    behavior: reduced ? 'auto' : 'smooth',
  });
}
