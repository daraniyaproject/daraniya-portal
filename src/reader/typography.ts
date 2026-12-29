// Rendering-only typography fixes for Persian Markdown. The source text is
// never changed: words are only wrapped in spans or joined with no-break spaces.

export interface HNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HNode[];
}

const NBSP = '\u00A0';
const FA = /[\u0621-\u064A\u067E-\u06D3]/; // Persian/Arabic letters, no digits
const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const NUM = /^[+\-−±~≈<>≤≥]?\s?[$€]?[+\-−]?[$€]?[0-9۰-۹][0-9۰-۹.,٬٫]*\s?(%|٪|R|x|×)?\+?$/;
const UNITS = 'دلار|دلاری|معامله|معاملات|ماه|ماهه|چارت|درصد|سال|ساله|روز|روزه|دقیقه|دقیقه‌ای|ساعت|ساعته|ساعتی|برابر|کندل|خوشه|ویژگی|برگ|واحد|نقطه|پیپ|هفته|مورد|بار|موتور';
const UNIT_RE = new RegExp('^\\s+(' + UNITS + ')(?=$|[\\s،؛:.!؟)»"])');

export function textOf(n: HNode): string {
  if (n.type === 'text') return n.value ?? '';
  return (n.children ?? []).map(textOf).join('');
}

const txt = (value: string): HNode => ({ type: 'text', value });
const span = (cls: string, children: HNode[], dir?: string): HNode => {
  const el: HNode = { type: 'element', tagName: 'span', properties: { className: [cls] }, children };
  if (dir) el.properties!.dir = dir;
  return el;
};

/** A group that moves to the next line as one piece. */
function keep(children: HNode[], dir?: string): HNode {
  return span('md-keep', [span('md-keep-in', children)], dir);
}

function isKeep(n: HNode | undefined) {
  const c = n?.properties?.className as string[] | undefined;
  return n?.tagName === 'span' && !!c && c[0] === 'md-keep';
}

function isCode(n: HNode | undefined) {
  return !!n && n.tagName === 'code';
}

/** Inline element that is visually one code chip, possibly bold or italic. */
function isChip(n: HNode | undefined): boolean {
  if (!n || n.type !== 'element') return false;
  if (isCode(n)) return true;
  return (n.tagName === 'strong' || n.tagName === 'em') && n.children?.length === 1 && isChip(n.children[0]);
}

const isNumChip = (n: HNode | undefined) => isChip(n) && NUM.test(textOf(n!).trim());

// ---------- 1. Parenthesised groups ----------

function splitParens(nodes: HNode[]): HNode[] {
  const out: HNode[] = [];
  for (const n of nodes) {
    if (n.type !== 'text' || !/[()]/.test(n.value ?? '')) {
      out.push(n);
      continue;
    }
    for (const part of (n.value ?? '').split(/([()])/)) if (part) out.push(txt(part));
  }
  return out;
}

function merge(nodes: HNode[]): HNode[] {
  const out: HNode[] = [];
  for (const n of nodes) {
    const last = out[out.length - 1];
    if (n.type === 'text') {
      if (!n.value) continue;
      if (last?.type === 'text') {
        out[out.length - 1] = txt((last.value ?? '') + n.value);
        continue;
      }
    }
    out.push(n);
  }
  return out;
}

