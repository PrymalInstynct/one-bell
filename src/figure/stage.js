// One WebGL renderer for the whole app: it draws the figure on a visible stage, or once into a picture.
import { DirectionalLight, HemisphereLight, Mesh, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer } from 'three';
import { Figure } from './body.js';
import { real } from './chip.js';

export class Stage {
  constructor(canvas = document.createElement('canvas'), { keep = false } = {}) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: keep });
    this.imitated = !real(this.renderer.getContext());
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(26, 1, 0.1, 30);
    this.scene.add(new HemisphereLight('#ffffff', '#8d8579', 1.25));
    const sun = this.sun = new DirectionalLight('#fff6e8', 1.75);
    sun.position.set(2.2, 4.4, 2.6); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.2, near: 0.5, far: 10 });
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
    this.scene.add(sun, sun.target);
    const rim = new DirectionalLight('#ffffff', 0.55); rim.position.set(-3, 2.5, -2.5); this.scene.add(rim);
    this.floor = new Mesh(new PlaneGeometry(12, 12), new ShadowMaterial({ opacity: 0.24 }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.figure = new Figure();
    this.scene.add(this.figure.group);
  }

  size(w, h, ratio = Math.min(2, devicePixelRatio)) {
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  /** `angle` 0 looks at the figure's front, 90 at its right side. `box`: [low, high, half width] in metres to keep in view. */
  view(angle, { box = [0, 1.8, 0.6], centre = 0, height = 0.16, zoom = 1 } = {}) {
    const [low, high, half] = box, fov = (this.camera.fov * Math.PI) / 360, tall = (high - low) / 2 + 0.12;
    const dist = Math.max(tall / Math.tan(fov), (half + 0.08) / (Math.tan(fov) * this.camera.aspect)) / zoom + half * 0.4;
    const a = (angle * Math.PI) / 180, mid = new Vector3(centre, (low + high) / 2, 0);
    this.camera.position.set(Math.cos(a) * Math.cos(height), Math.sin(height), Math.sin(a) * Math.cos(height)).multiplyScalar(dist).add(mid);
    this.camera.lookAt(mid);
  }

  draw(joints) { this.figure.update(joints); this.renderer.render(this.scene, this.camera); }
  /** Draws, waits until the picture is really there, and returns the milliseconds it took. */
  timed(joints) { const from = performance.now(), g = this.renderer.getContext(); this.draw(joints); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - from; }
  dispose() { this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
