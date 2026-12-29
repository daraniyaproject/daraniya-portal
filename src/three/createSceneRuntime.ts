import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ThemeMode } from '../data/types';

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    cachedSoftwareGl = false;
    return false;
  }
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedSoftwareGl = true;
  }
  return cachedSoftwareGl;
}

export interface SceneBuilderContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  isSoftwareGl: boolean;
  theme: ThemeMode;
}

export interface BuiltSceneHandles {
  update: (elapsed: number, delta: number) => void;
  onThemeChange?: (theme: ThemeMode) => void;
  dispose?: () => void;
}

export type SceneBuilder = (ctx: SceneBuilderContext) => BuiltSceneHandles;

export interface SceneRuntimeOptions {
  container: HTMLElement;
  theme: ThemeMode;
  cameraPosition: [number, number, number];
  cameraTarget?: [number, number, number];
  fov?: number;
  autoRotate?: boolean;
  autoRotateSpeed?: number;
  minDistance?: number;
  maxDistance?: number;
  maxPolarAngle?: number;
  enableZoom?: boolean;
  build: SceneBuilder;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export interface SceneRuntimeController {
  setTheme: (theme: ThemeMode) => void;
  resetCamera: () => void;
  zoomBy: (factor: number) => void;
  setAutoRotate: (enabled: boolean) => void;
  setWheelZoom: (enabled: boolean) => void;
  dispose: () => void;
}

const THEME_PALETTE = {
  dark: {
    bg: 0x070b14,
    fog: 0x070b14,
    fogDensity: 0.032,
    keyColor: 0xfff1dc,
    keyIntensity: 2.1,
    hemiSky: 0x89c4ff,
    hemiGround: 0x162033,
    hemiIntensity: 1.05,
    rimColor: 0x38bdf8,
    rimIntensity: 1.35,
    exposure: 1.12,
  },
  light: {
    bg: 0xeef3fa,
    fog: 0xeef3fa,
    fogDensity: 0.024,
    keyColor: 0xfff8ee,
    keyIntensity: 2.35,
    hemiSky: 0xe0f2fe,
    hemiGround: 0xcbd5e1,
    hemiIntensity: 1.35,
    rimColor: 0x0284c7,
    rimIntensity: 1.0,
    exposure: 1.04,
  },
} as const;

export function createSceneRuntime(options: SceneRuntimeOptions): SceneRuntimeController {
  const {
    container,
    cameraPosition,
    cameraTarget = [0, 0, 0],
    fov = 42,
    autoRotate = true,
    autoRotateSpeed = 0.55,
    minDistance = 3.2,
    maxDistance = 24,
    maxPolarAngle = Math.PI * 0.92,
    enableZoom = false,
    build,
    onContextLost,
    onContextRestored,
  } = options;

  const isSoftwareGl = detectSoftwareGl();
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const width = Math.max(container.clientWidth, 300);
  const height = Math.max(container.clientHeight, 260);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 140);
  camera.position.set(cameraPosition[0], cameraPosition[1], cameraPosition[2]);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  // Mandatory studio environment map for metallic & crystalline PBR reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  // Balanced 3-point studio lighting rig
  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
  keyLight.position.set(7, 10, 8);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 35;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0x89c4ff, 0x162033, 1.05);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
  rimLight.position.set(-8, 5, -7);
  scene.add(rimLight);

  // OrbitControls (zoom disabled on wheel by default so sticky page scrolling stays smooth)
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.enableZoom = enableZoom;
  controls.rotateSpeed = 0.72;
  controls.minDistance = minDistance;
  controls.maxDistance = maxDistance;
  controls.maxPolarAngle = maxPolarAngle;
  controls.autoRotate = autoRotate && !isSoftwareGl && !prefersReducedMotion;
  controls.autoRotateSpeed = autoRotateSpeed;
  controls.update();

  // Smooth camera transition targets (cancelled on manual OrbitControls start)
  const defaultCamPos = new THREE.Vector3(...cameraPosition);
  const defaultTarget = new THREE.Vector3(...cameraTarget);
  const desiredCamPos = new THREE.Vector3(...cameraPosition);
  const desiredTarget = new THREE.Vector3(...cameraTarget);
  let cameraTransitionActive = false;

  const handleControlStart = () => {
    cameraTransitionActive = false;
  };
  controls.addEventListener('start', handleControlStart);

  // Build bespoke 3D scene
  const built = build({
    scene,
    camera,
    renderer,
    controls,
    isSoftwareGl,
    theme: options.theme,
  });

  const applyThemeColors = (theme: ThemeMode) => {
    const p = THEME_PALETTE[theme];
    scene.background = new THREE.Color(p.bg);
    scene.fog = new THREE.FogExp2(p.fog, p.fogDensity);
    keyLight.color.setHex(p.keyColor);
    keyLight.intensity = p.keyIntensity;
    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;
    rimLight.color.setHex(p.rimColor);
    rimLight.intensity = p.rimIntensity;
    renderer.toneMappingExposure = p.exposure;
    built.onThemeChange?.(theme);
  };

  applyThemeColors(options.theme);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Lifecycle & pacing (strictly paused when off-screen, covered by a higher sticky sheet, or tab hidden)
  let disposed = false;
  let isIntersecting = false;
  let isOccluded = false;
  let tabHidden = typeof document !== 'undefined' ? document.hidden : false;
  let contextLost = false;
  let frameId = 0;
  let elapsed = 0;
  let lastTimestamp = performance.now();

  const canRunLoop = () =>
    !disposed && isIntersecting && !isOccluded && !tabHidden && !contextLost;

  const computeStickyOccluded = (): boolean => {
    const parentSection = container.closest('section');
    if (!parentSection) return false;
    const myRect = parentSection.getBoundingClientRect();
    let sibling = parentSection.nextElementSibling;
    while (sibling) {
      if (sibling.tagName === 'SECTION') {
        const sibRect = sibling.getBoundingClientRect();
        // If a higher-z subsequent sticky sheet completely covers this sheet's viewport area, pause immediately
        if (sibRect.top <= Math.max(myRect.top, 0) + 10) {
          return true;
        }
        break;
      }
      sibling = sibling.nextElementSibling;
    }
    return false;
  };

  const afterDraw = (cb: () => void) => {
    if (!canRunLoop()) return;
    const gl = renderer.getContext();
    if ('fenceSync' in gl) {
      const gl2 = gl as WebGL2RenderingContext;
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl2.flush();
      const poll = () => {
        if (!canRunLoop()) {
          if (sync) gl2.deleteSync(sync);
          return;
        }
        const status = sync ? gl2.getSyncParameter(sync, gl2.SYNC_STATUS) : gl2.SIGNALED;
        if (status === gl2.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl2.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    } else {
      frameId = window.setTimeout(cb, 90);
    }
  };

  const renderFrame = (now: number) => {
    if (disposed || contextLost) return;

    const rawDelta = Math.min(Math.max((now - lastTimestamp) / 1000, 0), 0.05);
    lastTimestamp = now;
    const delta = prefersReducedMotion ? 0 : Math.max(rawDelta, 0.001);
    elapsed += delta;

    if (cameraTransitionActive) {
      const k = 7.5;
      const dt = Math.max(rawDelta, 0.016);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, k, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, k, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, k, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, k, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, k, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, k, dt);

      if (
        camera.position.distanceToSquared(desiredCamPos) < 0.0004 &&
        controls.target.distanceToSquared(desiredTarget) < 0.0004
      ) {
        camera.position.copy(desiredCamPos);
        controls.target.copy(desiredTarget);
        cameraTransitionActive = false;
      }
    }

    built.update(elapsed, delta);
    controls.update();
    renderer.render(scene, camera);
  };

  let loopRunning = false;

  const tick = () => {
    if (!canRunLoop()) {
      loopRunning = false;
      return;
    }
    renderFrame(performance.now());
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  };

  const startLoop = () => {
    if (!canRunLoop() || loopRunning) return;
    loopRunning = true;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
    lastTimestamp = performance.now();
    if (isSoftwareGl) {
      tick();
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  };

  const stopLoop = () => {
    loopRunning = false;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
  };

  const syncLoopState = () => {
    if (canRunLoop()) {
      startLoop();
    } else {
      stopLoop();
    }
  };

  // ResizeObserver
  const resizeObserver = new ResizeObserver((entries) => {
    if (disposed) return;
    const entry = entries[0];
    if (!entry) return;
    const w = Math.max(Math.floor(entry.contentRect.width), 120);
    const h = Math.max(Math.floor(entry.contentRect.height), 120);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (!canRunLoop()) {
      renderer.render(scene, camera);
    }
  });
  resizeObserver.observe(container);

  // IntersectionObserver: ONLY visible canvases run rAF; off-screen scenes pause immediately
  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      isIntersecting = Boolean(entry && entry.isIntersecting);
      isOccluded = computeStickyOccluded();
      syncLoopState();
    },
    { threshold: 0.08 },
  );
  intersectionObserver.observe(container);

  // Passive scroll listener pauses scenes covered by higher-z sticky sheets
  let scrollRafId = 0;
  const handleScroll = () => {
    if (disposed || scrollRafId) return;
    scrollRafId = window.requestAnimationFrame(() => {
      scrollRafId = 0;
      if (disposed) return;
      const nextOccluded = computeStickyOccluded();
      if (nextOccluded !== isOccluded) {
        isOccluded = nextOccluded;
        syncLoopState();
      }
    });
  };
  window.addEventListener('scroll', handleScroll, { passive: true });

  const handleVisibilityChange = () => {
    tabHidden = document.hidden;
    syncLoopState();
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  // WebGL context loss safety
  const handleContextLost = (event: Event) => {
    event.preventDefault();
    contextLost = true;
    stopLoop();
    onContextLost?.();
  };

  const handleContextRestored = () => {
    contextLost = false;
    onContextRestored?.();
    syncLoopState();
  };

  renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
  renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

  // Render crisp initial frame immediately so first paint is never blank
  built.update(0, 0.016);
  controls.update();
  renderer.render(scene, camera);

  // Check initial viewport overlap & sticky occlusion synchronously
  const rect = container.getBoundingClientRect();
  if (rect.bottom > 0 && rect.top < window.innerHeight) {
    isIntersecting = true;
    isOccluded = computeStickyOccluded();
    syncLoopState();
  }

  return {
    setTheme(nextTheme: ThemeMode) {
      if (disposed) return;
      applyThemeColors(nextTheme);
      if (!canRunLoop()) {
        renderer.render(scene, camera);
      }
    },
    resetCamera() {
      if (disposed) return;
      desiredCamPos.copy(defaultCamPos);
      desiredTarget.copy(defaultTarget);
      cameraTransitionActive = true;
      if (!canRunLoop()) {
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultTarget);
        controls.update();
        renderer.render(scene, camera);
      }
    },
    zoomBy(factor: number) {
      if (disposed) return;
      const offset = camera.position.clone().sub(controls.target);
      const nextLen = THREE.MathUtils.clamp(
        offset.length() * factor,
        controls.minDistance,
        controls.maxDistance,
      );
      offset.setLength(nextLen);
      desiredCamPos.copy(controls.target).add(offset);
      desiredTarget.copy(controls.target);
      cameraTransitionActive = true;
    },
    setAutoRotate(enabled: boolean) {
      if (disposed) return;
      controls.autoRotate = enabled && !isSoftwareGl && !prefersReducedMotion;
    },
    setWheelZoom(enabled: boolean) {
      if (disposed) return;
      controls.enableZoom = enabled;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopLoop();
      if (scrollRafId) {
        window.cancelAnimationFrame(scrollRafId);
        scrollRafId = 0;
      }
      window.removeEventListener('scroll', handleScroll);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      built.dispose?.();

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
          mesh.geometry.dispose();
        }
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      });

      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
