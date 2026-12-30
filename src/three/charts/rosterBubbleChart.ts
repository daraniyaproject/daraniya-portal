import * as THREE from 'three';
import type { ThemeMode } from '../../data/types';
import type { SceneBuilder } from '../createSceneRuntime';
import { createFresnelGlowMaterial } from '../fresnelMaterial';

export type RosterBubbleKind = 'chart' | 'engine' | 'portfolio';

export interface RosterBubble {
  id: string;
  engine: string;
  label: string;
  profitFactor: number;
  maxDdPct: number;
  netReturnPct: number;
  /** Official win rate (%) — depth axis. */
  winRatePct: number;
  /** Sphere volume driver (trade count). */
  sizeTrades: number;
  color: number;
  /** Index used to fan out charts that share one reported point. */
  sharedIndex: number;
  sharedCount: number;
  /** 'chart' (default), 'engine' aggregate or 'portfolio' aggregate. */
  kind?: RosterBubbleKind;
  /** 'soft' draws a translucent sphere (e.g. a training-period sphere). */
  look?: 'solid' | 'soft' | 'whole';
}

export interface RosterBubblePick {
  id: string;
  screenX: number;
  screenY: number;
}

export interface RosterVisibility {
  /** Per engine: show that engine's individual charts. */
  charts: Record<string, boolean>;
  /** Per engine: show that engine's aggregate sphere. */
  aggregates: Record<string, boolean>;
  /** Show the whole-portfolio aggregate. */
  portfolio: boolean;
  /** Per engine: show that engine's official max drawdown below the floor. */
  losses: Record<string, boolean>;
  /** Show the whole-portfolio max drawdown below the floor. */
  portfolioLoss: boolean;
  /** Optional per-bubble override (cluster chart): id -> shown. */
  ids?: Record<string, boolean>;
  /** Optional: show the shift arrows (cluster chart). */
  arrows?: boolean;
}

export interface RosterBubbleController {
  setVisibility: (v: RosterVisibility) => void;
  setSelected: (id: string | null) => void;
}

export const ROSTER_ENGINE_HEX: Record<string, number> = {
  engine1: 0x38bdf8,
  engine2: 0x10b981,
  engine3: 0xd4af37,
  engine4: 0xa78bfa,
};
export const ROSTER_PORTFOLIO_HEX = 0xf5c542;

// Axis domains (fixed, round numbers that contain every reported value,
// including the engine and portfolio aggregates).
export const PF_MIN = 0.8;
export const PF_MAX = 2.4;
export const DD_MAX = 25;
export const RET_MAX = 550;
const PF_BREAK_EVEN = 1;

/** Optional overrides so another chart (Volume 4 clusters) can reuse this scene. */
export interface RosterSceneOptions {
  domains?: { pfMin?: number; pfMax?: number; wrMin?: number; wrMax?: number; retMax?: number; ddMax?: number; retK?: number };
  ticks?: {
    pf?: number[];
    pfNarrow?: number[];
    wr?: number[];
    wrNarrow?: number[];
    ret?: number[];
    retNarrow?: number[];
    dd?: number[];
    ddNarrow?: number[];
  };
  /** Tick label formatters. */
  pfTickText?: (v: number) => string;
  /** Shift arrows (line + cone) from one bubble to another. */
  arrows?: { from: string; to: string; color: number }[];
  /** Sphere radius as a fraction of the roster default (crowded scenes). */
  radiusScale?: number;
  /** Draw no floating name labels at all. */
  noNameLabels?: boolean;
  /** 'crystal': faceted octahedra (clusters); 'soft' look = translucent crystal with edges. */
  markerShape?: 'sphere' | 'crystal';
  /** Scene tint for floor, grid, walls and the PF=1 plane (per theme). */
  palette?: {
    dark: { floor: number; grid: number; wall: number; plane: number };
    light: { floor: number; grid: number; wall: number; plane: number };
  };
  /** Slow spin of the markers around Y (radians per second). */
  spin?: number;
  /** Height of the PF=1 label as a fraction of the upward axis. */
  beLabelFrac?: number;
  /** Full override of the PF=1 label position. */
  beLabelPos?: [number, number, number];
  /** PF=1 label position on narrow screens (falls back to beLabelPos). */
  beLabelPosNarrow?: [number, number, number];
  /** Cluster chart: keep axis labels inside the canvas and place the PF=1 label
   *  on the top-back edge of its plane, avoiding every other label. */
  autoLayoutLabels?: boolean;
}

// Desktop uses a wider floor so the tall bipolar scene fills the wide card.
let HALF = 4.4; // half extent of X and Z (widened on desktop, set per build)
const HEIGHT = 5.4; // top of the upward net-return axis (log scale)
const DEPTH = 5.4; // depth of the drawdown axis below the floor (linear)
export const WR_MIN = 30;
export const WR_MAX = 70;

const xOf = (pf: number) => ((pf - PF_MIN) / (PF_MAX - PF_MIN)) * 2 * HALF - HALF;
// Bipolar layout: spheres stand upward, height = net return (compressed log scale).
const yOf = (ret: number) => retScale(ret) * HEIGHT;
// Mirrored loss markers hang below the floor, depth = max drawdown, linear 0..-25%.
const lossYOf = (dd: number) => -(dd / DD_MAX) * DEPTH;
// Compressed (logarithmic) height scale so the per-chart returns (3% to 62%)
// stay readable next to the engine/portfolio aggregates (up to +525%).
const RET_K = 10;
const retScale = (ret: number) => Math.log1p(Math.max(0, ret) / RET_K) / Math.log1p(RET_MAX / RET_K);
// Depth axis: official win rate (%), linear.
const zOf = (wr: number) => ((wr - WR_MIN) / (WR_MAX - WR_MIN)) * 2 * HALF - HALF;

interface LabelOpts {
  color: string;
  border: string;
  fontPx?: number;
  rtl?: boolean;
  bg?: string;
}

function makeLabel(
  text: string,
  o: LabelOpts,
  worldH: number,
  maxAniso: number,
  store: THREE.Texture[],
): THREE.Sprite {
  const fontPx = o.fontPx ?? 40;
  const font = '600 ' + fontPx + 'px Vazirmatn, "IBM Plex Mono", sans-serif';
  const probe = document.createElement('canvas').getContext('2d');
  let textW = text.length * fontPx * 0.6;
  if (probe) {
    probe.font = font;
    textW = probe.measureText(text).width;
  }
  const padX = 22;
  const w = Math.ceil(textW + padX * 2);
  const h = Math.ceil(fontPx * 1.7);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const r = 16;
    ctx.beginPath();
    ctx.moveTo(r, 3);
    ctx.lineTo(w - r, 3);
    ctx.quadraticCurveTo(w - 3, 3, w - 3, r);
    ctx.lineTo(w - 3, h - r);
    ctx.quadraticCurveTo(w - 3, h - 3, w - r, h - 3);
    ctx.lineTo(r, h - 3);
    ctx.quadraticCurveTo(3, h - 3, 3, h - r);
    ctx.lineTo(3, r);
    ctx.quadraticCurveTo(3, 3, r, 3);
    ctx.closePath();
    ctx.fillStyle = o.bg ?? 'rgba(7, 11, 20, 0.86)';
    ctx.fill();
    ctx.strokeStyle = o.border;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = font;
    ctx.direction = o.rtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = o.color;
    ctx.fillText(text, w / 2, h / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;
  store.push(texture);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      fog: false,
      toneMapped: false,
    }),
  );
  sprite.scale.set((worldH * w) / h, worldH, 1);
  sprite.renderOrder = 20;
  return sprite;
}

