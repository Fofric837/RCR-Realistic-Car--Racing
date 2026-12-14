import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TrackDef } from "./data";
import type { GfxSettings } from "./store";

export interface Query { i: number; off: number; along: number }

export interface TrackData {
  def: TrackDef;
  N: number;
  ds: number;
  length: number;
  hw: number;
  wallOff: number;
  x: Float32Array; z: Float32Array;
  tx: Float32Array; tz: Float32Array;
  nx: Float32Array; nz: Float32Array;
  cum: Float32Array;
  curv: Float32Array;
  center: THREE.Vector2;
  query: (px: number, pz: number, hint: number, out: Query) => Query;
}

export interface Theme {
  top: string; horizon: string; bottom: string; sunElev: number; sunAz: number; sunColor: string; sunInt: number;
  hemiSky: string; hemiGround: string; hemiInt: number; ground: string; groundAlt: string; fog: string; stars: number; exposure: number;
}
export const THEMES: Record<TrackDef["theme"], Theme> = {
  city: { top: "#2c3a7a", horizon: "#ff9d5c", bottom: "#c97d4e", sunElev: 11, sunAz: 40, sunColor: "#ffb27a", sunInt: 2.8, hemiSky: "#9fb0ff", hemiGround: "#6a4a3a", hemiInt: 1.0, ground: "#58763e", groundAlt: "#47602f", fog: "#f2a46f", stars: 0, exposure: 1.0 },
  alpine: { top: "#0a1638", horizon: "#5d7cb8", bottom: "#7f97c4", sunElev: 22, sunAz: 200, sunColor: "#b5c6ff", sunInt: 1.7, hemiSky: "#7f9bdc", hemiGround: "#c8d6ee", hemiInt: 1.3, ground: "#e6edf7", groundAlt: "#cfd9ea", fog: "#7189b8", stars: 1, exposure: 1.0 },
  desert: { top: "#2f7bdc", horizon: "#cfe3f5", bottom: "#e6d3a4", sunElev: 58, sunAz: 120, sunColor: "#fff0d0", sunInt: 3.2, hemiSky: "#a8cdf5", hemiGround: "#d6b47a", hemiInt: 1.0, ground: "#d9b575", groundAlt: "#c79f5c", fog: "#e7d6ae", stars: 0, exposure: 0.95 },
};
export const sunDirOf = (t: Theme) => {
  const e = (t.sunElev * Math.PI) / 180, a = (t.sunAz * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)).normalize();
};

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTrackData(def: TrackDef): TrackData {
  const curve = new THREE.CatmullRomCurve3(def.points.map((p) => new THREE.Vector3(p[0], 0, p[1])), true, "centripetal");
  curve.arcLengthDivisions = 3000;
  const total = curve.getLength();
  const N = Math.round(total / 3);
  const pts = curve.getSpacedPoints(N);
  const x = new Float32Array(N), z = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N);
  const nx = new Float32Array(N), nz = new Float32Array(N), cum = new Float32Array(N + 1), curv = new Float32Array(N);
  for (let i = 0; i < N; i++) { x[i] = pts[i].x; z[i] = pts[i].z; }
  for (let i = 0; i < N; i++) {
    const a = (i + 1) % N, b = (i - 1 + N) % N;
    let dx = x[a] - x[b], dz = z[a] - z[b];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    tx[i] = dx; tz[i] = dz; nx[i] = dz; nz[i] = -dx;
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    cum[i + 1] = cum[i] + Math.hypot(x[j] - x[i], z[j] - z[i]);
  }
  const length = cum[N];
  const ds = length / N;
  const ang = new Float32Array(N);
  for (let i = 0; i < N; i++) ang[i] = Math.atan2(tx[i], tz[i]);
  const raw = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let d = ang[(i + 2) % N] - ang[(i - 2 + N) % N];
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    raw[i] = d / (4 * ds);
  }
  for (let i = 0; i < N; i++) {
    let s = 0;
    for (let k = -3; k <= 3; k++) s += raw[(i + k + N) % N];
    curv[i] = s / 7;
  }
  let cx = 0, cz = 0;
  for (let i = 0; i < N; i++) { cx += x[i]; cz += z[i]; }
  const hw = def.width / 2;
  const td: TrackData = {
    def, N, ds, length, hw, wallOff: hw + 5.5, x, z, tx, tz, nx, nz, cum, curv, center: new THREE.Vector2(cx / N, cz / N),
    query(px, pz, hint, out) {
      let best = 0, bd = 1e18;
      if (hint < 0) {
        for (let i = 0; i < N; i++) { const dx = px - x[i], dz = pz - z[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
      } else {
        for (let k = -25; k <= 25; k++) {
          const i = (hint + k + N) % N;
          const dx = px - x[i], dz = pz - z[i], d = dx * dx + dz * dz;
          if (d < bd) { bd = d; best = i; }
        }
      }
      const dx = px - x[best], dz = pz - z[best];
      out.i = best;
      out.along = dx * tx[best] + dz * tz[best];
      out.off = dx * nx[best] + dz * nz[best];
      return out;
    },
  };
  return td;
}

// ---------- Doku yardımcıları ----------
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, aniso = 8) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
function speckle(c: CanvasRenderingContext2D, w: number, h: number, n: number, lo: number, hi: number, a: number, size = 1) {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(lo + Math.random() * (hi - lo));
    c.fillStyle = `rgba(${v},${v},${v},${a})`;
    c.fillRect(Math.random() * w, Math.random() * h, size, size);
  }
}

