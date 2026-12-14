import { carById, fmtMoney, rankTitle, xpNeed, MAX_LEVEL, difficultyOf, CARS } from "../game/data";
import { dailyStatus, pick, useL, useSave } from "../game/store";
import { Bar, Btn, MoneyChip } from "./common";

export function ProfileCard({ onClick }: { onClick: () => void }) {
  const s = useSave();
  const need = xpNeed(s.level);
  return (
    <button onClick={onClick} className="glass anim-right group flex w-72 items-center gap-3 rounded-2xl p-3 text-left transition hover:border-cyan-400/60 hover:shadow-[0_0_30px_rgba(34,211,238,0.25)] sm:w-80">
      <div className="relative">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/40 to-blue-700/40 text-4xl ring-2 ring-cyan-400/60">{s.profile.avatar}</div>
        <div className="absolute -bottom-2 -right-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-1.5 py-0.5 font-display text-xs font-black text-slate-900 shadow">{s.level}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-xl font-bold leading-tight text-white">{s.profile.name || "—"}</div>
        <div className="text-xs font-bold uppercase tracking-widest text-cyan-300">{pick(rankTitle(s.level))}</div>
        <div className="mt-1.5">
          <Bar value={s.level >= MAX_LEVEL ? 1 : s.xp} max={s.level >= MAX_LEVEL ? 1 : need} h={6} color="#fbbf24" />
          <div className="mt-0.5 text-right text-[11px] font-semibold text-slate-400">{s.level >= MAX_LEVEL ? "MAX" : `${s.xp} / ${need} XP`}</div>
        </div>
      </div>
    </button>
  );
}

export default function Menu({ onRace, onProfile, onSettings, onDaily }: { onRace: () => void; onProfile: () => void; onSettings: () => void; onDaily: () => void }) {
  const l = useL();
  const s = useSave();
  const daily = dailyStatus(s);
  const car = carById(s.selected);
  const diff = difficultyOf(s.level);
  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      <div className="pointer-events-auto absolute left-3 top-3 sm:left-5 sm:top-5"><ProfileCard onClick={onProfile} /></div>
      <div className="pointer-events-auto absolute right-3 top-3 flex items-center gap-2 anim-left sm:right-5 sm:top-5">
        <MoneyChip />
        <button onClick={() => { onDaily(); }} className={`glass relative flex h-12 w-12 items-center justify-center rounded-xl text-2xl transition hover:border-amber-400/70 ${daily.claimable ? "anim-glow border-amber-400/70" : ""}`} title={l("Günlük ödül", "Daily reward")}>
          🎁
          {daily.claimable && <span className="absolute -right-1 -top-1 h-3.5 w-3.5 animate-ping rounded-full bg-amber-400" />}
          {daily.claimable && <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-amber-400" />}
        </button>
        <button onClick={onSettings} className="glass flex h-12 w-12 items-center justify-center rounded-xl text-2xl transition hover:border-cyan-400/70" title={l("Ayarlar", "Settings")}>⚙️</button>
      </div>

      <div className="pointer-events-auto absolute bottom-6 left-3 top-28 flex w-[min(92vw,380px)] flex-col justify-center gap-3 sm:left-8 sm:top-24">
        <div className="anim-right mb-4">
          <div className="font-display text-5xl font-black leading-none tracking-widest text-white drop-shadow-[0_0_24px_rgba(34,211,238,0.65)] sm:text-6xl">APEX<br /><span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent">RUSH</span></div>
          <div className="mt-2 text-sm font-bold uppercase tracking-[0.35em] text-slate-400">{l("3D Yarış Deneyimi", "3D Racing Experience")}</div>
        </div>
        <Btn variant="primary" size="xl" className="skew-btn anim-right w-full !rounded-none text-left" onClick={onRace}>🏁 {l("Yarışa Başla", "Start Race")}</Btn>
        <Btn variant="ghost" size="lg" className="anim-right w-full text-left" onClick={onProfile}>👤 {l("Profil", "Profile")}</Btn>
        <Btn variant={daily.claimable ? "gold" : "ghost"} size="lg" className="anim-right w-full text-left" onClick={onDaily}>🎁 {l("Günlük Ödül", "Daily Reward")}</Btn>
        <Btn variant="ghost" size="lg" className="anim-right w-full text-left" onClick={onSettings}>⚙️ {l("Ayarlar", "Settings")}</Btn>

        <div className="glass anim-up mt-3 rounded-xl p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-slate-400">{l("Aktif Araç", "Active Car")}</span>
            <span className="font-bold text-white">{car.name}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-slate-400">{l("Rakip Zorluğu", "Opponent Difficulty")}</span>
            <span className="font-bold" style={{ color: diff.color }}>{pick(diff.name)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-slate-400">{l("Garaj", "Garage")}</span>
            <span className="font-bold text-white">{Object.keys(s.cars).length}/{CARS.length}</span>
          </div>
        </div>
      </div>
      <div className="absolute bottom-3 right-5 hidden text-xs font-semibold uppercase tracking-widest text-slate-500 sm:block">{l("Aracı döndürmek için sürükle", "Drag to rotate the car")} · {fmtMoney(s.stats.earned)} {l("toplam kazanç", "lifetime earnings")}</div>
    </div>
  );
}
