import { useSyncExternalStore } from "react";
import {
  ACHIEVEMENTS, Lang, Mods, START_MONEY, Stats, emptyMods, emptyStats, levelUpReward, MAX_LEVEL, xpNeed, carById, CAR_COLORS,
} from "./data";

export type Action =
  | "accel" | "brake" | "left" | "right" | "handbrake" | "nitro" | "camera" | "lookBack" | "reset" | "pause" | "gearUp" | "gearDown" | "horn" | "lights";

export const ACTIONS: Action[] = ["accel", "brake", "left", "right", "handbrake", "nitro", "gearUp", "gearDown", "camera", "lookBack", "reset", "horn", "lights", "pause"];
export const DEFAULT_KEYS: Record<Action, string[]> = {
  accel: ["KeyW", "ArrowUp"], brake: ["KeyS", "ArrowDown"], left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"],
  handbrake: ["Space"], nitro: ["ShiftLeft", "ShiftRight"], camera: ["KeyC"], lookBack: ["KeyV"], reset: ["KeyR"],
  pause: ["Escape", "KeyP"], gearUp: ["KeyE"], gearDown: ["KeyQ"], horn: ["KeyH"], lights: ["KeyL"],
};

export type Quality = "low" | "medium" | "high" | "ultra" | "custom";
export interface GfxSettings {
  quality: Quality;
  shadows: 0 | 1 | 2 | 3; // kapalı / düşük / orta / yüksek
  resScale: number; // 0.5 - 1.5
  drawDist: number; // 0.5 - 1.5
  particles: 0 | 1 | 2;
  scenery: 0 | 1 | 2 | 3;
  mirrors: boolean;
  antialias: boolean;
  reflections: boolean;
  fov: number;
  cameraShake: boolean;
  speedFx: boolean;
  showFps: boolean;
  skidMarks: boolean;
}
export const GFX_PRESETS: Record<Exclude<Quality, "custom">, Partial<GfxSettings>> = {
  low: { shadows: 0, resScale: 0.7, drawDist: 0.6, particles: 0, scenery: 0, mirrors: false, antialias: false, reflections: false, skidMarks: false },
  medium: { shadows: 1, resScale: 0.9, drawDist: 0.85, particles: 1, scenery: 1, mirrors: true, antialias: false, reflections: true, skidMarks: true },
  high: { shadows: 2, resScale: 1.0, drawDist: 1.0, particles: 2, scenery: 2, mirrors: true, antialias: true, reflections: true, skidMarks: true },
  ultra: { shadows: 3, resScale: 1.3, drawDist: 1.3, particles: 2, scenery: 3, mirrors: true, antialias: true, reflections: true, skidMarks: true },
};

export interface Settings {
  lang: Lang;
  units: "kmh" | "mph";
  defaultCamera: number;
  transmission: "auto" | "manual";
  volMaster: number; volEngine: number; volSfx: number; volMusic: number;
  hudMinimap: boolean; hudLapTimes: boolean; hudSpeedo: boolean; hudMirrorFrame: boolean;
  gfx: GfxSettings;
  steerSens: number; // 0.5-1.5
  steerAssist: number; // 0-1
  abs: boolean; tcs: boolean;
  touch: "auto" | "on" | "off";
  deadzone: number;
  keys: Record<Action, string[]>;
}

export interface OwnedCar { mods: Mods; color: string }
export interface Profile {
  done: boolean; name: string; avatar: string; country: number; age: number; favType: string; bio: string; createdAt: number; id: string;
}
export interface Save {
  v: number;
  profile: Profile;
  money: number;
  level: number;
  xp: number;
  cars: Record<string, OwnedCar>;
  selected: string;
  stats: Stats;
  records: Record<string, { bestLap: number; bestRace: number; bestLapCar: string }>;
  trackWins: Record<string, number>;
  achievements: Record<string, number>;
  daily: { last: string; streak: number };
  lastTrack: string;
  lastLaps: number;
  history: { t: number; track: string; pos: number; money: number; car: string; laps: number }[];
  settings: Settings;
}

export const defaultSettings = (): Settings => ({
  lang: (typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("tr")) ? "tr" : "en",
  units: "kmh",
  defaultCamera: 0,
  transmission: "auto",
  volMaster: 0.8, volEngine: 0.8, volSfx: 0.8, volMusic: 0.4,
  hudMinimap: true, hudLapTimes: true, hudSpeedo: true, hudMirrorFrame: true,
  gfx: { quality: "high", shadows: 2, resScale: 1, drawDist: 1, particles: 2, scenery: 2, mirrors: true, antialias: true, reflections: true, fov: 75, cameraShake: true, speedFx: true, showFps: false, skidMarks: true },
  steerSens: 1, steerAssist: 0.7, abs: true, tcs: true, touch: "auto", deadzone: 0.12,
  keys: JSON.parse(JSON.stringify(DEFAULT_KEYS)),
});

