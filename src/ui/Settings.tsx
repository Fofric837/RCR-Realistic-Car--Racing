import { ReactNode, useEffect, useState } from "react";
import { ACTIONS, Action, DEFAULT_KEYS, Settings as SettingsT, GFX_PRESETS, GfxSettings, Quality, resetProgress, updateSettings, useL, useSave, toast } from "../game/store";
import { sound } from "../game/audio";
import { Btn, Modal, Row, Seg, Slider, Tabs, Toggle } from "./common";

type Tab = "game" | "graphics" | "controls" | "help";

export const keyLabel = (code: string) => {
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  const m: Record<string, string> = {
    ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Space: "SPACE", ShiftLeft: "L-SHIFT", ShiftRight: "R-SHIFT",
    ControlLeft: "L-CTRL", ControlRight: "R-CTRL", Escape: "ESC", Enter: "ENTER", Tab: "TAB", Backspace: "BKSP", AltLeft: "L-ALT", AltRight: "R-ALT",
  };
  return m[code] || code.replace("Numpad", "NUM ");
};

export default function Settings({ onClose }: { onClose: () => void }) {
  const l = useL();
  const [tab, setTab] = useState<Tab>("game");
  return (
    <Modal title={l("AYARLAR", "SETTINGS")} icon="⚙️" onClose={onClose} wide>
      <Tabs
        tabs={[
          { id: "game", label: l("Oyun", "Game"), icon: "🎮" },
          { id: "graphics", label: l("Grafik", "Graphics"), icon: "🖥️" },
          { id: "controls", label: l("Kontroller", "Controls"), icon: "🕹️" },
          { id: "help", label: l("Yardım", "Help"), icon: "❓" },
        ]}
        value={tab}
        onChange={setTab}
      />
      <div className="pb-4">
        {tab === "game" && <GameTab />}
        {tab === "graphics" && <GraphicsTab />}
        {tab === "controls" && <ControlsTab />}
        {tab === "help" && <HelpTab />}
      </div>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-3">
      <div className="px-5 pb-1 pt-2 text-xs font-black uppercase tracking-[0.25em] text-cyan-400">{title}</div>
      <div className="mx-3 overflow-hidden rounded-xl bg-white/[0.03]">{children}</div>
    </div>
  );
}

