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
      // Cluster section: heatmap after the reading guide, scorecard after the summary table.
      const sec = kids.findIndex((k) => k.tagName === 'h2' && textOf(k).includes('چهار شخصیت'));
      if (sec >= 0) {
        const slot = (kind: string): HNode => ({ type: 'element', tagName: 'div', properties: { dataCloudSlot: kind }, children: [] });
        const table = kids.findIndex((k, i) => i > sec && k.tagName === 'table');
        if (table >= 0) kids.splice(table + 1, 0, slot('performance'));
        // 3D cluster train/OOS chart right after the per-cluster scorecard.
        const perf = kids.findIndex((k, i) => i > sec && k.properties?.dataCloudSlot === 'performance');
        if (perf >= 0) kids.splice(perf + 1, 0, slot('roster3d'));
        const first = kids.findIndex((k, i) => i > sec && k.tagName === 'h4');
        if (first >= 0) {
          let lead = first - 1;
          while (lead > sec && kids[lead].type === 'text') lead--;
          kids.splice(kids[lead].tagName === 'p' ? lead : first, 0, slot('heatmap'));
        }
      }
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
