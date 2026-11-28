import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * The decorative hero sculpture: two smooth interlocking loops, blue and aqua, drawn with Three.js.
 * Loaded only on larger screens without a reduced-motion preference. It turns and floats gently for
 * a few seconds, eases to rest, and never renders while off screen or in a hidden tab.
 */
export interface SculptureHandle {
  dispose(): void;
}

const INTRO_MS = 7000;

export function mountSculpture(canvas: HTMLCanvasElement, onFirstFrame: () => void): SculptureHandle {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;

  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 7.2);

  scene.add(new AmbientLight(0xffffff, 0.35));
  const key = new DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 4, 5);
  scene.add(key);

  const geometry = new TorusGeometry(1, 0.36, 48, 160);
  const blue = new Mesh(
    geometry,
    new MeshPhysicalMaterial({
      color: new Color("#2457e6"),
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    }),
  );
  const aqua = new Mesh(
    geometry,
    new MeshPhysicalMaterial({
      color: new Color("#9fe3d9"),
      roughness: 0.12,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.9,
    }),
  );
  // Interlocked: the aqua loop stands at right angles through the blue one.
  blue.position.set(-0.5, -0.1, 0);
  blue.rotation.set(0.35, 0.5, 0.15);
  aqua.position.set(0.55, 0.15, 0);
  aqua.rotation.set(Math.PI / 2 + 0.2, 0.25, 0.6);

  const group = new Group();
  group.add(blue, aqua);
  group.rotation.set(0.15, -0.35, 0);
  scene.add(group);

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  let frame = 0;
  let started = 0;
  let elapsedBefore = 0;
  let visible = true;
  let firstFrame = true;
  let finished = false;

  function draw(now: number) {
    const t = Math.min(elapsedBefore + (now - started), INTRO_MS);
    // Ease out: full speed at the start, at rest after INTRO_MS.
    const progress = t / INTRO_MS;
    const ease = 1 - (1 - progress) ** 3;
    group.rotation.y = -0.35 + ease * 0.9;
    group.rotation.x = 0.15 + Math.sin(ease * Math.PI) * 0.08;
    // Float of a few pixels at this size; settles back to centre.
    group.position.y = Math.sin(progress * Math.PI * 2) * 0.05 * (1 - progress);
    renderer.render(scene, camera);
    if (firstFrame) {
      firstFrame = false;
      onFirstFrame();
    }
    if (t >= INTRO_MS) {
      finished = true;
      return;
    }
    frame = requestAnimationFrame(draw);
  }

  function start() {
    if (finished || frame) return;
    started = performance.now();
    frame = requestAnimationFrame(draw);
  }
  function pause() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    elapsedBefore += performance.now() - started;
  }

  const intersection = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    if (visible && !document.hidden) start();
    else pause();
  });
  intersection.observe(canvas);
  function onVisibility() {
    if (document.hidden) pause();
    else if (visible) start();
  }
  document.addEventListener("visibilitychange", onVisibility);

  return {
    dispose() {
      pause();
      intersection.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      geometry.dispose();
      (blue.material as MeshPhysicalMaterial).dispose();
      (aqua.material as MeshPhysicalMaterial).dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
