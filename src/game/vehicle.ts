import type { CarDef, CarStats } from "./data";
import type { Query, TrackData } from "./track";

const G = 9.81;
const GEAR_FR = [0.21, 0.35, 0.49, 0.65, 0.82, 1.0];
const curve = (x: number) => (x < 0.6 ? 0.68 + 0.32 * (x / 0.6) : 1 - 0.28 * Math.pow(Math.min(1, (x - 0.6) / 0.4), 1.4));
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapPi = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export interface Inputs {
  throttle: number; brake: number; steer: number; handbrake: boolean; nitro: boolean; shiftUp: boolean; shiftDown: boolean;
}
export interface Assist { steerAssist: number; abs: boolean; tcs: boolean; manual: boolean }

export class Vehicle {
  def: CarDef;
  stats: CarStats;
  // durum
  x = 0; z = 0; theta = 0; vx = 0; vz = 0; yaw = 0;
  vf = 0; vl = 0; speed = 0;
  gear = 0; rpmFrac = 0.15; rpm = 900; shiftT = 0; rev = false;
  nitro = 1; nitroOn = false;
  // çıktılar
  slip = 0; drifting = false; braking = false; wheelSpin = 0; onRoad = true; ax = 0; ay = 0;
  pitch = 0; roll = 0; steerVis = 0;
  impact = 0; scrape = false;
  powerMul = 1;
  // yarış
  q: Query = { i: 0, off: 0, along: 0 };
  dist = 0; sPrev = 0; lap = 0; finished = false; finishTime = 0; lapStart = 0; bestLap = Infinity; lastLap = 0; lapTimes: number[] = [];
  distance = 0;
  // sabitler
  gm: number[]; K: number; dragK: number; rollF: number; topMs: number;
  // AI
  isAI = false; skill = 1; laneBias = 0; name = ""; color = "#fff"; flag = ""; avoid = 0; aiBrakeDecel = 8;
  idleRpm = 900;

  constructor(def: CarDef, stats: CarStats) {
    this.def = def;
    this.stats = stats;
    this.topMs = stats.topSpeed / 3.6;
    this.gm = GEAR_FR.map((f) => f * this.topMs * 1.02);
    this.K = stats.mass * stats.accel * this.gm[0] * 2.3;
    this.rollF = 0.014 * stats.mass * G;
    const ftop = (this.K * curve(0.985)) / this.gm[5];
    this.dragK = Math.max(0.1, (ftop - this.rollF) / Math.pow(this.gm[5] * 0.985, 2));
  }

  place(track: TrackData, idx: number, lateral: number) {
    const i = ((idx % track.N) + track.N) % track.N;
    this.x = track.x[i] + track.nx[i] * lateral;
    this.z = track.z[i] + track.nz[i] * lateral;
    this.theta = Math.atan2(track.tx[i], track.tz[i]);
    this.vx = this.vz = this.yaw = 0;
    this.vf = this.vl = this.speed = 0;
    this.q.i = i; this.q.off = lateral; this.q.along = 0;
    this.sPrev = track.cum[i];
    this.gear = 0;
  }

  respawn(track: TrackData) {
    const i = this.q.i;
    this.x = track.x[i]; this.z = track.z[i];
    this.theta = Math.atan2(track.tx[i], track.tz[i]);
    this.vx = this.vz = this.yaw = 0;
    this.gear = 0;
  }

  get fwdX() { return Math.sin(this.theta); }
  get fwdZ() { return Math.cos(this.theta); }

