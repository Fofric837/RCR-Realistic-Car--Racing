import * as THREE from "three";
import {
  AI_COLORS, AI_NAMES, CARS, COUNTRIES, CarDef, Mods, aiSkill, carById, effectiveStats, trackById,
} from "./data";
import { Action, Settings, getSave } from "./store";
import { buildTrackData, buildTrackVisual, makeSkyMaterial, sunDirOf, TrackData, TrackVisual } from "./track";
import { Inputs, Vehicle, aiControl, updateAvoid } from "./vehicle";
import { createCarModel, CarModel } from "./carModel";
import { sound } from "./audio";

export interface RaceConfig { carId: string; color: string; mods: Mods; trackId: string; laps: number; level: number }
export interface StandingRow { name: string; flag: string; color: string; isPlayer: boolean; dist: number; finished: boolean; time: number; bestLap: number }
export interface HudData {
  speed: number; rpm: number; rpmFrac: number; gear: string; pos: number; total: number; lap: number; laps: number;
  lapTime: number; bestLap: number; lastLap: number; totalTime: number; nitro: number; nitroOn: boolean; countdown: number;
  cam: number; wrongWay: boolean; cash: number; fps: number; standings: StandingRow[]; notice: { id: number; text: string; kind: string } | null;
  drifting: boolean; finished: boolean; gapAhead: number; steer: number; throttle: number; brake: number; braking: boolean; lightsOn: boolean; manual: boolean;
}
export interface RaceResult {
  pos: number; time: number; bestLap: number; laps: number; standings: StandingRow[]; pickups: number; cash: number; overtakes: number;
  driftTime: number; topSpeed: number; distance: number; crashes: number; nitroTime: number; lapTimes: number[];
}
export interface EngineCallbacks { onHud: (h: HudData) => void; onFinish: (r: RaceResult) => void; onPause: (p: boolean) => void }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapPi = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

interface Pickup { kind: "cash" | "nitro"; x: number; z: number; mesh: THREE.Group; active: boolean }
interface Particle { s: THREE.Sprite; life: number; max: number; vx: number; vy: number; vz: number; s0: number; s1: number; op: number; on: boolean }

export const touchState = { left: false, right: false, gas: false, brake: false, nitro: false, handbrake: false };

export class RaceEngine {
  container: HTMLElement;
  cfg: RaceConfig;
  cb: EngineCallbacks;
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  track: TrackData;
  visual: TrackVisual;
  sun: THREE.DirectionalLight;
  sunDir: THREE.Vector3;
  skyMesh: THREE.Mesh;
  settings: Settings;
  gfx: Settings["gfx"];
  player!: Vehicle;
  cars: Vehicle[] = [];
  models: CarModel[] = [];
  labels: THREE.Sprite[] = [];
  headSpots: THREE.SpotLight[] = [];
  pickups: Pickup[] = [];
  particles: Particle[] = [];
  pIdx = 0;
  // kayıt
  skidGeo!: THREE.BufferGeometry;
  skidPos!: Float32Array;
  skidIdx = 0;
  skidMax = 500;
  skidPrev: ({ x: number; z: number } | null)[] = [];
  // ayna
  mirrorRT: THREE.WebGLRenderTarget | null = null;
  mirrorScene = new THREE.Scene();
  mirrorCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  rearCam = new THREE.PerspectiveCamera(55, 3.2, 0.3, 1500);
  // durum
  phase: "countdown" | "racing" | "finished" = "countdown";
  paused = false;
  raceTime = 0;
  cdTime = 0;
  lastBeep = 99;
  finishedAt = -1;
  resultSent = false;
  disposed = false;
  raf = 0;
  last = 0;
  camMode = 0;
  camAng = 0;
  lookBack = false;
  lightsOn = true;
  shake = 0;
  keys = new Set<Action>();
  codeMap = new Map<string, Action>();
  steerIn = 0; thrIn = 0; brkIn = 0;
  shiftUpEdge = false; shiftDownEdge = false;
  padPrev: boolean[] = [];
  // istatistik
  cash = 0; pickupCount = 0; overtakes = 0; driftTime = 0; topSpeed = 0; crashes = 0; nitroTime = 0;
  prevPos = 5;
  noticeId = 0;
  notice: HudData["notice"] = null;
  noticeT = 0;
  hudT = 0; fps = 60; fpsAcc = 0; fpsN = 0;
  miniCanvas: HTMLCanvasElement | null = null;
  miniBase: HTMLCanvasElement | null = null;
  miniT = 0;
  miniB = { x0: 0, z0: 0, s: 1, pad: 14 };
  vp = { w: 1, h: 1 };
  lapPrev = 0;
  tmpV = new THREE.Vector3();
  tmpQ = new THREE.Quaternion();
  tmpE = new THREE.Euler();
  hornT = 0;
  playerSlot = 4;
  private onKeyDown: (e: KeyboardEvent) => void;
  private onKeyUp: (e: KeyboardEvent) => void;
  private onResize: () => void;
  private onBlur: () => void;

