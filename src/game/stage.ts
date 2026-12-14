import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CarDef } from "./data";
import { createCarModel, CarModel } from "./carModel";
import { getSave } from "./store";

export type StageMode = "menu" | "garage" | "map";

export class Stage {
  container: HTMLElement;
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
  model: CarModel | null = null;
  carId = "";
  holder = new THREE.Group();
  raf = 0;
  t = 0;
  last = performance.now();
  ang = 0.6;
  angVel = 0;
  dragging = false;
  lastX = 0;
  mode: StageMode = "menu";
  offX = 0;
  offTarget = 0;
  appear = 1;
  pulse: THREE.Mesh[] = [];
  w = 1;
  h = 1;
  private down: (e: PointerEvent) => void;
  private move: (e: PointerEvent) => void;
  private up: () => void;
  private rs: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    const gfx = getSave().settings.gfx;
    const r = new THREE.WebGLRenderer({ antialias: gfx.antialias, powerPreference: "high-performance" });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * Math.min(1, gfx.resScale));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = gfx.shadows > 0;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none";
    container.appendChild(r.domElement);
    this.renderer = r;

    const sc = this.scene;
    sc.background = new THREE.Color(0x04060c);
    sc.fog = new THREE.Fog(0x04060c, 18, 70);
    const pm = new THREE.PMREMGenerator(r);
    sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    sc.environmentIntensity = 0.55;
    pm.dispose();

    // zemin
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x0a0e17, roughness: 0.28, metalness: 0.85 });
    const platform = new THREE.Mesh(new THREE.CircleGeometry(5.6, 64), floorMat);
    platform.rotation.x = -Math.PI / 2;
    platform.receiveShadow = true;
    sc.add(platform);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 48), new THREE.MeshStandardMaterial({ color: 0x080b12, roughness: 0.6, metalness: 0.4 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    sc.add(ground);
    const ringMat = (c: number, i = 2.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i });
    for (const [rad, col] of [[5.6, 0x22d3ee], [4.7, 0xff7a1a], [3.9, 0x22d3ee]] as [number, number][]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.03, 8, 96), ringMat(col, rad > 5 ? 3 : 1.5));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.02;
      sc.add(ring);
      this.pulse.push(ring);
    }
    // arka ışık çubukları (şehir silueti)
    const barGeo = new THREE.BoxGeometry(0.5, 1, 0.5);
    const cols = [0x22d3ee, 0xff3d81, 0xff9d1a, 0x7c5cff, 0x22d3ee];
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 2;
      const d = 22 + (i % 5) * 4;
      const hgt = 2 + ((i * 7919) % 100) / 100 * 14;
      const m = new THREE.Mesh(barGeo, ringMat(cols[i % cols.length], 1.2 + (i % 3)));
      m.scale.y = hgt;
      m.position.set(Math.cos(a) * d, hgt / 2, Math.sin(a) * d);
      sc.add(m);
    }

    // ışıklar
    sc.add(new THREE.HemisphereLight(0x8899ff, 0x080810, 0.4));
    const key = new THREE.SpotLight(0xffffff, 520, 40, 0.5, 0.8, 2);
    key.position.set(4, 11, 6);
    key.target.position.set(0, 0.5, 0);
    if (gfx.shadows > 0) { key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.04; }
    sc.add(key, key.target);
    const rim1 = new THREE.SpotLight(0x22d3ee, 450, 40, 0.7, 0.8, 2);
    rim1.position.set(-9, 4, -7); rim1.target.position.set(0, 0.8, 0);
    const rim2 = new THREE.SpotLight(0xff7a1a, 380, 40, 0.7, 0.8, 2);
    rim2.position.set(9, 3.5, -6); rim2.target.position.set(0, 0.8, 0);
    const fill = new THREE.PointLight(0x9db4ff, 60, 30, 2);
    fill.position.set(-6, 2, 8);
    sc.add(rim1, rim1.target, rim2, rim2.target, fill);

    sc.add(this.holder);

    this.down = (e) => { this.dragging = true; this.lastX = e.clientX; this.angVel = 0; };
    this.move = (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.ang -= dx * 0.008;
      this.angVel = -dx * 0.008 * 60;
    };
    this.up = () => { this.dragging = false; };
    this.rs = () => this.resize();
    container.addEventListener("pointerdown", this.down);
    window.addEventListener("pointermove", this.move);
    window.addEventListener("pointerup", this.up);
    window.addEventListener("resize", this.rs);
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setMode(m: StageMode) {
    this.mode = m;
    this.offTarget = m === "menu" ? -0.2 : m === "map" ? -0.12 : 0;
  }

  setCar(def: CarDef, color: string) {
    if (this.model && this.carId === def.id) { this.model.setColor(color); return; }
    if (this.model) { this.holder.remove(this.model.group); this.model.dispose(); }
    const m = createCarModel(def, color);
    m.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = this.renderer.shadowMap.enabled; });
    m.setLights(true);
    m.setBrake(false);
    this.holder.add(m.group);
    this.model = m;
    this.carId = def.id;
    this.appear = 0;
  }

  loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    if (!this.dragging) {
      this.ang += this.angVel * dt;
      this.angVel *= 0.94;
      this.ang += (this.mode === "garage" ? 0.28 : 0.2) * dt * (Math.abs(this.angVel) < 0.3 ? 1 : 0);
    }
    this.appear = Math.min(1, this.appear + dt * 2.5);
    const e = 1 - Math.pow(1 - this.appear, 3);
    this.holder.scale.setScalar(0.85 + 0.15 * e);
    this.holder.position.y = (1 - e) * 0.25;
    if (this.model) {
      this.model.wheels.forEach((w) => { w.spin.rotation.x += dt * 1.2; });
    }
    const R = this.mode === "garage" ? 8.6 : 9.2;
    this.camera.position.set(Math.sin(this.ang) * R, 2.2 + Math.sin(this.t * 0.4) * 0.12, Math.cos(this.ang) * R);
    this.camera.lookAt(0, 0.75, 0);
    this.offX += (this.offTarget - this.offX) * Math.min(1, dt * 4);
    this.camera.setViewOffset(this.w, this.h, this.offX * this.w, 0, this.w, this.h);
    this.pulse.forEach((p, i) => { (p.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.5 + Math.sin(this.t * 2 + i) * 0.8; });
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.container.removeEventListener("pointerdown", this.down);
    window.removeEventListener("pointermove", this.move);
    window.removeEventListener("pointerup", this.up);
    window.removeEventListener("resize", this.rs);
    this.model?.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose?.();
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