const defaultSave = (): Save => ({
  v: 1,
  profile: { done: false, name: "", avatar: "😎", country: 0, age: 18, favType: "super", bio: "", createdAt: Date.now(), id: String(10000 + Math.floor(Math.random() * 89999)) },
  money: START_MONEY, level: 1, xp: 0,
  cars: { kestrel: { mods: emptyMods(), color: carById("kestrel").color } },
  selected: "kestrel",
  stats: emptyStats(), records: {}, trackWins: {}, achievements: {}, daily: { last: "", streak: 0 },
  lastTrack: "sunset", lastLaps: 3, history: [], settings: defaultSettings(),
});

const KEY = "sd_racing_save_v1";
function load(): Save {
  const d = defaultSave();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const p = JSON.parse(raw);
    const s: Save = { ...d, ...p };
    s.profile = { ...d.profile, ...(p.profile || {}) };
    s.stats = { ...d.stats, ...(p.stats || {}) };
    s.settings = { ...d.settings, ...(p.settings || {}) };
    s.settings.gfx = { ...d.settings.gfx, ...(p.settings?.gfx || {}) };
    s.settings.keys = { ...d.settings.keys, ...(p.settings?.keys || {}) };
    if (!s.cars || Object.keys(s.cars).length === 0) s.cars = d.cars;
    if (!s.cars[s.selected]) s.selected = Object.keys(s.cars)[0];
    return s;
  } catch {
    return d;
  }
}

let state: Save = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const persist = () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
};

export const getSave = () => state;
export function update(fn: (s: Save) => void) {
  const s: Save = structuredClone(state);
  fn(s);
  state = s;
  persist();
  emit();
}
export function useSave(): Save {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => state);
}
export function updateSettings(fn: (s: Settings) => void) {
  update((s) => fn(s.settings));
}
export function resetProgress() {
  const keep = state.settings;
  state = defaultSave();
  state.settings = keep;
  persist();
  emit();
}

// ---- Dil ----
export function useL() {
  const lang = useSave().settings.lang;
  return (tr: string, en: string) => (lang === "tr" ? tr : en);
}
export const L = (tr: string, en: string) => (state.settings.lang === "tr" ? tr : en);
export const pick = (p: { tr: string; en: string }) => (state.settings.lang === "tr" ? p.tr : p.en);

// ---- Ekonomi / XP ----
export function gainXp(s: Save, amount: number) {
  const gained: number[] = [];
  s.xp += amount;
  while (s.level < MAX_LEVEL && s.xp >= xpNeed(s.level)) {
    s.xp -= xpNeed(s.level);
    s.level += 1;
    const r = levelUpReward(s.level);
    s.money += r;
    s.stats.earned += r;
    gained.push(s.level);
  }
  if (s.level >= MAX_LEVEL) s.xp = Math.min(s.xp, xpNeed(MAX_LEVEL));
  return gained;
}
export function addMoney(s: Save, n: number) {
  s.money += n;
  if (n > 0) s.stats.earned += n;
}

// Başarımları kontrol eder, ödülleri verir; açılanları döndürür.
export function checkAchievements(s: Save) {
  const unlocked: string[] = [];
  let again = true;
  while (again) {
    again = false;
    const ctx = { stats: s.stats, level: s.level, cars: Object.keys(s.cars).length, trackWins: s.trackWins };
    for (const a of ACHIEVEMENTS) {
      if (!s.achievements[a.id] && a.check(ctx)) {
        s.achievements[a.id] = Date.now();
        addMoney(s, a.reward);
        unlocked.push(a.id);
        again = true;
      }
    }
  }
  return unlocked;
}

// Günlük giriş ödülü
export const todayStr = () => new Date().toISOString().slice(0, 10);
export function dailyStatus(s: Save) {
  const today = todayStr();
  if (s.daily.last === today) return { claimable: false, day: s.daily.streak % 7, streak: s.daily.streak };
  const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const streak = s.daily.last === y ? s.daily.streak : 0;
  return { claimable: true, day: streak % 7, streak };
}

export function randomColor() {
  return CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
}

// Küçük bildirim sistemi
type Toast = { id: number; text: string; icon?: string };
let toasts: Toast[] = [];
const tl = new Set<() => void>();
export function toast(text: string, icon?: string) {
  const t = { id: Math.random(), text, icon };
  toasts = [...toasts, t];
  tl.forEach((f) => f());
  setTimeout(() => { toasts = toasts.filter((x) => x.id !== t.id); tl.forEach((f) => f()); }, 4200);
}
export function useToasts() {
  return useSyncExternalStore((cb) => { tl.add(cb); return () => tl.delete(cb); }, () => toasts);
}
