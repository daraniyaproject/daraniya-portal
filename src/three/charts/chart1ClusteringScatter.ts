import * as THREE from 'three';
import type { ThemeMode, WebData } from '../../data/types';
import type { SceneBuilder } from '../createSceneRuntime';
import { createFresnelGlowMaterial } from '../fresnelMaterial';
import { CLUSTER_COLORS_HEX, createBillboardLabel } from './chartUtils';

export type ScatterColorMode = 'cluster' | 'outcome';
export type ScatterPeriodFilter = 'all' | 'oos' | 'train';

export interface ScatterFilterState {
  colorMode: ScatterColorMode;
  period: ScatterPeriodFilter;
  visibleClusters: [boolean, boolean, boolean, boolean];
  chartIdx: number | 'all';
}

export interface HoveredTradeTooltip {
  tradeIndex: number;
  chartName: string;
  cluster: number;
  isWin: boolean;
  isOos: boolean;
  netR: number;
  pc1: number;
  pc2: number;
  screenX: number;
  screenY: number;
}

export interface ClusteringScatterController {
  applyFilters: (filters: ScatterFilterState) => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _mouse = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

const WIN_COLOR = 0x10b981; // Emerald-Jade
const LOSS_COLOR = 0xf43f5e; // Crimson-Rose
const CHAMPAGNE_GOLD = 0xd4af37;
const TITANIUM_HEX = 0xb8c4d4;
const OBSIDIAN_HEX = 0x070b14;

export function createClusteringScatterBuilder(
  webData: WebData,
  initialFilters: ScatterFilterState,
  onHoverChange: (tooltip: HoveredTradeTooltip | null) => void,
  onReady?: (ctrl: ClusteringScatterController) => void,
): SceneBuilder {
  return ({ scene, camera, renderer, theme }) => {
    const root = new THREE.Group();
    scene.add(root);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const createdTextures: THREE.Texture[] = [];

    // --- 1. Sleek Smoked-Glass Y = 0 Datum Plane + Laser Gridlines + Titanium Bevel Frame ---
    const datumSize = 11.8;
    const zeroPlaneMat = new THREE.MeshPhysicalMaterial({
      color: theme === 'dark' ? OBSIDIAN_HEX : 0xdbe7f5,
      metalness: 0.24,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      iridescence: 0.28,
      iridescenceIOR: 1.38,
      transparent: true,
      opacity: theme === 'dark' ? 0.56 : 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const zeroPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(datumSize, datumSize),
      zeroPlaneMat,
    );
    zeroPlane.rotation.x = -Math.PI / 2;
    zeroPlane.position.y = 0;
    zeroPlane.renderOrder = 1;
    root.add(zeroPlane);

    // Brushed titanium perimeter frame around the smoked-glass slab
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: theme === 'dark' ? 0x64748b : 0x94a3b8,
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.5,
    });
    const half = datumSize / 2;
    const barThick = 0.055;
    const barHeight = 0.035;
    const frameSpecs: [number, number, number, number, number][] = [
      [0, 0, half, datumSize + barThick, barThick],
      [0, 0, -half, datumSize + barThick, barThick],
      [half, 0, 0, barThick, datumSize],
      [-half, 0, 0, barThick, datumSize],
    ];
    for (const [fx, fy, fz, w, d] of frameSpecs) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, barHeight, d), frameMat);
      bar.position.set(fx, fy, fz);
      root.add(bar);
    }

    // Laser-etched fine gridlines above the smoked glass (zero Z-fighting)
    const gridMatMinor = new THREE.LineBasicMaterial({
      color: theme === 'dark' ? 0x1e3a5f : 0x94a3b8,
      transparent: true,
      opacity: theme === 'dark' ? 0.42 : 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const gridPts: THREE.Vector3[] = [];
    const divisions = 16;
    const step = datumSize / divisions;
    for (let i = 1; i < divisions; i++) {
      if (i === divisions / 2) continue; // Center laser axes drawn separately
      const offset = -half + i * step;
      gridPts.push(new THREE.Vector3(-half, 0.012, offset), new THREE.Vector3(half, 0.012, offset));
      gridPts.push(new THREE.Vector3(offset, 0.012, -half), new THREE.Vector3(offset, 0.012, half));
    }
    const laserGrid = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(gridPts),
      gridMatMinor,
    );
    root.add(laserGrid);

    // Primary Laser Axes (PC1 = Ice-Cyan, PC2 = Amethyst, PnL R = Champagne-Gold)
    const pc1AxisMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    const pc2AxisMat = new THREE.LineBasicMaterial({
      color: 0xa78bfa,
      transparent: true,
      opacity: 0.85,
    });
    const yAxisMat = new THREE.LineBasicMaterial({
      color: CHAMPAGNE_GOLD,
      transparent: true,
      opacity: 0.85,
    });

    root.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-half, 0.018, 0),
          new THREE.Vector3(half, 0.018, 0),
        ]),
        pc1AxisMat,
      ),
    );
    root.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0.018, -half),
          new THREE.Vector3(0, 0.018, half),
        ]),
        pc2AxisMat,
      ),
    );
    root.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, -2.0, 0),
          new THREE.Vector3(0, 4.45, 0),
        ]),
        yAxisMat,
      ),
    );

    const axisLabels = [
      { text: 'PC1 →', pos: [5.6, 0.36, 0] as const, border: 'rgba(56,189,248,0.85)' },
      { text: 'PC2 →', pos: [0, 0.36, 5.6] as const, border: 'rgba(167,139,250,0.85)' },
      { text: 'PnL (R) ↑', pos: [0, 4.55, 0] as const, border: 'rgba(212,175,55,0.9)' },
      { text: 'DATUM Y = 0R', pos: [-4.85, 0.25, 5.1] as const, border: 'rgba(148,163,184,0.65)' },
    ];
    for (const al of axisLabels) {
      const { sprite, texture } = createBillboardLabel(al.text, {
        borderColor: al.border,
        fontSize: 28,
        scaleX: al.text.length > 9 ? 1.25 : 1.05,
        scaleY: 0.36,
        maxAnisotropy: maxAniso,
      });
      sprite.position.set(al.pos[0], al.pos[1], al.pos[2]);
      createdTextures.push(texture);
      root.add(sprite);
    }

    // Crisp numeric axis ticks along PC1, PC2, and PnL (R)
    const pcaTicks = [-4, -2, 2, 4];
    for (const val of pcaTicks) {
      const lbl = val > 0 ? `+${val}` : `${val}`;
      const xTick = createBillboardLabel(lbl, {
        borderColor: 'rgba(56,189,248,0.48)',
        fontSize: 26,
        width: 112,
        height: 58,
        scaleX: 0.5,
        scaleY: 0.26,
        maxAnisotropy: maxAniso,
      });
      xTick.sprite.position.set(val * 1.15, 0.18, 0.34);
      createdTextures.push(xTick.texture);
      root.add(xTick.sprite);

      const zTick = createBillboardLabel(lbl, {
        borderColor: 'rgba(167,139,250,0.48)',
        fontSize: 26,
        width: 112,
        height: 58,
        scaleX: 0.5,
        scaleY: 0.26,
        maxAnisotropy: maxAniso,
      });
      zTick.sprite.position.set(0.34, 0.18, val * 1.15);
      createdTextures.push(zTick.texture);
      root.add(zTick.sprite);
    }

    const rTicks = [-1, 1, 2, 3, 4];
    for (const rVal of rTicks) {
      const lbl = rVal > 0 ? `+${rVal}R` : `${rVal}R`;
      const yTick = createBillboardLabel(lbl, {
        borderColor: rVal > 0 ? 'rgba(16,185,129,0.58)' : 'rgba(244,63,94,0.58)',
        fontSize: 26,
        width: 124,
        height: 58,
        scaleX: 0.56,
        scaleY: 0.26,
        maxAnisotropy: maxAniso,
      });
      yTick.sprite.position.set(-0.44, rVal * 0.82, 0);
      createdTextures.push(yTick.texture);
      root.add(yTick.sprite);
    }

    // --- 2. Four Machined Titanium Centroid Pyramids at Exact km4_centroids ---
    const titaniumMat = new THREE.MeshPhysicalMaterial({
      color: TITANIUM_HEX,
      metalness: 0.94,
      roughness: 0.2,
      anisotropy: 0.75,
      clearcoat: 0.65,
      clearcoatRoughness: 0.14,
    });
    const plinthMat = new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      metalness: 0.82,
      roughness: 0.28,
      clearcoat: 0.4,
    });

    const centroidBeacons: {
      group: THREE.Group;
      ring: THREE.Mesh;
      pyramid: THREE.Mesh;
      clusterIdx: number;
    }[] = [];

    webData.km4_centroids.forEach(([cx, cz], idx) => {
      const cHex = CLUSTER_COLORS_HEX[idx] ?? 0x38bdf8;
      const grp = new THREE.Group();
      grp.position.set(cx * 1.15, 0, cz * 1.15);
      root.add(grp);

      // Machined dark obsidian stepped plinth flush on Y = 0
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.42, 0.08, 4),
        plinthMat,
      );
      plinth.rotation.y = Math.PI / 4;
      plinth.position.y = 0.04;
      grp.add(plinth);

      // Machined Brushed Titanium 4-Sided Pyramid
      const pyramid = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.68, 4),
        titaniumMat,
      );
      pyramid.rotation.y = Math.PI / 4;
      pyramid.position.y = 0.42;
      grp.add(pyramid);

      // Glowing cluster collar ring around pyramid base
      const baseRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.022, 10, 28),
        new THREE.MeshPhysicalMaterial({
          color: cHex,
          emissive: cHex,
          emissiveIntensity: 1.25,
          metalness: 0.75,
          roughness: 0.14,
          clearcoat: 1.0,
        }),
      );
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.085;
      grp.add(baseRing);

      // Precision vertical laser datum filament from pyramid apex to crown
      const filament = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.018, 2.45, 8),
        new THREE.MeshPhysicalMaterial({
          color: cHex,
          emissive: cHex,
          emissiveIntensity: 1.3,
          transparent: true,
          opacity: 0.62,
          roughness: 0.12,
        }),
      );
      filament.position.y = 1.98;
      grp.add(filament);

      // Faceted crystalline apex crown + soft Fresnel halo
      const crown = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          emissive: cHex,
          emissiveIntensity: 1.4,
          metalness: 0.25,
          roughness: 0.08,
          clearcoat: 1.0,
          iridescence: 0.75,
        }),
      );
      crown.position.y = 3.24;
      grp.add(crown);

      const crownAura = new THREE.Mesh(
        new THREE.SphereGeometry(0.29, 14, 10),
        createFresnelGlowMaterial({ color: cHex, intensity: 1.0, power: 2.3 }),
      );
      crownAura.position.y = 3.24;
      grp.add(crownAura);

      const { sprite, texture } = createBillboardLabel(`C${idx}`, {
        borderColor: `#${cHex.toString(16).padStart(6, '0')}`,
        fontSize: 38,
        width: 136,
        height: 80,
        scaleX: 0.62,
        scaleY: 0.36,
        maxAnisotropy: maxAniso,
      });
      sprite.position.y = 3.74;
      createdTextures.push(texture);
      grp.add(sprite);

      centroidBeacons.push({ group: grp, ring: baseRing, pyramid, clusterIdx: idx });
    });

    // --- 3. 1,828 Glossy Instanced Crystal Micro-Cubes (THREE.InstancedMesh) ---
    const trades = webData.trades;
    const count = trades.length;
    const microCubeGeo = new THREE.BoxGeometry(0.115, 0.115, 0.115);
    const microCubeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.1,
      metalness: 0.26,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 0.45,
      iridescenceIOR: 1.38,
      emissive: 0x0b1220,
      emissiveIntensity: 0.28,
    });
    const instancedTrades = new THREE.InstancedMesh(microCubeGeo, microCubeMat, count);
    instancedTrades.frustumCulled = false;
    instancedTrades.layers.enable(1);
    root.add(instancedTrades);

    const tradePositions = new Float32Array(count * 3);
    const tradeRotations = new Float32Array(count * 3);
    const visibleMask = new Uint8Array(count);

    for (let i = 0; i < count; i++) {
      const [pc1, pc2, , , , netR] = trades[i];
      const x = THREE.MathUtils.clamp(pc1 * 1.15, -6.2, 6.2);
      const y = THREE.MathUtils.clamp(netR * 0.82, -2.4, 4.8);
      const z = THREE.MathUtils.clamp(pc2 * 1.15, -6.2, 6.2);
      tradePositions[i * 3] = x;
      tradePositions[i * 3 + 1] = y;
      tradePositions[i * 3 + 2] = z;

      // Deterministic crystal facet angles so light glints across the cloud
      tradeRotations[i * 3] = ((i * 37) % 100) * 0.015 + 0.35;
      tradeRotations[i * 3 + 1] = ((i * 53) % 100) * 0.031 + 0.785;
      tradeRotations[i * 3 + 2] = ((i * 19) % 100) * 0.012;
    }

    // Hover / Tap Selection Champagne-Gold Reticle Ring
    const highlightHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.024, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: CHAMPAGNE_GOLD,
        emissiveIntensity: 1.7,
        roughness: 0.14,
      }),
    );
    highlightHalo.visible = false;
    root.add(highlightHalo);

    let activeFilters: ScatterFilterState = { ...initialFilters };
    let hoveredIndex: number | null = null;

    const applyInstanceTransform = (idx: number, scaleVal: number) => {
      _dummy.position.set(
        tradePositions[idx * 3],
        tradePositions[idx * 3 + 1],
        tradePositions[idx * 3 + 2],
      );
      _dummy.rotation.set(
        tradeRotations[idx * 3],
        tradeRotations[idx * 3 + 1],
        tradeRotations[idx * 3 + 2],
      );
      _dummy.scale.setScalar(scaleVal);
      _dummy.updateMatrix();
      instancedTrades.setMatrixAt(idx, _dummy.matrix);
    };

    const refreshInstances = () => {
      for (let i = 0; i < count; i++) {
        const [, , cluster, isWin, isOos, , chartIdx] = trades[i];
        const passPeriod =
          activeFilters.period === 'all' ||
          (activeFilters.period === 'oos' && isOos === 1) ||
          (activeFilters.period === 'train' && isOos === 0);
        const passCluster = Boolean(activeFilters.visibleClusters[cluster]);
        const passChart =
          activeFilters.chartIdx === 'all' || activeFilters.chartIdx === chartIdx;

        const isVisible = passPeriod && passCluster && passChart;
        visibleMask[i] = isVisible ? 1 : 0;

        if (!isVisible) {
          applyInstanceTransform(i, 0);
        } else if (i === hoveredIndex) {
          applyInstanceTransform(i, 1.9);
        } else {
          applyInstanceTransform(i, isWin === 1 ? 1.08 : 0.86);
        }

        if (activeFilters.colorMode === 'cluster') {
          _color.setHex(CLUSTER_COLORS_HEX[cluster] ?? 0x38bdf8);
        } else {
          _color.setHex(isWin === 1 ? WIN_COLOR : LOSS_COLOR);
        }
        instancedTrades.setColorAt(i, _color);
      }

      instancedTrades.instanceMatrix.needsUpdate = true;
      if (instancedTrades.instanceColor) {
        instancedTrades.instanceColor.needsUpdate = true;
      }
      instancedTrades.computeBoundingSphere();

      for (const b of centroidBeacons) {
        b.group.visible = Boolean(activeFilters.visibleClusters[b.clusterIdx]);
      }

      if (hoveredIndex !== null && visibleMask[hoveredIndex] === 0) {
        hoveredIndex = null;
        highlightHalo.visible = false;
        onHoverChange(null);
      }
    };

    refreshInstances();

    onReady?.({
      applyFilters(nextFilters) {
        activeFilters = {
          ...nextFilters,
          visibleClusters: [...nextFilters.visibleClusters] as [
            boolean,
            boolean,
            boolean,
            boolean,
          ],
        };
        refreshInstances();
      },
    });

    // --- 4. Throttled Raycasting (Hover on Desktop + Tap on Mobile) ---
    const dom = renderer.domElement;
    let lastRaycastMs = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const performPick = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      _mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      _raycaster.layers.set(1);
      _raycaster.setFromCamera(_mouse, camera);
      const hits = _raycaster.intersectObject(instancedTrades, false);

      let matchedIdx: number | null = null;
      for (let h = 0; h < hits.length; h++) {
        const id = hits[h].instanceId;
        if (id !== undefined && visibleMask[id] === 1) {
          matchedIdx = id;
          break;
        }
      }

      if (matchedIdx !== hoveredIndex) {
        const prev = hoveredIndex;
        hoveredIndex = matchedIdx;

        if (prev !== null && visibleMask[prev] === 1) {
          applyInstanceTransform(prev, trades[prev][3] === 1 ? 1.08 : 0.86);
        }

        if (matchedIdx !== null) {
          applyInstanceTransform(matchedIdx, 1.9);
          highlightHalo.position.set(
            tradePositions[matchedIdx * 3],
            tradePositions[matchedIdx * 3 + 1],
            tradePositions[matchedIdx * 3 + 2],
          );
          highlightHalo.visible = true;
          dom.style.cursor = 'pointer';
        } else {
          highlightHalo.visible = false;
          dom.style.cursor = 'grab';
        }
        instancedTrades.instanceMatrix.needsUpdate = true;
      }

      if (matchedIdx !== null) {
        const [pc1, pc2, cluster, isWin, isOos, netR, chartIdx] = trades[matchedIdx];
        onHoverChange({
          tradeIndex: matchedIdx,
          chartName: webData.charts[chartIdx] ?? `Chart #${chartIdx}`,
          cluster,
          isWin: isWin === 1,
          isOos: isOos === 1,
          netR,
          pc1,
          pc2,
          screenX: clientX - rect.left,
          screenY: clientY - rect.top,
        });
      } else {
        onHoverChange(null);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - lastRaycastMs < 45) return;
      lastRaycastMs = now;
      performPick(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy < 36) {
        performPick(e.clientX, e.clientY);
      }
    };

    const onPointerLeave = () => {
      if (hoveredIndex !== null) {
        const prev = hoveredIndex;
        hoveredIndex = null;
        if (visibleMask[prev] === 1) {
          applyInstanceTransform(prev, trades[prev][3] === 1 ? 1.08 : 0.86);
          instancedTrades.instanceMatrix.needsUpdate = true;
        }
      }
      highlightHalo.visible = false;
      onHoverChange(null);
    };

    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);

    return {
      update(elapsed) {
        for (let i = 0; i < centroidBeacons.length; i++) {
          const b = centroidBeacons[i];
          const s = 1 + Math.sin(elapsed * 2.0 + i * 1.45) * 0.09;
          b.ring.scale.setScalar(s);
          b.pyramid.rotation.y = Math.PI / 4 + Math.sin(elapsed * 0.6 + i) * 0.16;
        }
        if (highlightHalo.visible) {
          highlightHalo.lookAt(camera.position);
          highlightHalo.rotation.z = elapsed * 2.2;
        }
      },
      onThemeChange(nextTheme: ThemeMode) {
        zeroPlaneMat.color.setHex(nextTheme === 'dark' ? OBSIDIAN_HEX : 0xdbe7f5);
        zeroPlaneMat.opacity = nextTheme === 'dark' ? 0.56 : 0.36;
        gridMatMinor.color.setHex(nextTheme === 'dark' ? 0x1e3a5f : 0x94a3b8);
        gridMatMinor.opacity = nextTheme === 'dark' ? 0.42 : 0.32;
        frameMat.color.setHex(nextTheme === 'dark' ? 0x64748b : 0x94a3b8);
      },
      dispose() {
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointerleave', onPointerLeave);
        createdTextures.forEach((t) => t.dispose());
      },
    };
  };
}
