// Oyun verisi: araçlar, pistler, ekonomi, başarımlar
export type Lang = "tr" | "en";
export type Pair = { tr: string; en: string };

export type CarType = "hatch" | "sedan" | "coupe" | "muscle" | "suv" | "spyder" | "super" | "hyper" | "proto";

export interface BodyShape {
  L: number; W: number; gc: number; tail: number; hood: number; nose: number; roof: number;
  uDeck: number; uRoofR: number; uRoofF: number; uWS: number;
  wheelR: number; wheelW: number; open?: boolean; wing?: "none" | "small" | "big" | "fin"; scoop?: boolean; rack?: boolean;
}

export interface CarDef {
  id: string;
  name: string;
  type: CarType;
  price: number;
  minLevel: number;
  topSpeed: number; // km/h
  accel: number; // m/s2 (1. vites)
  grip: number;
  brake: number; // m/s2
  mass: number;
  handling: number;
  downforce: number;
  offroad: number; // zemin tutuş çarpanı
  cyl: number;
  redline: number;
  color: string;
  shape: BodyShape;
  desc: Pair;
}

const S = (o: Partial<BodyShape> & Pick<BodyShape, "L" | "W" | "gc" | "tail" | "hood" | "nose" | "roof" | "uDeck" | "uRoofR" | "uRoofF" | "uWS">): BodyShape => ({
  wheelR: 0.33, wheelW: 0.24, wing: "none", ...o,
});

