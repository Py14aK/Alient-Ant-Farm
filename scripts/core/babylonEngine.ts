import { Color3, Color4, Engine, EngineOptions, Scene } from '@babylonjs/core';
import { FixedTimestepLoop } from './FixedTimestepLoop';

export interface BabylonEngineInitOptions {
  /** Target HTML5 canvas element for WebGL2 / WebGL rendering. */
  canvas: HTMLCanvasElement;
  /** Enable MSAA antialiasing (automatically disabled under software WebGL or pixel-art mode). */
  antialias?: boolean;
  /** Optimize scaling & filtering for crisp retro voxel / pixel-art stages. */
  preservePixelArt?: boolean;
  /** Optional scene clear color; defaults to Aethelgard deep cosmic obsidian. */
  clearColor?: Color4;
  /** Enable exponential squared atmospheric depth fog. */
  enableFog?: boolean;
  /** Exponential fog density when `enableFog` is true. */
  fogDensity?: number;
  /** Fixed simulation tick frequency in Hz (default 30 Hz). */
  fixedHz?: number;
  /** Paced frame delay in ms when running under CPU/software WebGL (default 140 ms). */
  softwareFrameIntervalMs?: number;
  /** Automatically observe container/window resizes and resize the engine (default true). */
  observeResize?: boolean;
}

export interface BabylonEngineDefaults {
  antialias: boolean;
  adaptToDeviceRatio: boolean;
  hardwareScalingLevel: number;
  softwareFrameIntervalMs: number;
  engineOptions: EngineOptions;
}

export interface BabylonStageHandle {
  readonly canvas: HTMLCanvasElement;
  readonly engine: Engine;
  readonly scene: Scene;
  readonly loop: FixedTimestepLoop;
  readonly isSoftwareGl: boolean;
  startLoop: (
    onFixedStep?: (fixedDt: number, tick: number, simTimeSec: number) => void,
    onBeforeRender?: () => void
  ) => void;
  stopLoop: () => void;
  resize: () => void;
  dispose: () => void;
}

/**
 * Pure helper computing safe Babylon.js engine defaults for hardware GPU vs.
 * headless/software WebGL environments.
 */
export function createBabylonConfigDefaults(
  isSoftwareGl: boolean,
  options: Pick<
    BabylonEngineInitOptions,
    'antialias' | 'preservePixelArt' | 'softwareFrameIntervalMs'
  > = {}
): BabylonEngineDefaults {
  const preservePixelArt = options.preservePixelArt ?? false;
  const antialias =
    isSoftwareGl || preservePixelArt ? false : (options.antialias ?? true);
  const adaptToDeviceRatio = !(isSoftwareGl || preservePixelArt);

  return {
    antialias,
    adaptToDeviceRatio,
    hardwareScalingLevel: 1,
    softwareFrameIntervalMs: Math.max(32, options.softwareFrameIntervalMs ?? 140),
    engineOptions: {
      preserveDrawingBuffer: false,
      stencil: false,
      antialias,
      powerPreference: 'high-performance',
    },
  };
}

/**
 * Detects CPU-emulated WebGL (e.g., SwiftShader / llvmpipe) so render loops
 * can pace frames responsibly without starving UI interactivity.
 */
export function detectSoftwareWebGL(doc: Document | undefined = globalThis.document): boolean {
  if (!doc || typeof doc.createElement !== 'function') {
    return true;
  }

  const probe = doc.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return true;

  const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
  const param = debugExt ? debugExt.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const rendererName = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();

  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
}

/**
 * Base Babylon.js canvas initialization function for Phase I, II, and III 3D stages.
 * Creates an Engine, Scene, fixed-timestep simulation loop, resize listener, and
 * clean idempotent disposal lifecycle.
 */
export function initializeBabylonEngine(
  options: BabylonEngineInitOptions
): BabylonStageHandle {
  if (!options?.canvas) {
    throw new Error('initializeBabylonEngine requires a valid HTMLCanvasElement.');
  }

  const {
    canvas,
    clearColor = new Color4(0.025, 0.038, 0.058, 1),
    enableFog = true,
    fogDensity = 0.0055,
    fixedHz = 30,
    observeResize = true,
  } = options;

  const isSoftwareGl = detectSoftwareWebGL();
  const defaults = createBabylonConfigDefaults(isSoftwareGl, options);
  const loop = new FixedTimestepLoop(fixedHz, 0.1, 4);

  const engine = new Engine(
    canvas,
    defaults.antialias,
    defaults.engineOptions,
    defaults.adaptToDeviceRatio
  );
  engine.setHardwareScalingLevel(defaults.hardwareScalingLevel);

  const scene = new Scene(engine);
  scene.clearColor = clearColor;

  if (enableFog) {
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = fogDensity;
    scene.fogColor = new Color3(clearColor.r, clearColor.g, clearColor.b);
  }

  let disposed = false;
  let running = false;
  let timerId = 0;
  let lastFrameMs = 0;
  let renderFn: (() => void) | null = null;

  const resize = () => {
    if (!disposed) {
      engine.resize();
    }
  };

  let resizeObserver: ResizeObserver | null = null;
  if (observeResize && typeof window !== 'undefined') {
    window.addEventListener('resize', resize);
    const resizeTarget = canvas.parentElement ?? canvas;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(resizeTarget);
    }
  }

  const stopLoop = () => {
    running = false;
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = 0;
    }
    if (renderFn) {
      engine.stopRenderLoop(renderFn);
      renderFn = null;
    }
  };

  const startLoop: BabylonStageHandle['startLoop'] = (onFixedStep, onBeforeRender) => {
    if (disposed) return;
    stopLoop();
    running = true;
    lastFrameMs = performance.now();

    const tick = () => {
      if (disposed || !running) return;
      const now = performance.now();
      const rawDt = Math.max(0.001, (now - lastFrameMs) / 1000);
      lastFrameMs = now;

      if (onFixedStep) {
        loop.step(rawDt, (fixedDt, stepTick, simTimeSec) => {
          onFixedStep(fixedDt, stepTick, simTimeSec);
        });
      }
      if (onBeforeRender) {
        onBeforeRender();
      }
      scene.render();
    };

    renderFn = tick;

    if (isSoftwareGl) {
      const pacedSoftwareTick = () => {
        if (disposed || !running) return;
        tick();
        timerId = window.setTimeout(pacedSoftwareTick, defaults.softwareFrameIntervalMs);
      };
      timerId = window.setTimeout(pacedSoftwareTick, 40);
    } else {
      engine.runRenderLoop(tick);
    }
  };

  const dispose = () => {
    if (disposed) return;
    stopLoop();
    disposed = true;
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (observeResize && typeof window !== 'undefined') {
      window.removeEventListener('resize', resize);
    }
    scene.dispose();
    engine.dispose();
  };

  return {
    canvas,
    engine,
    scene,
    loop,
    isSoftwareGl,
    startLoop,
    stopLoop,
    resize,
    dispose,
  };
}
