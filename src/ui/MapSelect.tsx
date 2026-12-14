import { useMemo, useState } from "react";
import { LAP_OPTIONS, POS_MULT, TRACKS, TrackDef, aiSkill, carById, difficultyOf, fmtMoney, fmtTime, raceReward, raceXp } from "../game/data";
import { buildTrackData } from "../game/track";
import { pick, update, useL, useSave } from "../game/store";
import { BackBtn, Btn, MoneyChip } from "./common";

const cache = new Map<string, { d: string; length: number }>();
function trackShape(def: TrackDef) {
  const c = cache.get(def.id);
  if (c) return c;
  const td = buildTrackData(def);
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < td.N; i++) { minX = Math.min(minX, td.x[i]); maxX = Math.max(maxX, td.x[i]); minZ = Math.min(minZ, td.z[i]); maxZ = Math.max(maxZ, td.z[i]); }
  const sc = 160 / Math.max(maxX - minX, maxZ - minZ);
  const ox = (200 - (maxX - minX) * sc) / 2, oz = (140 - (maxZ - minZ) * sc) / 2 + 0;
  let d = "";
  for (let i = 0; i < td.N; i += 3) d += `${i === 0 ? "M" : "L"}${((td.x[i] - minX) * sc + ox).toFixed(1)},${((td.z[i] - minZ) * sc + oz).toFixed(1)} `;
  d += "Z";
  const r = { d, length: td.length };
  cache.set(def.id, r);
  return r;
}

const THEME_GRAD: Record<string, string> = {
  city: "from-orange-500/30 via-rose-500/20 to-indigo-600/30",
  alpine: "from-sky-400/30 via-blue-500/20 to-indigo-800/40",
  desert: "from-amber-400/35 via-orange-500/20 to-yellow-700/30",
};
const THEME_ICON: Record<string, string> = { city: "🌇", alpine: "🏔️", desert: "🏜️" };

