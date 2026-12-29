import { textOf, type HNode } from './typography';

/** Annotates each table with its nearest heading (and a lead-in line when
 *  two tables share one heading). For the clustering volume, inserts a slot
 *  for the 3D cloud at the end of the map-reading section. */
function make(mode: 'tables' | 'cloud') {
  return () => (tree: unknown) => {
    const kids = (tree as HNode).children ?? [];
    if (mode === 'cloud') {
      const start = kids.findIndex((k) => k.tagName === 'h2' && /PCA/.test(textOf(k)));
      let at = kids.length;
      if (start >= 0) {
        const next = kids.findIndex((k, i) => i > start && k.tagName === 'h2');
        if (next >= 0) {
          at = next;
          let prev = next - 1;
          while (prev > start && kids[prev].type === 'text') prev--;
          if (kids[prev].tagName === 'hr') at = prev;
        }
      }
      kids.splice(at, 0, { type: 'element', tagName: 'div', properties: { dataCloudSlot: 'true' }, children: [] });
      return;
    }
    let heading = '';
    let lead = '';
    let used = 0;
    for (const k of kids) {
      if (/^h[1-6]$/.test(k.tagName ?? '')) { heading = textOf(k).trim(); lead = ''; used = 0; }
      else if (k.tagName === 'p') lead = textOf(k).trim();
      else if (k.tagName === 'table') {
        k.properties = { ...k.properties, dataTitle: heading };
        if (used > 0 && lead.length <= 90) {
          const span = /(?:افق|دورهٔ|دوره)\s+(.+?)(?:\s+نیز|\s+هم|:|$)/.exec(lead);
          k.properties.dataNote = span ? span[1].trim() : lead.replace(/[:：]\s*$/, '');
        }
        used++;
      }
    }
  };
}

export const rehypeTableTitles = make('tables');
export const rehypeCloudSlot = make('cloud');