export const CARS: CarDef[] = [
  {
    id: "kestrel", name: "Kestrel S1", type: "hatch", price: 0, minLevel: 1, topSpeed: 160, accel: 5.6, grip: 1.0, brake: 9.5, mass: 1050,
    handling: 1.0, downforce: 0, offroad: 0.6, cyl: 4, redline: 6500, color: "#e8e8ec",
    shape: S({ L: 3.85, W: 1.72, gc: 0.17, tail: 0.95, hood: 0.82, nose: 0.55, roof: 1.43, uDeck: 0.05, uRoofR: 0.22, uRoofF: 0.55, uWS: 0.7, wheelR: 0.29, wheelW: 0.2 }),
    desc: { tr: "Şehir içi için ideal, hafif ve çevik başlangıç aracı.", en: "A light and nimble starter car, perfect for the city." },
  },
  {
    id: "bora", name: "Bora GTI", type: "hatch", price: 9000, minLevel: 3, topSpeed: 190, accel: 6.6, grip: 1.05, brake: 10.2, mass: 1150,
    handling: 1.05, downforce: 0.02, offroad: 0.6, cyl: 4, redline: 7000, color: "#d62839",
    shape: S({ L: 3.95, W: 1.77, gc: 0.15, tail: 0.95, hood: 0.8, nose: 0.52, roof: 1.4, uDeck: 0.05, uRoofR: 0.22, uRoofF: 0.55, uWS: 0.7, wheelR: 0.31, wheelW: 0.22, wing: "small" }),
    desc: { tr: "Küçük gövde, büyük heyecan. Sıcak hatchback.", en: "Small body, big thrills. A proper hot hatch." },
  },
  {
    id: "vega", name: "Vega RS", type: "sedan", price: 22000, minLevel: 6, topSpeed: 215, accel: 7.1, grip: 1.08, brake: 10.5, mass: 1400,
    handling: 1.05, downforce: 0.04, offroad: 0.6, cyl: 6, redline: 7000, color: "#1d4e89",
    shape: S({ L: 4.7, W: 1.82, gc: 0.15, tail: 0.98, hood: 0.88, nose: 0.62, roof: 1.43, uDeck: 0.2, uRoofR: 0.33, uRoofF: 0.6, uWS: 0.72, wheelR: 0.33, wheelW: 0.24 }),
    desc: { tr: "Konforlu ama hırçın spor sedan.", en: "A comfortable yet aggressive sports sedan." },
  },
  {
    id: "stallion", name: "Stallion V8", type: "muscle", price: 42000, minLevel: 10, topSpeed: 245, accel: 8.4, grip: 1.02, brake: 10.5, mass: 1700,
    handling: 0.95, downforce: 0.03, offroad: 0.6, cyl: 8, redline: 6800, color: "#f4a100",
    shape: S({ L: 4.9, W: 1.9, gc: 0.15, tail: 1.0, hood: 0.98, nose: 0.7, roof: 1.35, uDeck: 0.2, uRoofR: 0.36, uRoofF: 0.56, uWS: 0.7, wheelR: 0.35, wheelW: 0.28, scoop: true }),
    desc: { tr: "Ham güç! V8 gürlemesi ve efsanevi kas görünümü.", en: "Raw power! V8 rumble and classic muscle looks." },
  },
  {
    id: "raptor", name: "Raptor X", type: "suv", price: 60000, minLevel: 13, topSpeed: 225, accel: 7.4, grip: 1.0, brake: 10, mass: 2100,
    handling: 0.92, downforce: 0, offroad: 0.85, cyl: 6, redline: 6200, color: "#3c6e47",
    shape: S({ L: 4.8, W: 1.97, gc: 0.3, tail: 1.45, hood: 1.15, nose: 0.85, roof: 1.85, uDeck: 0.02, uRoofR: 0.1, uRoofF: 0.62, uWS: 0.74, wheelR: 0.4, wheelW: 0.3, rack: true }),
    desc: { tr: "Çim ve toprakta kaybetmeyen, yüksek güçlü SUV.", en: "A powerful SUV that doesn't lose grip off-road." },
  },
  {
    id: "aurora", name: "Aurora Coupe", type: "coupe", price: 80000, minLevel: 17, topSpeed: 265, accel: 8.6, grip: 1.15, brake: 11.5, mass: 1350,
    handling: 1.1, downforce: 0.08, offroad: 0.6, cyl: 6, redline: 7500, color: "#7b2cbf",
    shape: S({ L: 4.5, W: 1.85, gc: 0.13, tail: 0.92, hood: 0.78, nose: 0.5, roof: 1.28, uDeck: 0.17, uRoofR: 0.38, uRoofF: 0.56, uWS: 0.7, wheelR: 0.34, wheelW: 0.27, wing: "small" }),
    desc: { tr: "Zarif hatlar, dengeli sürüş. Her pistte iddialı.", en: "Elegant lines and balanced handling. Competitive anywhere." },
  },
  {
    id: "samurai", name: "Samurai R", type: "super", price: 140000, minLevel: 26, topSpeed: 290, accel: 9.4, grip: 1.25, brake: 12.2, mass: 1550,
    handling: 1.15, downforce: 0.15, offroad: 0.6, cyl: 6, redline: 8000, color: "#00b4d8",
    shape: S({ L: 4.6, W: 1.88, gc: 0.12, tail: 0.95, hood: 0.75, nose: 0.5, roof: 1.3, uDeck: 0.12, uRoofR: 0.34, uRoofF: 0.56, uWS: 0.7, wheelR: 0.34, wheelW: 0.28, wing: "big" }),
    desc: { tr: "Turbo canavarı. Dönüşlerde yapışır, düzlükte uçar.", en: "A turbo monster. Sticks in corners, flies on straights." },
  },
  {
    id: "lumina", name: "Lumina Spyder", type: "spyder", price: 230000, minLevel: 36, topSpeed: 310, accel: 10, grip: 1.3, brake: 12.8, mass: 1300,
    handling: 1.2, downforce: 0.2, offroad: 0.6, cyl: 10, redline: 8500, color: "#ff5d8f",
    shape: S({ L: 4.4, W: 1.9, gc: 0.12, tail: 0.85, hood: 0.7, nose: 0.45, roof: 0.98, uDeck: 0.15, uRoofR: 0.5, uRoofF: 0.54, uWS: 0.66, wheelR: 0.345, wheelW: 0.28, open: true }),
    desc: { tr: "Üstü açık, saf V10 sesi. Rüzgarı hisset.", en: "Open-top with a pure V10 scream. Feel the wind." },
  },
  {
    id: "veloce", name: "Veloce Hyper", type: "hyper", price: 380000, minLevel: 50, topSpeed: 335, accel: 10.8, grip: 1.38, brake: 13.5, mass: 1250,
    handling: 1.25, downforce: 0.3, offroad: 0.55, cyl: 12, redline: 9000, color: "#ffd60a",
    shape: S({ L: 4.5, W: 2.0, gc: 0.1, tail: 0.85, hood: 0.62, nose: 0.4, roof: 1.12, uDeck: 0.18, uRoofR: 0.42, uRoofF: 0.56, uWS: 0.72, wheelR: 0.35, wheelW: 0.3, wing: "big" }),
    desc: { tr: "Kama biçimli V12 hiper otomobil.", en: "A wedge-shaped V12 hypercar." },
  },
  {
    id: "phantom", name: "Phantom One", type: "hyper", price: 620000, minLevel: 68, topSpeed: 365, accel: 11.8, grip: 1.48, brake: 14.2, mass: 1300,
    handling: 1.3, downforce: 0.45, offroad: 0.55, cyl: 8, redline: 9000, color: "#18181b",
    shape: S({ L: 4.7, W: 2.0, gc: 0.1, tail: 0.9, hood: 0.6, nose: 0.35, roof: 1.1, uDeck: 0.2, uRoofR: 0.44, uRoofF: 0.58, uWS: 0.75, wheelR: 0.35, wheelW: 0.31, wing: "big" }),
    desc: { tr: "Elektrikli hibrit hiper otomobil. Fısıltıyla ışık hızı.", en: "A hybrid hypercar. Near light-speed at a whisper." },
  },
  {
    id: "apex", name: "Apex Zero", type: "proto", price: 1000000, minLevel: 88, topSpeed: 400, accel: 13, grip: 1.6, brake: 15, mass: 900,
    handling: 1.4, downforce: 0.7, offroad: 0.5, cyl: 8, redline: 10000, color: "#ef233c",
    shape: S({ L: 4.9, W: 2.0, gc: 0.08, tail: 0.95, hood: 0.55, nose: 0.3, roof: 1.05, uDeck: 0.35, uRoofR: 0.52, uRoofF: 0.62, uWS: 0.78, wheelR: 0.36, wheelW: 0.34, wing: "fin" }),
    desc: { tr: "Yarış prototipi. Sınırların da ötesi.", en: "A racing prototype. Beyond the limits." },
  },
];