function GameTab() {
  const l = useL();
  const s = useSave().settings;
  const set = (fn: (x: SettingsT) => void) => { updateSettings(fn); sound.applyVolumes(); };
  return (
    <div className="anim-fade">
      <Section title={l("Genel", "General")}>
        <Row label={l("Dil", "Language")} desc={l("Oyunun arayüz dili.", "Interface language of the game.")}>
          <Seg options={[{ id: "tr", label: "🇹🇷 Türkçe" }, { id: "en", label: "🇬🇧 English" }]} value={s.lang} onChange={(v) => set((x) => { x.lang = v as "tr" | "en"; })} />
        </Row>
        <Row label={l("Hız birimi", "Speed unit")} desc={l("Hızölçerde gösterilen birim.", "Unit shown on the speedometer.")}>
          <Seg options={[{ id: "kmh", label: "km/h" }, { id: "mph", label: "mph" }]} value={s.units} onChange={(v) => set((x) => { x.units = v as "kmh" | "mph"; })} />
        </Row>
        <Row label={l("Başlangıç kamerası", "Default camera")} desc={l("Yarış başında kullanılan kamera. Yarışta C tuşu ile değiştirilir.", "Camera used at race start. Press C in race to change.")}>
          <Seg options={[{ id: 0, label: l("Takip", "Chase") }, { id: 1, label: l("Yakın", "Close") }, { id: 2, label: l("Kaput", "Hood") }, { id: 3, label: l("İçeriden", "Cockpit") }, { id: 4, label: l("Tampon", "Bumper") }]} value={s.defaultCamera} onChange={(v) => set((x) => { x.defaultCamera = v; })} />
        </Row>
        <Row label={l("Vites", "Transmission")} desc={l("Manuelde Q / E ile vites değiştirilir.", "In manual mode shift with Q / E.")}>
          <Seg options={[{ id: "auto", label: l("Otomatik", "Automatic") }, { id: "manual", label: l("Manuel", "Manual") }]} value={s.transmission} onChange={(v) => set((x) => { x.transmission = v as "auto" | "manual"; })} />
        </Row>
      </Section>
      <Section title={l("Ses", "Audio")}>
        <Row label={l("Ana ses", "Master volume")}><Slider value={s.volMaster} min={0} max={1} onChange={(v) => set((x) => { x.volMaster = v; })} /></Row>
        <Row label={l("Motor sesi", "Engine volume")}><Slider value={s.volEngine} min={0} max={1} onChange={(v) => set((x) => { x.volEngine = v; })} /></Row>
        <Row label={l("Efekt sesleri", "Effects volume")} desc={l("Lastik, çarpma, bonus ve arayüz sesleri.", "Tyres, crashes, pickups and UI sounds.")}><Slider value={s.volSfx} min={0} max={1} onChange={(v) => set((x) => { x.volSfx = v; })} /></Row>
        <Row label={l("Müzik", "Music")}><Slider value={s.volMusic} min={0} max={1} onChange={(v) => set((x) => { x.volMusic = v; })} /></Row>
      </Section>
      <Section title={l("Yarış Ekranı (HUD)", "Race HUD")}>
        <Row label={l("Mini harita", "Minimap")}><Toggle value={s.hudMinimap} onChange={(v) => set((x) => { x.hudMinimap = v; })} /></Row>
        <Row label={l("Tur süreleri", "Lap times")}><Toggle value={s.hudLapTimes} onChange={(v) => set((x) => { x.hudLapTimes = v; })} /></Row>
        <Row label={l("Hızölçer", "Speedometer")}><Toggle value={s.hudSpeedo} onChange={(v) => set((x) => { x.hudSpeedo = v; })} /></Row>
        <Row label={l("Dikiz aynası çerçevesi", "Mirror frame")}><Toggle value={s.hudMirrorFrame} onChange={(v) => set((x) => { x.hudMirrorFrame = v; })} /></Row>
      </Section>
      <Section title={l("Veri", "Data")}>
        <Row label={l("İlerlemeyi sıfırla", "Reset progress")} desc={l("Para, araçlar, seviye ve istatistikler silinir. Ayarlar korunur.", "Wipes money, cars, level and stats. Settings are kept.")}>
          <Btn variant="danger" size="sm" onClick={() => { if (confirm(l("Tüm ilerleme silinecek. Emin misin?", "All progress will be erased. Are you sure?"))) { resetProgress(); toast(l("İlerleme sıfırlandı", "Progress reset"), "🗑️"); setTimeout(() => location.reload(), 600); } }}>{l("Sıfırla", "Reset")}</Btn>
        </Row>
      </Section>
    </div>
  );
}