  constructor(container: HTMLElement, cfg: RaceConfig, cb: EngineCallbacks) {
    this.container = container;
    this.cfg = cfg;
    this.cb = cb;
    const settings = getSave().settings;
    this.settings = settings;
    const gfx = settings.gfx;
    this.gfx = gfx;
    this.camMode = settings.defaultCamera;
    const def = trackById(cfg.trackId);
    this.track = buildTrackData(def);
    const track = this.track;

    // ---- renderer ----
    const renderer = new THREE.WebGLRenderer({ antialias: gfx.antialias, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * gfx.resScale);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.autoClear = false;
    renderer.shadowMap.enabled = gfx.shadows > 0;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    container.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    this.renderer = renderer;

    this.camera = new THREE.PerspectiveCamera(gfx.fov, 1, 0.2, 5000);
    this.scene.add(this.camera);

    // ---- track visual ----
    this.visual = buildTrackVisual(track, gfx, renderer.capabilities.getMaxAnisotropy());
    const theme = this.visual.theme;
    this.scene.add(this.visual.group);
    renderer.toneMappingExposure = theme.exposure;
    this.scene.background = new THREE.Color(theme.horizon);
    this.scene.fog = new THREE.Fog(theme.fog, 220 * gfx.drawDist, 2700 * gfx.drawDist);

    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(3500, 32, 16), makeSkyMaterial(theme));
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;
    this.scene.add(this.skyMesh);

    // ---- ışıklar ----
    this.sunDir = sunDirOf(theme);
    this.scene.add(new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.hemiInt));
    this.sun = new THREE.DirectionalLight(theme.sunColor, theme.sunInt);
    if (gfx.shadows > 0) {
      const size = [0, 1024, 2048, 4096][gfx.shadows];
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(size, size);
      const r = gfx.shadows >= 3 ? 110 : 80;
      const sc = this.sun.shadow.camera;
      sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 400;
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.06;
    }
    this.scene.add(this.sun, this.sun.target);