export const carById = (id: string) => CARS.find((c) => c.id === id) || CARS[0];

export const CAR_COLORS = [
  "#e8e8ec", "#18181b", "#d62839", "#f4a100", "#ffd60a", "#3c6e47", "#00b4d8", "#1d4e89",
  "#7b2cbf", "#ff5d8f", "#ef233c", "#2a9d8f", "#8d99ae", "#ff6b00", "#80ed99", "#caf0f8",
];

export type ModKey = "engine" | "turbo" | "tires" | "brakes" | "susp" | "weight" | "nitro";
export const MOD_KEYS: ModKey[] = ["engine", "turbo", "tires", "brakes", "susp", "weight", "nitro"];
export const MAX_MOD = 5;
export type Mods = Record<ModKey, number>;
export const emptyMods = (): Mods => ({ engine: 0, turbo: 0, tires: 0, brakes: 0, susp: 0, weight: 0, nitro: 0 });

export const MOD_INFO: Record<ModKey, { icon: string; name: Pair; desc: Pair; factor: number }> = {
  engine: { icon: "⚙️", name: { tr: "Motor", en: "Engine" }, desc: { tr: "+%5 ivme / seviye", en: "+5% acceleration / level" }, factor: 1.0 },
  turbo: { icon: "🌀", name: { tr: "Turbo", en: "Turbo" }, desc: { tr: "+%2 maks. hız, +%2 ivme / seviye", en: "+2% top speed, +2% accel / level" }, factor: 1.2 },
  tires: { icon: "🛞", name: { tr: "Lastikler", en: "Tires" }, desc: { tr: "+%3 yol tutuş / seviye", en: "+3% grip / level" }, factor: 0.9 },
  brakes: { icon: "🛑", name: { tr: "Frenler", en: "Brakes" }, desc: { tr: "+%5 fren gücü / seviye", en: "+5% braking / level" }, factor: 0.7 },
  susp: { icon: "🔧", name: { tr: "Süspansiyon", en: "Suspension" }, desc: { tr: "+%3 dönüş keskinliği / seviye", en: "+3% turn response / level" }, factor: 0.8 },
  weight: { icon: "🪶", name: { tr: "Hafifletme", en: "Weight Red." }, desc: { tr: "-%3 ağırlık / seviye", en: "-3% weight / level" }, factor: 1.1 },
  nitro: { icon: "🔥", name: { tr: "Nitro", en: "Nitro" }, desc: { tr: "+%25 nitro kapasitesi / seviye", en: "+25% nitro capacity / level" }, factor: 0.8 },
};