function GraphicsTab() {
  const l = useL();
  const g = useSave().settings.gfx;
  const set = (patch: Partial<GfxSettings>) => updateSettings((x) => { x.gfx = { ...x.gfx, ...patch, quality: patch.quality ?? "custom" }; });
  const preset = (q: Exclude<Quality, "custom">) => updateSettings((x) => { x.gfx = { ...x.gfx, ...GFX_PRESETS[q], quality: q }; });
  const lv = [l("Kapalı", "Off"), l("Düşük", "Low"), l("Orta", "Medium"), l("Yüksek", "High")];
  return (
    <div className="anim-fade">
      <Section title={l("Kalite Ön Ayarı", "Quality Preset")}>
        <Row label={l("Genel kalite", "Overall quality")} desc={l("Cihazın zorlanırsa düşük/orta seç. Ayrıntıları aşağıdan özelleştirebilirsin.", "Pick low/medium if your device struggles. Fine-tune below.")}>
          <Seg options={[{ id: "low", label: l("Düşük", "Low") }, { id: "medium", label: l("Orta", "Medium") }, { id: "high", label: l("Yüksek", "High") }, { id: "ultra", label: "Ultra" }]} value={(g.quality === "custom" ? "" : g.quality) as string} onChange={(v) => { preset(v as Exclude<Quality, "custom">); }} />
        </Row>
        {g.quality === "custom" && <div className="px-5 pb-3 text-sm font-bold text-amber-300">⚙️ {l("Özel ayar kullanılıyor", "Using custom settings")}</div>}
      </Section>
      <Section title={l("Görüntü", "Display")}>
        <Row label={l("Çözünürlük ölçeği", "Resolution scale")} desc={l("Düşürmek FPS'i belirgin artırır.", "Lowering it greatly boosts FPS.")}><Slider value={g.resScale} min={0.5} max={1.5} step={0.05} onChange={(v) => set({ resScale: v })} fmt={(v) => Math.round(v * 100) + "%"} /></Row>
        <Row label={l("Görüş mesafesi", "Draw distance")}><Slider value={g.drawDist} min={0.5} max={1.5} step={0.05} onChange={(v) => set({ drawDist: v })} fmt={(v) => Math.round(v * 100) + "%"} /></Row>
        <Row label={l("Görüş açısı (FOV)", "Field of view (FOV)")}><Slider value={g.fov} min={60} max={100} step={1} onChange={(v) => set({ fov: v })} fmt={(v) => Math.round(v) + "°"} /></Row>
        <Row label={l("Kenar yumuşatma (AA)", "Anti-aliasing")} desc={l("Tırtıklı kenarları yumuşatır.", "Smooths jagged edges.")}><Toggle value={g.antialias} onChange={(v) => set({ antialias: v })} /></Row>
      </Section>
      <Section title={l("Detaylar", "Detail")}>
        <Row label={l("Gölgeler", "Shadows")}><Seg options={[0, 1, 2, 3].map((i) => ({ id: i, label: lv[i] }))} value={g.shadows} onChange={(v) => set({ shadows: v as GfxSettings["shadows"] })} /></Row>
        <Row label={l("Çevre detayı", "Scenery detail")} desc={l("Ağaç, bina, kaya yoğunluğu.", "Density of trees, buildings and rocks.")}><Seg options={[0, 1, 2, 3].map((i) => ({ id: i, label: lv[i] }))} value={g.scenery} onChange={(v) => set({ scenery: v as GfxSettings["scenery"] })} /></Row>
        <Row label={l("Parçacık efektleri", "Particle effects")} desc={l("Lastik dumanı, toz, kıvılcım, nitro.", "Tyre smoke, dust, sparks, nitro.")}><Seg options={[{ id: 0, label: lv[0] }, { id: 1, label: lv[1] }, { id: 2, label: lv[3] }]} value={g.particles} onChange={(v) => set({ particles: v as GfxSettings["particles"] })} /></Row>
        <Row label={l("Ortam yansımaları", "Environment reflections")} desc={l("Kaporta ve camlarda gökyüzü yansıması.", "Sky reflections on paint and glass.")}><Toggle value={g.reflections} onChange={(v) => set({ reflections: v })} /></Row>
        <Row label={l("Dikiz aynası", "Rear-view mirror")} desc={l("Kaput/içeriden/tampon kameralarında gerçek aynalar.", "Real mirror in hood/cockpit/bumper cameras.")}><Toggle value={g.mirrors} onChange={(v) => set({ mirrors: v })} /></Row>
        <Row label={l("Fren / drift izleri", "Skid marks")}><Toggle value={g.skidMarks} onChange={(v) => set({ skidMarks: v })} /></Row>
      </Section>
      <Section title={l("Efektler", "Effects")}>
        <Row label={l("Kamera sarsıntısı", "Camera shake")}><Toggle value={g.cameraShake} onChange={(v) => set({ cameraShake: v })} /></Row>
        <Row label={l("Hız efektleri", "Speed effects")} desc={l("Hızla genişleyen görüş açısı ve vinyet.", "Speed-based FOV stretch and vignette.")}><Toggle value={g.speedFx} onChange={(v) => set({ speedFx: v })} /></Row>
        <Row label={l("FPS göstergesi", "Show FPS")}><Toggle value={g.showFps} onChange={(v) => set({ showFps: v })} /></Row>
      </Section>
      <div className="px-5 pt-3 text-sm text-slate-400">ℹ️ {l("Grafik değişiklikleri bir sonraki yarışta uygulanır.", "Graphics changes apply from the next race.")}</div>
    </div>
  );
}