function wrapGroup(inner: HNode[], heading: boolean): HNode[] {
  const body = textOf({ type: 'root', children: inner });
  const len = body.trim().length;
  const pureLtr = !RTL.test(body);
  const hasChip = inner.some(isChip);
  if (len === 0) return [txt('('), ...inner, txt(')')];

  const limit = pureLtr ? 60 : hasChip ? 34 : heading ? 30 : 24;
  if (len <= limit) {
    return [keep(merge([txt('('), ...inner, txt(')')]), pureLtr ? 'ltr' : 'rtl')];
  }

  // Long group: ordinary wrapping inside, but never right after "(" or before ")".
  const nodes = merge(inner.map((n) => ({ ...n })));
  const head: HNode[] = [txt('(')];
  const first = nodes[0];
  if (first?.type === 'text') {
    const m = /^(\s*)(\S+)/.exec(first.value ?? '');
    if (m) {
      head.push(txt((m[1] ? NBSP : '') + m[2]));
      first.value = (first.value ?? '').slice(m[0].length);
    } else {
      nodes.shift();
      if (nodes[0]) head.push(txt(NBSP), nodes.shift()!);
    }
  } else if (first && (isChip(first) || textOf(first).length <= 24)) {
    head.push(nodes.shift()!);
  }
  const tail: HNode[] = [txt(')')];
  const rest = merge(nodes);
  const last = rest[rest.length - 1];
  if (head.length === 1) return [txt('('), ...rest, txt(')')];
  if (last?.type === 'text') {
    const m = /(\S+)(\s*)$/.exec(last.value ?? '');
    if (m) {
      tail.unshift(txt(m[1] + (m[2] ? NBSP : '')));
      last.value = (last.value ?? '').slice(0, m.index);
    } else {
      rest.pop();
      const prev = rest[rest.length - 1];
      if (prev && textOf(prev).length <= 24) tail.unshift(rest.pop()!, txt(NBSP));
    }
  } else if (last && (isChip(last) || textOf(last).length <= 24)) {
    tail.unshift(rest.pop()!);
  }
  return merge([keep(merge(head)), ...rest, keep(merge(tail))]);
}

function groupParens(nodes: HNode[], heading: boolean): HNode[] {
  if (!nodes.some((n) => n.type === 'text' && n.value?.includes('('))) return nodes;
  const toks = splitParens(nodes);
  const out: HNode[] = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.type === 'text' && t.value === '(') {
      let depth = 0;
      let j = i;
      for (; j < toks.length; j++) {
        const v = toks[j].type === 'text' ? toks[j].value : '';
        if (v === '(') depth++;
        else if (v === ')' && --depth === 0) break;
        if (toks[j].tagName === 'br') { j = toks.length; break; }
      }
      if (j < toks.length) {
        const inner = merge(toks.slice(i + 1, j));
        const top = textOf({ type: 'root', children: inner }).length > 24 ? groupParens(inner, heading) : inner;
        out.push(...wrapGroup(top, heading));
        i = j;
        continue;
      }
    }
    out.push(t);
  }
  return merge(out);
}

// ---------- 2. Numbers, units and punctuation ----------

function glueInline(nodes: HNode[]): HNode[] {
  const list = nodes.map((n) => ({ ...n }));
  const out: HNode[] = [];
  for (let i = 0; i < list.length; i++) {
    const n = list[i];
    if (!isChip(n) && !isKeep(n)) {
      out.push(n);
      continue;
    }
    const group: HNode[] = [n];
    let len = textOf(n).length;

    if (isNumChip(n)) {
      // "۱.۵ تا ۱.۹", "۱۶ تا ۲۲"
      while (list[i + 1]?.type === 'text' && /^\s+(تا|–)\s+$/.test(list[i + 1].value ?? '') && isNumChip(list[i + 2])) {
        const add = 4 + textOf(list[i + 2]).length;
        if (len + add > 18) break;
        group.push(txt(' ' + (list[i + 1].value ?? '').trim() + ' '), list[i + 2]);
        len += add;
        i += 2;
      }
      const next = list[i + 1];
      if (next?.type === 'text') {
        const m = UNIT_RE.exec(next.value ?? '');
        if (m && len + m[1].length <= 20) {
          group.push(txt(NBSP + m[1]));
          next.value = (next.value ?? '').slice(m[0].length);
          len += m[1].length;
        }
      }
    }

    // Keep closing punctuation attached to the chip before it.
    const next = list[i + 1];
    if (next?.type === 'text' && len <= 28) {
      const m = /^[،؛.,:;!?؟»…]+/.exec(next.value ?? '');
      if (m) {
        group.push(txt(m[0]));
        next.value = (next.value ?? '').slice(m[0].length);
      }
    }
    const prev = out[out.length - 1];
    if (prev?.type === 'text' && prev.value?.endsWith('«') && len <= 28) {
      prev.value = prev.value.slice(0, -1);
      group.unshift(txt('«'));
    }
    out.push(group.length > 1 ? keep(merge(group)) : n);
  }
  return merge(out).map((n) => {
    if (n.type !== 'text') return n;
    let v = n.value ?? '';
    // Plain-text numbers stay with their unit and their range partner.
    v = v.replace(new RegExp('([0-9۰-۹](?:[%٪])?)\\s+(' + UNITS + ')(?=$|[\\s،؛:.!؟)»"])', 'g'), '$1' + NBSP + '$2');
    v = v.replace(/([0-9۰-۹][%٪]?)\s+تا\s+([0-9۰-۹])/g, '$1' + NBSP + 'تا' + NBSP + '$2');
    return txt(v);
  });
}

