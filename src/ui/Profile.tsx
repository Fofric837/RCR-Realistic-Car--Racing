import { useState } from "react";
import { ACHIEVEMENTS, AVATARS, COUNTRIES, MAX_LEVEL, TRACKS, carById, fmtMoney, fmtTime, rankTitle, trackById, xpNeed } from "../game/data";
import { pick, update, useL, useSave } from "../game/store";
import { Bar, Modal, Tabs } from "./common";

type Tab = "overview" | "ach" | "records" | "edit";

const fmtDur = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m ${Math.floor(sec % 60)}s`;
};

export default function Profile({ onClose }: { onClose: () => void }) {
  const l = useL();
  const s = useSave();
  const [tab, setTab] = useState<Tab>("overview");
  const st = s.stats;
  const need = xpNeed(s.level);
  const country = COUNTRIES[s.profile.country] || COUNTRIES[0];
  const lang = s.settings.lang;
  const winRate = st.races ? Math.round((st.wins / st.races) * 100) : 0;
  const achDone = Object.keys(s.achievements).length;

  const stats: { icon: string; k: string; v: string }[] = [
    { icon: "🏁", k: l("Yarış", "Races"), v: String(st.races) },
    { icon: "🥇", k: l("Galibiyet", "Wins"), v: String(st.wins) },
    { icon: "📈", k: l("Kazanma oranı", "Win rate"), v: `%${winRate}` },
    { icon: "🏆", k: l("Kürsü", "Podiums"), v: String(st.podiums) },
    { icon: "🔁", k: l("Toplam tur", "Total laps"), v: String(st.laps) },
    { icon: "🛣️", k: l("Toplam mesafe", "Distance"), v: `${(st.distance / 1000).toFixed(1)} km` },
    { icon: "⏱️", k: l("Oynama süresi", "Race time"), v: fmtDur(st.playTime) },
    { icon: "🚀", k: l("En yüksek hız", "Top speed"), v: `${Math.round(st.topSpeed)} km/h` },
    { icon: "💰", k: l("Toplam kazanç", "Total earned"), v: fmtMoney(st.earned) },
    { icon: "🛒", k: l("Toplam harcama", "Total spent"), v: fmtMoney(st.spent) },
    { icon: "🪙", k: l("Toplanan bonus", "Bonuses"), v: String(st.pickups) },
    { icon: "⚔️", k: l("Geçilen rakip", "Overtakes"), v: String(st.overtakes) },
    { icon: "🌀", k: l("Drift süresi", "Drift time"), v: fmtDur(st.driftTime) },
    { icon: "💥", k: l("Çarpma", "Crashes"), v: String(st.crashes) },
    { icon: "🔥", k: l("Nitro süresi", "Nitro time"), v: fmtDur(st.nitroTime) },
    { icon: "🚗", k: l("Garajdaki araç", "Cars owned"), v: `${Object.keys(s.cars).length}` },
    { icon: "🔧", k: l("Modifiye", "Upgrades"), v: String(st.modsBought) },
    { icon: "📅", k: l("Giriş serisi", "Login streak"), v: `${s.daily.streak} ${l("gün", "days")}` },
  ];

  return (
    <Modal title={l("PROFİL", "PROFILE")} icon="👤" onClose={onClose} wide>
      <div className="relative overflow-hidden border-b border-white/10 bg-gradient-to-r from-cyan-600/25 via-blue-700/20 to-fuchsia-700/25 p-5">
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative">
            <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-cyan-500/40 to-blue-700/50 text-6xl ring-4 ring-cyan-400/50">{s.profile.avatar}</div>
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-0.5 font-display text-sm font-black text-slate-900">LV {s.level}</div>
          </div>
          <div className="min-w-[200px] flex-1">
            <div className="flex flex-wrap items-baseline gap-3">
              <div className="text-3xl font-black text-white">{s.profile.name}</div>
              <div className="text-xl">{country.flag}</div>
              <div className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-bold tracking-widest text-slate-300">ID #{s.profile.id}</div>
            </div>
            <div className="text-sm font-bold uppercase tracking-[0.25em] text-cyan-300">{pick(rankTitle(s.level))}</div>
            {s.profile.bio && <div className="mt-1 italic text-slate-300">“{s.profile.bio}”</div>}
            <div className="mt-3 max-w-md">
              <Bar value={s.level >= MAX_LEVEL ? 1 : s.xp} max={s.level >= MAX_LEVEL ? 1 : need} color="#fbbf24" h={10} label={l("Seviye ilerlemesi", "Level progress")} right={s.level >= MAX_LEVEL ? "MAX" : `${s.xp} / ${need} XP`} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-black/30 px-4 py-2"><div className="font-display text-2xl font-black text-amber-300">{st.wins}</div><div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{l("Zafer", "Wins")}</div></div>
            <div className="rounded-xl bg-black/30 px-4 py-2"><div className="font-display text-2xl font-black text-cyan-300">{st.races}</div><div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{l("Yarış", "Races")}</div></div>
            <div className="rounded-xl bg-black/30 px-4 py-2"><div className="font-display text-2xl font-black text-emerald-300">{achDone}</div><div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{l("Başarım", "Awards")}</div></div>
          </div>
        </div>
      </div>
      <Tabs
        tabs={[
          { id: "overview", label: l("İstatistikler", "Statistics"), icon: "📊" },
          { id: "ach", label: `${l("Başarımlar", "Achievements")} ${achDone}/${ACHIEVEMENTS.length}`, icon: "🏅" },
          { id: "records", label: l("Rekorlar", "Records"), icon: "⏱️" },
          { id: "edit", label: l("Düzenle", "Edit"), icon: "✏️" },
        ]}
        value={tab}
        onChange={setTab}
      />
      <div className="p-4 sm:p-5">
        {tab === "overview" && (
          <div className="space-y-5 anim-fade">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {stats.map((x) => (
                <div key={x.k} className="rounded-xl bg-white/5 p-3">
                  <div className="text-xl">{x.icon}</div>
                  <div className="font-display text-lg font-black leading-tight text-white">{x.v}</div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{x.k}</div>
                </div>
              ))}
            </div>
            <div>
              <div className="mb-2 text-sm font-bold uppercase tracking-widest text-slate-400">{l("Son Yarışlar", "Recent Races")}</div>
              {s.history.length === 0 && <div className="rounded-xl bg-white/5 p-4 text-slate-400">{l("Henüz yarış yok. Pistlere çık!", "No races yet. Hit the track!")}</div>}
              <div className="space-y-1.5">
                {s.history.slice(0, 8).map((h, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-md font-display text-sm font-black ${h.pos === 0 ? "bg-amber-400 text-slate-900" : h.pos === 1 ? "bg-slate-300 text-slate-900" : h.pos === 2 ? "bg-orange-400 text-slate-900" : "bg-white/10 text-white"}`}>{h.pos + 1}</div>
                    <div className="min-w-0 flex-1"><div className="truncate font-bold">{pick(trackById(h.track).name)}</div><div className="text-xs text-slate-400">{carById(h.car).name} · {h.laps} {l("tur", "laps")} · {new Date(h.t).toLocaleDateString(lang === "tr" ? "tr-TR" : "en-US")}</div></div>
                    <div className="font-bold text-amber-300">+{fmtMoney(h.money)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {tab === "ach" && (
          <div className="grid gap-2.5 anim-fade sm:grid-cols-2">
            {ACHIEVEMENTS.map((a) => {
              const done = !!s.achievements[a.id];
              const [cur, goal] = a.progress ? a.progress({ stats: st, level: s.level, cars: Object.keys(s.cars).length, trackWins: s.trackWins }) : [0, 1];
              return (
                <div key={a.id} className={`flex items-center gap-3 rounded-xl p-3 ${done ? "bg-gradient-to-r from-amber-500/20 to-amber-500/5 ring-1 ring-amber-400/40" : "bg-white/5"}`}>
                  <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl ${done ? "bg-amber-400/25" : "bg-white/10 grayscale"}`}>{a.icon}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2"><div className="truncate font-bold text-white">{pick(a.name)}</div><div className="shrink-0 text-sm font-bold text-amber-300">{fmtMoney(a.reward)}</div></div>
                    <div className="text-sm text-slate-400">{pick(a.desc)}</div>
                    {!done && <div className="mt-1"><Bar value={Math.min(cur, goal)} max={goal} h={5} color="#22d3ee" right={`${Math.floor(Math.min(cur, goal))}/${goal}`} /></div>}
                    {done && <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-emerald-300">✓ {l("Tamamlandı", "Completed")}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {tab === "records" && (
          <div className="space-y-2.5 anim-fade">
            {TRACKS.map((t) => {
              const r = s.records[t.id];
              return (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/5 p-4">
                  <div><div className="text-lg font-black text-white">{pick(t.name)}</div><div className="text-sm text-slate-400">{l("Galibiyet", "Wins")}: {s.trackWins[t.id] || 0}</div></div>
                  <div className="text-right">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{l("En iyi tur", "Best lap")}</div>
                    <div className="font-display text-xl font-black text-cyan-300">{r?.bestLap ? fmtTime(r.bestLap) : "--:--.---"}</div>
                    {r?.bestLapCar && <div className="text-xs text-slate-400">{carById(r.bestLapCar).name}</div>}
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{l("En iyi 3 tur yarışı", "Best 3-lap race")}</div>
                    <div className="font-display text-xl font-black text-amber-300">{r?.bestRace ? fmtTime(r.bestRace) : "--:--.---"}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {tab === "edit" && (
          <div className="max-w-xl space-y-4 anim-fade">
            <label className="block">
              <span className="mb-1 block text-sm font-bold uppercase tracking-wider text-slate-400">{l("Yarışçı adı", "Driver name")}</span>
              <input value={s.profile.name} maxLength={16} onChange={(e) => update((d) => { d.profile.name = e.target.value; })} className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-lg font-bold text-white outline-none focus:border-cyan-400" />
            </label>
            <div>
              <span className="mb-2 block text-sm font-bold uppercase tracking-wider text-slate-400">Avatar</span>
              <div className="grid grid-cols-6 gap-2">
                {AVATARS.map((a) => <button key={a} onClick={() => update((d) => { d.profile.avatar = a; })} className={`aspect-square rounded-xl text-3xl transition ${s.profile.avatar === a ? "bg-cyan-500/30 ring-2 ring-cyan-400" : "bg-white/8 hover:bg-white/15"}`}>{a}</button>)}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-bold uppercase tracking-wider text-slate-400">{l("Ülke", "Country")}</span>
                <select value={s.profile.country} onChange={(e) => update((d) => { d.profile.country = parseInt(e.target.value, 10); })} className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-3 font-semibold text-white outline-none">
                  {COUNTRIES.map((c, i) => <option key={c.en} value={i}>{c.flag} {lang === "tr" ? c.tr : c.en}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-bold uppercase tracking-wider text-slate-400">{l("Yaş", "Age")}</span>
                <input type="number" min={8} max={99} value={s.profile.age} onChange={(e) => update((d) => { d.profile.age = Math.max(8, Math.min(99, parseInt(e.target.value, 10) || 18)); })} className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 font-semibold text-white outline-none" />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-sm font-bold uppercase tracking-wider text-slate-400">{l("Slogan", "Motto")}</span>
              <input value={s.profile.bio} maxLength={60} onChange={(e) => update((d) => { d.profile.bio = e.target.value; })} className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-white outline-none focus:border-cyan-400" />
            </label>
            <div className="text-sm text-slate-500">{l("Hesap oluşturma", "Joined")}: {new Date(s.profile.createdAt).toLocaleDateString(lang === "tr" ? "tr-TR" : "en-US")}</div>
          </div>
        )}
      </div>
    </Modal>
  );
}