function ControlsTab() {
  const l = useL();
  const s = useSave().settings;
  const [listen, setListen] = useState<{ a: Action; slot: number } | null>(null);
  const labels: Record<Action, [string, string]> = {
    accel: ["Gaz", "Accelerate"], brake: ["Fren / Geri", "Brake / Reverse"], left: ["Sola", "Steer left"], right: ["Sağa", "Steer right"],
    handbrake: ["El freni (drift)", "Handbrake (drift)"], nitro: ["Nitro", "Nitro"], gearUp: ["Vites yükselt", "Shift up"], gearDown: ["Vites düşür", "Shift down"],
    camera: ["Kamera değiştir", "Change camera"], lookBack: ["Arkaya bak", "Look back"], reset: ["Aracı yola koy", "Reset car"], horn: ["Korna", "Horn"],
    lights: ["Farlar", "Headlights"], pause: ["Duraklat", "Pause"],
  };
  useEffect(() => {
    if (!listen) return;
    const h = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code !== "Escape") {
        updateSettings((x) => {
          const keys = x.keys;
          (Object.keys(keys) as Action[]).forEach((a) => { keys[a] = keys[a].filter((c) => c !== e.code); });
          const arr = [...keys[listen.a]];
          arr[listen.slot] = e.code;
          keys[listen.a] = arr.filter(Boolean);
        });
      }
      setListen(null);
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, [listen]);

  return (
    <div className="anim-fade">
      <Section title={l("Direksiyon & Yardımcılar", "Steering & Assists")}>
        <Row label={l("Direksiyon hassasiyeti", "Steering sensitivity")} desc={l("Yüksek değer: direksiyon daha hızlı tepki verir.", "Higher: steering reacts faster.")}><Slider value={s.steerSens} min={0.5} max={1.6} step={0.05} onChange={(v) => updateSettings((x) => { x.steerSens = v; })} fmt={(v) => v.toFixed(2) + "x"} /></Row>
        <Row label={l("Direksiyon yardımı", "Steering assist")} desc={l("Yüksek: araç dönüşlerde daha kolay ve stabil kalır. Düşük: gerçekçi/kaygan.", "High: car stays easy and stable in corners. Low: realistic/slidey.")}><Slider value={s.steerAssist} min={0} max={1} step={0.05} onChange={(v) => updateSettings((x) => { x.steerAssist = v; })} /></Row>
        <Row label="ABS" desc={l("Fren sırasında tekerleklerin kilitlenmesini önler.", "Prevents wheel lock-up when braking.")}><Toggle value={s.abs} onChange={(v) => updateSettings((x) => { x.abs = v; })} /></Row>
        <Row label={l("Çekiş kontrolü (TCS)", "Traction control (TCS)")} desc={l("Kalkışta ve virajda tekerlek patinajını azaltır.", "Reduces wheelspin on launch and exit.")}><Toggle value={s.tcs} onChange={(v) => updateSettings((x) => { x.tcs = v; })} /></Row>
      </Section>
      <Section title={l("Cihazlar", "Devices")}>
        <Row label={l("Dokunmatik kontroller", "Touch controls")} desc={l("Telefon/tablet için ekran düğmeleri. 'Otomatik' dokunmatik ekranda açılır.", "On-screen buttons for phones/tablets. 'Auto' enables on touch screens.")}>
          <Seg options={[{ id: "auto", label: l("Otomatik", "Auto") }, { id: "on", label: l("Açık", "On") }, { id: "off", label: l("Kapalı", "Off") }]} value={s.touch} onChange={(v) => updateSettings((x) => { x.touch = v as "auto" | "on" | "off"; })} />
        </Row>
        <Row label={l("Gamepad ölü bölgesi", "Gamepad deadzone")} desc={l("Kol sağa-sola kayıyorsa artır. (Xbox/PS kolları desteklenir)", "Increase if the stick drifts. (Xbox/PS pads supported)")}><Slider value={s.deadzone} min={0.02} max={0.4} step={0.01} onChange={(v) => updateSettings((x) => { x.deadzone = v; })} /></Row>
      </Section>
      <Section title={l("Tuş Atamaları", "Key Bindings")}>
        <div className="px-5 pt-3 text-sm text-slate-400">{l("Bir kutuya tıkla ve yeni tuşa bas. İptal için ESC.", "Click a slot and press a new key. ESC to cancel.")}</div>
        {ACTIONS.map((a) => (
          <Row key={a} label={l(labels[a][0], labels[a][1])}>
            <div className="flex gap-2">
              {[0, 1].map((slot) => {
                const code = s.keys[a][slot];
                const on = listen?.a === a && listen.slot === slot;
                return (
                  <button key={slot} onClick={() => { sound.click(); setListen({ a, slot }); }} className={`h-10 min-w-24 rounded-lg px-3 font-display text-xs font-black tracking-wider transition ${on ? "anim-blink bg-amber-400 text-slate-900" : "bg-black/40 text-cyan-200 ring-1 ring-white/15 hover:ring-cyan-400"}`}>
                    {on ? l("TUŞA BAS…", "PRESS KEY…") : code ? keyLabel(code) : "—"}
                  </button>
                );
              })}
            </div>
          </Row>
        ))}
        <div className="flex justify-end px-5 py-3"><Btn variant="ghost" size="sm" onClick={() => updateSettings((x) => { x.keys = JSON.parse(JSON.stringify(DEFAULT_KEYS)); })}>↺ {l("Varsayılana dön", "Reset to defaults")}</Btn></div>
      </Section>
    </div>
  );
}

