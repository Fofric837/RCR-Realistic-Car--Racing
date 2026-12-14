import {
  CarDef, MAX_MOD, ModKey, TrackDef, carById, dailyAmount, emptyMods, modPrice, raceReward, raceXp, trackById,
} from "./data";
import { RaceConfig, RaceResult } from "./race";
import { addMoney, checkAchievements, dailyStatus, gainXp, getSave, todayStr, toast, update, L } from "./store";
import { sound } from "./audio";

export function buyCar(id: string): "ok" | "money" | "level" | "owned" {
  const s = getSave();
  const car = carById(id);
  if (s.cars[id]) return "owned";
  if (s.level < car.minLevel) return "level";
  if (s.money < car.price) return "money";
  update((d) => {
    d.money -= car.price;
    d.stats.spent += car.price;
    d.stats.carsBought += 1;
    d.cars[id] = { mods: emptyMods(), color: car.color };
    d.selected = id;
    checkAchievements(d);
  });
  sound.buy();
  return "ok";
}

export function sellCar(id: string) {
  const s = getSave();
  const car = carById(id);
  if (!s.cars[id] || Object.keys(s.cars).length <= 1 || car.price === 0) return false;
  const value = Math.round(car.price * 0.5);
  update((d) => {
    delete d.cars[id];
    addMoney(d, 0);
    d.money += value;
    if (d.selected === id) d.selected = Object.keys(d.cars)[0];
  });
  return true;
}

export function selectCar(id: string) {
  if (!getSave().cars[id]) return;
  update((d) => { d.selected = id; });
}

export function setCarColor(id: string, color: string) {
  update((d) => { if (d.cars[id]) d.cars[id].color = color; });
}

export function buyMod(carId: string, key: ModKey): "ok" | "money" | "max" {
  const s = getSave();
  const owned = s.cars[carId];
  if (!owned) return "max";
  const lv = owned.mods[key];
  if (lv >= MAX_MOD) return "max";
  const price = modPrice(carById(carId), key, lv);
  if (s.money < price) return "money";
  update((d) => {
    d.money -= price;
    d.stats.spent += price;
    d.stats.modsBought += 1;
    d.cars[carId].mods[key] = lv + 1;
    checkAchievements(d);
  });
  sound.buy();
  return "ok";
}

export function claimDaily() {
  const s = getSave();
  const st = dailyStatus(s);
  if (!st.claimable) return 0;
  const amount = dailyAmount(st.day, s.level);
  update((d) => {
    d.daily.last = todayStr();
    d.daily.streak = st.streak + 1;
    d.stats.loginDays += 1;
    d.stats.bestStreak = Math.max(d.stats.bestStreak, d.daily.streak);
    addMoney(d, amount);
    checkAchievements(d);
  });
  sound.levelUp();
  return amount;
}

export interface RaceRewards {
  pos: number; base: number; cash: number; drift: number; clean: number; fastest: number; total: number; xp: number; levelUps: number[]; ach: string[];
  newBestLap: boolean; newBestRace: boolean;
}

export function applyRaceResult(res: RaceResult, cfg: RaceConfig): RaceRewards {
  const track: TrackDef = trackById(cfg.trackId);
  const level = getSave().level;
  const pos = res.pos;
  const base = raceReward(track, cfg.laps, pos, cfg.level);
  const drift = res.driftTime >= 3 ? Math.min(Math.round(1500 * (1 + level * 0.02)), Math.round(res.driftTime * 12 * (1 + level * 0.02))) : 0;
  const clean = res.crashes === 0 ? Math.round(base * 0.1) : 0;
  const myBest = res.bestLap;
  const best = Math.min(...res.standings.map((s) => (s.bestLap > 0 ? s.bestLap : Infinity)));
  const fastest = myBest > 0 && myBest <= best ? Math.round(base * 0.1) : 0;
  const total = base + res.cash + drift + clean + fastest;
  const xp = raceXp(track, cfg.laps, pos, cfg.level) + res.pickups * 4 + res.overtakes * 8;
  let levelUps: number[] = [];
  let ach: string[] = [];
  let newBestLap = false, newBestRace = false;
  update((d) => {
    d.stats.races += 1;
    if (pos === 0) { d.stats.wins += 1; d.trackWins[track.id] = (d.trackWins[track.id] || 0) + 1; }
    if (pos <= 2) d.stats.podiums += 1;
    d.stats.laps += cfg.laps;
    d.stats.distance += res.distance;
    d.stats.playTime += res.time;
    d.stats.topSpeed = Math.max(d.stats.topSpeed, res.topSpeed);
    d.stats.pickups += res.pickups;
    d.stats.overtakes += res.overtakes;
    d.stats.driftTime += res.driftTime;
    d.stats.crashes += res.crashes;
    d.stats.nitroTime += res.nitroTime;
    const rec = d.records[track.id] || { bestLap: 0, bestRace: 0, bestLapCar: "" };
    if (myBest > 0 && (rec.bestLap === 0 || myBest < rec.bestLap)) { rec.bestLap = myBest; rec.bestLapCar = cfg.carId; newBestLap = true; }
    if (cfg.laps === 3 && res.time > 0 && (rec.bestRace === 0 || res.time < rec.bestRace)) { rec.bestRace = res.time; newBestRace = true; }
    d.records[track.id] = rec;
    addMoney(d, total);
    levelUps = gainXp(d, xp);
    d.history = [{ t: Date.now(), track: track.id, pos, money: total, car: cfg.carId, laps: cfg.laps }, ...d.history].slice(0, 15);
    d.lastTrack = cfg.trackId;
    d.lastLaps = cfg.laps;
    ach = checkAchievements(d);
  });
  if (levelUps.length) sound.levelUp();
  ach.forEach(() => void 0);
  return { pos, base, cash: res.cash, drift, clean, fastest, total, xp, levelUps, ach, newBestLap, newBestRace };
}

export function carLockText(car: CarDef) {
  return L(`Seviye ${car.minLevel} gerekli`, `Requires level ${car.minLevel}`);
}
export { toast };