export default function MapSelect({ onBack, onStart }: { onBack: () => void; onStart: (trackId: string, laps: number) => void }) {
  const l = useL();
  const s = useSave();
  const [trackId, setTrackId] = useState(s.lastTrack);
  const [laps, setLaps] = useState(s.lastLaps);
  const track = TRACKS.find((t) => t.id === trackId) || TRACKS[0];
  const shape = useMemo(() => trackShape(track), [track]);
  const diff = difficultyOf(s.level);
  const skill = aiSkill(s.level);
  const rec = s.records[track.id];
  const car = carById(s.selected);

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      <div className="pointer-events-auto absolute left-3 top-3 flex items-center gap-3 sm:left-5 sm:top-5">
        <BackBtn onClick={onBack} label={l("Garaj", "Garage")} />
        <div className="hidden font-display text-2xl font-black tracking-widest text-white sm:block">{l("PİST SEÇİMİ", "SELECT TRACK")}</div>
      </div>
      <div className="pointer-events-auto absolute right-3 top-3 sm:right-5 sm:top-5"><MoneyChip /></div>

      {/* Pist kartları */}
      <div className="pointer-events-auto absolute bottom-24 left-3 top-20 flex w-[min(94vw,23rem)] flex-col gap-3 overflow-y-auto sm:bottom-5 sm:left-5">
        {TRACKS.map((t, idx) => {
          const sh = trackShape(t);
          const sel = t.id === trackId;
          const r = s.records[t.id];
          return (
            <button key={t.id} onClick={() => setTrackId(t.id)} style={{ animationDelay: idx * 80 + "ms" }} className={`glass anim-right relative overflow-hidden rounded-2xl p-3 text-left transition ${sel ? "ring-2 ring-cyan-400 shadow-[0_0_30px_rgba(34,211,238,0.3)]" : "hover:border-white/30"}`}>
              <div className={`absolute inset-0 bg-gradient-to-br ${THEME_GRAD[t.theme]}`} />
              <div className="relative flex gap-3">
                <svg viewBox="0 0 200 140" className="h-24 w-32 shrink-0 rounded-lg bg-black/40">
                  <path d={sh.d} fill="none" stroke="rgba(0,0,0,0.7)" strokeWidth="9" strokeLinejoin="round" />
                  <path d={sh.d} fill="none" stroke={sel ? "#22d3ee" : "#e5e7eb"} strokeWidth="5" strokeLinejoin="round" />
                </svg>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-lg font-black leading-tight text-white">{THEME_ICON[t.theme]} <span className="truncate">{pick(t.name)}</span></div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-300">{(sh.length / 1000).toFixed(2)} km · {"★".repeat(t.stars)}<span className="text-white/25">{"★".repeat(3 - t.stars)}</span></div>
                  <div className="mt-1 text-xs font-bold uppercase tracking-wider text-slate-400">{r?.bestLap ? `${l("Rekor", "Best")}: ${fmtTime(r.bestLap)}` : l("Henüz rekor yok", "No record yet")}</div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">{l("Ödül", "Reward")} ~{fmtMoney(raceReward(t, laps, 0, s.level))}</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Detay paneli */}
      <div className="glass pointer-events-auto anim-left absolute bottom-24 right-3 top-20 hidden w-[24rem] flex-col overflow-y-auto rounded-2xl p-4 sm:bottom-24 sm:right-5 sm:flex">
        <div className="font-display text-xl font-black text-white">{THEME_ICON[track.theme]} {pick(track.name)}</div>
        <p className="mt-1 text-sm leading-snug text-slate-300">{pick(track.desc)}</p>
        <div className="mt-4">
          <div className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-400">{l("Tur Sayısı", "Laps")}</div>
          <div className="flex flex-wrap gap-2">
            {LAP_OPTIONS.map((n) => (
              <button key={n} onClick={() => setLaps(n)} className={`h-11 w-11 rounded-lg font-display text-lg font-black transition ${laps === n ? "bg-cyan-500 text-slate-950 shadow-[0_0_14px_rgba(34,211,238,0.6)]" : "bg-white/10 text-white hover:bg-white/20"}`}>{n}</button>
            ))}
          </div>
          <div className="mt-1 text-xs text-slate-400">{l("Toplam mesafe", "Total distance")}: {((shape.length * laps) / 1000).toFixed(1)} km</div>
        </div>
        <div className="mt-4 rounded-xl bg-white/5 p-3">
          <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-widest text-slate-400">{l("Rakip Zorluğu", "Opponent Level")}</span><span className="font-black" style={{ color: diff.color }}>{pick(diff.name)}</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: skill * 100 + "%", background: diff.color }} /></div>
          <div className="mt-1 text-xs text-slate-400">{l(`4 rakip · seviye ${s.level} · güç %${Math.round(skill * 100)}`, `4 rivals · level ${s.level} · skill ${Math.round(skill * 100)}%`)}</div>
        </div>
        <div className="mt-3 rounded-xl bg-white/5 p-3">
          <div className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-400">{l("Tahmini Ödüller", "Estimated Rewards")}</div>
          <div className="space-y-1">
            {POS_MULT.map((_, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span className="font-bold text-slate-300">{i + 1}.</span>
                <span className="font-bold text-amber-300">{fmtMoney(raceReward(track, laps, i, s.level))}</span>
                <span className="text-cyan-300">+{raceXp(track, laps, i, s.level)} XP</span>
              </div>
            ))}
          </div>
          <div className="mt-2 text-xs text-slate-500">{l("+ bonus toplama, drift, temiz yarış ve en hızlı tur bonusları", "+ pickups, drift, clean race and fastest lap bonuses")}</div>
        </div>
        {rec && <div className="mt-3 text-sm text-slate-300">🏆 {l("Rekor tur", "Best lap")}: <b className="text-white">{fmtTime(rec.bestLap)}</b> · {l("Galibiyet", "Wins")}: <b className="text-white">{s.trackWins[track.id] || 0}</b></div>}
      </div>

      <div className="pointer-events-auto absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 sm:hidden">
        <div className="glass flex gap-1 rounded-xl p-1.5">
          {LAP_OPTIONS.map((n) => <button key={n} onClick={() => setLaps(n)} className={`h-9 w-9 rounded-md font-display text-sm font-black ${laps === n ? "bg-cyan-500 text-slate-950" : "text-white"}`}>{n}</button>)}
        </div>
      </div>

      <div className="pointer-events-auto absolute bottom-4 right-3 flex items-center gap-4 sm:bottom-5 sm:right-5">
        <div className="glass hidden rounded-xl px-4 py-2 text-right sm:block">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{l("Araç", "Car")}</div>
          <div className="font-bold text-white">{car.name}</div>
        </div>
        <Btn variant="gold" size="xl" className="skew-btn shine !rounded-none" onClick={() => { update((d) => { d.lastTrack = track.id; d.lastLaps = laps; }); onStart(track.id, laps); }}>🏁 {l("YARIŞA BAŞLA", "START RACE")}</Btn>
      </div>
    </div>
  );
}
