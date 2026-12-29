import * as THREE from 'three';
import type { ThemeMode } from '../../data/types';
import type { SceneBuilder } from '../createSceneRuntime';
import { createFresnelGlowMaterial } from '../fresnelMaterial';

export interface RosterBubble {
  id: string;
  engine: string;
  label: string;
  profitFactor: number;
  maxDdPct: number;
  netReturnPct: number;
  /** Sphere volume driver (trade count). */
  sizeTrades: number;
  color: number;
  /** Index used to fan out charts that share one reported point. */
  sharedIndex: number;
  sharedCount: number;
}

export interface RosterBubblePick {
  id: string;
  screenX: number;
  screenY: number;
}

export interface RosterBubbleController {
  setEngineFilter: (engine: string) => void;
  setSelected: (id: string | null) => void;
}

export const ROSTER_ENGINE_HEX: Record<string, number> = {
  engine1: 0x38bdf8,
  engine2: 0x10b981,
  engine3: 0xd4af37,
  engine4: 0xa78bfa,
};

// Axis domains (fixed, round numbers that contain every reported value).
export const PF_MIN = 1.2;
export const PF_MAX = 2.4;
export const DD_MAX = 20;
export const RET_MAX = 70;

const HALF = 4.4; // half extent of X and Z
const HEIGHT = 5.4; // top of the Y axis

const xOf = (pf: number) => ((pf - PF_MIN) / (PF_MAX - PF_MIN)) * 2 * HALF - HALF;
const yOf = (dd: number) => (dd / DD_MAX) * HEIGHT;
const zOf = (ret: number) => HALF - (ret / RET_MAX) * 2 * HALF;