function HelpTab() {
  const l = useL();
  const keys = useSave().settings.keys;
  const kk = (a: Action) => keys[a].map(keyLabel).join(" / ");
  const sections: { icon: string; title: string; body: ReactNode }[] = [
    {
      icon: "🎯", title: l("Nasıl Oynanır?", "How to Play"),
      body: (
        <ol className="list-decimal space-y-1 pl-5">
          <li>{l("Menüden “Yarışa Başla”ya bas. Garaj açılır.", "Press “Start Race” in the menu. The garage opens.")}</li>
          <li>{l("Garajda araç seç ya da para biriktirip yeni araç satın al; Modifiye ve Boya sekmeleriyle aracını geliştir.", "In the garage pick a car or buy a new one; upgrade it in the Tuning and Paint tabs.")}</li>
          <li>{l("Sağ alttaki “OYNA” ile pist seçimine geç; pisti ve tur sayısını seç.", "Press “PLAY” (bottom-right) to choose the track and number of laps.")}</li>
          <li>{l("4 rakibe karşı yarış! Ne kadar önde bitirirsen o kadar çok para ve XP kazanırsın.", "Race against 4 rivals! The higher you finish, the more cash and XP you earn.")}</li>
        </ol>
      ),
    },
    {
      icon: "⌨️", title: l("Klavye Kontrolleri", "Keyboard Controls"),
      body: (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {([["accel", "Gaz", "Accelerate"], ["brake", "Fren / geri vites", "Brake / reverse"], ["left", "Sola dön", "Steer left"], ["right", "Sağa dön", "Steer right"], ["handbrake", "El freni (drift)", "Handbrake (drift)"], ["nitro", "Nitro (gaz ile)", "Nitro (with throttle)"], ["gearUp", "Vites yükselt (manuel)", "Shift up (manual)"], ["gearDown", "Vites düşür (manuel)", "Shift down (manual)"], ["camera", "Kamera değiştir", "Change camera"], ["lookBack", "Arkaya bak (basılı tut)", "Look back (hold)"], ["reset", "Aracı yola koy", "Reset car to track"], ["lights", "Farları aç/kapat", "Toggle headlights"], ["horn", "Korna", "Horn"], ["pause", "Duraklat", "Pause"]] as [Action, string, string][]).map(([a, tr, en]) => (
            <div key={a} className="flex items-center justify-between rounded-lg bg-black/25 px-3 py-2"><span>{l(tr, en)}</span><span className="rounded bg-white/10 px-2 py-0.5 font-display text-xs font-black text-cyan-300">{kk(a)}</span></div>
          ))}
        </div>
      ),
    },
    {
      icon: "🎮", title: l("Gamepad & Dokunmatik", "Gamepad & Touch"),
      body: (
        <ul className="list-disc space-y-1 pl-5">
          <li>{l("Gamepad: Sol analog = direksiyon, RT = gaz, LT = fren, A = nitro, B = el freni, X = kamera, Y = aracı sıfırla, LB/RB = vites, Start = duraklat.", "Gamepad: Left stick = steer, RT = throttle, LT = brake, A = nitro, B = handbrake, X = camera, Y = reset, LB/RB = shift, Start = pause.")}</li>
          <li>{l("Telefon / tablet: ekrandaki ◀ ▶ direksiyon, GAZ, FREN, NİTRO ve EL FRENİ düğmelerini kullan.", "Phone / tablet: use the on-screen ◀ ▶ steering, GAS, BRAKE, NITRO and HANDBRAKE buttons.")}</li>
        </ul>
      ),
    },
    {
      icon: "📷", title: l("Kameralar", "Cameras"),
      body: (
        <p>{l("Beş kamera: Takip (geniş), Yakın takip, Kaput, İçeriden (gerçek kokpit: direksiyon, gösterge paneli ve dikiz aynası) ve Tampon. İç kameralarda üstte çalışan bir dikiz aynası bulunur. Arkaya bakmak için tuşu basılı tut.", "Five cameras: Chase (wide), Close chase, Hood, Cockpit (a real cockpit: steering wheel, dashboard and rear-view mirror) and Bumper. Inner cameras show a working rear-view mirror at the top. Hold the key to look behind you.")}</p>
      ),
    },
    {
      icon: "💰", title: l("Ekonomi & Modifiye", "Economy & Tuning"),
      body: (
        <ul className="list-disc space-y-1 pl-5">
          <li>{l("Para; yarış sıralaması, topladığın bonuslar ($), drift, temiz yarış (çarpışmasız) ve en hızlı tur bonuslarından gelir.", "Cash comes from your finishing position, collected $ bonuses, drifting, clean race (no crashes) and fastest-lap bonuses.")}</li>
          <li>{l("Seviye atladıkça yarış ödülleri artar (+%4.5 / seviye). Her seviye atlayışta ayrıca para ödülü alırsın.", "Race rewards grow with your level (+4.5% / level). Every level-up also pays a cash bonus.")}</li>
          <li>{l("Araçların fiyatı ve gereken seviyesi vardır. Başlangıç aracı hariç aracı %50 değerle satabilirsin.", "Cars have a price and a level requirement. Except the starter car, you can sell cars for 50% of their price.")}</li>
          <li>{l("Modifiye: Motor, Turbo, Lastik, Fren, Süspansiyon, Hafifletme, Nitro — her biri 5 seviye. Fiyat seviyeyle artar. Mavi/beyaz çubuk iyileşmeyi gösterir.", "Tuning: Engine, Turbo, Tyres, Brakes, Suspension, Weight reduction, Nitro — 5 levels each. Prices rise with level. The white bar shows your gain.")}</li>
          <li>{l("Günlük giriş ödülünü almayı unutma: seri 7 güne ulaşınca büyük ödül!", "Don't forget your daily login reward: a big prize at a 7-day streak!")}</li>
        </ul>
      ),
    },
    {
      icon: "📈", title: l("Seviye & Zorluk", "Levels & Difficulty"),
      body: (
        <p>{l("En yüksek seviye 100. Yarışlardan XP kazanırsın. Seviyen yükseldikçe rakip sürücüler de hızlanır: Kolay (1-14), Orta (15-34), Zor (35-59), Uzman (60-84), Efsane (85+). Rakipler senin aracınla aynı sınıfta yarışır; yalnızca beceri seviyeleri artar. Düşük seviyede rahat, yüksek seviyede mücadeleli yarışlar seni bekler.", "The level cap is 100. You earn XP from races. As you level up, rivals get faster: Easy (1-14), Medium (15-34), Hard (35-59), Expert (60-84), Legend (85+). Rivals race in your car's class; only their skill grows. Expect relaxed races early and tough fights later.")}</p>
      ),
    },
    {
      icon: "🪙", title: l("Pist Bonusları", "Track Bonuses"),
      body: (
        <ul className="list-disc space-y-1 pl-5">
          <li>🪙 {l("Altın jeton: anında para kazandırır.", "Gold coin: instant cash.")}</li>
          <li>🔵 {l("Nitro tüpü: nitro deposunu %50 doldurur.", "Nitro canister: refills 50% of your nitro tank.")}</li>
          <li>{l("Bonuslar her turda yeniden doğar. Mavi/sarı ışık hüzmelerini takip et!", "Bonuses respawn every lap. Follow the blue/yellow light beams!")}</li>
        </ul>
      ),
    },
    {
      icon: "💡", title: l("Sürüş İpuçları", "Driving Tips"),
      body: (
        <ul className="list-disc space-y-1 pl-5">
          <li>{l("Viraja girmeden önce frene bas, virajın içinden (apex) geçip çıkışta gazla.", "Brake before the corner, clip the apex and get on the throttle at the exit.")}</li>
          <li>{l("Çimde araç yavaşlar ve tutuş azalır; bariyere sürtmek hız kaybettirir.", "Grass slows you and reduces grip; scraping barriers costs speed.")}</li>
          <li>{l("El frenini keskin virajlarda kısa süreli kullan; drift bonusu kazandırır.", "Use the handbrake briefly in sharp corners; drifting earns a bonus.")}</li>
          <li>{l("Nitroyu düzlüklerde ve viraj çıkışlarında kullan, virajda harcama.", "Use nitro on straights and corner exits, not mid-corner.")}</li>
          <li>{l("Araç ters dönerse veya sıkışırsan R ile yola geri koy.", "If you get stuck or spin, press R to reset onto the track.")}</li>
          <li>{l("Zorlanıyorsan ayarlardan “Direksiyon yardımı”nı artır ve ABS/TCS'i açık tut.", "If it feels hard, raise “Steering assist” and keep ABS/TCS on.")}</li>
        </ul>
      ),
    },
    {
      icon: "🛠️", title: l("Sorun Giderme", "Troubleshooting"),
      body: (
        <ul className="list-disc space-y-1 pl-5">
          <li>{l("FPS düşükse Grafik sekmesinde “Düşük” ön ayarını seç ve çözünürlük ölçeğini azalt.", "If FPS is low, pick the “Low” preset in Graphics and lower the resolution scale.")}</li>
          <li>{l("Ses gelmiyorsa sayfaya bir kez tıkla (tarayıcılar sesi kullanıcı etkileşiminden sonra açar) ve ses ayarlarını kontrol et.", "If there's no sound, click the page once (browsers unlock audio after interaction) and check volume settings.")}</li>
          <li>{l("İlerlemen tarayıcında (localStorage) saklanır; tarayıcı verilerini silersen kayıt silinir.", "Progress is saved in your browser (localStorage); clearing site data erases it.")}</li>
        </ul>
      ),
    },
  ];
  return (
    <div className="space-y-3 p-4 anim-fade">
      {sections.map((sec) => (
        <div key={sec.title} className="rounded-xl bg-white/[0.04] p-4">
          <div className="mb-2 flex items-center gap-2 text-lg font-black uppercase tracking-wider text-cyan-300"><span className="text-2xl">{sec.icon}</span>{sec.title}</div>
          <div className="text-[15px] leading-relaxed text-slate-200">{sec.body}</div>
        </div>
      ))}
    </div>
  );
}