export const modPrice = (car: CarDef, key: ModKey, currentLevel: number) =>
  Math.round(((500 + car.price * 0.012) * Math.pow(currentLevel + 1, 1.4) * MOD_INFO[key].factor) / 50) * 50;

export interface CarStats {
  topSpeed: number; accel: number; grip: number; brake: number; mass: number; handling: number; nitroCap: number; nitroPow: number;
}
export function effectiveStats(car: CarDef, m: Mods): CarStats {
  return {
    topSpeed: car.topSpeed * (1 + 0.02 * m.turbo),
    accel: car.accel * (1 + 0.05 * m.engine + 0.02 * m.turbo),
    grip: car.grip * (1 + 0.03 * m.tires),
    brake: car.brake * (1 + 0.05 * m.brakes),
    mass: car.mass * (1 - 0.03 * m.weight),
    handling: car.handling * (1 + 0.03 * m.susp),
    nitroCap: 1 + 0.25 * m.nitro,
    nitroPow: 1 + 0.04 * m.nitro,
  };
}
export function carRating(car: CarDef, m: Mods) {
  const s = effectiveStats(car, m);
  const w = 1500 / s.mass;
  const speed = Math.min(1, s.topSpeed / 420);
  const accel = Math.min(1, (s.accel * w ** 0.3) / 14);
  const grip = Math.min(1, s.grip / 1.7);
  const brake = Math.min(1, s.brake / 16);
  const hand = Math.min(1, (s.handling * 0.5 + s.grip * 0.5) / 1.6);
  const pi = Math.round((speed * 0.3 + accel * 0.25 + grip * 0.2 + brake * 0.1 + hand * 0.15) * 100);
  return { speed, accel, grip, brake, hand, pi };
}

// ---------------- Pistler ----------------
export interface TrackDef {
  id: string;
  name: Pair;
  desc: Pair;
  theme: "city" | "alpine" | "desert";
  width: number;
  points: [number, number][];
  baseReward: number;
  xpMul: number;
  stars: number;
  night: boolean;
}

export const TRACKS: TrackDef[] = [
  {
    id: "sunset", name: { tr: "Gün Batımı Çemberi", en: "Sunset Circuit" },
    desc: { tr: "Şehir çevresinde akıcı, geniş virajlı bir hız pisti. Yeni başlayanlar için ideal.", en: "A flowing, wide-cornered speed circuit around the city. Perfect for beginners." },
    theme: "city", width: 17, baseReward: 2400, xpMul: 1, stars: 1, night: false,
    points: [[-300, -150], [-100, -200], [150, -200], [330, -130], [400, 0], [330, 120], [150, 170], [50, 100], [-50, 60], [-150, 150], [-300, 170], [-400, 60], [-400, -70]],
  },
  {
    id: "alpine", name: { tr: "Buzul Geçidi", en: "Glacier Pass" },
    desc: { tr: "Karlı dağ yolunda alacakaranlık yarışı. Uzun, kıvrımlı ve teknik.", en: "A twilight race on a snowy mountain road. Long, winding and technical." },
    theme: "alpine", width: 15, baseReward: 3200, xpMul: 1.15, stars: 2, night: true,
    points: [[-500, 0], [-350, -80], [-150, -60], [0, -140], [200, -120], [380, -180], [520, -120], [560, 0], [480, 100], [320, 60], [200, 120], [60, 80], [-100, 140], [-300, 150], [-450, 120], [-540, 60]],
  },
  {
    id: "desert", name: { tr: "Çöl Fırtınası", en: "Desert Storm" },
    desc: { tr: "Uzun düzlük ve teknik kıvrımlar. Hız ve fren ustalığı ister.", en: "A long straight and technical twists. Demands speed and braking skill." },
    theme: "desert", width: 18, baseReward: 4200, xpMul: 1.3, stars: 3, night: false,
    points: [[-400, 200], [-150, 200], [100, 200], [350, 200], [480, 130], [480, 20], [380, -60], [250, -40], [200, -130], [260, -230], [160, -320], [0, -300], [-60, -200], [-160, -140], [-300, -160], [-420, -90], [-470, 50], [-480, 140]],
  },
];
export const trackById = (id: string) => TRACKS.find((t) => t.id === id) || TRACKS[0];
export const LAP_OPTIONS = [1, 2, 3, 5, 7, 10];