export function createRosterBubbleBuilder(
  bubbles: RosterBubble[],
  initialVisibility: RosterVisibility,
  onPick: (pick: RosterBubblePick | null) => void,
  onReady?: (ctrl: RosterBubbleController) => void,
  onUserInteract?: () => void,
  options: RosterSceneOptions = {},
): SceneBuilder {
  return ({ scene, camera, renderer, controls, theme }) => {
    const root = new THREE.Group();
    scene.add(root);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures: THREE.Texture[] = [];
    const narrow = renderer.domElement.clientWidth < 600;
    HALF = narrow ? 4.4 : 7.2;
    const dm = options.domains ?? {};
    const pfMin = dm.pfMin ?? PF_MIN;
    const pfMax = dm.pfMax ?? PF_MAX;
    const wrMin = dm.wrMin ?? WR_MIN;
    const wrMax = dm.wrMax ?? WR_MAX;
    const retMax = dm.retMax ?? RET_MAX;
    const ddMax = dm.ddMax ?? DD_MAX;
    const retK = dm.retK ?? RET_K;
    const xOf = (pf: number) => ((pf - pfMin) / (pfMax - pfMin)) * 2 * HALF - HALF;
    const retScale = (ret: number) => Math.log1p(Math.max(0, ret) / retK) / Math.log1p(retMax / retK);
    const yOf = (ret: number) => retScale(ret) * HEIGHT;
    const lossYOf = (dd: number) => -(dd / ddMax) * DEPTH;
    const zOf = (wr: number) => ((wr - wrMin) / (wrMax - wrMin)) * 2 * HALF - HALF;
    const tk = options.ticks ?? {};
    const pfText = options.pfTickText ?? ((v: number) => v.toFixed(1));

    const pxPerUnit =
      renderer.domElement.clientHeight /
      (2 * Math.tan((camera.fov * Math.PI) / 360)) /
      camera.position.distanceTo(controls.target);
    // World height of a label so its text renders at roughly 12-13 CSS px.
    const labelH = (narrow ? 30 : 32) / pxPerUnit / 1.7;

    const themed: { apply: (t: ThemeMode) => void }[] = [];

    // ---------- Floor (drawdown = 0): smoked glass + grid ----------
    const pal = options.palette;
    const floorMat = new THREE.MeshPhysicalMaterial({
      color: pal ? pal[theme].floor : theme === 'dark' ? 0x070b14 : 0xdbe7f5,
      metalness: 0.24,
      roughness: 0.08,
      clearcoat: 0.6,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: theme === 'dark' ? 0.08 : 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 0.6, HALF * 2 + 0.6), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    root.add(floor);
    themed.push({
      apply: (t) => {
        floorMat.color.setHex(pal ? pal[t].floor : t === 'dark' ? 0x070b14 : 0xdbe7f5);
        floorMat.opacity = t === 'dark' ? 0.08 : 0.1;
      },
    });

    const gridMat = new THREE.LineBasicMaterial({
      color: pal ? pal[theme].grid : theme === 'dark' ? 0x1e3a5f : 0x94a3b8,
      transparent: true,
      opacity: theme === 'dark' ? 0.6 : 0.45,
    });
    themed.push({
      apply: (t) => {
        gridMat.color.setHex(pal ? pal[t].grid : t === 'dark' ? 0x1e3a5f : 0x94a3b8);
        gridMat.opacity = t === 'dark' ? 0.6 : 0.45;
      },
    });
    const gridPts: THREE.Vector3[] = [];
    const pfTicks = tk.pf ?? [0.8, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0, 2.2, 2.4];
    const retTicks = tk.ret ?? [10, 50, 100, 200, 500];
    const wrTicks = tk.wr ?? [30, 40, 50, 60, 70];
    const ddTicks = tk.dd ?? [0, 5, 10, 15, 20, 25];
    for (const pf of pfTicks) {
      const x = xOf(pf);
      gridPts.push(new THREE.Vector3(x, 0.005, -HALF), new THREE.Vector3(x, 0.005, HALF));
    }
    for (const wr of wrTicks) {
      const z = zOf(wr);
      gridPts.push(new THREE.Vector3(-HALF, 0.005, z), new THREE.Vector3(HALF, 0.005, z));
    }
    root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridPts), gridMat));

    // Back walls above the floor (upward drawdown) and below it (losses).
    const wallMat = new THREE.LineBasicMaterial({
      color: pal ? pal[theme].wall : theme === 'dark' ? 0x334155 : 0x94a3b8,
      transparent: true,
      opacity: 0.35,
    });
    themed.push({ apply: (t) => wallMat.color.setHex(pal ? pal[t].wall : t === 'dark' ? 0x334155 : 0x94a3b8) });
    const wallPts: THREE.Vector3[] = [];
    for (const y of [...retTicks.map((rt) => yOf(rt)), 0, ...ddTicks.map((dd) => lossYOf(dd))]) {
      {
        wallPts.push(new THREE.Vector3(-HALF, y, -HALF), new THREE.Vector3(HALF, y, -HALF));
        wallPts.push(new THREE.Vector3(-HALF, y, -HALF), new THREE.Vector3(-HALF, y, HALF));
      }
    }
    for (const pf of pfTicks) {
      const x = xOf(pf);
      wallPts.push(new THREE.Vector3(x, HEIGHT, -HALF), new THREE.Vector3(x, -DEPTH, -HALF));
    }
    for (const wr of wrTicks) {
      const z = zOf(wr);
      wallPts.push(new THREE.Vector3(-HALF, HEIGHT, z), new THREE.Vector3(-HALF, -DEPTH, z));
    }
    root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wallPts), wallMat));

    // ---------- Comprehension aids ----------
    // Break-even plane at Profit Factor = 1.
    const beX = xOf(PF_BREAK_EVEN);
    const beMat = new THREE.MeshBasicMaterial({
      color: pal ? pal[theme].plane : 0xfb7185,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bePlane = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, HEIGHT + DEPTH), beMat);
    bePlane.rotation.y = Math.PI / 2;
    bePlane.position.set(beX, (HEIGHT - DEPTH) / 2, 0);
    root.add(bePlane);
    if (pal) {
      themed.push({ apply: (t) => beMat.color.setHex(pal[t].plane) });
      beMat.opacity = 0.16;
    }
    const beEdge = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(beX, 0.01, -HALF),
        new THREE.Vector3(beX, 0.01, HALF),
      ]),
      new THREE.LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.7 }),
    );
    root.add(beEdge);

    // The ideal-zone box is dropped: with return above and drawdown below the floor,
    // a single box can no longer express 'high return, low drawdown' without confusion.

    // ---------- Axes ----------
    const axisLine = (a: THREE.Vector3, b: THREE.Vector3, color: number) => {
      const l = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints([a, b]),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }),
      );
      l.renderOrder = 5;
      root.add(l);
    };
    // Front edges: camera starts at (+x, +y, +z).
    axisLine(new THREE.Vector3(-HALF, 0.02, HALF), new THREE.Vector3(HALF + 0.3, 0.02, HALF), 0x38bdf8); // X = PF
    axisLine(new THREE.Vector3(HALF, 0.02, -HALF - 0.3), new THREE.Vector3(HALF, 0.02, HALF), 0xa78bfa); // Z = win rate
    axisLine(new THREE.Vector3(-HALF, HEIGHT + 0.3, HALF), new THREE.Vector3(-HALF, 0, HALF), 0x10b981); // Y up = net return
    axisLine(new THREE.Vector3(-HALF, 0, HALF), new THREE.Vector3(-HALF, -DEPTH - 0.4, HALF), 0xf87171); // Y down = max drawdown

    const labels: THREE.Sprite[] = [];
    const add = (s: THREE.Sprite, x: number, y: number, z: number) => {
      s.position.set(x, y, z);
      root.add(s);
      labels.push(s);
      return s;
    };
    const tickStyle = (color: string, border: string): LabelOpts => ({ color, border });

    // PF ticks sit on the front edge, pushed forward and down so they stay clear
    // of the vertical return / drawdown tick column on the left.
    for (const pf of narrow ? (tk.pfNarrow ?? [0.8, 1.2, 1.6, 2.0, 2.4]) : pfTicks) {
      add(
        makeLabel(pfText(pf), tickStyle('#bae6fd', 'rgba(56,189,248,0.7)'), labelH * (narrow ? 0.8 : 0.9), maxAniso, textures),
        xOf(pf),
        narrow ? -labelH * 0.9 : labelH * 0.2,
        HALF + (narrow ? 1.05 : 0.55),
      );
    }
    for (const wr of narrow ? (tk.wrNarrow ?? [30, 50, 70]) : wrTicks) {
      add(
        makeLabel(wr + '%', tickStyle('#ddd6fe', 'rgba(167,139,250,0.7)'), labelH * 0.9, maxAniso, textures),
        HALF + (narrow ? 1.25 : 0.75),
        labelH * 0.2,
        zOf(wr),
      );
    }
    const vTickX = -HALF - (narrow ? 3.0 : 0.7);
    add(
      makeLabel('0', tickStyle('#f8fafc', 'rgba(148,163,184,0.75)'), labelH * 0.9, maxAniso, textures),
      vTickX,
      0,
      HALF,
    );
    for (const rt of narrow ? (tk.retNarrow ?? [10, 100, 500]) : retTicks) {
      add(
        makeLabel('+' + rt + '%', tickStyle('#86efac', 'rgba(16,185,129,0.75)'), labelH * 0.9, maxAniso, textures),
        vTickX,
        yOf(rt),
        HALF,
      );
    }
    for (const dd of narrow ? (tk.ddNarrow ?? [10, 20]) : (tk.dd ? tk.dd.filter((d) => d > 0) : [5, 10, 15, 20, 25])) {
      add(
        makeLabel('\u2212' + dd + '%', tickStyle('#fca5a5', 'rgba(248,113,113,0.75)'), labelH * 0.9, maxAniso, textures),
        vTickX,
        lossYOf(dd),
        HALF,
      );
    }

    // Axis titles: Persian + English term, two stacked sprites each.
    const titlePairs: THREE.Sprite[][] = [];
    const title = (fa: string, en: string, color: string, border: string, pos: [number, number, number]) => {
      const a = add(makeLabel(fa, { color, border, rtl: true, fontPx: 42 }, labelH * 1.12, maxAniso, textures), pos[0], pos[1], pos[2]);
      const b = add(makeLabel(en, { color, border, fontPx: 34 }, labelH * 0.92, maxAniso, textures), pos[0], pos[1] - labelH * 1.05, pos[2]);
      titlePairs.push([a, b]);
    };
    // Titles are anchored in 3D at the end of their own axis line, so they
    // follow that axis when the chart rotates.
    // PF axis runs along +X on the front edge (z = HALF); its max end is past 2.4.
    title('ضریب سود', 'Profit Factor · X', '#7dd3fc', 'rgba(56,189,248,0.95)', [
      HALF + (narrow ? 2.6 : 2.4),
      labelH * 0.5,
      HALF,
    ]);
    // Win-rate axis runs along Z at x = HALF; 30% is its back end, visible at the
    // default camera and away from the PF end (2.4 / 70% share the front corner).
    title('نرخ برد', 'Win Rate · Z', '#c4b5fd', 'rgba(167,139,250,0.95)', [
      HALF + (narrow ? 0.6 : 0.4),
      labelH * (narrow ? 2.6 : 2.4),
      -HALF - (narrow ? 2.2 : 2.0),
    ]);
    // Return title sits just above the top end of its own upward axis
    // (x = -HALF, z = HALF), above +500%, mirroring the drawdown title at the
    // bottom end of the same vertical axis.
    title('بازده ساده', 'Net Return · Y', '#6ee7b7', 'rgba(16,185,129,0.95)', [
      -HALF - (narrow ? 0.3 : 0.2),
      HEIGHT + labelH * (narrow ? 3.3 : 2.6),
      HALF,
    ]);
    // Drawdown title sits at the bottom end of its own (downward) axis, past -25%.
    title('بیشترین افت سرمایه', 'Max Drawdown', '#fca5a5', 'rgba(248,113,113,0.85)', [
      -HALF - (narrow ? 0.3 : 0.2),
      -DEPTH - 0.4 - labelH * 1.3,
      HALF,
    ]);

    // Aid labels (kept small and quiet).
    const bePos: [number, number, number] | undefined = options.autoLayoutLabels
      ? [beX, HEIGHT + labelH * 0.75, -HALF]
      : narrow && options.beLabelPosNarrow ? options.beLabelPosNarrow : options.beLabelPos;
    const beShort = !!options.autoLayoutLabels && narrow;
    const beLabel = add(
      makeLabel(
        beShort ? 'PF=1' : 'مرز سوددهی PF=1',
        { color: '#fecdd3', border: 'rgba(251,113,133,0.8)', rtl: !beShort, fontPx: 34 },
        labelH * (beShort ? 0.7 : 0.85),
        maxAniso,
        textures,
      ),
      bePos ? bePos[0] : beX - (narrow ? 0.2 : 0.4),
      bePos ? bePos[1] : HEIGHT * (options.beLabelFrac ?? 0.62),
      bePos ? bePos[2] : -HALF - 0.3,
    );
    beLabel.name = 'pf1-label';
    beLabel.renderOrder = 19;
    // ---------- Spheres ----------
    const sphereGeo = new THREE.SphereGeometry(1, narrow ? 28 : 40, narrow ? 20 : 28);
    const octaGeo = new THREE.OctahedronGeometry(1, 1);
    const crystal = options.markerShape === 'crystal';
    // Faceted diamond: unit octahedron, stretched a little vertically.
    const crystalGeo = new THREE.OctahedronGeometry(1, 0);
    const crystalEdges = new THREE.EdgesGeometry(crystalGeo);
    // Loss markers below the floor: flat hexagonal discs (unit radius, thin).
    const discGeo = new THREE.CylinderGeometry(1, 1, 0.22, 6);
    const discEdges = new THREE.EdgesGeometry(discGeo);
    const spinRecs: THREE.Object3D[] = [];
    const chartBubbles = bubbles.filter((b) => (b.kind ?? 'chart') === 'chart');
    const tradesList = chartBubbles.filter((b) => b.look !== 'whole').map((b) => b.sizeTrades);
    let sceneTheme: ThemeMode = theme;
    const tMin = Math.min(...tradesList);
    const tMax = Math.max(...tradesList);
    const radiusOf = (t: number) => {
      const k = tMax > tMin ? (Math.sqrt(t) - Math.sqrt(tMin)) / (Math.sqrt(tMax) - Math.sqrt(tMin)) : 0.5;
      return ((narrow ? 0.2 : 0.22) + k * (narrow ? 0.3 : 0.34)) * (options.radiusScale ?? 1);
    };

    interface SphereRec {
      b: RosterBubble;
      kind: RosterBubbleKind;
      mesh: THREE.Mesh;
      stem: THREE.Line;
      shadow: THREE.Mesh;
      tag: THREE.Sprite;
      baseR: number;
      pos: THREE.Vector3;
      visible: boolean;
      extras: THREE.Object3D[];
    }
    const recs: SphereRec[] = [];
    const pickables: THREE.Object3D[] = [];
    interface NameTagRec {
      rec: SphereRec;
      sprite: THREE.Sprite;
      leader: THREE.Line;
      anchorY: number;
    }
    const nameTags: NameTagRec[] = [];

    const stemOpacity = theme === 'dark' ? 0.5 : 0.4;
    const shadowGeo = new THREE.CircleGeometry(1, 24);

    bubbles.forEach((b) => {
      const kind: RosterBubbleKind = b.kind ?? 'chart';
      const r =
        kind === 'chart'
          ? (b.look === 'whole' ? radiusOf((tMin + tMax) / 2) * 1.12 : radiusOf(b.sizeTrades))
          : kind === 'engine'
            ? narrow ? 0.5 : 0.56
            : narrow ? 0.66 : 0.74;
      let x = xOf(b.profitFactor);
      const y = yOf(b.netReturnPct);
      let z = zOf(b.winRatePct);
      if (kind === 'chart' && b.sharedCount > 1) {
        // Several charts share one reported point: fan them out slightly around it.
        const ang = (b.sharedIndex / b.sharedCount) * Math.PI * 2 + Math.PI / 6;
        x += Math.cos(ang) * 0.42;
        z += Math.sin(ang) * 0.42;
      }
      const pos = new THREE.Vector3(x, Math.max(y, r * 0.6), z);
      const extras: THREE.Object3D[] = [];

      const mat = new THREE.MeshPhysicalMaterial({
        color: b.color,
        emissive: b.color,
        emissiveIntensity: kind === 'portfolio' ? 1.1 : 1.0,
        metalness: 0.05,
        roughness: 0.18,
        clearcoat: 0.6,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 1,
        depthWrite: b.look !== 'soft',
        iridescence: 0.35,
        iridescenceIOR: 1.3,
        flatShading: kind === 'portfolio',
      });
      if (crystal) {
        mat.flatShading = true;
        mat.roughness = b.look === 'soft' ? 0.35 : 0.08;
        mat.clearcoat = 1;
        mat.metalness = b.look === 'soft' ? 0 : 0.12;
        mat.emissiveIntensity = b.look === 'soft' ? 0.35 : 0.75;
      }
      const mesh = new THREE.Mesh(crystal ? crystalGeo : kind === 'portfolio' ? octaGeo : sphereGeo, mat);
      mesh.position.copy(pos);
      if (crystal) {
        mesh.scale.set(r, r * 1.3, r);
        spinRecs.push(mesh);
      } else mesh.scale.setScalar(r);
      mesh.userData.bubbleId = b.id;
      root.add(mesh);
      pickables.push(mesh);

      const glow = new THREE.Mesh(
        crystal ? crystalGeo : kind === 'portfolio' ? octaGeo : sphereGeo,
        createFresnelGlowMaterial({ color: b.color, intensity: kind === 'chart' ? 1.1 : 1.5, power: 2.2 }),
      );
      glow.scale.setScalar(1.08);
      mesh.add(glow);
      if (crystal) {
        const edge = new THREE.LineSegments(
          crystalEdges,
          new THREE.LineBasicMaterial({
            color: b.look === 'soft' ? b.color : 0xffffff,
            transparent: true,
            opacity: b.look === 'soft' ? 0.95 : 0.35,
          }),
        );
        edge.scale.setScalar(1.01);
        mesh.add(edge);

        // Light theme: deeper fill and a dark outline for contrast.
        const darkFill = new THREE.Color(b.color).multiplyScalar(0.45);
        const darkEdge = new THREE.Color(b.color).multiplyScalar(0.38);
        const hull = new THREE.Mesh(
          crystalGeo,
          new THREE.MeshBasicMaterial({ color: darkEdge, side: THREE.BackSide }),
        );
        hull.scale.setScalar(1.2);
        hull.raycast = () => {};
        mesh.add(hull);
        if (b.look === 'whole') {
          // Whole-cluster crystal: an outer diamond shell distinguishes it.
          const shell = new THREE.LineSegments(
            crystalEdges,
            new THREE.LineBasicMaterial({ color: theme === 'light' ? darkEdge : new THREE.Color(b.color).lerp(new THREE.Color(0xffffff), 0.55), transparent: true, opacity: 1 }),
          );
          shell.scale.setScalar(1.3);
          shell.raycast = () => {};
          mesh.add(shell);
          themed.push({
            apply: (t) => {
              (shell.material as THREE.LineBasicMaterial).color.copy(
                t === 'light' ? darkEdge : new THREE.Color(b.color).lerp(new THREE.Color(0xffffff), 0.55),
              );
            },
          });
        }
        const applyCrystalTheme = (t: ThemeMode) => {
          const light = t === 'light';
          mat.color.copy(light ? darkFill : new THREE.Color(b.color));
          mat.emissive.copy(light ? darkFill : new THREE.Color(b.color));
          mat.emissiveIntensity = light ? 0.08 : b.look === 'soft' ? 0.35 : 0.75;
          mat.clearcoat = light ? 0.25 : 1;
          mat.iridescence = light ? 0 : 0.35;
          glow.visible = !light;
          hull.visible = light;
          const em = edge.material as THREE.LineBasicMaterial;
          em.color.copy(light ? darkEdge : new THREE.Color(b.look === 'soft' ? b.color : 0xffffff));
          em.opacity = light ? 1 : b.look === 'soft' ? 0.95 : 0.35;
        };
        applyCrystalTheme(theme);
        themed.push({ apply: applyCrystalTheme });
      }

      if (kind !== 'chart') {
        // Ring halo distinguishes aggregates from individual charts.
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r * (kind === 'portfolio' ? 1.55 : 1.45), r * 0.06, 8, 64),
          new THREE.MeshBasicMaterial({ color: b.color, transparent: true, opacity: 0.9 }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.copy(pos);
        root.add(ring);
        extras.push(ring);
        if (kind === 'portfolio') {
          const ring2 = new THREE.Mesh(
            new THREE.TorusGeometry(r * 1.9, r * 0.035, 8, 64),
            new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.6 }),
          );
          ring2.rotation.x = Math.PI / 2;
          ring2.position.copy(pos);
          root.add(ring2);
          extras.push(ring2);
        }
      }

      // Stem from the floor (drawdown 0) up to the sphere.
      const stem = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(pos.x, 0.01, pos.z),
          new THREE.Vector3(pos.x, Math.max(0.01, pos.y - r * 0.9), pos.z),
        ]),
        new THREE.LineBasicMaterial({
          color: b.color,
          transparent: true,
          opacity: kind === 'chart' ? stemOpacity : 0.85,
        }),
      );
      root.add(stem);

      const shadow = new THREE.Mesh(
        shadowGeo,
        new THREE.MeshBasicMaterial({ color: b.color, transparent: true, opacity: kind === 'chart' ? 0.22 : 0.4, depthWrite: false }),
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(pos.x, 0.012, pos.z);
      shadow.scale.setScalar(r * 0.9);
      root.add(shadow);

      const tag = makeLabel(
        b.label,
        { color: '#f8fafc', border: '#' + b.color.toString(16).padStart(6, '0'), rtl: kind !== 'chart' },
        labelH * 0.95,
        maxAniso,
        textures,
      );
      tag.position.set(pos.x, pos.y + r + labelH * 0.7, pos.z);
      tag.visible = false;
      root.add(tag);
      // Aggregates (engine totals and the portfolio) carry no floating name label;
      // their name is shown in the hover/tap card instead, so the scene stays uncluttered.

      const rec: SphereRec = { b, kind, mesh, stem, shadow, tag, baseR: r, pos, visible: true, extras };
      recs.push(rec);
    });


    // ---------- Loss markers below the floor ----------
    // One mirrored marker beneath every sphere (each chart, each engine total and
    // the portfolio total), same X = PF and same Z = win rate.
    // Depth = the official max drawdown of that chart or aggregate.
    interface LossRec {
      id: string;
      engine: string;
      kind: RosterBubbleKind;
      mesh: THREE.Mesh;
      link: THREE.Line;
      tag: THREE.Sprite;
      baseR: number;
      pos: THREE.Vector3;
      visible: boolean;
      extras: THREE.Object3D[];
    }
    const losses: LossRec[] = [];
    const lossGeo = new THREE.SphereGeometry(1, narrow ? 24 : 32, narrow ? 16 : 24);
    bubbles
      .forEach((b) => {
        const kind: RosterBubbleKind = b.kind ?? 'chart';
        const upper = recs.find((r) => r.b.id === b.id);
        if (!upper) return;
        const r = kind === 'chart' ? upper.baseR * 0.8 : kind === 'portfolio' ? (narrow ? 0.62 : 0.66) : narrow ? 0.46 : 0.5;
        const ly = Math.min(lossYOf(b.maxDdPct), -r * 0.6);
        const pos = new THREE.Vector3(upper.pos.x, ly, upper.pos.z);
        const base = new THREE.Color(b.color);
        const tint = kind === 'portfolio' ? base.clone().lerp(new THREE.Color(0xdc2626), 0.45) : base.clone().lerp(new THREE.Color(0xdc2626), 0.6);
        const mat = new THREE.MeshPhysicalMaterial({
          color: tint,
          emissive: tint,
          emissiveIntensity: 1.0,
          metalness: 0.05,
          roughness: 0.12,
          clearcoat: 0.8,
          transparent: true,
          opacity: b.look === 'soft' ? 0.5 : 0.95,
          depthWrite: b.look !== 'soft',
          transmission: 0,
        });
        const mesh = new THREE.Mesh(crystal ? discGeo : lossGeo, mat);
        mesh.position.copy(pos);
        if (crystal) {
          mat.color.copy(base);
          mat.emissive.copy(base);
          mat.flatShading = true;
          mat.emissiveIntensity = b.look === 'soft' ? 0.4 : 0.8;
          mesh.scale.set(r * 1.05, r * 1.05, r * 1.05);
          spinRecs.push(mesh);
          const outline = new THREE.LineSegments(
            discEdges,
            new THREE.LineBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.95 }),
          );
          outline.scale.setScalar(1.04);
          mesh.add(outline);
        } else mesh.scale.setScalar(r);
        mesh.userData.bubbleId = b.id;
        mesh.userData.loss = true;
        root.add(mesh);
        pickables.push(mesh);
        const rim = new THREE.Mesh(
          crystal ? discGeo : lossGeo,
          createFresnelGlowMaterial({ color: 0xf87171, intensity: 1.6, power: 1.8 }),
        );
        rim.scale.setScalar(1.1);
        mesh.add(rim);
        if (crystal) {
          const applyLossTheme = (t: ThemeMode) => {
            const light = t === 'light';
            const lightFill = base.clone().multiplyScalar(0.38);
            mat.color.copy(light ? lightFill : base);
            mat.emissive.copy(light ? lightFill : base);
            mat.emissiveIntensity = light ? 0.08 : b.look === 'soft' ? 0.4 : 0.8;
            mat.opacity = b.look === 'soft' ? (light ? 0.78 : 0.5) : 0.95;
            rim.visible = !light;
            mesh.traverse((o) => {
              if ((o as THREE.LineSegments).isLineSegments) {
                ((o as THREE.LineSegments).material as THREE.LineBasicMaterial).color.setHex(light ? 0xb91c1c : 0xf87171);
              }
            });
          };
          applyLossTheme(theme);
          themed.push({ apply: applyLossTheme });
        }
        // Thin vertical line from the upward sphere, through the floor, to the loss marker.
        const link = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(pos.x, upper.pos.y, pos.z),
            new THREE.Vector3(pos.x, pos.y, pos.z),
          ]),
          new THREE.LineDashedMaterial({ color: 0xf87171, transparent: true, opacity: 0.7, dashSize: 0.16, gapSize: 0.1 }),
        );
        link.computeLineDistances();
        root.add(link);
        const tag = makeLabel(
          'ضرر ' + b.label.replace('کل ', '') + ' \u2212' + b.maxDdPct.toFixed(2) + '%',
          { color: '#fecaca', border: 'rgba(248,113,113,0.85)', rtl: true, fontPx: 34 },
          labelH * 0.8,
          maxAniso,
          textures,
        );
        const engIdx = ['engine1', 'engine2', 'engine3', 'engine4'].indexOf(b.engine);
        const stagger = kind === 'portfolio' ? 0 : Math.max(0, engIdx) * labelH * 1.05;
        tag.position.set(pos.x + (narrow ? 0.3 : 0.4), pos.y - r - labelH * 0.75, pos.z + 0.3);
        root.add(tag);
        losses.push({ id: b.id, engine: b.engine, kind, mesh, link, tag, baseR: r, pos, visible: true, extras: [] });
      });

    // Marker for the shared Engine 3 daily point (true reported coordinate).
    const shared = chartBubbles.filter((b) => b.sharedCount > 1);
    let sharedRing: THREE.Mesh | null = null;
    if (shared.length > 1) {
      const s0 = shared[0];
      sharedRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.018, 8, 48),
        new THREE.MeshBasicMaterial({ color: s0.color, transparent: true, opacity: 0.7 }),
      );
      sharedRing.rotation.x = -Math.PI / 2;
      sharedRing.position.set(xOf(s0.profitFactor), 0.015, zOf(s0.winRatePct));
      root.add(sharedRing);
    }

    // ---------- Shift arrows (cluster chart) ----------
    interface ArrowRec { from: string; to: string; line: THREE.Line; cone: THREE.Mesh }
    const arrowRecs: ArrowRec[] = [];
    for (const a of options.arrows ?? []) {
      const ra = recs.find((r) => r.b.id === a.from);
      const rb = recs.find((r) => r.b.id === a.to);
      if (!ra || !rb) continue;
      const dir = rb.pos.clone().sub(ra.pos);
      const len = dir.length();
      if (len < 1e-4) continue;
      dir.normalize();
      const start = ra.pos.clone().add(dir.clone().multiplyScalar(ra.baseR * 1.05));
      const tip = rb.pos.clone().sub(dir.clone().multiplyScalar(rb.baseR * 1.08));
      const headLen = Math.min(0.42, Math.max(0.12, start.distanceTo(tip) * 0.35));
      const base = tip.clone().sub(dir.clone().multiplyScalar(headLen));
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([start, base]),
        new THREE.LineBasicMaterial({ color: a.color, transparent: true, opacity: 0.9 }),
      );
      line.renderOrder = 6;
      root.add(line);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(headLen * 0.38, headLen, 16),
        new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.95 }),
      );
      cone.position.copy(base.clone().add(dir.clone().multiplyScalar(headLen / 2)));
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      root.add(cone);
      arrowRecs.push({ from: a.from, to: a.to, line, cone });
    }
    const refreshArrows = () => {
      for (const ar of arrowRecs) {
        const ra = recs.find((r) => r.b.id === ar.from);
        const rb = recs.find((r) => r.b.id === ar.to);
        const on = (visibility.arrows ?? true) && !!ra && !!rb && isShown(ra) && isShown(rb);
        ar.line.visible = on;
        ar.cone.visible = on;
      }
    };

    // ---------- Visibility / selection ----------
    let visibility: RosterVisibility = initialVisibility;
    let selectedId: string | null = null;
    let hoveredId: string | null = null;

    // A loss marker mirrors its sphere: shown only when that sphere is shown and
    // the matching loss toggle is on. Per-engine loss toggle covers that engine's charts and its total.
    const isLossShown = (l: LossRec) => {
      const upper = recs.find((r) => r.b.id === l.id);
      if (!upper || !isShown(upper)) return false;
      if (visibility.ids) return visibility.losses[l.engine] ?? false;
      return l.kind === 'portfolio' ? visibility.portfolioLoss : (visibility.losses[l.engine] ?? false);
    };

    const isShown = (rec: SphereRec) => {
      if (visibility.ids) return visibility.ids[rec.b.id] ?? true;
      if (rec.kind === 'portfolio') return visibility.portfolio;
      if (rec.kind === 'engine') return visibility.aggregates[rec.b.engine] ?? false;
      return visibility.charts[rec.b.engine] ?? true;
    };

    const refresh = () => {
      for (const rec of recs) {
        rec.visible = isShown(rec);
        rec.mesh.visible = rec.visible;
        rec.stem.visible = rec.visible;
        rec.shadow.visible = rec.visible;
        rec.extras.forEach((o) => (o.visible = rec.visible));
        const active = rec.visible && (rec.b.id === selectedId || rec.b.id === hoveredId);
        const k = rec.baseR * (active ? 1.22 : 1);
        if (crystal) rec.mesh.scale.set(k, k * 1.3, k);
        else rec.mesh.scale.setScalar(k);
        rec.tag.visible = active && rec.kind === 'chart';
        if (options.noNameLabels) rec.tag.visible = false;
        const dim = selectedId !== null && rec.b.id !== selectedId;
        const m = rec.mesh.material as THREE.MeshPhysicalMaterial;
        m.opacity = rec.b.look === 'soft' ? (dim ? 0.2 : crystal && sceneTheme === 'light' ? 0.68 : 0.42) : dim ? 0.45 : rec.b.look === 'whole' ? 1 : 0.94;
      }
      if (sharedRing) sharedRing.visible = visibility.charts.engine3 ?? true;
      refreshArrows();
      layoutNameTags();
      for (const l of losses) {
        l.visible = isLossShown(l);
        l.mesh.visible = l.visible;
        l.link.visible = l.visible;
        l.tag.visible = false;
        const active = l.visible && (l.id === selectedId || l.id === hoveredId);
        const lk = l.baseR * (active ? 1.22 : 1);
        if (crystal) l.mesh.scale.setScalar(lk * 1.05);
        else l.mesh.scale.setScalar(lk);
      }
    };

    // ---------- Screen-space label placement for aggregate names ----------
    // Each aggregate name starts just above its own sphere. If its screen box
    // hits another name, an axis label/title or the PF=1 label, it is moved to
    // the nearest free slot and joined to its sphere by a thin leader line.
    interface Box { x0: number; y0: number; x1: number; y1: number }
    const hits = (a: Box, b: Box, pad = 3) =>
      a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad;
    const tmpV = new THREE.Vector3();
    const layoutNameTags = () => {
      const W = renderer.domElement.clientWidth;
      const H = renderer.domElement.clientHeight;
      if (W <= 0 || H <= 0) return;
      camera.updateMatrixWorld();
      const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
      const toScreen = (v: THREE.Vector3) => {
        tmpV.copy(v).project(camera);
        return { x: ((tmpV.x + 1) / 2) * W, y: ((1 - tmpV.y) / 2) * H, z: tmpV.z };
      };
      const pxPerWorld = (v: THREE.Vector3) => H / (2 * tanHalf * Math.max(0.1, camera.position.distanceTo(v)));
      const spriteBox = (sp: THREE.Sprite): Box => {
        const wp = sp.getWorldPosition(new THREE.Vector3());
        const c = toScreen(wp);
        const k = pxPerWorld(wp);
        const w = sp.scale.x * k;
        const h = sp.scale.y * k;
        return { x0: c.x - w / 2, y0: c.y - h / 2, x1: c.x + w / 2, y1: c.y + h / 2 };
      };
      const obstacles: Box[] = [];
      for (const l of labels) if (l.visible) obstacles.push(spriteBox(l));
      const active = nameTags.filter((n) => n.rec && n.rec.visible);
      for (const n of nameTags) if (!active.includes(n)) n.leader.visible = false;
      for (const rec of recs) {
        if (!rec.visible) continue;
        const c = toScreen(rec.pos);
        const rr = rec.baseR * pxPerWorld(rec.pos) * 1.1;
        obstacles.push({ x0: c.x - rr, y0: c.y - rr, x1: c.x + rr, y1: c.y + rr });
      }
      for (const l of losses) {
        if (!l.visible) continue;
        const c = toScreen(l.pos);
        const rr = l.baseR * pxPerWorld(l.pos) * 1.1;
        obstacles.push({ x0: c.x - rr, y0: c.y - rr, x1: c.x + rr, y1: c.y + rr });
      }
      const order = [...active].sort((a, b) => toScreen(a.rec.pos).y - toScreen(b.rec.pos).y);
      const placed: Box[] = [];
      for (const n of order) {
        const anchor = n.rec.pos.clone().add(new THREE.Vector3(0, n.anchorY, 0));
        const home = n.rec.pos.clone().add(new THREE.Vector3(0, n.anchorY + labelH * 0.55, 0));
        const hc = toScreen(home);
        const k = pxPerWorld(home);
        // Sprite labels render a little larger on screen than the plain
        // distance estimate; pad so near-misses still count as overlaps.
        const w = n.sprite.scale.x * k * 1.25;
        const h = n.sprite.scale.y * k * 1.25;
        const boxAt = (cx: number, cy: number): Box => ({ x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 });
        const free = (bx: Box) =>
          bx.x0 >= 2 && bx.x1 <= W - 2 && bx.y0 >= 2 && bx.y1 <= H - 2 &&
          !obstacles.some((o) => hits(bx, o)) && !placed.some((o) => hits(bx, o, 4));
        let chosen: { x: number; y: number } | null = null;
        if (free(boxAt(hc.x, hc.y))) chosen = { x: hc.x, y: hc.y };
        if (!chosen) {
          const stepX = w * 0.28;
          const stepY = h * 0.55;
          let best: { x: number; y: number; cost: number } | null = null;
          for (let ring = 1; ring <= 14 && !best; ring++) {
            for (let ix = -ring; ix <= ring; ix++) {
              for (let iy = -ring; iy <= ring; iy++) {
                if (Math.max(Math.abs(ix), Math.abs(iy)) !== ring) continue;
                const cx = hc.x + ix * stepX;
                const cy = hc.y + iy * stepY;
                if (!free(boxAt(cx, cy))) continue;
                const cost = Math.abs(ix) * stepX + Math.abs(iy) * stepY + (iy > 0 ? iy * stepY * 0.8 : 0);
                if (!best || cost < best.cost) best = { x: cx, y: cy, cost };
              }
            }
            if (best) chosen = { x: best.x, y: best.y };
          }
        }
        if (!chosen) chosen = { x: hc.x, y: hc.y };
        placed.push(boxAt(chosen.x, chosen.y));
        const moved = Math.hypot(chosen.x - hc.x, chosen.y - hc.y) > 2;
        const ndc = new THREE.Vector3((chosen.x / W) * 2 - 1, -((chosen.y / H) * 2 - 1), hc.z);
        ndc.unproject(camera);
        n.sprite.position.copy(ndc);
        if (moved) {
          const a = toScreen(anchor);
          const dirx = chosen.x - a.x;
          const diry = chosen.y - a.y;
          const len = Math.hypot(dirx, diry) || 1;
          const ex = chosen.x - (dirx / len) * Math.min(w, h) * 0.55;
          const ey = chosen.y - (diry / len) * Math.min(w, h) * 0.55;
          const endNdc = new THREE.Vector3((ex / W) * 2 - 1, -((ey / H) * 2 - 1), hc.z);
          endNdc.unproject(camera);
          (n.leader.geometry as THREE.BufferGeometry).setFromPoints([anchor, endNdc]);
          n.leader.visible = true;
        } else {
          n.leader.visible = false;
        }
      }
    };

    const project = (rec: { pos: THREE.Vector3 }) => {
      const v = rec.pos.clone().project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return {
        screenX: ((v.x + 1) / 2) * rect.width,
        screenY: ((1 - v.y) / 2) * rect.height,
      };
    };

    const emit = (id: string | null) => {
      const rec = recs.find((r) => r.b.id === id && r.visible);
      const loss = losses.find((l) => l.id === id && l.visible);
      const anchor = rec ?? loss;
      if (!anchor) {
        onPick(null);
        return;
      }
      onPick({ id: id as string, ...project(anchor) });
    };

    // ---------- Pointer picking ----------
    const dom = renderer.domElement;
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down = { x: 0, y: 0 };
    let lastMove = 0;

    const pickAt = (cx: number, cy: number): string | null => {
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndc.x = ((cx - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((cy - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(
        pickables.filter((m) => m.visible),
        false,
      );
      return hits.length ? (hits[0].object.userData.bubbleId as string) : null;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - lastMove < 40) return;
      lastMove = now;
      const id = pickAt(e.clientX, e.clientY);
      dom.style.cursor = id ? 'pointer' : 'grab';
      if (id !== hoveredId) {
        hoveredId = id;
        refresh();
      }
      emit(hoveredId ?? selectedId);
    };
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY };
      // Gentle auto-rotation stops as soon as the user touches the chart.
      controls.autoRotate = false;
      onUserInteract?.();
    };
    const onUp = (e: PointerEvent) => {
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      if (dx * dx + dy * dy >= 36) return;
      const id = pickAt(e.clientX, e.clientY);
      selectedId = id;
      hoveredId = id;
      refresh();
      emit(id);
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      hoveredId = null;
      refresh();
      emit(selectedId);
    };
    const onWheel = () => onUserInteract?.();

    dom.addEventListener('pointermove', onMove);
    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('pointerleave', onLeave);
    dom.addEventListener('wheel', onWheel, { passive: true });

    // Keep the card anchored to its sphere while the camera moves.
    let lastProj = '';
    const followSelection = () => {
      const id = hoveredId ?? selectedId;
      if (!id) return;
      const rec = recs.find((r) => r.b.id === id && r.visible) ?? losses.find((l) => l.id === id && l.visible);
      if (!rec) return;
      const p = project(rec);
      const key = id + ':' + p.screenX.toFixed(1) + ':' + p.screenY.toFixed(1);
      if (key !== lastProj) {
        lastProj = key;
        onPick({ id, ...p });
      }
    };

    refresh();
    onReady?.({
      setVisibility(v) {
        visibility = v;
        if (
          selectedId &&
          !recs.some((r) => r.b.id === selectedId && isShown(r)) &&
          !losses.some((l) => l.id === selectedId && isLossShown(l))
        ) {
          selectedId = null;
        }
        hoveredId = null;
        refresh();
        emit(selectedId);
      },
      setSelected(id) {
        selectedId = id;
        refresh();
        emit(id);
      },
    });


    // ---------- Cluster chart only: keep labels inside the canvas ----------
    const labelHomes = new Map<THREE.Sprite, THREE.Vector3>(labels.map((l) => [l, l.position.clone()]));
    const paired = new Set<THREE.Sprite>(titlePairs.flat());
    const labelGroups: THREE.Sprite[][] = [
      ...titlePairs,
      ...labels.filter((l) => !paired.has(l) && l !== beLabel).map((l) => [l]),
    ];
    const labelSearch: [number, number][] = [];
    for (let ring = 1; ring <= 40; ring++) {
      const candidates: [number, number][] = [];
      for (let ix = -ring; ix <= ring; ix++) candidates.push([ix * 6, -ring * 6], [ix * 6, ring * 6]);
      for (let iy = -ring + 1; iy < ring; iy++) candidates.push([-ring * 6, iy * 6], [ring * 6, iy * 6]);
      candidates.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
      labelSearch.push(...candidates);
    }
    const frameCorners: THREE.Vector3[] = [];
    for (const x of [-HALF - 0.3, HALF + 0.3]) {
      for (const y of [-DEPTH - 0.4, 0, HEIGHT]) {
        for (const z of [-HALF - 0.3, HALF + 0.3]) {
          // Only the floor and the two back walls are drawn.
          if (y === 0 || x < 0 || z < 0) frameCorners.push(new THREE.Vector3(x, y, z));
        }
      }
    }
    const layoutClusterLabels = () => {
      const W = renderer.domElement.clientWidth;
      const H = renderer.domElement.clientHeight;
      if (W <= 0 || H <= 0) return;
      root.updateMatrixWorld(true);
      camera.updateMatrixWorld();
      const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
      for (const l of labels) l.position.copy(labelHomes.get(l)!);
      root.updateMatrixWorld(true);
      type B = { x0: number; y0: number; x1: number; y1: number };
      let frameScale = 1;
      const box = (sp: THREE.Sprite): B => {
        const wp = sp.getWorldPosition(new THREE.Vector3());
        const p = wp.clone().project(camera);
        const x = ((p.x + 1) / 2) * W;
        const y = ((1 - p.y) / 2) * H;
        const k = (frameScale * H) / (2 * tanHalf * Math.max(0.1, camera.position.distanceTo(wp)));
        const w = sp.scale.x * k;
        const h = sp.scale.y * k;
        return { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
      };

      // Desktop cluster chart: frame the whole scene and its labels at every
      // rotation angle, while preserving the user's zoom.
      if (!narrow) {
        camera.updateProjectionMatrix();
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        const include = (q: B) => {
          x0 = Math.min(x0, q.x0); x1 = Math.max(x1, q.x1);
          y0 = Math.min(y0, q.y0); y1 = Math.max(y1, q.y1);
        };
        for (const q of frameCorners) {
          const p = q.clone().project(camera);
          const x = ((p.x + 1) / 2) * W;
          const y = ((1 - p.y) / 2) * H;
          include({ x0: x, x1: x, y0: y, y1: y });
        }
        for (const l of labels) include(box(l));
        const base = typeof camera.userData.fittedDistance === 'number'
          ? camera.userData.fittedDistance
          : camera.position.distanceTo(controls.target);
        const zoom = base / Math.max(0.1, camera.position.distanceTo(controls.target));
        const areaTop = 12;
        const areaBottom = H - 54;
        const fit = Math.min(1.35, (W - 24) / Math.max(1, x1 - x0), (areaBottom - areaTop) / Math.max(1, y1 - y0));
        frameScale = fit * zoom;
        const tx = W / 2 - frameScale * (x0 + x1) / 2;
        const ty = (areaTop + areaBottom) / 2 - frameScale * (y0 + y1) / 2;
        const ox = frameScale - 1 + (2 * tx) / W;
        const oy = 1 - frameScale - (2 * ty) / H;
        const e = camera.projectionMatrix.elements;
        for (let c = 0; c < 4; c++) {
          e[c * 4] = frameScale * e[c * 4] + ox * e[c * 4 + 3];
          e[c * 4 + 1] = frameScale * e[c * 4 + 1] + oy * e[c * 4 + 3];
        }
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
      const shift = (sp: THREE.Sprite, dx: number, dy: number) => {
        if (dx === 0 && dy === 0) return;
        const wp = sp.getWorldPosition(new THREE.Vector3());
        const p = wp.project(camera);
        p.x += (dx / W) * 2;
        p.y -= (dy / H) * 2;
        p.unproject(camera);
        // root is at the scene origin and has no transform.
        sp.position.copy(p);
        sp.updateMatrixWorld(true);
      };
      const margin = 4;
      const top = 4;
      const bottom = H - 48; // keep clear of the camera controls
      for (const group of labelGroups) {
        const boxes = group.map(box);
        const x0 = Math.min(...boxes.map((b) => b.x0));
        const x1 = Math.max(...boxes.map((b) => b.x1));
        const y0 = Math.min(...boxes.map((b) => b.y0));
        const y1 = Math.max(...boxes.map((b) => b.y1));
        let dx = 0;
        let dy = 0;
        if (x0 < margin) dx = margin - x0;
        else if (x1 > W - margin) dx = W - margin - x1;
        if (y0 < top) dy = top - y0;
        else if (y1 > bottom) dy = bottom - y1;
        for (const sp of group) shift(sp, dx, dy);
      }

      // Keep axis titles and the PF=1 label clear of ticks and crystals.
      const overlap = (a: B, b: B) =>
        Math.max(0, Math.min(a.x1 + 3, b.x1) - Math.max(a.x0 - 3, b.x0)) *
        Math.max(0, Math.min(a.y1 + 3, b.y1) - Math.max(a.y0 - 3, b.y0));
      const placeFree = (group: THREE.Sprite[], obstacles: B[], maxRing: number) => {
        const boxes = group.map(box);
        const home: B = {
          x0: Math.min(...boxes.map((b) => b.x0)),
          x1: Math.max(...boxes.map((b) => b.x1)),
          y0: Math.min(...boxes.map((b) => b.y0)),
          y1: Math.max(...boxes.map((b) => b.y1)),
        };
        let best = { dx: 0, dy: 0, cost: Infinity };
        const consider = (dx: number, dy: number): boolean => {
          const a = { x0: home.x0 + dx, x1: home.x1 + dx, y0: home.y0 + dy, y1: home.y1 + dy };
          if (a.x0 < margin || a.x1 > W - margin || a.y0 < top || a.y1 > bottom) return false;
          let area = 0;
          for (const o of obstacles) area += overlap(a, o);
          const cost = area * 1000 + Math.hypot(dx, dy);
          if (cost < best.cost) best = { dx, dy, cost };
          return area === 0;
        };
        if (!consider(0, 0)) {
          for (const [dx, dy] of labelSearch) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) > maxRing * 6) break;
            if (consider(dx, dy)) break;
          }
        }
        for (const sp of group) shift(sp, best.dx, best.dy);
      };
      const crystalBoxes: B[] = [];
      for (const rec of recs) {
        if (!rec.visible) continue;
        const wp = rec.mesh.getWorldPosition(new THREE.Vector3());
        const p = wp.clone().project(camera);
        const k = (frameScale * H) / (2 * tanHalf * Math.max(0.1, camera.position.distanceTo(wp)));
        const x = ((p.x + 1) / 2) * W;
        const y = ((1 - p.y) / 2) * H;
        crystalBoxes.push({ x0: x - rec.baseR * k, x1: x + rec.baseR * k, y0: y - rec.baseR * 1.3 * k, y1: y + rec.baseR * 1.3 * k });
      }
      const tickBoxes = labels.filter((l) => !paired.has(l) && l !== beLabel && l.visible).map(box);
      for (let i = titlePairs.length - 1; i >= 0; i--) {
        const pair = titlePairs[i];
        const others = titlePairs.filter((t) => t !== pair).flat().filter((l) => l.visible).map(box);
        placeFree(pair, [...tickBoxes, ...others, ...crystalBoxes], 16);
      }
      const obstacles: B[] = labels.filter((l) => l !== beLabel && l.visible).map(box);
      obstacles.push(...crystalBoxes);
      placeFree([beLabel], obstacles, 40);
    };


    return {
      update(elapsed) {
        if (options.autoLayoutLabels) layoutClusterLabels();
        if (options.spin) for (const m of spinRecs) m.rotation.y = elapsed * options.spin;
        followSelection();
        layoutNameTags();
        for (const rec of recs) {
          if (rec.tag.visible) {
            const pulse = 1 + Math.sin(elapsed * 3) * 0.03;
            const pk = rec.baseR * 1.22 * pulse;
            if (crystal) rec.mesh.scale.set(pk, pk * 1.3, pk);
            else rec.mesh.scale.setScalar(pk);
          }
          if (rec.kind === 'portfolio' && rec.visible) {
            rec.mesh.rotation.y = elapsed * 0.35;
          }
        }
      },
      onThemeChange(t) {
        themed.forEach((x) => x.apply(t));
        if (crystal) {
          sceneTheme = t;
          refresh();
        }
      },
      dispose() {
        dom.removeEventListener('pointermove', onMove);
        dom.removeEventListener('pointerdown', onDown);
        dom.removeEventListener('pointerup', onUp);
        dom.removeEventListener('pointerleave', onLeave);
        dom.removeEventListener('wheel', onWheel);
        textures.forEach((t) => t.dispose());
        onPick(null);
      },
    };
  };
}
