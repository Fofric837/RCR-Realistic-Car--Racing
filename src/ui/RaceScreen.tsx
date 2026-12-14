import { useEffect, useRef, useState } from "react";
import { RaceEngine, HudData, RaceResult, touchState } from "../game/race";
import type { RaceConfig } from "../game/race";
import { applyRaceResult, RaceRewards } from "../game/progress";
import { carById, fmtMoney, fmtTime, trackById } from "../game/data";
import { pick, useL, useSave } from "../game/store";
import { sound } from "../game/audio";
import { Btn } from "./common";
import { keyLabel } from "./Settings";

const CAM_NAMES: [string, string][] = [["Takip", "Chase"], ["Yakın takip", "Close chase"], ["Kaput", "Hood"], ["İçeriden", "Cockpit"], ["Tampon", "Bumper"]];

export default function RaceScreen({ cfg, onMenu, onGarage, onRestart }: { cfg: RaceConfig; onMenu: () => void; onGarage: () => void; onRestart: () => void }) {
  const l = useL();
  const save = useSave();
  const st = save.settings;
  const host = useRef<HTMLDivElement>(null);
  const mini = useRef<HTMLCanvasElement>(null);
  const eng = useRef<RaceEngine | null>(null);
  const [hud, setHud] = useState<HudData | null>(null);
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ res: RaceResult; rw: RaceRewards } | null>(null);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  useEffect(() => {
    let cancelled = false;
    let e: RaceEngine | null = null;
    const t = setTimeout(() => {
      if (cancelled || !host.current) return;
      try {
        e = new RaceEngine(host.current, cfgRef.current, {
          onHud: setHud,
          onFinish: (res) => { const rw = applyRaceResult(res, cfgRef.current); setResult({ res, rw }); },
          onPause: setPaused,
        });
        e.setMinimap(mini.current);
        eng.current = e;
        setLoading(false);
      } catch (err) {
        console.error(err);
        setError(String(err));
        setLoading(false);
      }
    }, 80);
    sound.stopMusic();
    return () => { cancelled = true; clearTimeout(t); e?.dispose(); eng.current = null; };
  }, []);

  const hasHud = !!hud;
  useEffect(() => { if (hasHud && eng.current) eng.current.setMinimap(mini.current); }, [hasHud]);

  const touchOn = st.touch === "on" || (st.touch === "auto" && typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0));
  const gfx = st.gfx;
  const track = trackById(cfg.trackId);
  const car = carById(cfg.carId);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-black">
      <div ref={host} className="absolute inset-0" />
      {/* HUD */}
      {hud && !error && (
        <div className="pointer-events-none absolute inset-0 select-none">
          {gfx.speedFx && <div className="absolute inset-0" style={{ background: `radial-gradient(ellipse at center, transparent ${70 - Math.min(35, hud.speed * (st.units === "mph" ? 0.2 : 0.12))}%, rgba(0,0,0,${Math.min(0.6, hud.speed * 0.002)}) 100%)` }} />}
          {hud.nitroOn && <div className="absolute inset-0 anim-fade" style={{ background: "radial-gradient(ellipse at center, transparent 45%, rgba(40,140,255,0.38) 100%)" }} />}

          {/* Sıralama */}
          <div className="absolute left-3 top-3 w-60 sm:left-5 sm:top-5">
            <div className="glass flex items-end gap-3 rounded-2xl px-4 py-2">
              <div className="font-display text-6xl font-black leading-none text-white drop-shadow-[0_0_14px_rgba(34,211,238,0.6)]">{hud.pos}<span className="text-2xl text-slate-400">/{hud.total}</span></div>
              <div className="pb-1 text-right leading-tight">
                <div className="text-xs font-bold uppercase tracking-widest text-slate-400">{l("Tur", "Lap")}</div>
                <div className="font-display text-xl font-black text-cyan-300">{hud.lap}/{hud.laps}</div>
              </div>
            </div>
            <div className="glass mt-2 overflow-hidden rounded-xl">
              {hud.standings.map((r, i) => {
                const me = hud.standings.find((x) => x.isPlayer)!;
                const d = r.dist - me.dist;
                return (
                  <div key={r.name + i} className={`flex items-center gap-2 px-2.5 py-1 text-sm ${r.isPlayer ? "bg-cyan-500/25 font-bold text-white" : "text-slate-200"}`}>
                    <span className="w-4 text-center font-display text-xs font-black text-slate-400">{i + 1}</span>
                    <span className="h-3 w-1 rounded" style={{ background: r.color }} />
                    <span className="min-w-0 flex-1 truncate">{r.flag} {r.name}</span>
                    <span className="w-14 text-right text-xs tabular-nums text-slate-400">{r.isPlayer ? "" : `${d > 0 ? "+" : ""}${Math.round(d)}m`}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mini harita + süre */}
          <div className="absolute right-3 top-3 flex flex-col items-end gap-2 sm:right-5 sm:top-5">
            <div className={`glass rounded-2xl p-1.5 ${st.hudMinimap ? "" : "hidden"}`}>
              <canvas ref={mini} className="h-32 w-32 sm:h-44 sm:w-44" />
            </div>
            {st.hudLapTimes && (
              <div className="glass w-44 rounded-xl px-3 py-2 text-sm sm:w-52">
                <TimeRow k={l("Tur", "Lap")} v={fmtTime(hud.lapTime)} hi />
                <TimeRow k={l("Son", "Last")} v={hud.lastLap ? fmtTime(hud.lastLap) : "--:--.---"} />
                <TimeRow k={l("En iyi", "Best")} v={hud.bestLap ? fmtTime(hud.bestLap) : "--:--.---"} gold />
                <TimeRow k={l("Toplam", "Total")} v={fmtTime(hud.totalTime)} />
              </div>
            )}
            <div className="glass flex items-center gap-2 rounded-xl px-3 py-1.5 font-display text-sm font-black text-amber-300">💵 +{fmtMoney(hud.cash)}</div>
          </div>

          {/* Dikiz aynası çerçevesi */}
          {hud.cam >= 2 && gfx.mirrors && st.hudMirrorFrame && (
            <div className="absolute left-1/2 top-[10px] aspect-[3.2/1] -translate-x-1/2 rounded-md border-2 border-white/25 shadow-[0_4px_20px_rgba(0,0,0,0.6)]" style={{ width: "min(420px, 30vw)" }} />
          )}
          {gfx.showFps && <div className="absolute left-1/2 top-1 -translate-x-1/2 rounded bg-black/60 px-2 py-0.5 font-display text-xs font-black text-emerald-300" style={{ marginTop: hud.cam >= 2 ? 0 : 0 }}>{Math.round(hud.fps)} FPS</div>}

          {/* Geri sayım */}
          {hud.countdown > 0 && (
            <div key={hud.countdown} className="absolute inset-0 flex items-center justify-center">
              <div className="font-display text-[10rem] font-black text-white drop-shadow-[0_0_40px_rgba(34,211,238,0.9)]" style={{ animation: "cdPop 1s ease-out both" }}>{hud.countdown}</div>
            </div>
          )}
          {hud.countdown > 0 && <div className="absolute inset-x-0 bottom-28 text-center text-lg font-bold text-slate-200 drop-shadow">{l("Hazır ol!", "Get ready!")} · {l("Pist", "Track")}: {pick(track.name)} · {car.name}</div>}

          {/* Bildirimler */}
          {hud.notice && (
            <div key={hud.notice.id} className="absolute inset-x-0 top-[22%] flex justify-center" style={{ animation: "noticeIn 2.4s ease-out both" }}>
              <div className={`rounded-xl px-6 py-2 font-display font-black tracking-wider ${hud.notice.kind === "go" ? "text-7xl text-emerald-300 drop-shadow-[0_0_30px_rgba(52,211,153,0.9)]" : "glass text-2xl " + (hud.notice.kind === "cash" ? "text-amber-300" : hud.notice.kind === "nitro" ? "text-sky-300" : hud.notice.kind === "good" ? "text-emerald-300" : "text-white")}`}>{hud.notice.text}</div>
            </div>
          )}
          {hud.wrongWay && <div className="anim-blink absolute inset-x-0 top-[34%] text-center font-display text-4xl font-black text-red-500 drop-shadow-[0_0_20px_rgba(255,0,0,0.8)]">⚠ {l("YANLIŞ YÖN", "WRONG WAY")}</div>}
          {hud.drifting && !hud.finished && <div className="absolute inset-x-0 bottom-[32%] text-center font-display text-3xl font-black italic tracking-widest text-fuchsia-300 drop-shadow-[0_0_14px_rgba(217,70,239,0.9)]">DRIFT!</div>}
          {hud.finished && <div className="absolute inset-x-0 top-[28%] text-center font-display text-7xl font-black tracking-widest text-white drop-shadow-[0_0_30px_rgba(251,191,36,0.9)] anim-pop">🏁 FINISH</div>}

          {/* Hızölçer */}
          {st.hudSpeedo && (
            <div className="absolute bottom-3 right-3 sm:bottom-5 sm:right-5">
              <Speedo hud={hud} units={st.units} redline={car.redline} />
            </div>
          )}
          {/* Alt-sol bilgiler */}
          <div className="absolute bottom-3 left-3 space-y-1.5 sm:bottom-5 sm:left-5">
            <div className="glass inline-block rounded-lg px-3 py-1.5 text-sm font-bold text-slate-200">📷 {l(CAM_NAMES[hud.cam][0], CAM_NAMES[hud.cam][1])} <span className="ml-1 rounded bg-white/10 px-1.5 text-xs text-cyan-300">{keyLabel(st.keys.camera[0] || "KeyC")}</span></div>
            <div className="block">
              <div className="glass inline-block rounded-lg px-3 py-1.5 text-sm font-bold text-slate-300">{hud.manual ? "⚙ MANUEL" : "⚙ AUTO"} · {hud.lightsOn ? "💡" : "🌑"}</div>
            </div>
          </div>
        </div>
      )}

      {/* Dokunmatik kontroller */}
      {touchOn && hud && !paused && !result && <TouchControls />}

      {/* Duraklatma */}
      {paused && !result && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-sm anim-fade">
          <div className="glass anim-pop w-full max-w-sm rounded-2xl p-6">
            <div className="mb-5 text-center font-display text-3xl font-black tracking-widest text-white">{l("DURAKLATILDI", "PAUSED")}</div>
            <div className="flex flex-col gap-3">
              <Btn variant="primary" size="lg" onClick={() => eng.current?.setPaused(false)}>▶ {l("Devam Et", "Resume")}</Btn>
              <Btn variant="ghost" size="lg" onClick={onRestart}>↻ {l("Yeniden Başlat", "Restart")}</Btn>
              <Btn variant="ghost" size="lg" onClick={() => eng.current?.cycleCamera()}>📷 {l("Kamerayı Değiştir", "Change Camera")}</Btn>
              <Btn variant="danger" size="lg" onClick={onMenu}>✕ {l("Yarıştan Çık", "Quit Race")}</Btn>
            </div>
            <div className="mt-4 text-center text-xs text-slate-400">{l("Tüm kontroller Ayarlar → Yardım bölümünde.", "All controls are in Settings → Help.")}</div>
          </div>
        </div>
      )}

      {/* Sonuç */}
      {result && <Results res={result.res} rw={result.rw} cfg={cfg} onRestart={onRestart} onGarage={onGarage} onMenu={onMenu} />}

      {(loading || error) && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#04060c]">
          {!error ? (
            <>
              <div className="font-display text-4xl font-black tracking-widest text-white">APEX RUSH</div>
              <div className="h-1.5 w-64 overflow-hidden rounded-full bg-white/10"><div className="h-full w-1/2 animate-[shine_1.2s_linear_infinite] rounded-full bg-cyan-400" style={{ animation: "shine 1.1s linear infinite" }} /></div>
              <div className="text-sm font-bold uppercase tracking-[0.3em] text-slate-400">{l("Pist yükleniyor", "Loading track")} · {pick(track.name)}</div>
            </>
          ) : (
            <div className="max-w-md p-6 text-center">
              <div className="mb-2 text-2xl font-black text-rose-400">{l("3D başlatılamadı", "Could not start 3D")}</div>
              <div className="mb-4 text-slate-300">{l("Tarayıcın WebGL'i desteklemiyor ya da kapalı olabilir. Donanım hızlandırmayı açmayı dene.", "Your browser may not support WebGL or it is disabled. Try enabling hardware acceleration.")}</div>
              <Btn variant="primary" onClick={onMenu}>{l("Menüye dön", "Back to menu")}</Btn>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TimeRow({ k, v, hi, gold }: { k: string; v: string; hi?: boolean; gold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{k}</span>
      <span className={`font-display text-sm font-black tabular-nums ${hi ? "text-cyan-300" : gold ? "text-amber-300" : "text-white"}`}>{v}</span>
    </div>
  );
}

function Speedo({ hud, units, redline }: { hud: HudData; units: string; redline: number }) {
  const C = 2 * Math.PI * 90;
  const arc = C * 0.75;
  const f = Math.max(0, Math.min(1, hud.rpmFrac));
  const hot = f > 0.88;
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="relative h-44 w-44 sm:h-56 sm:w-56">
        <div className="glass absolute inset-0 rounded-full" />
        <svg viewBox="0 0 220 220" className="absolute inset-0 h-full w-full">
          <circle cx="110" cy="110" r="90" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="12" strokeDasharray={`${arc} ${C}`} strokeLinecap="round" transform="rotate(135 110 110)" />
          <circle cx="110" cy="110" r="90" fill="none" stroke={hot ? "#ef4444" : hud.nitroOn ? "#38bdf8" : "#22d3ee"} strokeWidth="12" strokeDasharray={`${arc * f} ${C}`} strokeLinecap="round" transform="rotate(135 110 110)" style={{ filter: `drop-shadow(0 0 6px ${hot ? "#ef4444" : "#22d3ee"})` }} />
          <circle cx="110" cy="110" r="90" fill="none" stroke="#ef4444" strokeOpacity="0.55" strokeWidth="4" strokeDasharray={`${arc * 0.14} ${C}`} transform={`rotate(${135 + 270 * 0.86} 110 110)`} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="font-display text-5xl font-black tabular-nums leading-none text-white sm:text-6xl">{Math.round(hud.speed)}</div>
          <div className="text-xs font-bold uppercase tracking-[0.3em] text-slate-400">{units === "mph" ? "mph" : "km/h"}</div>
          <div className="mt-1 flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/25 font-display text-xl font-black text-cyan-200 ring-1 ring-cyan-400/50">{hud.gear}</div>
        </div>
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] font-bold tracking-widest text-slate-500">{Math.round(hud.rpm / 100) * 100} rpm · {redline / 1000}k</div>
      </div>
      <div className="w-44 sm:w-56">
        <div className="mb-0.5 flex justify-between text-[11px] font-black uppercase tracking-widest"><span className={hud.nitroOn ? "text-sky-300" : "text-slate-400"}>🔥 NITRO</span><span className="text-slate-300">{Math.round(hud.nitro * 100)}%</span></div>
        <div className="h-3 overflow-hidden rounded-full bg-black/50 ring-1 ring-white/10">
          <div className={`h-full rounded-full transition-[width] duration-100 ${hud.nitroOn ? "shine relative" : ""}`} style={{ width: hud.nitro * 100 + "%", background: "linear-gradient(90deg,#0ea5e9,#6366f1,#d946ef)", boxShadow: "0 0 12px #6366f1" }} />
        </div>
      </div>
    </div>
  );
}

function TouchControls() {
  const l = useL();
  const bind = (k: keyof typeof touchState) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); touchState[k] = true; },
    onPointerUp: () => { touchState[k] = false; },
    onPointerCancel: () => { touchState[k] = false; },
    onLostPointerCapture: () => { touchState[k] = false; },
  });
  useEffect(() => () => { Object.keys(touchState).forEach((k) => { (touchState as Record<string, boolean>)[k] = false; }); }, []);
  const base = "pointer-events-auto flex touch-none select-none items-center justify-center rounded-2xl border-2 border-white/25 bg-black/35 font-display font-black text-white backdrop-blur active:bg-cyan-500/50 active:scale-95";
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3">
      <div className="flex items-end justify-between">
        <div className="flex gap-3">
          <div className={`${base} h-24 w-24 text-4xl`} {...bind("left")}>◀</div>
          <div className={`${base} h-24 w-24 text-4xl`} {...bind("right")}>▶</div>
        </div>
        <div className="mb-28 flex flex-col gap-2">
          <div className={`${base} h-14 w-24 text-sm text-sky-300`} {...bind("nitro")}>NITRO</div>
          <div className={`${base} h-14 w-24 text-xs text-fuchsia-300`} {...bind("handbrake")}>{l("EL FRENİ", "HANDBRAKE")}</div>
        </div>
        <div className="flex flex-col gap-3">
          <div className={`${base} h-24 w-24 text-lg text-emerald-300`} {...bind("gas")}>{l("GAZ", "GAS")}</div>
          <div className={`${base} h-16 w-24 text-lg text-rose-300`} {...bind("brake")}>{l("FREN", "BRAKE")}</div>
        </div>
      </div>
    </div>
  );
}