// ---------------- Ekonomi ----------------
export const START_MONEY = 8000;
export const MAX_LEVEL = 100;
export const xpNeed = (level: number) => 80 + 11 * level;
export const POS_MULT = [1, 0.62, 0.4, 0.25, 0.12];
export const POS_XP = [260, 190, 140, 100, 70];
export const levelUpReward = (level: number) => 1000 + level * 250;

export function raceReward(track: TrackDef, laps: number, pos: number, level: number) {
  return Math.round((track.baseReward * laps) / 3 * POS_MULT[pos] * (1 + 0.045 * level));
}
export function raceXp(track: TrackDef, laps: number, pos: number, level: number) {
  return Math.round(POS_XP[pos] * (0.6 + (0.4 * laps) / 3) * track.xpMul * (1 + 0.01 * level));
}
export function aiSkill(level: number) {
  return 0.74 + 0.26 * ((Math.min(level, MAX_LEVEL) - 1) / (MAX_LEVEL - 1));
}
export function difficultyOf(level: number): { id: number; name: Pair; color: string } {
  if (level < 15) return { id: 0, name: { tr: "Kolay", en: "Easy" }, color: "#4ade80" };
  if (level < 35) return { id: 1, name: { tr: "Orta", en: "Medium" }, color: "#facc15" };
  if (level < 60) return { id: 2, name: { tr: "Zor", en: "Hard" }, color: "#fb923c" };
  if (level < 85) return { id: 3, name: { tr: "Uzman", en: "Expert" }, color: "#f87171" };
  return { id: 4, name: { tr: "Efsane", en: "Legend" }, color: "#c084fc" };
}
export function rankTitle(level: number): Pair {
  if (level >= 100) return { tr: "Pist Tanrısı", en: "Track God" };
  if (level >= 80) return { tr: "Efsane", en: "Legend" };
  if (level >= 60) return { tr: "Şampiyon", en: "Champion" };
  if (level >= 40) return { tr: "Usta", en: "Master" };
  if (level >= 25) return { tr: "Yarışçı", en: "Racer" };
  if (level >= 10) return { tr: "Amatör", en: "Amateur" };
  return { tr: "Çaylak", en: "Rookie" };
}

export const DAILY_REWARDS = [1000, 1500, 2000, 3000, 4000, 6000, 12000];
export const dailyAmount = (day: number, level: number) => Math.round(DAILY_REWARDS[day % 7] * (1 + level * 0.04));

