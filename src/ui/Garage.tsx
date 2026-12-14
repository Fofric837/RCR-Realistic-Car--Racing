import { useEffect, useState } from "react";
import { CARS, CAR_COLORS, MAX_MOD, MOD_INFO, MOD_KEYS, CarDef, carRating, effectiveStats, fmtMoney, modPrice, emptyMods, Mods } from "../game/data";
import { buyCar, buyMod, sellCar, selectCar, setCarColor } from "../game/progress";
import { pick, toast, useL, useSave } from "../game/store";
import { sound } from "../game/audio";
import { BackBtn, Bar, Btn, MoneyChip, Tabs } from "./common";

const TYPE_ICON: Record<string, string> = { hatch: "🚗", sedan: "🚘", coupe: "🏎️", muscle: "💪", suv: "🚙", spyder: "🌅", super: "⚡", hyper: "🚀", proto: "🏁" };

export default function Garage({ onBack, onPlay, onPreview }: { onBack: () => void; onPlay: () => void; onPreview: (id: string, color: string) => void }) {
  const l = useL();
  const s = useSave();
  const [viewId, setViewId] = useState(s.selected);
  const [tab, setTab] = useState<"info" | "mods" | "paint">("info");
  const car = CARS.find((c) => c.id === viewId) || CARS[0];
  const owned = s.cars[car.id];
  const mods: Mods = owned ? owned.mods : emptyMods();
  const color = owned ? owned.color : car.color;

  useEffect(() => { onPreview(car.id, color); }, [car.id, color, onPreview]);

  const cardState = (c: CarDef) => {
    const o = s.cars[c.id];
    if (o) return s.selected === c.id ? "selected" : "owned";
    return s.level < c.minLevel ? "locked" : "buy";
  };

  const rBase = carRating(car, emptyMods());
  const rNow = carRating(car, mods);
  const st = effectiveStats(car, mods);
  const canBuy = !owned && s.level >= car.minLevel && s.money >= car.price;

  const onCard = (c: CarDef) => {
    setViewId(c.id);
    if (s.cars[c.id]) selectCar(c.id);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      <div className="pointer-events-auto absolute left-3 top-3 flex items-center gap-3 sm:left-5 sm:top-5">
        <BackBtn onClick={onBack} label={l("Menü", "Menu")} />
        <div className="hidden font-display text-2xl font-black tracking-widest text-white sm:block">{l("GARAJ", "GARAGE")}</div>
      </div>
      <div className="pointer-events-auto absolute right-3 top-3 sm:right-5 sm:top-5"><MoneyChip /></div>

      {/* Araç listesi */}
      <div className="glass pointer-events-auto anim-right absolute bottom-20 left-3 top-20 flex w-[42vw] flex-col overflow-hidden rounded-2xl sm:bottom-5 sm:left-5 sm:w-72">
        <div className="border-b border-white/10 px-4 py-2.5 text-sm font-bold uppercase tracking-widest text-slate-400">{l("Araçlar", "Cars")} · {Object.keys(s.cars).length}/{CARS.length}</div>
        <div className="flex-1 space-y-2 overflow-y-auto p-2">
          {CARS.map((c) => {
            const state = cardState(c);
            const r = carRating(c, s.cars[c.id]?.mods || emptyMods());
            return (
              <button key={c.id} onClick={() => onCard(c)} className={`relative w-full rounded-xl p-2.5 text-left transition ${viewId === c.id ? "bg-cyan-500/20 ring-2 ring-cyan-400" : "bg-white/5 hover:bg-white/10"} ${state === "locked" ? "opacity-70" : ""}`}>
                <div className="flex items-center gap-2.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-2xl" style={{ background: `linear-gradient(135deg, ${s.cars[c.id]?.color || c.color}66, #0008)` }}>{TYPE_ICON[c.type]}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-base font-bold leading-tight text-white">{c.name}</div>
                    <div className="text-xs font-semibold text-slate-400">PI {r.pi}</div>
                  </div>
                  <div className="text-right text-sm font-bold">
                    {state === "selected" && <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-xs text-emerald-300">✓ {l("SEÇİLİ", "ACTIVE")}</span>}
                    {state === "owned" && <span className="text-xs text-cyan-300">{l("SAHİP", "OWNED")}</span>}
                    {state === "buy" && <span className="text-amber-300">{fmtMoney(c.price)}</span>}
                    {state === "locked" && <span className="text-xs text-rose-300">🔒 Lv {c.minLevel}</span>}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sağ panel */}
      <div className="glass pointer-events-auto anim-left absolute bottom-20 right-3 top-20 flex w-[52vw] flex-col overflow-hidden rounded-2xl sm:bottom-24 sm:right-5 sm:w-[24rem]">
        <div className="border-b border-white/10 px-4 py-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-display text-xl font-black tracking-wide text-white">{car.name}</div>
            <div className="rounded-md bg-cyan-500/20 px-2 py-0.5 font-display text-sm font-black text-cyan-300">PI {rNow.pi}</div>
          </div>
          <div className="mt-0.5 text-sm leading-snug text-slate-400">{pick(car.desc)}</div>
        </div>
        <Tabs tabs={[{ id: "info", label: l("Bilgi", "Info"), icon: "📊" }, { id: "mods", label: l("Modifiye", "Tuning"), icon: "🔧" }, { id: "paint", label: l("Boya", "Paint"), icon: "🎨" }]} value={tab} onChange={setTab} />
        <div className="flex-1 overflow-y-auto p-4">
          {tab === "info" && (
            <div className="space-y-3.5 anim-fade">
              <Stat label={l("Maks. Hız", "Top Speed")} base={rBase.speed} now={rNow.speed} text={`${Math.round(st.topSpeed)} km/h`} color="#22d3ee" />
              <Stat label={l("İvmelenme", "Acceleration")} base={rBase.accel} now={rNow.accel} text={`${st.accel.toFixed(1)} m/s²`} color="#f59e0b" />
              <Stat label={l("Yol Tutuş", "Grip")} base={rBase.grip} now={rNow.grip} text={st.grip.toFixed(2)} color="#34d399" />
              <Stat label={l("Fren", "Braking")} base={rBase.brake} now={rNow.brake} text={`${st.brake.toFixed(1)} m/s²`} color="#f87171" />
              <Stat label={l("Manevra", "Handling")} base={rBase.hand} now={rNow.hand} text={st.handling.toFixed(2)} color="#a78bfa" />
              <div className="grid grid-cols-2 gap-2 pt-1 text-sm">
                <Info k={l("Ağırlık", "Weight")} v={`${Math.round(st.mass)} kg`} />
                <Info k={l("Motor", "Engine")} v={`${car.cyl} ${l("silindir", "cyl")}`} />
                <Info k={l("Tür", "Type")} v={car.type.toUpperCase()} />
                <Info k={l("Zemin", "Off-road")} v={`${Math.round(car.offroad * 100)}%`} />
              </div>
              {!owned && (
                <div className="space-y-2 pt-2">
                  {s.level < car.minLevel && <div className="rounded-lg bg-rose-500/15 px-3 py-2 text-center font-bold text-rose-300">🔒 {l(`Seviye ${car.minLevel} gerekli`, `Requires level ${car.minLevel}`)}</div>}
                  {s.level >= car.minLevel && s.money < car.price && <div className="rounded-lg bg-amber-500/15 px-3 py-2 text-center font-bold text-amber-300">{l("Yetersiz bakiye: ", "Insufficient funds: ")}{fmtMoney(car.price - s.money)} {l("eksik", "short")}</div>}
                  <Btn variant="gold" size="lg" className="w-full" disabled={!canBuy} onClick={() => { if (buyCar(car.id) === "ok") toast(l(`${car.name} satın alındı!`, `${car.name} purchased!`), "🎉"); }}>
                    {l("Satın Al", "Buy")} · {fmtMoney(car.price)}
                  </Btn>
                </div>
              )}
              {owned && car.price > 0 && Object.keys(s.cars).length > 1 && (
                <Btn variant="danger" size="sm" className="w-full" onClick={() => { if (confirm(l(`${car.name} aracını ${fmtMoney(car.price * 0.5)} karşılığında satmak istiyor musun?`, `Sell ${car.name} for ${fmtMoney(car.price * 0.5)}?`))) { sellCar(car.id); setViewId(Object.keys(s.cars).find((k) => k !== car.id) || "kestrel"); } }}>
                  {l("Aracı Sat", "Sell Car")} · {fmtMoney(car.price * 0.5)}
                </Btn>
              )}
            </div>
          )}
          {tab === "mods" && (
            <div className="space-y-2.5 anim-fade">
              {!owned && <div className="rounded-lg bg-white/5 p-3 text-center text-slate-300">🔧 {l("Modifiye için önce aracı satın al.", "Buy the car first to tune it.")}</div>}
              {MOD_KEYS.map((k) => {
                const lv = mods[k];
                const price = modPrice(car, k, lv);
                const info = MOD_INFO[k];
                const max = lv >= MAX_MOD;
                return (
                  <div key={k} className="rounded-xl bg-white/5 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2"><span className="text-xl">{info.icon}</span><span className="text-lg font-bold">{pick(info.name)}</span></div>
                      <div className="flex gap-1">{Array.from({ length: MAX_MOD }).map((_, i) => <span key={i} className={`h-2.5 w-5 rounded-sm ${i < lv ? "bg-cyan-400 shadow-[0_0_8px_#22d3ee]" : "bg-white/15"}`} />)}</div>
                    </div>
                    <div className="mt-0.5 text-sm text-slate-400">{pick(info.desc)}</div>
                    <Btn variant={max ? "ghost" : "primary"} size="sm" className="mt-2 w-full" disabled={!owned || max || s.money < price} onClick={() => { const r = buyMod(car.id, k); if (r === "ok") toast(`${pick(info.name)} → Lv ${lv + 1}`, info.icon); else if (r === "money") sound.error(); }}>
                      {max ? "MAX" : `${l("Yükselt", "Upgrade")} · ${fmtMoney(price)}`}
                    </Btn>
                  </div>
                );
              })}
            </div>
          )}
          {tab === "paint" && (
            <div className="space-y-4 anim-fade">
              {!owned && <div className="rounded-lg bg-white/5 p-3 text-center text-slate-300">🎨 {l("Boya için önce aracı satın al.", "Buy the car first to repaint it.")}</div>}
              <div className="grid grid-cols-4 gap-2.5">
                {CAR_COLORS.map((c) => (
                  <button key={c} disabled={!owned} onClick={() => { sound.click(); setCarColor(car.id, c); }} className={`aspect-square rounded-xl border-2 transition hover:scale-105 disabled:opacity-40 ${color.toLowerCase() === c.toLowerCase() ? "scale-105 border-white shadow-[0_0_14px_rgba(255,255,255,0.6)]" : "border-white/15"}`} style={{ background: c }} />
                ))}
              </div>
              <label className="flex items-center justify-between rounded-xl bg-white/5 p-3">
                <span className="font-bold">{l("Özel renk", "Custom colour")}</span>
                <input type="color" disabled={!owned} value={color} onChange={(e) => setCarColor(car.id, e.target.value)} className="h-10 w-16 cursor-pointer rounded bg-transparent" />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* OYNA */}
      <div className="pointer-events-auto absolute bottom-4 right-3 sm:bottom-5 sm:right-5">
        <Btn variant="gold" size="xl" disabled={!s.cars[s.selected]} className="skew-btn shine !rounded-none" onClick={onPlay}>▶ {l("OYNA", "PLAY")}</Btn>
      </div>
    </div>
  );
}

function Stat({ label, base, now, text, color }: { label: string; base: number; now: number; text: string; color: string }) {
  const bonus = Math.max(0, now - base);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-bold uppercase tracking-wider text-slate-400"><span>{label}</span><span className="text-slate-100">{text}</span></div>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-white/10">
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: base * 100 + "%", background: color, boxShadow: `0 0 10px ${color}88` }} />
        <div className="absolute inset-y-0 rounded-full bg-white/90" style={{ left: base * 100 + "%", width: bonus * 100 + "%" }} />
      </div>
    </div>
  );
}
function Info({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-lg bg-white/5 px-3 py-2"><div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{k}</div><div className="font-bold text-slate-100">{v}</div></div>
  );
}
// Bar import kullanılmıyor ise tree-shake edilir
void Bar;