function Results({ res, rw, cfg, onRestart, onGarage, onMenu }: { res: RaceResult; rw: RaceRewards; cfg: RaceConfig; onRestart: () => void; onGarage: () => void; onMenu: () => void }) {
  const l = useL();
  const save = useSave();
  const pos = res.pos;
  const titles = [l("ZAFER!", "VICTORY!"), l("2. SIRA", "2ND PLACE"), l("3. SIRA", "3RD PLACE"), l("4. SIRA", "4TH PLACE"), l("5. SIRA", "5TH PLACE")];
  const colors = ["from-amber-300 to-orange-500", "from-slate-200 to-slate-400", "from-orange-300 to-amber-700", "from-slate-400 to-slate-600", "from-slate-500 to-slate-700"];
  const winner = res.standings[0];
  useEffect(() => { if (pos === 0) sound.win(); }, [pos]);
  const rows: [string, number][] = [
    [l("Sıralama ödülü", "Position prize"), rw.base],
    [l("Toplanan bonuslar", "Collected bonuses"), rw.cash],
    [l("Drift bonusu", "Drift bonus"), rw.drift],
    [l("Temiz yarış", "Clean race"), rw.clean],
    [l("En hızlı tur", "Fastest lap"), rw.fastest],
  ];
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/70 p-3 backdrop-blur-sm anim-fade">
      <div className="glass anim-pop my-auto w-full max-w-4xl overflow-hidden rounded-3xl">
        <div className={`bg-gradient-to-r ${colors[pos]} px-6 py-4 text-slate-900`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-display text-4xl font-black tracking-widest">{pos === 0 ? "🏆 " : ""}{titles[pos]}</div>
            <div className="text-right text-sm font-bold uppercase tracking-wider">{pick(trackById(cfg.trackId).name)} · {cfg.laps} {l("tur", "laps")}</div>
          </div>
        </div>
        <div className="grid gap-4 p-4 md:grid-cols-2">
          <div>
            <div className="mb-2 text-xs font-black uppercase tracking-[0.25em] text-cyan-400">{l("Sonuçlar", "Standings")}</div>
            <div className="overflow-hidden rounded-xl bg-white/5">
              {res.standings.map((r, i) => (
                <div key={i} className={`flex items-center gap-2 px-3 py-2 ${r.isPlayer ? "bg-cyan-500/20 font-bold" : ""}`}>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-md font-display text-sm font-black ${i === 0 ? "bg-amber-400 text-slate-900" : i === 1 ? "bg-slate-300 text-slate-900" : i === 2 ? "bg-orange-400 text-slate-900" : "bg-white/10"}`}>{i + 1}</span>
                  <span className="h-4 w-1 rounded" style={{ background: r.color }} />
                  <span className="min-w-0 flex-1 truncate">{r.flag} {r.name}</span>
                  <span className="font-display text-sm tabular-nums text-slate-200">{i === 0 ? fmtTime(r.time) : "+" + (r.time - winner.time).toFixed(2) + "s"}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Mini k={l("Toplam süre", "Total time")} v={fmtTime(res.time)} />
              <Mini k={l("En iyi tur", "Best lap")} v={res.bestLap ? fmtTime(res.bestLap) : "—"} />
              <Mini k={l("Maks. hız", "Top speed")} v={`${Math.round(res.topSpeed)} km/h`} />
            </div>
            {(rw.newBestLap || rw.newBestRace) && <div className="mt-2 rounded-lg bg-emerald-500/20 px-3 py-2 text-center font-bold text-emerald-300">🏅 {rw.newBestLap ? l("Yeni tur rekoru!", "New lap record!") : l("Yeni yarış rekoru!", "New race record!")}</div>}
          </div>
          <div>
            <div className="mb-2 text-xs font-black uppercase tracking-[0.25em] text-cyan-400">{l("Kazançlar", "Earnings")}</div>
            <div className="rounded-xl bg-white/5 p-3">
              {rows.filter((r) => r[1] > 0).map(([k, v], i) => (
                <div key={k} className="anim-right flex justify-between py-1 text-lg" style={{ animationDelay: i * 120 + "ms" }}><span className="text-slate-300">{k}</span><span className="font-bold text-amber-300">+{fmtMoney(v)}</span></div>
              ))}
              <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2">
                <span className="text-lg font-black uppercase tracking-wider">{l("Toplam", "Total")}</span>
                <span className="font-display text-2xl font-black text-amber-300">+{fmtMoney(rw.total)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between"><span className="text-slate-300">XP</span><span className="font-display text-lg font-black text-cyan-300">+{rw.xp}</span></div>
              <div className="mt-1 flex items-center justify-between text-sm text-slate-400"><span>{l("Bakiye", "Balance")}</span><span className="font-bold text-white">{fmtMoney(save.money)}</span></div>
            </div>
            {rw.levelUps.length > 0 && (
              <div className="anim-pop mt-2 rounded-xl bg-gradient-to-r from-amber-400/25 to-orange-500/20 px-3 py-2 text-center ring-1 ring-amber-400/50">
                <div className="font-display text-xl font-black text-amber-300">⭐ {l("SEVİYE ATLADIN!", "LEVEL UP!")} → {rw.levelUps[rw.levelUps.length - 1]}</div>
                <div className="text-sm text-slate-300">{l("Seviye bonusu eklendi. Rakipler artık biraz daha güçlü!", "Level bonus added. Rivals are now a bit stronger!")}</div>
              </div>
            )}
            {rw.ach.length > 0 && <div className="mt-2 rounded-xl bg-emerald-500/15 px-3 py-2 text-center font-bold text-emerald-300">🏅 {rw.ach.length} {l("yeni başarım açıldı! (Profil → Başarımlar)", "new achievement(s) unlocked! (Profile → Achievements)")}</div>}
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 p-4">
          <Btn variant="ghost" onClick={onMenu}>🏠 {l("Menü", "Menu")}</Btn>
          <Btn variant="ghost" onClick={onGarage}>🔧 {l("Garaj", "Garage")}</Btn>
          <Btn variant="gold" size="lg" onClick={onRestart}>↻ {l("Tekrar Yarış", "Race Again")}</Btn>
        </div>
      </div>
    </div>
  );
}
function Mini({ k, v }: { k: string; v: string }) {
  return <div className="rounded-lg bg-white/5 px-2 py-1.5"><div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k}</div><div className="font-display text-sm font-black text-white">{v}</div></div>;
}
