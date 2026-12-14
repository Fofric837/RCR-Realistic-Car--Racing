import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CarDef } from "./data";

type P2 = [number, number];

function chaikin(pts: P2[], iters: number): P2[] {
  let p = pts;
  for (let k = 0; k < iters; k++) {
    const out: P2[] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    p = out;
  }
  return p;
}

function extrudeProfile(pts: P2[], width: number, bevel: number, smoothIters = 2): THREE.BufferGeometry {
  const sm = chaikin(pts, smoothIters);
  const shape = new THREE.Shape(sm.map((p) => new THREE.Vector2(p[0], p[1])));
  const bt = bevel * 1.3;
  const depth = Math.max(0.05, width - 2 * bt);
  let geo: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bt, bevelSize: bevel, bevelSegments: 4, curveSegments: 1, steps: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  geo = mergeVertices(geo, 1e-3);
  geo.computeVertexNormals();
  return geo;
}

function quadGeo(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) {
  const g = new THREE.BufferGeometry();
  g.setFromPoints([a, b, c, a, c, d]);
  g.computeVertexNormals();
  return g;
}

export interface CarModel {
  group: THREE.Group;
  wheels: { steer: THREE.Group; spin: THREE.Group }[];
  steeringWheel: THREE.Group;
  bodyMats: THREE.MeshPhysicalMaterial[];
  glass: THREE.Object3D[];
  interior: THREE.Group;
  flames: THREE.Mesh[];
  eye: THREE.Vector3;
  hoodCam: THREE.Vector3;
  bumperCam: THREE.Vector3;
  rearCam: THREE.Vector3;
  wheelR: number;
  axleF: number;
  axleR: number;
  length: number;
  width: number;
  setColor: (c: string) => void;
  setBrake: (on: boolean) => void;
  setLights: (on: boolean) => void;
  setInterior: (on: boolean) => void;
  dispose: () => void;
}