  update(dt: number, inp: Inputs, track: TrackData, as: Assist) {
    const st = this.stats;
    const m = st.mass;
    // ---- zemin ----
    track.query(this.x, this.z, this.q.i, this.q);
    const aoff = Math.abs(this.q.off);
    this.onRoad = aoff < track.hw + 1.6;
    const df = 1 + this.def.downforce * Math.pow(this.speed / 70, 2);
    const mu = st.grip * df * (this.onRoad ? 1 : this.def.offroad) * 1.08;
    const muG = mu * G;

    // ---- yerel hızlar ----
    let sn = Math.sin(this.theta), cs = Math.cos(this.theta);
    let vf = this.vx * sn + this.vz * cs;
    let vl = this.vx * cs - this.vz * sn;

    // ---- direksiyon / dönüş ----
    const L = 2.7;
    const avf = Math.abs(vf);
    const dMax = 0.62;
    const yawLow = (vf * Math.tan(dMax) * st.handling) / L;
    const k = 0.88 + (1 - as.steerAssist) * 0.47;
    const yawGrip = (Math.sign(vf || 1) * (muG * k)) / Math.max(avf, 3.5);
    let cap = Math.abs(yawLow) < Math.abs(yawGrip) ? yawLow : yawGrip;
    if (avf < 0.2) cap = 0;
    let yawTarget = -inp.steer * cap;
    if (inp.handbrake && avf > 6) yawTarget *= 1.4;
    // sürüklenme sırasında kontra direksiyon yardımı
    if (as.steerAssist > 0.01 && avf > 8 && !inp.handbrake) yawTarget += (vl / Math.max(avf, 8)) * 2.4 * as.steerAssist;
    const resp = 9.5 * st.handling * (this.onRoad ? 1 : 0.7);
    this.yaw += (yawTarget - this.yaw) * (1 - Math.exp(-dt * resp));
    this.theta += this.yaw * dt;
    sn = Math.sin(this.theta); cs = Math.cos(this.theta);
    vf = this.vx * sn + this.vz * cs;
    vl = this.vx * cs - this.vz * sn;

    // ---- vites / rpm ----
    const gm = this.gm;
    const nitroMul = this.nitroOn ? 1.08 : 1;
    this.shiftT = Math.max(0, this.shiftT - dt);
    const maxG = gm.length - 1;
    let g = this.gear;
    if (!as.manual && !this.rev) {
      const upX = Math.abs(vf) / (gm[g] * nitroMul);
      if (g < maxG && upX > 0.95 && this.shiftT <= 0) { g++; this.shiftT = 0.16; }
      else if (g > 0 && Math.abs(vf) / (gm[g - 1] * nitroMul) < (inp.throttle > 0.8 ? 0.84 : 0.74) && this.shiftT <= 0) { g--; this.shiftT = 0.1; }
    } else if (as.manual) {
      if (inp.shiftUp && g < maxG && this.shiftT <= 0) { g++; this.shiftT = 0.18; }
      if (inp.shiftDown && g > 0 && this.shiftT <= 0) { g--; this.shiftT = 0.12; }
    }
    this.gear = g;
    let x = clamp(avf / (gm[g] * nitroMul), 0, 1.05);
    const idleX = 0.16 + inp.throttle * 0.12;
    if (x < idleX) x = idleX;

    // ---- pedallar ----
    let throttle = inp.throttle, brake = inp.brake;
    if (!this.isAI || true) {
      if (brake > 0.1 && throttle < 0.05 && vf < 1.2 && !this.rev) this.rev = true;
      if (throttle > 0.1) this.rev = false;
      if (this.rev && brake < 0.05 && throttle < 0.05 && Math.abs(vf) < 0.3) this.rev = false;
    }
    let Fd = 0, Fb = 0;
    const maxTract = mu * m * G * 0.92;
    this.wheelSpin = 0;
    this.braking = false;
    if (this.rev) {
      if (brake > 0 && vf > -16) Fd = -brake * (this.K * curve(0.5)) / gm[0] * 0.55;
      throttle = 0; brake = 0;
    } else {
      if (throttle > 0 && this.shiftT <= 0.0 && x < 1.0) {
        Fd = (throttle * this.K * curve(Math.min(x, 1))) / gm[g] * this.powerMul;
        if (this.nitroOn) Fd *= 1 + 0.6 * st.nitroPow;
      }
      if (brake > 0.02) {
        if (vf > 0.3) { Fb = brake * st.brake * m; this.braking = true; }
        else if (vf < -0.3) { Fb = -brake * st.brake * m; }
      }
    }
    // çekiş sınırı
    if (Math.abs(Fd) > maxTract) {
      this.wheelSpin = Math.min(1, (Math.abs(Fd) / maxTract - 1) * 1.5 + 0.2);
      Fd = Math.sign(Fd) * maxTract * (as.tcs ? 1 : 0.86);
    }
    const maxBrake = muG * m * 1.02;
    let lockup = false;
    if (Math.abs(Fb) > maxBrake) {
      Fb = Math.sign(Fb) * maxBrake * (as.abs ? 0.98 : 0.8);
      lockup = !as.abs;
    }
    if (inp.handbrake) Fb += Math.sign(vf) * m * 2.5 * Math.min(1, avf / 3);

    // direnç
    const drag = this.dragK * vf * Math.abs(vf);
    const roll = Math.abs(vf) > 0.05 ? Math.sign(vf) * this.rollF : 0;
    const offDrag = this.onRoad ? 0 : Math.sign(vf) * (1 - this.def.offroad) * G * 1.1 * m * Math.min(1, avf / 15);
    const engBrake = inp.throttle < 0.05 && !this.rev && avf > 1 ? Math.sign(vf) * m * 0.9 * x : 0;
    const Fnet = Fd - Fb - drag - roll - offDrag - engBrake;
    const ax = Fnet / m;
    const vf0 = vf;
    vf += ax * dt;
    // frenleme/sürtünme işareti değiştirmesin
    if (vf0 !== 0 && Math.sign(vf) !== Math.sign(vf0) && Fd === 0) vf = 0;
    if (Fb !== 0 && Math.sign(vf) !== Math.sign(vf0) && Math.abs(Fd) < 1) vf = 0;
    this.ax += (ax - this.ax) * Math.min(1, dt * 8);

    // ---- yanal tutuş ----
    const used = clamp(Math.abs(Fd - Fb) / (muG * m), 0, 1);
    let lf = Math.sqrt(1 - 0.5 * used * used);
    if (inp.handbrake) lf *= 0.36;
    if (this.wheelSpin > 0.3 && !as.tcs) lf *= 0.75;
    if (lockup) lf *= 0.7;
    const budget = muG * dt * lf;
    const slipV = Math.abs(vl);
    if (Math.abs(vl) <= budget) vl = 0; else vl -= Math.sign(vl) * budget;
    vl *= 1 - Math.min(0.5, dt * 0.15); // hafif yanal sönüm
    this.slip = clamp(slipV / 5, 0, 1.4);
    this.drifting = Math.abs(vl) > 2.2 && avf > 10 || (slipV > 3 && avf > 10);
    this.ay = vf * this.yaw;

    // ---- dünya hızı ----
    this.vx = vf * sn + vl * cs;
    this.vz = vf * cs - vl * sn;
    this.vf = vf; this.vl = vl;
    this.speed = Math.hypot(this.vx, this.vz);
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.distance += this.speed * dt;

    // ---- nitro ----
    this.nitroOn = false;
    if (inp.nitro && this.nitro > 0 && inp.throttle > 0.1 && !this.rev) {
      this.nitroOn = true;
      this.nitro = Math.max(0, this.nitro - dt / (4.5 * st.nitroCap));
    }

    // ---- duvar çarpışması ----
    track.query(this.x, this.z, this.q.i, this.q);
    const lim = track.wallOff - 1.0;
    this.scrape = false;
    if (Math.abs(this.q.off) > lim) {
      const sg = Math.sign(this.q.off);
      const i = this.q.i;
      const nxw = track.nx[i] * sg, nzw = track.nz[i] * sg;
      const pen = Math.abs(this.q.off) - lim;
      this.x -= nxw * pen; this.z -= nzw * pen;
      const vn = this.vx * nxw + this.vz * nzw;
      if (vn > 0) {
        this.vx -= 1.25 * vn * nxw; this.vz -= 1.25 * vn * nzw;
        const tang = 1 - Math.min(0.35, vn * 0.025);
        this.vx *= tang; this.vz *= tang;
        this.impact = Math.max(this.impact, vn);
        // duvara paralel hizalama
        const tAng = Math.atan2(track.tx[i], track.tz[i]) + (this.vf < 0 ? Math.PI : 0);
        this.theta += wrapPi(tAng - this.theta) * Math.min(0.6, 0.03 + vn * 0.02);
      }
      this.scrape = true;
    }

    // ---- görsel ----
    const targetPitch = clamp(-this.ax * 0.0045, -0.05, 0.05);
    const targetRoll = clamp(-this.ay * 0.004, -0.07, 0.07);
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 6);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 6);
    this.rpmFrac = this.rev ? clamp(Math.abs(vf) / 16, 0.16, 0.8) : clamp(x + this.wheelSpin * 0.15, 0, 1);
    if (this.shiftT > 0) this.rpmFrac *= 0.82;
    const red = this.def.redline;
    this.rpm = this.idleRpm + (red - this.idleRpm) * this.rpmFrac;
    const steerNow = this.yaw !== 0 && cap !== 0 ? clamp(-this.yaw / cap, -1, 1) : inp.steer;
    this.steerVis += (steerNow - this.steerVis) * Math.min(1, dt * 12);
  }

  // yarış ilerlemesi
  updateProgress(track: TrackData) {
    const s = track.cum[this.q.i] + this.q.along;
    let d = s - this.sPrev;
    if (d > track.length / 2) d -= track.length;
    else if (d < -track.length / 2) d += track.length;
    this.dist += d;
    this.sPrev = s;
  }
}