/** Isolate signed or percent LTR numbers written as plain text. */
function isolatePlainNumbers(nodes: HNode[]): HNode[] {
  const re = /[+\-−]\$?[0-9][0-9,]*(?:\.[0-9]+)?(?:%|R)?|\$[0-9][0-9,]*(?:\.[0-9]+)?|[0-9][0-9,]*(?:\.[0-9]+)?%/g;
  const out: HNode[] = [];
  for (const n of nodes) {
    if (n.type !== 'text' || !n.value) { out.push(n); continue; }
    const v = n.value;
    let at = 0;
    for (const m of v.matchAll(re)) {
      const idx = m.index ?? 0;
      if (idx > 0 && /[A-Za-z0-9_]/.test(v[idx - 1])) continue;
      if (idx > at) out.push(txt(v.slice(at, idx)));
      out.push(span('md-num', [txt(m[0])], 'ltr'));
      at = idx + m[0].length;
    }
    out.push(txt(v.slice(at)));
  }
  return out.filter((n) => n.type !== 'text' || n.value);
}

// ---------- 3. Headings ----------

const EMOJI_LEAD = /^((?:[\p{Extended_Pictographic}\u2600-\u27BF][\p{Extended_Pictographic}\u200D\uFE0F\u{1F3FB}-\u{1F3FF}]*)+)\s+/u;