    // ortam yansıması
    if (gfx.reflections) {
      const pm = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      const envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), makeSkyMaterial(theme));
      envScene.add(envSky);
      this.scene.environment = pm.fromScene(envScene, 0.02, 0.1, 100).texture;
      this.scene.environmentIntensity = def.theme === "desert" ? 0.8 : 1.0;
      pm.dispose();
      envSky.geometry.dispose();
    }

    // ---- araçlar ----
    this.setupVehicles();
    this.setupPickups();
    this.setupParticles();
    this.setupSkid();
    this.setupMirror();

    // ---- girişler ----
    this.rebuildKeymap();
    this.onKeyDown = (e) => this.keyDown(e);
    this.onKeyUp = (e) => this.keyUp(e);
    this.onResize = () => this.resize();
    this.onBlur = () => this.keys.clear();
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);
    window.addEventListener("blur", this.onBlur);
    this.resize();
    this.buildMinimapBase();

    sound.init();
    sound.startRaceAudio();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    this.updateCamera(0.016, true);
  }

  // ------------------------------------------------------------------
  setupVehicles() {
    const { cfg, track } = this;
    const pdef = carById(cfg.carId);
    const pstats = effectiveStats(pdef, cfg.mods);
    const slotPos = (slot: number) => ({ behind: 7 + Math.floor(slot / 2) * 9, lat: (slot % 2 === 0 ? -1 : 1) * 3.6 });
    this.playerSlot = 4 - Math.floor(Math.random() * 3);
    const base = aiSkill(cfg.level);
    const offs = [0.035, 0.012, -0.012, -0.035].sort(() => Math.random() - 0.5);
    const colors = [...AI_COLORS].sort(() => Math.random() - 0.5);
    const names = [...AI_NAMES].sort(() => Math.random() - 0.5);
    const pool = CARS.filter((c) => c.minLevel <= cfg.level + 12 && c.id !== cfg.carId);
    const hasLights = this.visual.theme.stars > 0 || trackById(cfg.trackId).night;
    this.lightsOn = hasLights;
    let ai = 0;
    for (let slot = 0; slot < 5; slot++) {
      const sp = slotPos(slot);
      let v: Vehicle;
      let model: CarModel;
      if (slot === this.playerSlot) {
        v = new Vehicle(pdef, pstats);
        v.name = getSave().profile.name || "Player";
        v.color = cfg.color;
        v.flag = COUNTRIES[getSave().profile.country]?.flag || "🏁";
        model = createCarModel(pdef, cfg.color);
        this.pIdx = this.cars.length;
      } else {
        const skill = clamp(base + offs[ai], 0.7, 1.06);
        const vis: CarDef = pool[Math.floor(Math.random() * pool.length)] || pdef;
        const st = {
          ...pstats,
          topSpeed: pstats.topSpeed * skill,
          accel: pstats.accel * (0.82 + 0.18 * skill),
          grip: pstats.grip * (0.95 + 0.05 * skill),
          handling: Math.max(1, pstats.handling),
        };
        v = new Vehicle(pdef, st);
        v.isAI = true;
        v.skill = skill;
        v.laneBias = (Math.random() - 0.5) * 4;
        v.name = names[ai];
        v.color = colors[ai];
        v.flag = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)].flag;
        model = createCarModel(vis, colors[ai]);
        const lab = this.makeLabel(v.name, v.color);
        lab.position.set(0, vis.shape.roof + 0.9, 0);
        model.group.add(lab);
        this.labels.push(lab);
        ai++;
      }
      v.place(track, track.N - Math.round(sp.behind / track.ds), sp.lat);
      v.dist = -sp.behind;
      v.idleRpm = 900;
      model.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).castShadow = this.gfx.shadows > 0 && (o as THREE.Mesh).castShadow; } });
      this.scene.add(model.group);
      this.cars.push(v);
      this.models.push(model);
      this.skidPrev.push(null, null);
    }
    this.player = this.cars[this.pIdx];
    // far ışıkları (oyuncu)
    const pm = this.models[this.pIdx];
    for (const s of [-1, 1]) {
      const sp = new THREE.SpotLight(0xfff0d0, 0, 120, 0.5, 0.7, 2);
      sp.position.set(s * pm.width * 0.34, 0.75, pm.length / 2 - 0.2);
      sp.target.position.set(s * pm.width * 0.3, -0.3, pm.length / 2 + 30);
      pm.group.add(sp, sp.target);
      this.headSpots.push(sp);
    }
    this.camAng = this.player.theta;
    this.models[this.pIdx].setLights(true);
  }

  makeLabel(text: string, color: string) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 56;
    const g = c.getContext("2d")!;
    g.fillStyle = "rgba(0,0,0,0.55)";
    g.beginPath(); g.roundRect(4, 4, 248, 48, 14); g.fill();
    g.fillStyle = color; g.fillRect(14, 16, 6, 24);
    g.fillStyle = "#fff"; g.font = "bold 28px Arial"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, 138, 29);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, fog: false, depthWrite: false }));
    s.scale.set(3.6, 0.8, 1);
    return s;
  }

  setupPickups() {
    const { track } = this;
    const every = Math.round(130 / track.ds);
    const coinGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.12, 24);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffc800, emissive: 0xffa000, emissiveIntensity: 0.9, metalness: 0.9, roughness: 0.25 });
    const nitroGeo = new THREE.CapsuleGeometry(0.28, 0.6, 4, 10);
    const nitroMat = new THREE.MeshStandardMaterial({ color: 0x22aaff, emissive: 0x1188ff, emissiveIntensity: 1.4, roughness: 0.3 });
    const beamGeo = new THREE.CylinderGeometry(0.7, 0.7, 7, 16, 1, true);
    for (let k = 0, n = 0; k < track.N; k += every, n++) {
      const i = (k + Math.round(60 / track.ds)) % track.N;
      const kind: "cash" | "nitro" = n % 3 === 1 ? "nitro" : "cash";
      const lat = ((n * 37) % 7 - 3) / 3 * (track.hw - 3.5);
      const x = track.x[i] + track.nx[i] * lat, z = track.z[i] + track.nz[i] * lat;
      const g = new THREE.Group();
      const m = new THREE.Mesh(kind === "cash" ? coinGeo : nitroGeo, kind === "cash" ? coinMat : nitroMat);
      m.position.y = 1.2;
      g.add(m);
      const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: kind === "cash" ? 0xffcc33 : 0x33aaff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      beam.position.y = 3.5;
      g.add(beam);
      g.position.set(x, 0, z);
      this.scene.add(g);
      this.pickups.push({ kind, x, z, mesh: g, active: true });
    }
  }

  setupParticles() {
    const n = [0, 60, 140][this.gfx.particles];
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.5, "rgba(255,255,255,0.45)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, fog: true }));
      s.visible = false;
      this.scene.add(s);
      this.particles.push({ s, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 2, op: 0.5, on: false });
    }
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, color: number, op: number) {
    if (!this.particles.length) return;
    for (let k = 0; k < this.particles.length; k++) {
      const p = this.particles[(this.pIdx2 + k) % this.particles.length];
      if (!p.on) {
        this.pIdx2 = (this.pIdx2 + k + 1) % this.particles.length;
        p.on = true; p.life = life; p.max = life; p.vx = vx; p.vy = vy; p.vz = vz; p.s0 = s0; p.s1 = s1; p.op = op;
        p.s.position.set(x, y, z);
        (p.s.material as THREE.SpriteMaterial).color.setHex(color);
        p.s.visible = true;
        return;
      }
    }
  }
  pIdx2 = 0;

  setupSkid() {
    if (!this.gfx.skidMarks) return;
    const n = this.skidMax;
    this.skidPos = new Float32Array(n * 4 * 3);
    const idx: number[] = [];
    for (let i = 0; i < n; i++) { const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    this.skidGeo = new THREE.BufferGeometry();
    this.skidGeo.setAttribute("position", new THREE.BufferAttribute(this.skidPos, 3));
    this.skidGeo.setIndex(idx);
    const mesh = new THREE.Mesh(this.skidGeo, new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  addSkid(slot: number, x: number, z: number, nxv: number, nzv: number) {
    if (!this.gfx.skidMarks) return;
    const prev = this.skidPrev[slot];
    if (prev) {
      const dx = x - prev.x, dz = z - prev.z;
      if (dx * dx + dz * dz > 25) { this.skidPrev[slot] = { x, z }; return; }
      if (dx * dx + dz * dz < 0.25) return;
      const w = 0.16;
      const b = (this.skidIdx % this.skidMax) * 12;
      const p = this.skidPos;
      const y = 0.075;
      p[b] = prev.x + nxv * w; p[b + 1] = y; p[b + 2] = prev.z + nzv * w;
      p[b + 3] = prev.x - nxv * w; p[b + 4] = y; p[b + 5] = prev.z - nzv * w;
      p[b + 6] = x - nxv * w; p[b + 7] = y; p[b + 8] = z - nzv * w;
      p[b + 9] = x + nxv * w; p[b + 10] = y; p[b + 11] = z + nzv * w;
      this.skidIdx++;
      (this.skidGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    this.skidPrev[slot] = { x, z };
  }

  setupMirror() {
    if (!this.gfx.mirrors) return;
    this.mirrorRT = new THREE.WebGLRenderTarget(512, 160, { generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const tex = this.mirrorRT.texture;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.x = -1;
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex, toneMapped: true }));
    this.mirrorScene.add(quad);
  }

  // ------------------------------------------------------------------
  rebuildKeymap() {
    this.codeMap.clear();
    const keys = getSave().settings.keys;
    (Object.keys(keys) as Action[]).forEach((a) => keys[a].forEach((c) => this.codeMap.set(c, a)));
  }

  keyDown(e: KeyboardEvent) {
    const a = this.codeMap.get(e.code);
    if (!a) return;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    this.keys.add(a);
    this.action(a);
  }
  keyUp(e: KeyboardEvent) {
    const a = this.codeMap.get(e.code);
    if (a) this.keys.delete(a);
  }
  action(a: Action) {
    if (a === "pause") this.setPaused(!this.paused);
    if (this.paused) return;
    if (a === "camera") { this.camMode = (this.camMode + 1) % 5; this.applyCamModel(); }
    if (a === "reset" && this.phase === "racing") this.player.respawn(this.track);
    if (a === "gearUp") this.shiftUpEdge = true;
    if (a === "gearDown") this.shiftDownEdge = true;
    if (a === "horn") { sound.horn(); }
    if (a === "lights") { this.lightsOn = !this.lightsOn; }
  }
  cycleCamera() { this.action("camera"); }
  applyCamModel() {
    this.models[this.pIdx].setInterior(this.camMode === 3);
  }

  setPaused(p: boolean) {
    if (this.phase === "finished" && p) return;
    this.paused = p;
    if (p) sound.ctx?.suspend(); else { sound.ctx?.resume(); this.last = performance.now(); }
    this.cb.onPause(p);
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    this.vp.w = w; this.vp.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  pushNotice(text: string, kind = "info") {
    this.notice = { id: ++this.noticeId, text, kind };
    this.noticeT = 2.4;
  }

  // ------------------------------------------------------------------
  readInputs(dt: number): Inputs {
    const k = this.keys, st = this.settings;
    const t = touchState;
    let tSteer = (k.has("right") || t.right ? 1 : 0) - (k.has("left") || t.left ? 1 : 0);
    let tThr = k.has("accel") || t.gas ? 1 : 0;
    let tBrk = k.has("brake") || t.brake ? 1 : 0;
    let hand = k.has("handbrake") || t.handbrake;
    let nitro = k.has("nitro") || t.nitro;
    let analog = false;
    // gamepad
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      let ax = pad.axes[0] || 0;
      const dz = st.deadzone;
      if (Math.abs(ax) > dz) {
        ax = Math.sign(ax) * ((Math.abs(ax) - dz) / (1 - dz));
        tSteer = clamp(Math.sign(ax) * Math.pow(Math.abs(ax), 1.3) * st.steerSens, -1, 1);
        analog = true;
      }
      const rt = pad.buttons[7]?.value || 0, lt = pad.buttons[6]?.value || 0;
      if (rt > 0.05) tThr = rt;
      if (lt > 0.05) tBrk = lt;
      if (pad.buttons[0]?.pressed) nitro = true;
      if (pad.buttons[1]?.pressed) hand = true;
      const btn = (i: number) => !!pad.buttons[i]?.pressed;
      const edge = (i: number, fn: () => void) => { const p = btn(i); if (p && !this.padPrev[i]) fn(); this.padPrev[i] = p; };
      edge(2, () => this.action("camera"));
      edge(3, () => this.action("reset"));
      edge(4, () => this.action("gearDown"));
      edge(5, () => this.action("gearUp"));
      edge(9, () => this.action("pause"));
    }
    const sp = this.player.speed;
    const rate = (tSteer === 0 ? 7.5 : Math.sign(tSteer) !== Math.sign(this.steerIn) && this.steerIn !== 0 ? 9 : 4.6) * st.steerSens / (1 + sp / 90);
    if (analog) this.steerIn += (tSteer - this.steerIn) * Math.min(1, dt * 18);
    else this.steerIn += clamp(tSteer - this.steerIn, -rate * dt, rate * dt);
    this.thrIn += (tThr - this.thrIn) * Math.min(1, dt * 10);
    this.brkIn += (tBrk - this.brkIn) * Math.min(1, dt * 12);
    const inp: Inputs = {
      throttle: this.thrIn, brake: this.brkIn, steer: this.steerIn, handbrake: hand, nitro,
      shiftUp: this.shiftUpEdge, shiftDown: this.shiftDownEdge,
    };
    this.shiftUpEdge = false; this.shiftDownEdge = false;
    this.lookBack = k.has("lookBack");
    return inp;
  }

  // ------------------------------------------------------------------
  loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt <= 0) dt = 0.001;
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc >= 0.5) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; }
    if (!this.paused) {
      this.step(dt);
    }
    this.render();
  };

  step(dt: number) {
    const as = { steerAssist: this.settings.steerAssist, abs: this.settings.abs, tcs: this.settings.tcs, manual: this.settings.transmission === "manual" };
    const track = this.track;
    const pInp = this.readInputs(dt);
    // geri sayım
    if (this.phase === "countdown") {
      this.cdTime += dt;
      const left = 4 - this.cdTime;
      const n = Math.ceil(left - 1);
      if (n !== this.lastBeep && n >= 0 && n <= 3) { this.lastBeep = n; sound.beep(n === 0); }
      if (this.cdTime >= 3) { this.phase = "racing"; this.raceTime = 0; this.cars.forEach((c) => (c.lapStart = 0)); this.pushNotice("GO!", "go"); }
    }
    const racing = this.phase !== "countdown";
    const steps = Math.max(1, Math.ceil(dt / (1 / 100)));
    const h = dt / steps;
    const playerDist = this.player.dist;
    const idle: Inputs = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false, shiftUp: false, shiftDown: false };
    // AI girdileri (birkaç adımda bir hesaplanır)
    const aiInputs = new Map<Vehicle, Inputs>();
    for (let s = 0; s < steps; s++) {
      for (const v of this.cars) {
        let inp: Inputs;
        const auto = v.isAI || this.phase === "finished";
        if (!racing) {
          inp = v === this.player ? { ...idle, throttle: pInp.throttle } : idle;
          // başlangıçta araçlar kıpırdamasın
          v.vx = v.vz = 0; v.yaw = 0;
          v.update(h, { ...inp, throttle: 0 }, track, as);
          if (v === this.player) { v.rpmFrac = 0.18 + this.thrIn * 0.7; v.rpm = v.idleRpm + (v.def.redline - v.idleRpm) * v.rpmFrac; }
          continue;
        }
        if (auto) {
          if (s === 0) {
            if (v.isAI) updateAvoid(v, this.cars);
            let ai = aiControl(v, track, this.cars, playerDist);
            if (v === this.player) ai = { ...ai, throttle: ai.throttle * 0.5, nitro: false };
            if (v.finished && v.isAI) ai = { ...ai, throttle: Math.min(ai.throttle, 0.6) };
            aiInputs.set(v, ai);
          }
          inp = aiInputs.get(v) || idle;
          if (v === this.player) v.powerMul = 1;
        } else {
          inp = pInp;
        }
        v.update(h, inp, track, v === this.player ? as : { steerAssist: 1, abs: true, tcs: true, manual: false });
      }
      this.carCollisions();
    }

    // ilerleme ve turlar
    for (const v of this.cars) {
      v.updateProgress(track);
      if (!racing) continue;
      const lapIdx = Math.floor(v.dist / track.length);
      if (lapIdx > v.lap && lapIdx >= 1) {
        const lt = this.raceTime - v.lapStart;
        v.lapStart = this.raceTime;
        v.lapTimes.push(lt);
        v.lastLap = lt;
        if (lt < v.bestLap && (lapIdx > 1 || this.cfg.laps === 1)) v.bestLap = lt;
        v.lap = lapIdx;
        if (v === this.player) {
          this.pickups.forEach((p) => { p.active = true; p.mesh.visible = true; });
          if (lapIdx < this.cfg.laps) this.pushNotice(`${this.l("Tur", "Lap")} ${lapIdx + 1}/${this.cfg.laps}`, "lap");
        }
        if (lapIdx >= this.cfg.laps && !v.finished) {
          v.finished = true;
          v.finishTime = this.raceTime;
          if (v === this.player) { this.phase = "finished"; this.finishedAt = this.raceTime; sound.win(); }
        }
      }
    }
    if (racing) this.raceTime += dt;

    // sıralama
    const order = this.sorted();
    const pos = order.indexOf(this.player);
    if (racing && this.phase === "racing") {
      if (pos < this.prevPos && this.prevPos <= 4) {
        const gain = this.prevPos - pos;
        if (this.raceTime > 5) { this.overtakes += gain; this.pushNotice(`${this.l("Geçiş", "Overtake")} +${gain}  ·  ${pos + 1}.`, "good"); }
      }
    }
    this.prevPos = pos;

    // oyuncu istatistikleri
    const p = this.player;
    this.topSpeed = Math.max(this.topSpeed, p.speed * 3.6);
    if (racing && this.phase === "racing") {
      if (p.drifting) this.driftTime += dt;
      if (p.nitroOn) this.nitroTime += dt;
    }
    if (p.impact > 0) {
      if (p.impact > 3 && racing) { this.crashes++; sound.crash(clamp(p.impact / 25, 0.1, 1)); this.shake = Math.max(this.shake, clamp(p.impact / 20, 0.1, 1)); }
      p.impact = 0;
    }

    // bonus toplama
    for (const pk of this.pickups) {
      if (!pk.active) continue;
      const dx = pk.x - p.x, dz = pk.z - p.z;
      if (dx * dx + dz * dz < 9) {
        pk.active = false; pk.mesh.visible = false;
        this.pickupCount++;
        if (pk.kind === "cash") {
          const v = 150 + this.cfg.level * 8;
          this.cash += v;
          this.pushNotice(`+$${v}`, "cash");
        } else {
          p.nitro = Math.min(1, p.nitro + 0.5);
          this.pushNotice(this.l("Nitro +%50", "Nitro +50%"), "nitro");
        }
        sound.pickup(pk.kind);
      }
    }

    // bitiş
    if (this.phase === "finished" && !this.resultSent && this.raceTime - this.finishedAt > 3.2) {
      this.resultSent = true;
      this.cb.onFinish(this.buildResult(order));
    }

    this.updateVisuals(dt);
    this.updateCamera(dt, false);
    this.updateAudio();
    if (this.noticeT > 0) { this.noticeT -= dt; if (this.noticeT <= 0) this.notice = null; }
    this.hudT += dt;
    if (this.hudT > 0.05) { this.hudT = 0; this.emitHud(order); }
    this.miniT += dt;
    if (this.miniT > 0.08) { this.miniT = 0; this.drawMinimap(); }
    this.hornT = 0;
  }

  l(tr: string, en: string) { return this.settings.lang === "tr" ? tr : en; }

  sorted() {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.dist - a.dist;
    });
  }

  carCollisions() {
    const cars = this.cars;
    for (let a = 0; a < cars.length; a++) {
      for (let b = a + 1; b < cars.length; b++) {
        const A = cars[a], B = cars[b];
        const dx0 = A.x - B.x, dz0 = A.z - B.z;
        if (dx0 * dx0 + dz0 * dz0 > 30) continue;
        const af = [A.fwdX * 1.2, A.fwdZ * 1.2], bf = [B.fwdX * 1.2, B.fwdZ * 1.2];
        for (const sa of [1, -1]) for (const sb of [1, -1]) {
          const ax = A.x + af[0] * sa, az = A.z + af[1] * sa, bx = B.x + bf[0] * sb, bz = B.z + bf[1] * sb;
          let dx = ax - bx, dz = az - bz;
          let d = Math.hypot(dx, dz);
          const R = 2.0;
          if (d < R) {
            if (d < 0.001) { dx = 1; dz = 0; d = 1; }
            const nx = dx / d, nz = dz / d, pen = R - d;
            A.x += nx * pen * 0.5; A.z += nz * pen * 0.5; B.x -= nx * pen * 0.5; B.z -= nz * pen * 0.5;
            const rv = (A.vx - B.vx) * nx + (A.vz - B.vz) * nz;
            if (rv < 0) {
              const j = -(1 + 0.2) * rv * 0.5;
              A.vx += nx * j; A.vz += nz * j; B.vx -= nx * j; B.vz -= nz * j;
              // hafif dönme etkisi
              const sideA = (ax - A.x) * nz - (az - A.z) * nx;
              A.yaw += sideA * j * 0.03; B.yaw -= ((bx - B.x) * nz - (bz - B.z) * nx) * j * 0.03;
              if (-rv > 2.5 && (A === this.player || B === this.player)) {
                A.impact = Math.max(A.impact, -rv * 0.5); B.impact = Math.max(B.impact, -rv * 0.5);
                for (let q = 0; q < 4; q++) this.emit((ax + bx) / 2, 0.6, (az + bz) / 2, (Math.random() - 0.5) * 6, 2 + Math.random() * 3, (Math.random() - 0.5) * 6, 0.35, 0.3, 0.1, 0xffcc55, 0.9);
              }
            }
          }
        }
      }
    }
  }

  // ------------------------------------------------------------------
  updateVisuals(dt: number) {
    const camPos = this.camera.position;
    const pVeh = this.player;
    this.cars.forEach((v, i) => {
      const m = this.models[i];
      const g = m.group;
      g.position.set(v.x, 0, v.z);
      g.rotation.order = "YXZ";
      g.rotation.set(v.pitch, v.theta, v.roll);
      const spinD = (v.vf * dt) / m.wheelR;
      m.wheels.forEach((w, k) => {
        w.spin.rotation.x += spinD;
        if (k < 2) w.steer.rotation.y = -v.steerVis * 0.45;
      });
      m.setBrake(v.braking || v.rev);
      m.flames.forEach((f) => { f.visible = v.nitroOn; if (v.nitroOn) { f.scale.set(1, 1, 0.6 + Math.random() * 1.4); } });
      if (v === pVeh) {
        m.steeringWheel.rotation.z = v.steerVis * 2.4;
        m.setLights(this.lightsOn);
      } else {
        m.setLights(this.lightsOn);
      }
      // etiketler
      const dx = v.x - camPos.x, dz = v.z - camPos.z;
      const d2 = dx * dx + dz * dz;
      const near = d2 < 45 * 45 && d2 > 36;
      const lab = v.isAI ? m.group.children.find((c) => (c as THREE.Sprite).isSprite) : null;
      if (lab) lab.visible = near;

      // partiküller & izler
      const fx = Math.sin(v.theta), fz = Math.cos(v.theta);
      const rx = -fz, rz = fx; // sağ vektör (−x yönü sağ: right = (-cos, sin) değil; çizgi için yeterli)
      const cdx = v.x - this.player.x, cdz = v.z - this.player.z;
      const closeEnough = cdx * cdx + cdz * cdz < 70 * 70;
      const slipFx = v.drifting || v.wheelSpin > 0.5 || (v.slip > 0.45 && v.speed > 8);
      if (slipFx && v.onRoad && closeEnough) {
        for (const s of [-1, 1]) {
          const wx = v.x - fx * 1.3 + rx * s * 0.8, wz = v.z - fz * 1.3 + rz * s * 0.8;
          this.addSkid(i * 2 + (s > 0 ? 1 : 0), wx, wz, fz, -fx);
          if (Math.random() < 0.5 * Math.min(1, v.slip + v.wheelSpin)) {
            this.emit(wx, 0.2, wz, (Math.random() - 0.5) * 1.2 + v.vx * 0.15, 0.8 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2 + v.vz * 0.15, 0.9, 0.7, 2.8, 0xdddddd, 0.35);
          }
        }
      } else { this.skidPrev[i * 2] = null; this.skidPrev[i * 2 + 1] = null; }
      if (!v.onRoad && v.speed > 8 && closeEnough && Math.random() < 0.6) {
        this.emit(v.x - fx * 1.3 + (Math.random() - 0.5) * 1.5, 0.2, v.z - fz * 1.3 + (Math.random() - 0.5) * 1.5, (Math.random() - 0.5), 1 + Math.random(), (Math.random() - 0.5), 1.1, 0.8, 3.2, this.track.def.theme === "alpine" ? 0xf0f4ff : 0xc8a56a, 0.4);
      }
      if (v.scrape && closeEnough && v.speed > 5) {
        for (let q = 0; q < 2; q++) this.emit(v.x, 0.5, v.z, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.3, 0.25, 0.08, 0xffc04d, 1);
        if (v === pVeh && Math.random() < 0.05) sound.crash(0.2);
      }
      if (v.nitroOn && closeEnough && this.gfx.particles > 0 && Math.random() < 0.7) {
        this.emit(v.x - fx * 2.3, 0.45, v.z - fz * 2.3, -fx * 3, 0.2, -fz * 3, 0.35, 0.5, 1.6, 0x66aaff, 0.5);
      }
    });
    // parçacıkları güncelle
    for (const p of this.particles) {
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; p.s.visible = false; continue; }
      const t = 1 - p.life / p.max;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      p.vy *= 0.98;
      const sz = p.s0 + (p.s1 - p.s0) * t;
      p.s.scale.set(sz, sz, 1);
      (p.s.material as THREE.SpriteMaterial).opacity = p.op * (1 - t);
    }
    // bonuslar
    const tt = performance.now() / 1000;
    for (const pk of this.pickups) {
      if (!pk.active) continue;
      const m = pk.mesh.children[0];
      m.rotation.y = tt * 2.2;
      m.position.y = 1.2 + Math.sin(tt * 3 + pk.x) * 0.15;
    }
    // far ışıkları
    const on = this.lightsOn && this.gfx.quality !== "low";
    for (const s of this.headSpots) s.intensity = on ? 900 : 0;
    // güneş / gökyüzü
    this.sun.position.set(this.player.x + this.sunDir.x * 150, this.sunDir.y * 150, this.player.z + this.sunDir.z * 150);
    this.sun.target.position.set(this.player.x, 0, this.player.z);
    this.skyMesh.position.copy(this.camera.position);
  }

  updateCamera(dt: number, snap: boolean) {
    const v = this.player, m = this.models[this.pIdx], cam = this.camera;
    const gfx = this.gfx;
    const speedKmh = v.speed * 3.6;
    let fov = gfx.fov;
    if (gfx.speedFx) fov += Math.min(16, speedKmh * 0.065) + (v.nitroOn ? 7 : 0);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov += (fov - cam.fov) * (snap ? 1 : Math.min(1, dt * 4)); cam.updateProjectionMatrix(); }
    this.shake = Math.max(0, this.shake - dt * 2.2);
    let sx = 0, sy = 0;
    if (gfx.cameraShake) {
      const a = this.shake * 0.25 + (v.onRoad ? 0 : Math.min(1, v.speed / 40) * 0.05) + (v.nitroOn ? 0.02 : 0) + Math.min(0.012, v.speed / 5000);
      sx = (Math.random() - 0.5) * a; sy = (Math.random() - 0.5) * a;
    }
    m.group.updateMatrixWorld(true);
    if (this.camMode <= 1) {
      // takip kamerası
      const velAng = v.speed > 6 ? Math.atan2(v.vx, v.vz) : v.theta;
      const target = v.theta + wrapPi(velAng - v.theta) * 0.3 + (this.lookBack ? Math.PI : 0);
      const dA = wrapPi(target - this.camAng);
      this.camAng += snap || this.lookBack ? dA * Math.min(1, dt * 14) : dA * Math.min(1, dt * 5);
      if (snap) this.camAng = target;
      const far = this.camMode === 0;
      const dist = (far ? 7.4 : 5.0) + Math.min(2.2, speedKmh * 0.008);
      const hgt = (far ? 2.5 : 1.55) + Math.min(0.6, speedKmh * 0.002);
      const cx = v.x - Math.sin(this.camAng) * dist, cz = v.z - Math.cos(this.camAng) * dist;
      const tgt = this.tmpV.set(cx + sx, hgt + sy, cz);
      if (snap) cam.position.copy(tgt); else cam.position.lerp(tgt, Math.min(1, dt * 14));
      cam.lookAt(v.x + Math.sin(this.camAng) * 4, far ? 1.1 : 0.95, v.z + Math.cos(this.camAng) * 4);
      cam.rotation.z += sx * 0.5;
    } else {
      const local = this.camMode === 3 ? m.eye : this.camMode === 2 ? m.hoodCam : m.bumperCam;
      const wp = m.group.localToWorld(this.tmpV.copy(local));
      cam.position.set(wp.x + sx, wp.y + sy, wp.z);
      m.group.getWorldQuaternion(this.tmpQ);
      const look = this.camMode === 3 ? -v.steerVis * 0.07 : 0;
      this.tmpE.set(0, Math.PI + look + (this.lookBack ? Math.PI : 0), 0);
      const q2 = new THREE.Quaternion().setFromEuler(this.tmpE);
      cam.quaternion.copy(this.tmpQ).multiply(q2);
    }
  }

  updateAudio() {
    const p = this.player;
    const slip = Math.max(p.onRoad ? p.slip * (p.speed > 8 ? 1 : 0) : 0.3, p.wheelSpin * 0.8, p.braking && p.speed > 15 && this.brkIn > 0.95 && !this.settings.abs ? 0.6 : 0);
    sound.updateRace(p.rpm, p.def.cyl, this.thrIn, p.speed, slip, p.nitroOn);
  }

  // ------------------------------------------------------------------
  render() {
    const r = this.renderer;
    const w = this.vp.w, h = this.vp.h;
    this.skyMesh.position.copy(this.camera.position);
    if (this.gfx.shadows > 0) r.shadowMap.needsUpdate = true;
    r.setRenderTarget(null);
    r.setScissorTest(false);
    r.setViewport(0, 0, w, h);
    r.clear();
    r.render(this.scene, this.camera);

    if (this.mirrorRT && this.camMode >= 2) {
      const m = this.models[this.pIdx];
      m.group.updateMatrixWorld(true);
      const wp = m.group.localToWorld(this.tmpV.copy(m.rearCam));
      this.rearCam.position.copy(wp);
      m.group.getWorldQuaternion(this.rearCam.quaternion);
      this.rearCam.fov = 50;
      this.rearCam.updateProjectionMatrix();
      const prevShadow = r.shadowMap.needsUpdate;
      r.shadowMap.needsUpdate = false;
      r.setRenderTarget(this.mirrorRT);
      r.clear();
      r.render(this.scene, this.rearCam);
      r.setRenderTarget(null);
      r.shadowMap.needsUpdate = prevShadow;
      const mw = Math.min(420, 0.3 * w), mh = mw / 3.2;
      const x = (w - mw) / 2, y = h - 10 - mh;
      r.setScissorTest(true);
      r.setViewport(x, y, mw, mh);
      r.setScissor(x, y, mw, mh);
      r.clearDepth();
      r.render(this.mirrorScene, this.mirrorCam);
      r.setScissorTest(false);
      r.setViewport(0, 0, w, h);
    }
  }

  // ------------------------------------------------------------------
  buildResult(order: Vehicle[]): RaceResult {
    const p = this.player;
    const standings: StandingRow[] = order.map((v) => ({
      name: v.name, flag: v.flag, color: v.color, isPlayer: v === p, dist: v.dist, finished: v.finished, time: v.finished ? v.finishTime : 0,
      bestLap: isFinite(v.bestLap) ? v.bestLap : 0,
    }));
    // bitirmeyenlere tahmini süre
    standings.forEach((s) => {
      if (!s.finished) {
        const rem = Math.max(0, this.track.length * this.cfg.laps - s.dist);
        s.time = this.raceTime + rem / Math.max(25, this.track.length / Math.max(20, this.raceTime / Math.max(0.2, s.dist / this.track.length)));
      }
    });
    return {
      pos: order.indexOf(p), time: p.finishTime, bestLap: isFinite(p.bestLap) ? p.bestLap : 0, laps: this.cfg.laps, standings,
      pickups: this.pickupCount, cash: this.cash, overtakes: this.overtakes, driftTime: this.driftTime, topSpeed: this.topSpeed,
      distance: p.distance, crashes: this.crashes, nitroTime: this.nitroTime, lapTimes: p.lapTimes,
    };
  }

  emitHud(order: Vehicle[]) {
    const p = this.player;
    const pos = order.indexOf(p);
    const speedKmh = p.speed * 3.6;
    const gear = p.rev ? "R" : p.speed < 0.5 && this.thrIn < 0.05 ? "N" : String(p.gear + 1);
    const ahead = pos > 0 ? order[pos - 1] : null;
    const gap = ahead ? (ahead.dist - p.dist) / Math.max(12, p.speed) : 0;
    const cd = this.phase === "countdown" ? Math.max(1, Math.ceil(3 - this.cdTime)) : -1;
    const wrong = this.phase === "racing" && p.speed > 6 && (p.vx * this.track.tx[p.q.i] + p.vz * this.track.tz[p.q.i]) < -3;
    this.cb.onHud({
      speed: this.settings.units === "mph" ? speedKmh * 0.621371 : speedKmh,
      rpm: p.rpm, rpmFrac: p.rpmFrac, gear, pos: pos + 1, total: this.cars.length,
      lap: Math.min(this.cfg.laps, p.lap + 1), laps: this.cfg.laps,
      lapTime: this.phase === "countdown" ? 0 : this.raceTime - p.lapStart, bestLap: isFinite(p.bestLap) ? p.bestLap : 0, lastLap: p.lastLap,
      totalTime: this.phase === "finished" ? p.finishTime : this.raceTime, nitro: p.nitro, nitroOn: p.nitroOn, countdown: cd,
      cam: this.camMode, wrongWay: wrong, cash: this.cash, fps: this.fps,
      standings: order.map((v) => ({ name: v.name, flag: v.flag, color: v.color, isPlayer: v === p, dist: v.dist, finished: v.finished, time: v.finishTime, bestLap: 0 })),
      notice: this.notice, drifting: p.drifting, finished: this.phase === "finished", gapAhead: gap,
      steer: p.steerVis, throttle: this.thrIn, brake: this.brkIn, braking: p.braking, lightsOn: this.lightsOn, manual: this.settings.transmission === "manual",
    });
  }

  // ------------------------------------------------------------------
  buildMinimapBase() {
    const t = this.track;
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < t.N; i++) { minX = Math.min(minX, t.x[i]); maxX = Math.max(maxX, t.x[i]); minZ = Math.min(minZ, t.z[i]); maxZ = Math.max(maxZ, t.z[i]); }
    const size = 220, pad = 16;
    const s = (size - pad * 2) / Math.max(maxX - minX, maxZ - minZ);
    const ox = (size - (maxX - minX) * s) / 2, oz = (size - (maxZ - minZ) * s) / 2;
    this.miniB = { x0: minX - ox / s, z0: minZ - oz / s, s, pad };
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d")!;
    g.lineJoin = "round"; g.lineCap = "round";
    const trace = () => {
      g.beginPath();
      for (let i = 0; i <= t.N; i += 2) {
        const k = i % t.N;
        const X = (t.x[k] - this.miniB.x0) * s, Y = (t.z[k] - this.miniB.z0) * s;
        if (i === 0) g.moveTo(X, Y); else g.lineTo(X, Y);
      }
      g.closePath();
    };
    g.strokeStyle = "rgba(0,0,0,0.75)"; g.lineWidth = 11; trace(); g.stroke();
    g.strokeStyle = "rgba(230,235,245,0.95)"; g.lineWidth = 6; trace(); g.stroke();
    // start çizgisi
    g.fillStyle = "#ff3b3b";
    g.beginPath(); g.arc((t.x[0] - this.miniB.x0) * s, (t.z[0] - this.miniB.z0) * s, 5, 0, Math.PI * 2); g.fill();
    this.miniBase = c;
  }
  setMinimap(c: HTMLCanvasElement | null) { this.miniCanvas = c; if (c) { c.width = 220; c.height = 220; } }
  drawMinimap() {
    const c = this.miniCanvas;
    if (!c || !this.miniBase) return;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(this.miniBase, 0, 0);
    const { x0, z0, s } = this.miniB;
    for (const v of this.cars) {
      if (v === this.player) continue;
      g.fillStyle = v.color;
      g.beginPath(); g.arc((v.x - x0) * s, (v.z - z0) * s, 5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#000"; g.lineWidth = 1.5; g.stroke();
    }
    const p = this.player;
    g.save();
    g.translate((p.x - x0) * s, (p.z - z0) * s);
    g.rotate(-p.theta + Math.PI);
    g.fillStyle = "#22d3ee";
    g.strokeStyle = "#fff"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 9); g.lineTo(-6.5, -6); g.lineTo(6.5, -6); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  // ------------------------------------------------------------------
  refreshSettings() {
    this.settings = getSave().settings;
    this.rebuildKeymap();
    sound.applyVolumes();
  }

  restartCountdownDispose() { /* kullanılmıyor */ }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("blur", this.onBlur);
    sound.stopRaceAudio();
    sound.ctx?.resume();
    this.models.forEach((m) => m.dispose());
    this.visual.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
    this.mirrorRT?.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