// ---------------- Yapay zekâ ----------------
export function aiControl(v: Vehicle, track: TrackData, others: Vehicle[], playerDist: number): Inputs {
  const { N, ds, hw } = track;
  const i = v.q.i;
  const speed = Math.max(v.vf, 0);
  const Ld = clamp(9 + speed * 0.55, 11, 60);
  const ahead = (i + Math.round(Ld / ds)) % N;
  const cv = track.curv[ahead];
  // virajın iç tarafına yönel
  const apex = clamp(cv * 55, -1, 1) * hw * 0.5;
  const lane = clamp(apex + v.laneBias + v.avoid, -hw + 2, hw - 2);
  const tx = track.x[ahead] + track.nx[ahead] * lane;
  const tz = track.z[ahead] + track.nz[ahead] * lane;
  const dx = tx - v.x, dz = tz - v.z;
  const err = wrapPi(Math.atan2(dx, dz) - v.theta);
  const Lreal = Math.max(5, Math.hypot(dx, dz));
  const desiredYaw = (Math.max(speed, 2) * 2 * Math.sin(err)) / Lreal;
  const mu = v.stats.grip * 1.08 * G;
  const L = 2.7;
  const yawLow = (Math.max(speed, 1) * Math.tan(0.62) * v.stats.handling) / L;
  const yawGrip = (mu * 0.88) / Math.max(speed, 3.5);
  const cap = Math.min(yawLow, yawGrip);
  let steer = clamp(-desiredYaw / Math.max(cap, 0.05), -1, 1);
  if (speed < 3 && Math.abs(err) > 1.5) steer = -Math.sign(err);

  // hız hedefi
  const cf = 0.5 + 0.42 * v.skill;
  const brakeDec = Math.min(v.stats.brake, mu) * 0.62;
  let target = v.topMs * 1.0;
  const look = Math.min(60, Math.round((speed * speed) / (2 * brakeDec) / ds) + 10);
  for (let k = 0; k <= look; k += 2) {
    const j = (i + k) % N;
    const c = Math.abs(track.curv[j]) + 1e-4;
    const vmax = Math.sqrt((mu * cf) / c);
    const allow = Math.sqrt(vmax * vmax + 2 * brakeDec * k * ds);
    if (allow < target) target = allow;
  }
  // öndeki araca takılma
  for (const o of others) {
    if (o === v) continue;
    let gap = o.dist - v.dist;
    if (gap > 0 && gap < 14 && Math.abs(o.q.off - v.q.off) < 2.6) {
      target = Math.min(target, Math.max(o.vf * 0.97, 6) + gap * 0.5);
      gap = 0;
    }
  }
  // lastik bandı
  const rb = clamp((playerDist - v.dist) / 450, -0.07, 0.07);
  target *= 1 + rb;
  v.powerMul = 1 + rb * 1.5;
  const diff = target - v.vf;
  let throttle = clamp(diff * 0.5, 0, 1);
  let brake = diff < -1.5 ? clamp(-diff * 0.25, 0, 1) : 0;
  if (v.q.off > hw + 4 || v.q.off < -hw - 4) { throttle = Math.min(throttle, 0.5); }
  return { throttle, brake, steer, handbrake: false, nitro: v.skill > 0.85 && v.nitro > 0.2 && Math.abs(cv) < 0.002 && throttle > 0.9, shiftUp: false, shiftDown: false };
}

export function updateAvoid(v: Vehicle, others: Vehicle[]) {
  let want = 0;
  for (const o of others) {
    if (o === v) continue;
    const gap = o.dist - v.dist;
    if (gap > 0 && gap < 22) {
      const d = v.q.off - o.q.off;
      if (Math.abs(d) < 3.4) want = Math.sign(d || (v.laneBias >= 0 ? 1 : -1)) * (3.4 - Math.abs(d) + 1.2);
    }
  }
  v.avoid += (want - v.avoid) * 0.06;
}
