import * as THREE from 'three';

export const MONTHS_24 = [
  '2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-06',
  '2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12',
  '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06',
  '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12',
] as const;

const MONTH_NAMES_FA: Record<string, string> = {
  '01': 'ژانویه',
  '02': 'فوریه',
  '03': 'مارس',
  '04': 'آوریل',
  '05': 'مه',
  '06': 'ژوئن',
  '07': 'ژوئیه',
  '08': 'اوت',
  '09': 'سپتامبر',
  '10': 'اکتبر',
  '11': 'نوامبر',
  '12': 'دسامبر',
};

export function formatMonthFa(ym: string): string {
  const [year, mm] = ym.split('-');
  const mName = MONTH_NAMES_FA[mm] ?? mm;
  return `${mName} ${year}`;
}

/** Unified luxury palette: Ice-Cyan, Emerald-Jade, Champagne-Gold, Amethyst */
export const CLUSTER_COLORS_HEX = [
  0x38bdf8, // C0: Ice-Cyan
  0x10b981, // C1: Emerald-Jade
  0xd4af37, // C2: Champagne-Gold
  0xa78bfa, // C3: Amethyst
] as const;

export const CLUSTER_COLORS_CSS = [
  '#38BDF8',
  '#10B981',
  '#D4AF37',
  '#A78BFA',
] as const;

export const SERIES_DEFS = [
  {
    key: 'PORTFOLIO_4E_23ch',
    shortLabel: 'Portfolio',
    labelFa: 'سبد ترکیبی ۴ موتور (۲۳ چارت)',
    colorHex: 0xd4af37,
    colorCss: '#D4AF37', // Champagne-Gold for Master Portfolio
  },
  {
    key: 'E1_stage40_2_10ch',
    shortLabel: 'E1',
    labelFa: 'موتور ۱ · موج‌سوار (۱۰ چارت)',
    colorHex: 0x38bdf8,
    colorCss: '#38BDF8', // Ice-Cyan
  },
  {
    key: 'E2_v1_2_4ch_DXYgated',
    shortLabel: 'E2',
    labelFa: 'موتور ۲ · بازگشت به تعادل (۴ چارت)',
    colorHex: 0x10b981,
    colorCss: '#10B981', // Emerald-Jade
  },
  {
    key: 'E3_v1_2_4ch',
    shortLabel: 'E3',
    labelFa: 'موتور ۳ · هم‌حرکتی (۴ چارت)',
    colorHex: 0x94a3b8,
    colorCss: '#94A3B8', // Brushed Titanium
  },
  {
    key: 'E4_v1_1_5ch_swapfree',
    shortLabel: 'E4',
    labelFa: 'موتور ۴ · شتاب کریپتو (۵ چارت)',
    colorHex: 0xa78bfa,
    colorCss: '#A78BFA', // Amethyst
  },
] as const;

export const WINDOW_DEFS = [
  { key: '3M_Oct_Dec_2026', shortLabel: '3M', labelFa: 'سه‌ماهه (۳M)' },
  { key: '6M_Jul_Dec_2026', shortLabel: '6M', labelFa: 'شش‌ماهه (۶M)' },
  { key: '1Y_2026', shortLabel: '1Y 2026', labelFa: 'یک‌ساله ۲۰۲۶' },
  { key: '2Y_Common_2025_2026', shortLabel: '2Y', labelFa: 'دوساله ۲۰۲۵–۲۰۲۶' },
] as const;

export function createBillboardLabel(
  text: string,
  options: {
    textColor?: string;
    bgColor?: string;
    borderColor?: string;
    fontSize?: number;
    width?: number;
    height?: number;
    scaleX?: number;
    scaleY?: number;
    maxAnisotropy?: number;
    onTop?: boolean;
  } = {},
): { sprite: THREE.Sprite; texture: THREE.CanvasTexture } {
  const {
    textColor = '#f8fafc',
    bgColor = 'rgba(7, 11, 20, 0.88)',
    borderColor = 'rgba(212, 175, 55, 0.55)',
    fontSize = 36,
    width = 256,
    height = 96,
    scaleX = 1.1,
    scaleY = 0.42,
    maxAnisotropy = 4,
  } = options;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    const r = 16;
    ctx.beginPath();
    ctx.moveTo(r, 4);
    ctx.lineTo(width - r, 4);
    ctx.quadraticCurveTo(width - 4, 4, width - 4, r);
    ctx.lineTo(width - 4, height - r);
    ctx.quadraticCurveTo(width - 4, height - 4, width - r, height - 4);
    ctx.lineTo(r, height - 4);
    ctx.quadraticCurveTo(4, height - 4, 4, height - r);
    ctx.lineTo(4, r);
    ctx.quadraticCurveTo(4, 4, r, 4);
    ctx.closePath();
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = `600 ${fontSize}px "IBM Plex Mono", monospace`;
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2 + 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: !options.onTop,
    fog: false,
    toneMapped: !options.onTop,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scaleX, scaleY, 1);
  if (options.onTop) sprite.renderOrder = 20;

  return { sprite, texture };
}