export function makeSkyMaterial(t: Theme) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(t.top) }, horizon: { value: new THREE.Color(t.horizon) }, bottom: { value: new THREE.Color(t.bottom) },
      sunDir: { value: sunDirOf(t) }, sunColor: { value: new THREE.Color(t.sunColor) }, stars: { value: t.stars },
    },
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `
      varying vec3 vDir; uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; uniform float stars;
      float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        float h = vDir.y;
        vec3 col = h > 0.0 ? mix(horizon, top, pow(h, 0.55)) : mix(horizon, bottom, pow(-h, 0.4));
        float sd = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        col += sunColor * (pow(sd, 900.0) * 3.0 + pow(sd, 24.0) * 0.45 + pow(sd, 4.0) * 0.12);
        if (stars > 0.5 && h > 0.05) { float s = step(0.9975, hash(floor(vDir*260.0))); col += vec3(s) * smoothstep(0.05, 0.4, h); }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function ribbon(td: TrackData, rows: { o: number; y: number; u: number }[], vLen: number) {
  const { N, x, z, nx, nz, cum, length } = td;
  const R = rows.length;
  const vl = length / Math.max(1, Math.round(length / vLen));
  const pos = new Float32Array((N + 1) * R * 3), uv = new Float32Array((N + 1) * R * 2);
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const ii = i % N;
    for (let j = 0; j < R; j++) {
      const k = i * R + j;
      pos[k * 3] = x[ii] + nx[ii] * rows[j].o;
      pos[k * 3 + 1] = rows[j].y;
      pos[k * 3 + 2] = z[ii] + nz[ii] * rows[j].o;
      uv[k * 2] = rows[j].u;
      uv[k * 2 + 1] = cum[i] / vl;
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < R - 1; j++) {
      const a = i * R + j, b = a + 1, c = (i + 1) * R + j, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface TrackVisual {
  group: THREE.Group;
  theme: Theme;
  dispose: () => void;
}

export function buildTrackVisual(td: TrackData, gfx: GfxSettings, maxAniso: number): TrackVisual {
  const def = td.def;
  const theme = THEMES[def.theme];
  const group = new THREE.Group();
  const R = rng(def.id.length * 7919 + 13);
  const aniso = Math.min(maxAniso, 8);
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(o: T) => { disposables.push(o); return o; };
  const hw = td.hw;

  // --- Yol ---
  const asphalt = keep(canvasTex(256, 512, (c, w, h) => {
    c.fillStyle = def.theme === "desert" ? "#4a4743" : "#3a3c41";
    c.fillRect(0, 0, w, h);
    speckle(c, w, h, 9000, 20, 110, 0.35);
    speckle(c, w, h, 2500, 90, 160, 0.25);
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.2, "rgba(0,0,0,0.0)"); g.addColorStop(0.3, "rgba(0,0,0,0.18)");
    g.addColorStop(0.4, "rgba(0,0,0,0.0)"); g.addColorStop(0.6, "rgba(0,0,0,0.0)"); g.addColorStop(0.7, "rgba(0,0,0,0.18)"); g.addColorStop(0.8, "rgba(0,0,0,0)");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(235,235,235,0.92)";
    c.fillRect(6, 0, 7, h); c.fillRect(w - 13, 0, 7, h);
    c.fillStyle = "rgba(235,235,235,0.85)";
    c.fillRect(w / 2 - 3, 0, 6, 170);
  }, aniso));
  const roadMat = keep(new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.82, metalness: 0.0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const road = new THREE.Mesh(keep(ribbon(td, [{ o: hw, y: 0.03, u: 0 }, { o: -hw, y: 0.03, u: 1 }], 24)), roadMat);
  road.receiveShadow = true;
  group.add(road);

  // Kerbler
  const curbTex = keep(canvasTex(64, 64, (c, w, h) => { c.fillStyle = "#d9d9d9"; c.fillRect(0, 0, w, h); c.fillStyle = "#d62828"; c.fillRect(0, 0, w, h / 2); }, aniso));
  const curbMat = keep(new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  for (const s of [1, -1]) {
    const o0 = s * hw, o1 = s * (hw + 1.6);
    const m = new THREE.Mesh(keep(ribbon(td, [{ o: o0, y: 0.05, u: 0 }, { o: o1, y: 0.05, u: 1 }], 4)), curbMat);
    m.receiveShadow = true;
    group.add(m);
  }
  // Banketler (asfalt dışı çakıl şeridi)
  const shoulderMat = keep(new THREE.MeshStandardMaterial({ color: def.theme === "alpine" ? "#b9c5da" : def.theme === "desert" ? "#b08a50" : "#6d7a55", roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(keep(ribbon(td, [{ o: s * (hw + 1.6), y: 0.02, u: 0 }, { o: s * (td.wallOff + 0.2), y: 0.02, u: 1 }], 20)), shoulderMat);
    m.receiveShadow = true;
    group.add(m);
  }

  // Bariyerler
  const barTex = keep(canvasTex(128, 64, (c, w, h) => {
    const a = def.theme === "alpine" ? "#2d6cdf" : "#d62828";
    c.fillStyle = "#eeeeee"; c.fillRect(0, 0, w, h);
    c.fillStyle = a; c.fillRect(0, 0, w / 2, h);
    c.fillStyle = "rgba(0,0,0,0.2)"; c.fillRect(0, h - 8, w, 8);
  }, aniso));
  const barMat = keep(new THREE.MeshStandardMaterial({ map: barTex, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide }));
  for (const s of [1, -1]) {
    const o = s * td.wallOff;
    const rows = [{ o, y: 0, u: 0 }, { o, y: 1.1, u: 0.5 }, { o: o + s * 0.4, y: 1.1, u: 0.5 }, { o: o + s * 0.4, y: 0, u: 1 }];
    const m = new THREE.Mesh(keep(ribbon(td, rows, 8)), barMat);
    m.castShadow = gfx.shadows >= 2;
    m.receiveShadow = true;
    group.add(m);
    // çit direkleri
  }
  // Çit telleri (yüksek kalite)
  if (gfx.scenery >= 2) {
    const fenceTex = keep(canvasTex(64, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.strokeStyle = "rgba(200,200,210,0.65)"; c.lineWidth = 2;
      for (let i = -h; i < w + h; i += 12) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke(); }
    }, aniso));
    const fenceMat = keep(new THREE.MeshBasicMaterial({ map: fenceTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: true }));
    for (const s of [1, -1]) {
      const o = s * (td.wallOff + 0.2);
      const m = new THREE.Mesh(keep(ribbon(td, [{ o, y: 1.1, u: 0 }, { o, y: 4.2, u: 1 }], 10)), fenceMat);
      group.add(m);
    }
  }

  // Zemin
  const groundTex = keep(canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = theme.ground; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = Math.random() < 0.5 ? theme.groundAlt : theme.ground;
      c.globalAlpha = 0.25 + Math.random() * 0.3;
      const r = 6 + Math.random() * 40;
      c.beginPath(); c.arc(Math.random() * w, Math.random() * h, r, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    speckle(c, w, h, 14000, 0, 255, 0.07, 2);
  }, aniso));
  groundTex.repeat.set(300, 300);
  const groundMat = keep(new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0 }));
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(12000, 12000)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  group.add(ground);

  // Start çizgisi, kapı ve tribünler
  const checker = keep(canvasTex(128, 32, (c, w, h) => {
    const s = 16;
    for (let yy = 0; yy < h / s; yy++) for (let xx = 0; xx < w / s; xx++) { c.fillStyle = (xx + yy) % 2 ? "#111" : "#f4f4f4"; c.fillRect(xx * s, yy * s, s, s); }
  }, aniso));
  checker.repeat.set(def.width / 4, 1);
  const lineMesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(def.width, 2)), keep(new THREE.MeshStandardMaterial({ map: checker, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })));
  const heading0 = Math.atan2(td.tx[0], td.tz[0]);
  lineMesh.rotation.order = "YXZ";
  lineMesh.rotation.set(-Math.PI / 2, heading0, 0);
  lineMesh.position.set(td.x[0], 0.06, td.z[0]);
  lineMesh.receiveShadow = true;
  group.add(lineMesh);

  const banner = keep(canvasTex(512, 96, (c, w, h) => {
    c.fillStyle = "#101418"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff"; c.font = "bold 54px Arial"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("START / FINISH", w / 2, h / 2 + 3);
    const s = 12;
    for (let k = 0; k < w / s; k++) { c.fillStyle = k % 2 ? "#fff" : "#111"; c.fillRect(k * s, 0, s, 8); c.fillStyle = k % 2 ? "#111" : "#fff"; c.fillRect(k * s, h - 8, s, 8); }
  }, aniso));
  const gate = new THREE.Group();
  const pillarMat = keep(new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.5, metalness: 0.6 }));
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(keep(new THREE.BoxGeometry(1, 9, 1)), pillarMat);
    p.position.set(s * (hw + 2.2), 4.5, 0); p.castShadow = true; gate.add(p);
  }
  const bannerMesh = new THREE.Mesh(keep(new THREE.BoxGeometry(def.width + 5, 2.4, 0.5)), keep(new THREE.MeshStandardMaterial({ map: banner, emissiveMap: banner, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5 })));
  bannerMesh.position.set(0, 8.2, 0); bannerMesh.castShadow = true; gate.add(bannerMesh);
  gate.position.set(td.x[0], 0, td.z[0]);
  gate.rotation.y = heading0 + Math.PI / 2 * 0;
  // kapı yerel x ekseni = sol vektörü olmalı: rotation.y = heading => x ekseni (cos,0,-sin) = sol
  group.add(gate);

  // Tribünler
  const crowd = keep(canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = "#2a2d36"; c.fillRect(0, 0, w, h);
    const cols = ["#e63946", "#f1faee", "#457b9d", "#ffd166", "#06d6a0", "#ef476f", "#8338ec", "#fb8500"];
    c.globalAlpha = 0.85;
    for (let i = 0; i < 420; i++) { c.fillStyle = cols[Math.floor(Math.random() * cols.length)]; c.fillRect(Math.random() * w, Math.random() * h, 7, 8); }
  }, aniso));
  crowd.repeat.set(5, 1);
  const standMat = keep(new THREE.MeshStandardMaterial({ map: crowd, roughness: 0.9 }));
  const roofMat = keep(new THREE.MeshStandardMaterial({ color: 0x9aa0aa, roughness: 0.5, metalness: 0.5 }));
  const mkStand = (idx: number, side: number, len: number) => {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(keep(new THREE.BoxGeometry(2.6, 2 + k * 2, len)), standMat);
      m.position.set(side * (3 + k * 2.6), (2 + k * 2) / 2, 0);
      m.castShadow = gfx.shadows >= 2; m.receiveShadow = true;
      g.add(m);
    }
    const roof = new THREE.Mesh(keep(new THREE.BoxGeometry(13, 0.3, len + 2)), roofMat);
    roof.position.set(side * 8.5, 12, 0); roof.castShadow = gfx.shadows >= 2;
    g.add(roof);
    for (const e of [-1, 1]) {
      const pst = new THREE.Mesh(keep(new THREE.BoxGeometry(0.4, 12, 0.4)), roofMat);
      pst.position.set(side * 14.5, 6, e * (len / 2));
      g.add(pst);
    }
    g.position.set(td.x[idx] + td.nx[idx] * -side * 0, 0, td.z[idx]);
    // yerel +x = sol; tribün kenarın dışında: side=+1 sol taraf, -1 sağ taraf
    const off = side * (td.wallOff + 4);
    g.position.set(td.x[idx] + td.nx[idx] * off, 0, td.z[idx] + td.nz[idx] * off);
    g.rotation.y = Math.atan2(td.tx[idx], td.tz[idx]);
    // yerel x ekseni zaten sol; tribünü dışa bakacak şekilde yerleştirdik
    if (side < 0) g.scale.x = 1;
    return g;
  };
  // yerel koordinatta basamaklar +x yönüne büyüyor (pistten uzağa) olmalı → side işaretiyle
  group.add(mkStand(Math.floor(td.N * 0.012), -1, 70));
  group.add(mkStand(Math.floor(td.N * 0.012), 1, 36));

  // --- Sahne objeleri ---
  const dens = [0.15, 0.5, 1, 1.6][gfx.scenery];
  const farAll: { x: number; z: number }[] = [];
  for (let i = 0; i < td.N; i += 4) farAll.push({ x: td.x[i], z: td.z[i] });
  const farFromTrack = (px: number, pz: number, minD: number) => {
    const m2 = minD * minD;
    for (const p of farAll) { const dx = px - p.x, dz = pz - p.z; if (dx * dx + dz * dz < m2) return false; }
    return true;
  };
  const scatter = (count: number, minOff: number, maxOff: number, cb: (x: number, z: number, r: () => number) => void) => {
    let placed = 0, guard = 0;
    while (placed < count && guard < count * 25) {
      guard++;
      const i = Math.floor(R() * td.N);
      const side = R() < 0.5 ? 1 : -1;
      const o = side * (td.wallOff + minOff + Math.pow(R(), 1.5) * (maxOff - minOff));
      const px = td.x[i] + td.nx[i] * o, pz = td.z[i] + td.nz[i] * o;
      if (!farFromTrack(px, pz, td.wallOff + minOff - 2)) continue;
      cb(px, pz, R);
      placed++;
    }
  };
  const dummy = new THREE.Object3D();
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, items: { m: THREE.Matrix4; c?: THREE.Color }[], shadow = false) => {
    if (!items.length) return;
    const im = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach((it, k) => { im.setMatrixAt(k, it.m); if (it.c) im.setColorAt(k, it.c); });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = shadow;
    im.frustumCulled = false;
    group.add(im);
    keep(geo); keep(mat);
  };
  const mat4 = (x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => {
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(0, ry, 0); dummy.updateMatrix();
    return dummy.matrix.clone();
  };

  if (def.theme === "city") {
    const trunks: { m: THREE.Matrix4 }[] = [], crowns: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    scatter(Math.floor(420 * dens), 7, 130, (x, z, r) => {
      const s = 0.8 + r() * 1.1;
      trunks.push({ m: mat4(x, 1.6 * s, z, s, s, s) });
      crowns.push({ m: mat4(x, 5 * s, z, s * (1 + r() * 0.4), s, s * (1 + r() * 0.4)), c: new THREE.Color().setHSL(0.25 + r() * 0.08, 0.5, 0.2 + r() * 0.15) });
    });
    instanced(new THREE.CylinderGeometry(0.25, 0.4, 3.2, 6), new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 }), trunks);
    instanced(new THREE.IcosahedronGeometry(2.6, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), crowns);
    // Binalar
    const winTex = keep(canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = "#2b3040"; c.fillRect(0, 0, w, h);
      for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 8; xx++) {
        c.fillStyle = Math.random() < 0.45 ? "#ffd98a" : "#141a26";
        c.fillRect(xx * 16 + 3, yy * 16 + 3, 10, 10);
      }
    }, aniso));
    const nb = Math.floor(50 * Math.max(dens, 0.3));
    scatter(nb, 40, 260, (x, z, r) => {
      const w = 14 + r() * 24, d = 14 + r() * 24, h = 20 + r() * 80;
      const g = new THREE.BoxGeometry(w, h, d);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
        const k = f * 4 + v;
        const horizontal = f === 4 || f === 5 ? 0 : 1;
        if (f < 2) uv.setXY(k, uv.getX(k) * (d / 8), uv.getY(k) * (h / 8));
        else if (f < 4) uv.setXY(k, uv.getX(k) * 0.1, uv.getY(k) * 0.1);
        else uv.setXY(k, uv.getX(k) * (w / 8), uv.getY(k) * (h / 8));
        void horizontal;
      }
      const m = new THREE.Mesh(keep(g), keep(new THREE.MeshStandardMaterial({ map: winTex, color: new THREE.Color().setHSL(0.6, 0.12, 0.45 + r() * 0.3), roughness: 0.55, metalness: 0.25, emissiveMap: winTex, emissive: 0x887755, emissiveIntensity: 0.35 })));
      m.position.set(x, h / 2, z);
      m.rotation.y = r() * 3;
      group.add(m);
    });
    // uzak silüet
    const sky: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    for (let k = 0; k < 90 * Math.max(dens, 0.4); k++) {
      const a = R() * Math.PI * 2, d = 1000 + R() * 700, h = 40 + R() * 160;
      sky.push({ m: mat4(td.center.x + Math.cos(a) * d, h / 2, td.center.y + Math.sin(a) * d, 30 + R() * 40, h, 30 + R() * 40), c: new THREE.Color().setHSL(0.62, 0.2, 0.2 + R() * 0.1) });
    }
    instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), sky);
  } else if (def.theme === "alpine") {
    const trunks: { m: THREE.Matrix4 }[] = [], crowns: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    scatter(Math.floor(560 * dens), 6, 160, (x, z, r) => {
      const s = 0.8 + r() * 1.4;
      trunks.push({ m: mat4(x, 1.2 * s, z, s, s, s) });
      crowns.push({ m: mat4(x, 0, z, s, s, s, r() * 6), c: new THREE.Color().setHSL(0.38 + r() * 0.05, 0.35, 0.16 + r() * 0.1) });
    });
    instanced(new THREE.CylinderGeometry(0.22, 0.34, 2.4, 6), new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 1 }), trunks);
    const cones = [0, 1, 2].map((k) => { const g = new THREE.ConeGeometry(2.4 - k * 0.6, 3.2, 8); g.translate(0, 3.1 + k * 2.1, 0); return g; });
    instanced(mergeGeometries(cones)!, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), crowns);
    const rocks: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    scatter(Math.floor(160 * dens), 6, 90, (x, z, r) => { const s = 0.8 + r() * 2.5; rocks.push({ m: mat4(x, s * 0.3, z, s * 1.3, s, s, r() * 6), c: new THREE.Color().setHSL(0.62, 0.1, 0.35 + r() * 0.2) }); });
    instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), rocks);
  } else {
    const cac: { m: THREE.Matrix4; c: THREE.Color }[] = [], arms: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    scatter(Math.floor(240 * dens), 8, 160, (x, z, r) => {
      const s = 0.7 + r() * 1.2, c = new THREE.Color().setHSL(0.3, 0.4, 0.22 + r() * 0.08), ry = r() * 6;
      cac.push({ m: mat4(x, 1.8 * s, z, s, s, s, ry), c });
      arms.push({ m: mat4(x, 1.8 * s, z, s, s, s, ry), c });
    });
    instanced(new THREE.CylinderGeometry(0.28, 0.32, 3.6, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), cac);
    const armG = mergeGeometries([
      new THREE.CylinderGeometry(0.16, 0.16, 1.0, 6).translate(0.7, 2.0, 0),
      new THREE.CylinderGeometry(0.16, 0.16, 0.9, 6).translate(0.95, 2.5, 0),
      new THREE.CylinderGeometry(0.15, 0.15, 0.9, 6).translate(-0.7, 1.4, 0),
      new THREE.CylinderGeometry(0.15, 0.15, 0.8, 6).translate(-0.95, 1.85, 0),
      new THREE.CylinderGeometry(0.16, 0.16, 0.8, 6).rotateZ(Math.PI / 2).translate(0.5, 1.6, 0),
      new THREE.CylinderGeometry(0.15, 0.15, 0.8, 6).rotateZ(Math.PI / 2).translate(-0.5, 1.2, 0),
    ])!;
    instanced(armG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), arms);
    const rocks: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    scatter(Math.floor(260 * dens), 6, 200, (x, z, r) => { const s = 0.7 + r() * 3.2; rocks.push({ m: mat4(x, s * 0.35, z, s * 1.4, s, s * 1.1, r() * 6), c: new THREE.Color().setHSL(0.07 + r() * 0.03, 0.45, 0.35 + r() * 0.12) }); });
    instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), rocks);
    // kuru çalılar
    const bush: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    scatter(Math.floor(200 * dens), 4, 120, (x, z, r) => { const s = 0.5 + r() * 0.8; bush.push({ m: mat4(x, s * 0.4, z, s * 1.4, s * 0.7, s * 1.4), c: new THREE.Color().setHSL(0.12, 0.35, 0.3 + r() * 0.1) }); });
    instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), bush);
  }

  // Sokak lambaları (şehir ve alp)
  if (def.theme !== "desert") {
    const poles: { m: THREE.Matrix4 }[] = [], heads: { m: THREE.Matrix4 }[] = [];
    const every = Math.round(45 / td.ds);
    for (let i = 0; i < td.N; i += every) {
      const side = (i / every) % 2 === 0 ? 1 : -1;
      const o = side * (td.wallOff + 1.2);
      const px = td.x[i] + td.nx[i] * o, pz = td.z[i] + td.nz[i] * o;
      const ry = Math.atan2(-td.nx[i] * side, -td.nz[i] * side);
      poles.push({ m: mat4(px, 4.5, pz, 1, 1, 1) });
      heads.push({ m: mat4(px - td.nx[i] * side * 1.2, 9, pz - td.nz[i] * side * 1.2, 1, 1, 1, ry) });
    }
    instanced(new THREE.CylinderGeometry(0.1, 0.14, 9, 6), new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: 0.6, roughness: 0.5 }), poles);
    instanced(new THREE.BoxGeometry(0.7, 0.18, 1.6), new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffe2a0, emissiveIntensity: def.night ? 3.2 : 1.2 }), heads);
  }

  // Dağlar / uzak ufuk
  {
    const mount: { m: THREE.Matrix4; c: THREE.Color }[] = [], caps: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    const n = Math.floor(34 * Math.max(0.5, dens));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + R() * 0.2, d = 1900 + R() * 900;
      const h = (def.theme === "alpine" ? 380 : def.theme === "desert" ? 190 : 230) * (0.5 + R());
      const rad = h * (1.1 + R() * 0.8);
      const px = td.center.x + Math.cos(a) * d, pz = td.center.y + Math.sin(a) * d;
      const col = def.theme === "alpine" ? new THREE.Color().setHSL(0.62, 0.25, 0.3 + R() * 0.1) : def.theme === "desert" ? new THREE.Color().setHSL(0.06, 0.5, 0.42 + R() * 0.1) : new THREE.Color().setHSL(0.35, 0.25, 0.2 + R() * 0.07);
      mount.push({ m: mat4(px, h / 2 - 5, pz, rad, h, rad, R() * 6), c: col });
      if (def.theme === "alpine") caps.push({ m: mat4(px, h * 0.82 - 5, pz, rad * 0.3, h * 0.36, rad * 0.3), c: new THREE.Color(0xf4f8ff) });
    }
    const mg = def.theme === "desert" ? new THREE.CylinderGeometry(0.6, 1, 1, 7) : new THREE.ConeGeometry(1, 1, 7);
    instanced(mg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), mount);
    if (caps.length) instanced(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), caps);
  }

  return { group, theme, dispose: () => { disposables.forEach((d) => d.dispose()); } };
}