export const fmtMoney = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
export const fmtTime = (t: number) => {
  if (!isFinite(t) || t <= 0) return "--:--.---";
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, "0")}`;
};

export const AVATARS = ["😎", "🏎️", "🦊", "🐺", "🦅", "🔥", "⚡", "👑", "🤖", "🦁", "🐉", "🥷"];
export const COUNTRIES: { flag: string; tr: string; en: string }[] = [
  { flag: "🇹🇷", tr: "Türkiye", en: "Türkiye" }, { flag: "🇩🇪", tr: "Almanya", en: "Germany" }, { flag: "🇬🇧", tr: "Birleşik Krallık", en: "United Kingdom" },
  { flag: "🇺🇸", tr: "ABD", en: "USA" }, { flag: "🇫🇷", tr: "Fransa", en: "France" }, { flag: "🇮🇹", tr: "İtalya", en: "Italy" },
  { flag: "🇪🇸", tr: "İspanya", en: "Spain" }, { flag: "🇯🇵", tr: "Japonya", en: "Japan" }, { flag: "🇧🇷", tr: "Brezilya", en: "Brazil" },
  { flag: "🇦🇿", tr: "Azerbaycan", en: "Azerbaijan" }, { flag: "🇳🇱", tr: "Hollanda", en: "Netherlands" }, { flag: "🇰🇷", tr: "Güney Kore", en: "South Korea" },
  { flag: "🇸🇦", tr: "Suudi Arabistan", en: "Saudi Arabia" }, { flag: "🇨🇦", tr: "Kanada", en: "Canada" }, { flag: "🌍", tr: "Diğer", en: "Other" },
];

export const AI_NAMES = ["Kaan_Y", "Selin.R", "TurboMert", "NightFox", "Deniz61", "Burak_X", "Ayşe34", "SpeedyCan", "Elif_GT", "RoadWolf", "Hakan07", "Defne_RS", "DriftKing", "Ozan_V8"];
export const AI_COLORS = ["#ff4d4d", "#4da6ff", "#ffd24d", "#4dff88", "#c04dff", "#ff8c4d", "#f5f5f5", "#33d6c0"];

// ---------------- İstatistik & Başarımlar ----------------
export interface Stats {
  races: number; wins: number; podiums: number; laps: number; distance: number; playTime: number; topSpeed: number;
  earned: number; spent: number; pickups: number; overtakes: number; driftTime: number; crashes: number; nitroTime: number;
  modsBought: number; carsBought: number; loginDays: number; bestStreak: number;
}
export const emptyStats = (): Stats => ({
  races: 0, wins: 0, podiums: 0, laps: 0, distance: 0, playTime: 0, topSpeed: 0, earned: 0, spent: 0, pickups: 0, overtakes: 0,
  driftTime: 0, crashes: 0, nitroTime: 0, modsBought: 0, carsBought: 0, loginDays: 0, bestStreak: 0,
});

export interface AchCtx { stats: Stats; level: number; cars: number; trackWins: Record<string, number> }
export interface AchDef { id: string; icon: string; name: Pair; desc: Pair; reward: number; check: (c: AchCtx) => boolean; progress?: (c: AchCtx) => [number, number] }
const A = (id: string, icon: string, name: Pair, desc: Pair, reward: number, prog: (c: AchCtx) => [number, number]): AchDef => ({
  id, icon, name, desc, reward, progress: prog, check: (c) => { const [a, b] = prog(c); return a >= b; },
});
export const ACHIEVEMENTS: AchDef[] = [
  A("first_win", "🥇", { tr: "İlk Zafer", en: "First Victory" }, { tr: "Bir yarış kazan.", en: "Win a race." }, 2000, (c) => [c.stats.wins, 1]),
  A("races10", "🏁", { tr: "Pist Müdavimi", en: "Track Regular" }, { tr: "10 yarış tamamla.", en: "Finish 10 races." }, 3000, (c) => [c.stats.races, 10]),
  A("races50", "🛣️", { tr: "Asfalt Kurdu", en: "Asphalt Wolf" }, { tr: "50 yarış tamamla.", en: "Finish 50 races." }, 15000, (c) => [c.stats.races, 50]),
  A("wins10", "🏆", { tr: "Şampiyonluk Yolu", en: "Road to Glory" }, { tr: "10 yarış kazan.", en: "Win 10 races." }, 8000, (c) => [c.stats.wins, 10]),
  A("wins50", "👑", { tr: "Hükümdar", en: "The Sovereign" }, { tr: "50 yarış kazan.", en: "Win 50 races." }, 40000, (c) => [c.stats.wins, 50]),
  A("podium25", "🥉", { tr: "Kürsü Abonesi", en: "Podium Regular" }, { tr: "25 kez ilk 3'e gir.", en: "Finish top 3 twenty-five times." }, 10000, (c) => [c.stats.podiums, 25]),
  A("speed200", "💨", { tr: "Hız Tutkunu", en: "Speed Lover" }, { tr: "200 km/s hıza ulaş.", en: "Reach 200 km/h." }, 2500, (c) => [c.stats.topSpeed, 200]),
  A("speed300", "🚀", { tr: "Ses Duvarına Doğru", en: "Towards Mach" }, { tr: "300 km/s hıza ulaş.", en: "Reach 300 km/h." }, 12000, (c) => [c.stats.topSpeed, 300]),
  A("dist100", "🧭", { tr: "Uzun Yol", en: "Long Haul" }, { tr: "Toplam 100 km yol yap.", en: "Drive a total of 100 km." }, 6000, (c) => [c.stats.distance / 1000, 100]),
  A("rich", "💰", { tr: "Zengin Yarışçı", en: "Rich Racer" }, { tr: "Toplam $100.000 kazan.", en: "Earn $100,000 in total." }, 10000, (c) => [c.stats.earned, 100000]),
  A("garage3", "🚗", { tr: "Koleksiyoncu", en: "Collector" }, { tr: "Garajında 3 araç bulundur.", en: "Own 3 cars." }, 5000, (c) => [c.cars, 3]),
  A("garage6", "🏛️", { tr: "Galeri Sahibi", en: "Gallery Owner" }, { tr: "Garajında 6 araç bulundur.", en: "Own 6 cars." }, 30000, (c) => [c.cars, 6]),
  A("mods10", "🔧", { tr: "Tuning Ustası", en: "Tuning Master" }, { tr: "10 modifiye satın al.", en: "Buy 10 upgrades." }, 4000, (c) => [c.stats.modsBought, 10]),
  A("drift60", "🌀", { tr: "Drift Kralı", en: "Drift King" }, { tr: "Toplam 60 sn drift yap.", en: "Drift for a total of 60 s." }, 4000, (c) => [c.stats.driftTime, 60]),
  A("pickup50", "🪙", { tr: "Bonus Avcısı", en: "Bonus Hunter" }, { tr: "50 bonus topla.", en: "Collect 50 bonuses." }, 5000, (c) => [c.stats.pickups, 50]),
  A("overtake100", "⚔️", { tr: "Sollama Ustası", en: "Overtake Master" }, { tr: "100 rakibi geç.", en: "Overtake 100 opponents." }, 9000, (c) => [c.stats.overtakes, 100]),
  A("alltracks", "🗺️", { tr: "Dünya Turu", en: "World Tour" }, { tr: "Her pistte bir yarış kazan.", en: "Win a race on every track." }, 12000, (c) => [Object.keys(c.trackWins).filter((k) => c.trackWins[k] > 0).length, TRACKS.length]),
  A("lvl10", "⭐", { tr: "Seviye 10", en: "Level 10" }, { tr: "10. seviyeye ulaş.", en: "Reach level 10." }, 5000, (c) => [c.level, 10]),
  A("lvl25", "🌟", { tr: "Seviye 25", en: "Level 25" }, { tr: "25. seviyeye ulaş.", en: "Reach level 25." }, 15000, (c) => [c.level, 25]),
  A("lvl50", "💫", { tr: "Seviye 50", en: "Level 50" }, { tr: "50. seviyeye ulaş.", en: "Reach level 50." }, 50000, (c) => [c.level, 50]),
  A("lvl100", "🔱", { tr: "Pist Tanrısı", en: "Track God" }, { tr: "100. seviyeye ulaş.", en: "Reach level 100." }, 500000, (c) => [c.level, 100]),
  A("streak7", "📅", { tr: "Sadık Oyuncu", en: "Loyal Player" }, { tr: "7 gün üst üste giriş yap.", en: "Log in 7 days in a row." }, 8000, (c) => [c.stats.bestStreak, 7]),
];