interface LabelOpts {
  color: string;
  border: string;
  fontPx?: number;
  rtl?: boolean;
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
    ctx.fillStyle = 'rgba(7, 11, 20, 0.86)';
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
  initialEngine: string,
  onPick: (pick: RosterBubblePick | null) => void,
  onReady?: (ctrl: RosterBubbleController) => void,
  onUserInteract?: () => void,
): SceneBuilder {
  return ({ scene, camera, renderer, controls, theme }) => {
    const root = new THREE.Group();
    scene.add(root);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures: THREE.Texture[] = [];
    const narrow = renderer.domElement.clientWidth < 600;

    const pxPerUnit =
      renderer.domElement.clientHeight /
      (2 * Math.tan((camera.fov * Math.PI) / 360)) /
      camera.position.length();
    // World height of a label so its text renders at roughly 12-13 CSS px.
    const labelH = (narrow ? 30 : 32) / pxPerUnit / 1.7;

    const themed: { apply: (t: ThemeMode) => void }[] = [];

    // ---------- Floor: smoked glass + grid ----------
    const floorMat = new THREE.MeshPhysicalMaterial({
      color: theme === 'dark' ? 0x070b14 : 0xdbe7f5,
      metalness: 0.24,
      roughness: 0.08,
      clearcoat: 0.6,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: theme === 'dark' ? 0.6 : 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 0.6, HALF * 2 + 0.6), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.01;
    root.add(floor);
    themed.push({
      apply: (t) => {
        floorMat.color.setHex(t === 'dark' ? 0x070b14 : 0xdbe7f5);
        floorMat.opacity = t === 'dark' ? 0.6 : 0.4;
      },
    });

    const gridMat = new THREE.LineBasicMaterial({
      color: theme === 'dark' ? 0x1e3a5f : 0x94a3b8,
      transparent: true,
      opacity: theme === 'dark' ? 0.55 : 0.45,
    });
    themed.push({
      apply: (t) => {
        gridMat.color.setHex(t === 'dark' ? 0x1e3a5f : 0x94a3b8);
        gridMat.opacity = t === 'dark' ? 0.55 : 0.45;
      },
    });
    const gridPts: THREE.Vector3[] = [];
    const pfTicks = [1.2, 1.4, 1.6, 1.8, 2.0, 2.2, 2.4];
    const retTicks = [0, 10, 20, 30, 40, 50, 60, 70];
    const ddTicks = [0, 5, 10, 15, 20];
    for (const pf of pfTicks) {
      const x = xOf(pf);
      gridPts.push(new THREE.Vector3(x, 0.005, -HALF), new THREE.Vector3(x, 0.005, HALF));
    }
    for (const rt of retTicks) {
      const z = zOf(rt);
      gridPts.push(new THREE.Vector3(-HALF, 0.005, z), new THREE.Vector3(HALF, 0.005, z));
    }
    root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridPts), gridMat));

    // Back walls (subtle) so height (drawdown) is readable.
    const wallMat = new THREE.LineBasicMaterial({
      color: theme === 'dark' ? 0x334155 : 0x94a3b8,
      transparent: true,
      opacity: 0.35,
    });
    themed.push({ apply: (t) => wallMat.color.setHex(t === 'dark' ? 0x334155 : 0x94a3b8) });
    const wallPts: THREE.Vector3[] = [];
    for (const dd of ddTicks) {
      const y = yOf(dd);
      wallPts.push(new THREE.Vector3(-HALF, y, -HALF), new THREE.Vector3(HALF, y, -HALF));
      wallPts.push(new THREE.Vector3(-HALF, y, -HALF), new THREE.Vector3(-HALF, y, HALF));
    }
    for (const pf of pfTicks) {
      const x = xOf(pf);
      wallPts.push(new THREE.Vector3(x, 0, -HALF), new THREE.Vector3(x, HEIGHT, -HALF));
    }
    for (const rt of retTicks) {
      const z = zOf(rt);
      wallPts.push(new THREE.Vector3(-HALF, 0, z), new THREE.Vector3(-HALF, HEIGHT, z));
    }
    root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wallPts), wallMat));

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
    axisLine(new THREE.Vector3(HALF, 0.02, -HALF - 0.3), new THREE.Vector3(HALF, 0.02, HALF), 0x10b981); // Z = return
    axisLine(new THREE.Vector3(-HALF, 0, HALF), new THREE.Vector3(-HALF, HEIGHT + 0.4, HALF), 0xd4af37); // Y = DD

    const add = (s: THREE.Sprite, x: number, y: number, z: number) => {
      s.position.set(x, y, z);
      root.add(s);
    };
    const tickStyle = (color: string, border: string): LabelOpts => ({ color, border });

    for (const pf of narrow ? [1.2, 1.6, 2.0, 2.4] : pfTicks) {
      add(
        makeLabel(pf.toFixed(1), tickStyle('#bae6fd', 'rgba(56,189,248,0.7)'), labelH * 0.9, maxAniso, textures),
        xOf(pf),
        -labelH * 0.2,
        HALF + 0.55,
      );
    }
    for (const rt of narrow ? [0, 20, 40, 60] : retTicks) {
      add(
        makeLabel(rt + '%', tickStyle('#a7f3d0', 'rgba(16,185,129,0.7)'), labelH * 0.9, maxAniso, textures),
        narrow ? HALF + 0.55 : HALF + 0.7,
        -labelH * 0.2,
        zOf(rt),
      );
    }
    for (const dd of ddTicks) {
      add(
        makeLabel(dd + '%', tickStyle('#f8fafc', 'rgba(212,175,55,0.75)'), labelH * 0.9, maxAniso, textures),
        -HALF - 0.65,
        yOf(dd),
        HALF,
      );
    }

    // Axis titles: Persian + English term, two stacked sprites each.
    const title = (fa: string, en: string, color: string, border: string, pos: [number, number, number]) => {
      add(makeLabel(fa, { color, border, rtl: true, fontPx: 42 }, labelH * 1.12, maxAniso, textures), pos[0], pos[1], pos[2]);
      add(makeLabel(en, { color, border, fontPx: 34 }, labelH * 0.92, maxAniso, textures), pos[0], pos[1] - labelH * 1.05, pos[2]);
    };
    title('ضریب سود', 'Profit Factor · X', '#7dd3fc', 'rgba(56,189,248,0.95)', [narrow ? -0.6 : 0.2, -labelH * 1.6, HALF + 0.9]);
    title('بازده ساده', 'Net Return · Z', '#6ee7b7', 'rgba(16,185,129,0.95)', narrow ? [HALF + 1.3, labelH * 0.2, HALF + 1.2] : [HALF + 1.6, -labelH * 1.6, -1.2]);
    title('بیشترین افت سرمایه', 'Max Drawdown · Y', '#f3d77a', 'rgba(212,175,55,0.95)', [
      narrow ? -HALF + 4.6 : -HALF - 0.4,
      HEIGHT + 0.4 + labelH * (narrow ? 2.3 : 1.6),
      HALF,
    ]);

    // ---------- Spheres ----------
    const sphereGeo = new THREE.SphereGeometry(1, narrow ? 28 : 40, narrow ? 20 : 28);
    const tradesList = bubbles.map((b) => b.sizeTrades);
    const tMin = Math.min(...tradesList);
    const tMax = Math.max(...tradesList);
    const radiusOf = (t: number) => {
      const k = tMax > tMin ? (Math.sqrt(t) - Math.sqrt(tMin)) / (Math.sqrt(tMax) - Math.sqrt(tMin)) : 0.5;
      return (narrow ? 0.2 : 0.22) + k * (narrow ? 0.3 : 0.34);
    };

    interface SphereRec {
      b: RosterBubble;
      mesh: THREE.Mesh;
      stem: THREE.Line;
      shadow: THREE.Mesh;
      tag: THREE.Sprite;
      baseR: number;
      pos: THREE.Vector3;
      visible: boolean;
    }
    const recs: SphereRec[] = [];
    const pickables: THREE.Object3D[] = [];

    const stemOpacity = theme === 'dark' ? 0.45 : 0.35;
    const shadowGeo = new THREE.CircleGeometry(1, 24);

    bubbles.forEach((b) => {
      const r = radiusOf(b.sizeTrades);
      let x = xOf(b.profitFactor);
      const y = yOf(b.maxDdPct);
      let z = zOf(b.netReturnPct);
      if (b.sharedCount > 1) {
        // Several charts share one reported point: fan them out slightly around it.
        const ang = (b.sharedIndex / b.sharedCount) * Math.PI * 2 + Math.PI / 6;
        x += Math.cos(ang) * 0.42;
        z += Math.sin(ang) * 0.42;
      }
      const pos = new THREE.Vector3(x, Math.max(y, r * 0.6), z);

      const mat = new THREE.MeshPhysicalMaterial({
        color: b.color,
        emissive: b.color,
        emissiveIntensity: 0.75,
        metalness: 0.05,
        roughness: 0.18,
        clearcoat: 0.6,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.94,
        iridescence: 0.35,
        iridescenceIOR: 1.3,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(r);
      mesh.userData.bubbleId = b.id;
      root.add(mesh);
      pickables.push(mesh);

      const glow = new THREE.Mesh(sphereGeo, createFresnelGlowMaterial({ color: b.color, intensity: 1.1, power: 2.2 }));
      glow.scale.setScalar(1.08);
      mesh.add(glow);

      const stem = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(pos.x, 0.01, pos.z),
          new THREE.Vector3(pos.x, Math.max(0.01, pos.y - r * 0.9), pos.z),
        ]),
        new THREE.LineBasicMaterial({ color: b.color, transparent: true, opacity: stemOpacity }),
      );
      root.add(stem);

      const shadow = new THREE.Mesh(
        shadowGeo,
        new THREE.MeshBasicMaterial({ color: b.color, transparent: true, opacity: 0.22, depthWrite: false }),
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(pos.x, 0.012, pos.z);
      shadow.scale.setScalar(r * 0.9);
      root.add(shadow);

      const tag = makeLabel(
        b.label,
        { color: '#f8fafc', border: '#' + b.color.toString(16).padStart(6, '0') },
        labelH * 0.95,
        maxAniso,
        textures,
      );
      tag.position.set(pos.x, pos.y + r + labelH * 0.7, pos.z);
      tag.visible = false;
      root.add(tag);

      recs.push({ b, mesh, stem, shadow, tag, baseR: r, pos, visible: true });
    });

    // Marker for the shared Engine 3 daily point (true reported coordinate).
    const shared = bubbles.filter((b) => b.sharedCount > 1);
    let sharedRing: THREE.Mesh | null = null;
    if (shared.length > 1) {
      const s0 = shared[0];
      sharedRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.018, 8, 48),
        new THREE.MeshBasicMaterial({ color: s0.color, transparent: true, opacity: 0.7 }),
      );
      sharedRing.rotation.x = -Math.PI / 2;
      sharedRing.position.set(xOf(s0.profitFactor), 0.015, zOf(s0.netReturnPct));
      root.add(sharedRing);
    }

    // ---------- Selection / filter ----------
    let engineFilter = initialEngine;
    let selectedId: string | null = null;
    let hoveredId: string | null = null;

    const refresh = () => {
      for (const rec of recs) {
        rec.visible = engineFilter === 'all' || rec.b.engine === engineFilter;
        rec.mesh.visible = rec.visible;
        rec.stem.visible = rec.visible;
        rec.shadow.visible = rec.visible;
        const active = rec.visible && (rec.b.id === selectedId || rec.b.id === hoveredId);
        rec.mesh.scale.setScalar(rec.baseR * (active ? 1.22 : 1));
        rec.tag.visible = active;
        const dim = selectedId !== null && rec.b.id !== selectedId;
        const m = rec.mesh.material as THREE.MeshPhysicalMaterial;
        m.opacity = dim ? 0.45 : 0.94;
      }
      if (sharedRing) sharedRing.visible = engineFilter === 'all' || engineFilter === 'engine3';
    };

    const project = (rec: SphereRec) => {
      const v = rec.pos.clone().project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return {
        screenX: ((v.x + 1) / 2) * rect.width,
        screenY: ((1 - v.y) / 2) * rect.height,
      };
    };

    const emit = (id: string | null) => {
      const rec = recs.find((r) => r.b.id === id && r.visible);
      if (!rec) {
        onPick(null);
        return;
      }
      onPick({ id: rec.b.id, ...project(rec) });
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
      const rec = recs.find((r) => r.b.id === id && r.visible);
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
      setEngineFilter(engine) {
        engineFilter = engine;
        if (
          selectedId &&
          !recs.some((r) => r.b.id === selectedId && (engine === 'all' || r.b.engine === engine))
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

    return {
      update(elapsed) {
        followSelection();
        for (const rec of recs) {
          if (rec.tag.visible) {
            const pulse = 1 + Math.sin(elapsed * 3) * 0.03;
            rec.mesh.scale.setScalar(rec.baseR * 1.22 * pulse);
          }
        }
      },
      onThemeChange(t) {
        themed.forEach((x) => x.apply(t));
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