function fixHeading(nodes: HNode[]): HNode[] {
  let list = nodes.map((n) => ({ ...n }));

  // Emoji stays glued to the first word.
  const first = list[0];
  if (first?.type === 'text') {
    const v = first.value ?? '';
    const m = EMOJI_LEAD.exec(v);
    if (m) {
      const rest = v.slice(m[0].length);
      const w = /^[^\s(]+/.exec(rest);
      if (w && w[0].length <= 22) {
        list = [keep([txt(m[1] + ' ' + w[0])]), txt(rest.slice(w[0].length)), ...list.slice(1)];
      } else if (!rest.trim() && list[1] && textOf(list[1]).length <= 22) {
        list = [keep([txt(m[1] + ' '), list[1]]), ...list.slice(2)];
      } else {
        first.value = m[1] + NBSP + rest;
      }
      list = merge(list);
    }
  }

  for (const n of list) {
    if (n.type !== 'text') continue;
    let v = n.value ?? '';
    // A dash never opens a line; short connectors travel with the next word.
    v = v.replace(/ +([—–·])/g, NBSP + '$1');
    v = v.replace(/(^| )(و|در|از|به|با|بر|تا|که|نه) (?=\S)/g, '$1$2' + NBSP);
    // Short numbers inside headings stay with a neighbour.
    v = v.replace(/(\S{2,8}) ([0-9۰-۹]{1,4})(?=$|[ ؟?!:،])/g, '$1' + NBSP + '$2');
    n.value = v;
  }

  // Fallback for browsers without text-wrap:balance — the last word never sits alone.
  const lastIdx = list.length - 1;
  const last = list[lastIdx];
  if (last?.type === 'text') {
    const v = last.value ?? '';
    const m = /^([\s\S]*\S) (\S{1,14})$/.exec(v);
    if (m) {
      const prevWord = /([^ ]+)$/.exec(m[1])?.[1] ?? '';
      const hasEarlierBreak = / /.test(m[1]);
      if (hasEarlierBreak && prevWord.length + m[2].length <= 20) last.value = m[1] + NBSP + m[2];
    } else if (lastIdx > 0 && /^ \S{2,14}$/.test(v) && isChip(list[lastIdx - 1]) && textOf(list[lastIdx - 1]).length + v.length <= 20) {
      const prev = list[lastIdx - 1];
      list.splice(lastIdx - 1, 2, keep([prev, last]));
    }
  } else if (last && lastIdx > 0 && list[lastIdx - 1].type === 'text' && (isChip(last) || last.tagName === 'strong')) {
    const prev = list[lastIdx - 1];
    const v = prev.value ?? '';
    const m = /^([\s\S]*\S )(\S{2,12}) $/.exec(v);
    if (m && m[2].length + textOf(last).length <= 20) {
      prev.value = m[1];
      list.splice(lastIdx, 1, keep([txt(m[2] + ' '), last]));
    }
  }
  return list;
}

const INLINE_PARENTS = new Set(['p', 'li', 'td', 'th', 'strong', 'em', 'a', 'del', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'span']);

const isLabel = (p?: HNode) => !!p && (p.tagName === 'p' || p.tagName === 'li') && p.children?.length === 1 && p.children[0].tagName === 'strong';

/** "Persian title (LTR term)": break between the two parts, never inside the title. */
function splitTitle(kids: HNode[]): HNode[] | null {
  if (kids.length < 2) return null;
  const last = kids[kids.length - 1];
  if (!isKeep(last) || !textOf(last).startsWith('(') || !textOf(last).endsWith(')')) return null;
  const lead = kids.slice(0, -1).map((n) => ({ ...n }));
  const end = lead[lead.length - 1];
  if (end.type !== 'text' || !/\s$/.test(end.value ?? '')) return null;
  end.value = end.value!.trimEnd();
  const len = lead.map(textOf).join('').length;
  if (!FA.test(lead.map(textOf).join(''))) return null;
  return [span(len <= 34 ? 'md-title' : 'md-title long', fixHeading(lead)), txt(' '), last];
}

function walk(node: HNode, inHeading: boolean, inCell: boolean, title = false) {
  if (!node.children) return;
  const tag = node.tagName ?? '';
  if (tag === 'pre' || tag === 'code') return;
  const label = isLabel(node);
  const heading = inHeading || title || /^h[1-6]$/.test(tag);
  const cell = inCell || tag === 'td' || tag === 'th';
  for (const c of node.children) walk(c, heading || label, cell, label);
  if (!INLINE_PARENTS.has(tag)) return;
  let kids = groupParens(node.children, heading);
  if (!cell) kids = isolatePlainNumbers(glueInline(kids));
  if (/^h[1-6]$/.test(tag)) kids = splitTitle(kids) ?? merge(fixHeading(kids));
  else if (title && !cell) kids = splitTitle(kids) ?? (textOf(node).length <= 80 ? merge(fixHeading(kids)) : kids);
  node.children = kids;
}

export function markCode(node: HNode, inPre = false) {
  if (node.tagName === 'code' && !inPre) {
    const t = textOf(node);
    node.properties = node.properties ?? {};
    node.properties.dir = FA.test(t) ? 'rtl' : 'ltr';
    node.properties.dataInline = 'true';
    if (t.length > 22) node.properties.dataLong = 'true';
    return;
  }
  node.children?.forEach((c) => markCode(c, inPre || node.tagName === 'pre'));
}

export function rehypePersianTypography() {
  return (tree: unknown) => {
    const root = tree as HNode;
    markCode(root);
    walk(root, false, false);
  };
}