export function createCarModel(def: CarDef, color: string): CarModel {
  const sh = def.shape;
  const { L, W, gc, tail, hood, nose, roof, uDeck, uRoofR, uRoofF, uWS } = sh;
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T) => { geos.push(g); return g; };
  const trackM = <T extends THREE.Material>(m: T) => { mats.push(m); return m; };
  const Z = (u: number) => (u - 0.5) * L;

  const bodyMat = trackM(new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }));
  const bodyMats = [bodyMat];
  const glassMat = trackM(new THREE.MeshPhysicalMaterial({ color: 0x0a1118, metalness: 0.85, roughness: 0.05, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
  const darkMat = trackM(new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.7, metalness: 0.2 }));
  const trimMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.5, metalness: 0.4 }));
  const rubber = trackM(new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.95, metalness: 0 }));
  const rimMat = trackM(new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.25, metalness: 0.95 }));
  const brakeMat = trackM(new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1111, emissiveIntensity: 0.7, roughness: 0.4 }));
  const headMat = trackM(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2cc, emissiveIntensity: 1.2, roughness: 0.2 }));

  const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = group, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group, shadow = true) => {
    const m = addMesh(track(new THREE.BoxGeometry(w, h, d)), mat, parent, shadow);
    m.position.set(x, y, z);
    return m;
  };

  // ---- Alt gövde ----
  const lower: P2[] = [
    [Z(0), gc + 0.12], [Z(0), tail], [Z(uDeck), tail + 0.02], [Z(uWS), hood], [Z(0.93), hood - 0.04],
    [Z(1), nose], [Z(1), gc + 0.1], [Z(0.95), gc], [Z(0.05), gc],
  ];
  addMesh(track(extrudeProfile(lower, W, 0.07)), bodyMat);

  // ---- Kabin ----
  const Wc = W * 0.86;
  const yb1 = tail + 0.02 - 0.05;
  const yb2 = hood - 0.05;
  const glassObjs: THREE.Object3D[] = [];
  const zr = (y: number) => Z(uDeck + ((y - yb1) / (roof - yb1)) * (uRoofR - uDeck));
  const zf = (y: number) => Z(uWS + ((y - yb2) / (roof - yb2)) * (uRoofF - uWS));
  let eyeZ: number;
  if (!sh.open) {
    const cab: P2[] = [[Z(uDeck), yb1], [Z(uRoofR), roof], [Z(uRoofF), roof], [Z(uWS), yb2]];
    addMesh(track(extrudeProfile(cab, Wc, 0.06, 2)), bodyMat);
    // yan camlar
    const top = roof - 0.09;
    const ya = Math.min(tail + 0.09, top - 0.12);
    const yb = Math.min(hood + 0.09, top - 0.12);
    const ins = 0.06;
    const wp = [new THREE.Vector2(zr(ya) + ins, ya), new THREE.Vector2(zr(top) + ins, top), new THREE.Vector2(zf(top) - ins, top), new THREE.Vector2(zf(yb) - ins, yb)];
    const wg = track(new THREE.ShapeGeometry(new THREE.Shape(wp)));
    wg.rotateY(-Math.PI / 2);
    for (const s of [-1, 1]) {
      const m = addMesh(wg, glassMat, group, false);
      m.position.x = s * (Wc / 2 + 0.003);
      glassObjs.push(m);
    }
    // ön cam
    const half = Wc / 2 - 0.1;
    const fy0 = yb2 + 0.06, fy1 = roof - 0.07;
    {
      const dz = Z(uRoofF) - Z(uWS), dy = roof - yb2, len = Math.hypot(dz, dy);
      const nz = dy / len * 0.014, ny = -dz / len * 0.014;
      const mk = (y: number, x: number) => new THREE.Vector3(x, y + ny, zf(y) + nz);
      const g = track(quadGeo(mk(fy0, -half), mk(fy0, half), mk(fy1, half), mk(fy1, -half)));
      glassObjs.push(addMesh(g, glassMat, group, false));
    }
    // arka cam
    {
      const dz = Z(uRoofR) - Z(uDeck), dy = roof - yb1, len = Math.hypot(dz, dy);
      const nz = -dy / len * 0.014, ny = dz / len * 0.014;
      const ry0 = yb1 + 0.07, ry1 = roof - 0.07;
      const mk = (y: number, x: number) => new THREE.Vector3(x, y + ny, zr(y) + nz);
      const g = track(quadGeo(mk(ry0, half), mk(ry0, -half), mk(ry1, -half), mk(ry1, half)));
      glassObjs.push(addMesh(g, glassMat, group, false));
    }
    // aynalar
    for (const s of [-1, 1]) box(0.22, 0.1, 0.12, bodyMat, s * (Wc / 2 + 0.12), hood + 0.1, Z(uWS) - 0.12);
    eyeZ = Z(uRoofF) - 0.62;
  } else {
    // Üstü açık: ön cam çerçevesi
    const wtop = hood + 0.3;
    const zb = Z(uWS), zt = zb - 0.22;
    const half = W / 2 - 0.2;
    const g = track(quadGeo(new THREE.Vector3(-half, hood + 0.02, zb), new THREE.Vector3(half, hood + 0.02, zb), new THREE.Vector3(half, wtop, zt), new THREE.Vector3(-half, wtop, zt)));
    glassObjs.push(addMesh(g, glassMat, group, false));
    box(W - 0.35, 0.04, 0.05, trimMat, 0, wtop, zt);
    // koltuklar
    for (const s of [-1, 1]) {
      box(0.5, 0.12, 0.5, darkMat, s * 0.38, hood - 0.04, zb - 0.9);
      box(0.5, 0.5, 0.12, darkMat, s * 0.38, hood + 0.2, zb - 1.15);
      box(0.2, 0.2, 0.1, darkMat, s * 0.38, hood + 0.55, zb - 1.17);
    }
    for (const s of [-1, 1]) box(0.12, 0.35, 0.12, trimMat, s * 0.38, hood + 0.4, zb - 1.55);
    eyeZ = zb - 0.95;
    for (const s of [-1, 1]) box(0.2, 0.08, 0.12, bodyMat, s * (W / 2 + 0.08), hood + 0.1, zb - 0.1);
  }

  // ---- Ön / arka detaylar ----
  box(W * 0.52, 0.13, 0.05, darkMat, 0, (gc + nose) / 2 - 0.02, Z(1) + 0.03); // ızgara
  box(W * 0.78, 0.1, 0.07, trimMat, 0, gc + 0.13, Z(1) + 0.02); // ön splitter
  box(W * 0.78, 0.08, 0.07, trimMat, 0, gc + 0.13, Z(0) - 0.02); // difüzör
  for (const s of [-1, 1]) {
    const hl = box(W * 0.2, 0.08, 0.05, headMat, s * W * 0.34, nose - 0.08, Z(1) + 0.03);
    hl.castShadow = false;
  }
  const tl = box(W * 0.84, 0.07, 0.05, brakeMat, 0, tail - 0.12, Z(0) - 0.03);
  tl.castShadow = false;
  // egzoz
  for (const s of [-1, 1]) {
    const ex = addMesh(track(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 12)), rimMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(s * W * 0.28, gc + 0.12, Z(0) - 0.06);
  }
  // alev (nitro)
  const flameMat = trackM(new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  const flames: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const fg = track(new THREE.ConeGeometry(0.1, 1, 10));
    fg.translate(0, -0.5, 0);
    fg.rotateX(-Math.PI / 2); // uç arkaya
    const f = new THREE.Mesh(fg, flameMat);
    f.position.set(s * W * 0.28, gc + 0.12, Z(0) - 0.15);
    f.rotation.y = Math.PI;
    f.visible = false;
    group.add(f);
    flames.push(f);
  }
  // ön kaput detayı / spoiler
  if (sh.scoop) box(0.5, 0.1, 0.6, trimMat, 0, hood + 0.05, Z(0.78));
  if (sh.rack) {
    for (const s of [-1, 1]) box(0.05, 0.05, Z(uRoofF) - Z(uRoofR) - 0.1, trimMat, s * (Wc / 2 - 0.1), roof + 0.04, (Z(uRoofF) + Z(uRoofR)) / 2);
    for (let i = 0; i < 3; i++) box(Wc - 0.2, 0.04, 0.05, trimMat, 0, roof + 0.06, Z(uRoofR) + 0.2 + i * 0.35);
  }
  if (sh.wing === "small") {
    box(W * 0.7, 0.04, 0.22, bodyMat, 0, tail + 0.05, Z(0.03));
  } else if (sh.wing === "big" || sh.wing === "fin") {
    const wy = tail + 0.38;
    for (const s of [-1, 1]) box(0.05, 0.38, 0.12, trimMat, s * W * 0.3, tail + 0.18, Z(0.05));
    box(W * 0.95, 0.035, 0.36, trimMat, 0, wy, Z(0.04));
    for (const s of [-1, 1]) box(0.03, 0.18, 0.4, trimMat, s * W * 0.475, wy + 0.04, Z(0.04));
    if (sh.wing === "fin") box(0.04, 0.55, 1.4, bodyMat, 0, tail + 0.4, Z(0.18));
  }

  // ---- Tekerlekler ----
  const axleF = Z(0.78), axleR = Z(0.22);
  const wheels: { steer: THREE.Group; spin: THREE.Group }[] = [];
  const R = sh.wheelR, WW = sh.wheelW;
  const tireGeo = track(new THREE.CylinderGeometry(R, R, WW, 24));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(R * 0.68, R * 0.68, WW * 1.04, 20));
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = track(new THREE.BoxGeometry(WW * 1.06, R * 1.15, R * 0.1));
  const archGeo = track(new THREE.CircleGeometry(R * 1.15, 20));
  archGeo.rotateY(Math.PI / 2);
  const discGeo = track(new THREE.CylinderGeometry(R * 0.5, R * 0.5, WW * 0.3, 16));
  discGeo.rotateZ(Math.PI / 2);
  const discMat = trackM(new THREE.MeshStandardMaterial({ color: 0x555a60, roughness: 0.5, metalness: 0.8 }));
  const caliperMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.4 }));
  const archMat = trackM(new THREE.MeshBasicMaterial({ color: 0x050506, side: THREE.DoubleSide }));
  const wheelX = W / 2 - WW / 2 + 0.01;
  for (const [az, front] of [[axleF, true], [axleR, false]] as [number, boolean][]) {
    for (const s of [1, -1]) {
      const steer = new THREE.Group();
      steer.position.set(s * wheelX, R, az);
      const spin = new THREE.Group();
      steer.add(spin);
      addMesh(tireGeo, rubber, spin);
      const rim = addMesh(rimGeo, rimMat, spin, false);
      rim.position.x = s * 0.005;
      for (let i = 0; i < 5; i++) {
        const sp = addMesh(spokeGeo, rimMat, spin, false);
        sp.rotation.x = (i * Math.PI) / 5;
      }
      const dsc = addMesh(discGeo, discMat, spin, false);
      dsc.position.x = -s * WW * 0.1;
      group.add(steer);
      const cal = box(WW * 0.35, R * 0.45, R * 0.35, caliperMat, -s * WW * 0.18, 0, 0, steer, false);
      cal.position.z = front ? R * 0.1 : -R * 0.1;
      cal.position.y = R * 0.3;
      wheels.push({ steer, spin });
      // çamurluk gölgesi
      const arch = addMesh(archGeo, archMat, group, false);
      arch.position.set(s * (W / 2 + 0.004), R, az);
    }
  }
  // wheels sırası: [FL(+x), FR(-x), RL, RR]

  // ---- İç mekân (kokpit görünümü) ----
  const interior = new THREE.Group();
  group.add(interior);
  const eyeX = Wc * 0.22 + 0.05;
  const dashMat = trackM(new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.65, metalness: 0.2 }));
  const accentMat = trackM(new THREE.MeshStandardMaterial({ color: 0x222228, roughness: 0.4, metalness: 0.6 }));
  const dispMat = trackM(new THREE.MeshStandardMaterial({ color: 0x001a22, emissive: 0x22d3ee, emissiveIntensity: 1.5 }));
  const eyeY = (sh.open ? hood + 0.6 : roof - 0.27);
  const zWSb = Z(uWS);
  const dashTopY = hood + 0.02;
  box(Wc - 0.06, 0.2, 0.55, dashMat, 0, dashTopY - 0.1, zWSb - 0.2, interior, false);
  box(Wc - 0.06, 0.1, 0.5, dashMat, 0, dashTopY + 0.04, zWSb - 0.32, interior, false);
  // kadran gölgeliği
  box(0.34, 0.08, 0.04, dispMat, eyeX, dashTopY + 0.075, zWSb - 0.42, interior, false);
  const screen = box(0.26, 0.1, 0.02, dispMat, 0, dashTopY + 0.09, zWSb - 0.4, interior, false);
  screen.rotation.x = -0.35;
  // orta konsol
  box(0.22, 0.14, 1.2, accentMat, 0, hood - 0.12, zWSb - 0.9, interior, false);
  // kapı panelleri
  for (const s of [-1, 1]) box(0.06, 0.28, 1.9, dashMat, s * (Wc / 2 - 0.03), hood + 0.02, zWSb - 1.0, interior, false);
  // direkler
  if (!sh.open) {
    const pillar = (x: number, z0: number, y0: number, z1: number, y1: number, th: number) => {
      const dz = z1 - z0, dy = y1 - y0, len = Math.hypot(dz, dy);
      const p = box(th, len, th, dashMat, x, (y0 + y1) / 2, (z0 + z1) / 2, interior, false);
      p.rotation.x = Math.atan2(dz, dy);
    };
    for (const s of [-1, 1]) {
      pillar(s * (Wc / 2 - 0.05), Z(uWS) - 0.05, yb2 + 0.05, Z(uRoofF), roof - 0.04, 0.06);
      pillar(s * (Wc / 2 - 0.06), Z(uDeck) + 0.05, yb1 + 0.08, Z(uRoofR), roof - 0.04, 0.12);
    }
    box(Wc - 0.1, 0.04, eyeZ + 0.12 - Z(uRoofR), dashMat, 0, roof - 0.05, (eyeZ + 0.12 + Z(uRoofR)) / 2, interior, false);
    // iç dikiz aynası
    box(0.22, 0.06, 0.03, dashMat, 0, roof - 0.14, Z(uRoofF) - 0.06, interior, false);
    // koltuk arkası
    box(0.5, 0.55, 0.1, dashMat, eyeX, eyeY - 0.28, eyeZ - 0.35, interior, false);
    box(Wc - 0.06, 0.08, Z(uWS) - 0.1 - Z(uDeck), dashMat, 0, Math.max(tail, hood) + 0.01, (Z(uDeck) + Z(uWS) - 0.1) / 2, interior, false);
  }
  // direksiyon
  const steeringWheel = new THREE.Group();
  const swHolder = new THREE.Group();
  swHolder.position.set(eyeX, eyeY - 0.31, eyeZ + 0.5);
  swHolder.rotation.x = 0.5;
  swHolder.add(steeringWheel);
  interior.add(swHolder);
  const torus = addMesh(track(new THREE.TorusGeometry(0.17, 0.024, 10, 28)), dashMat, steeringWheel, false);
  torus.castShadow = false;
  const hub = addMesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12)), accentMat, steeringWheel, false);
  hub.rotation.x = Math.PI / 2;
  box(0.32, 0.03, 0.02, dashMat, 0, 0, 0, steeringWheel, false);
  box(0.03, 0.15, 0.02, dashMat, 0, -0.08, 0, steeringWheel, false);
  const mark = box(0.03, 0.04, 0.026, caliperMat, 0, 0.17, 0, steeringWheel, false);
  mark.castShadow = false;
  const colBox = box(0.06, 0.06, 0.3, dashMat, 0, -0.04, 0.18, swHolder, false);
  colBox.castShadow = false;
  interior.visible = false;

  // kamera noktaları
  const eye = new THREE.Vector3(eyeX, eyeY, eyeZ);
  const hoodCam = new THREE.Vector3(0, hood + 0.45, Z(uWS) + 0.1);
  const bumperCam = new THREE.Vector3(0, gc + 0.35, Z(1) + 0.05);
  const rearCam = new THREE.Vector3(0, roof * 0.85, Z(0) - 0.1);

  const lightsOn = { v: true };
  const model: CarModel = {
    group, wheels, steeringWheel, bodyMats, glass: glassObjs, interior, flames, eye, hoodCam, bumperCam, rearCam,
    wheelR: R, axleF, axleR, length: L, width: W,
    setColor: (c) => bodyMat.color.set(c),
    setBrake: (on) => { brakeMat.emissiveIntensity = on ? 3.2 : lightsOn.v ? 0.9 : 0.35; },
    setLights: (on) => { lightsOn.v = on; headMat.emissiveIntensity = on ? 2.2 : 0.15; },
    setInterior: (on) => {
      interior.visible = on;
      glassObjs.forEach((g) => (g.visible = !on));
    },
    dispose: () => { geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); },
  };
  return model;
}
