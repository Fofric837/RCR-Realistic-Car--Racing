import { useCallback, useEffect, useRef, useState } from "react";
import { Stage } from "./game/stage";
import type { StageMode } from "./game/stage";
import { carById } from "./game/data";
import type { RaceConfig } from "./game/race";
import { dailyStatus, useSave } from "./game/store";
import { sound } from "./game/audio";
import { ToastHost } from "./ui/common";
import Onboarding from "./ui/Onboarding";
import Menu from "./ui/Menu";
import Garage from "./ui/Garage";
import MapSelect from "./ui/MapSelect";
import Profile from "./ui/Profile";
import Settings from "./ui/Settings";
import Daily from "./ui/Daily";
import RaceScreen from "./ui/RaceScreen";

type Screen = "onboarding" | "menu" | "garage" | "map" | "race";
type Overlay = null | "settings" | "profile" | "daily";

function StageHost({ carId, color, mode }: { carId: string; color: string; mode: StageMode }) {
  const ref = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const latest = useRef({ carId, color, mode });
  latest.current = { carId, color, mode };
  useEffect(() => {
    if (!ref.current) return;
    const s = new Stage(ref.current);
    stage.current = s;
    s.setMode(latest.current.mode);
    s.setCar(carById(latest.current.carId), latest.current.color);
    return () => { s.dispose(); stage.current = null; };
  }, []);
  useEffect(() => { stage.current?.setMode(mode); }, [mode]);
  useEffect(() => { stage.current?.setCar(carById(carId), color); }, [carId, color]);
  return <div ref={ref} className="fixed inset-0 z-0" />;
}

export default function App() {
  const save = useSave();
  const [screen, setScreen] = useState<Screen>(save.profile.done ? "menu" : "onboarding");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [race, setRace] = useState<{ cfg: RaceConfig; id: number } | null>(null);
  const [preview, setPreview] = useState({ id: save.selected, color: save.cars[save.selected]?.color || "#fff" });
  const shownDaily = useRef(false);
  const screenRef = useRef(screen);
  screenRef.current = screen;

  useEffect(() => { document.documentElement.lang = save.settings.lang; }, [save.settings.lang]);
  useEffect(() => { sound.applyVolumes(); }, [save.settings.volMaster, save.settings.volMusic, save.settings.volSfx, save.settings.volEngine]);

  // ses ve müzik
  useEffect(() => {
    const h = () => {
      sound.init();
      if (screenRef.current !== "race") sound.startMusic();
    };
    window.addEventListener("pointerdown", h);
    window.addEventListener("keydown", h);
    return () => { window.removeEventListener("pointerdown", h); window.removeEventListener("keydown", h); };
  }, []);
  useEffect(() => {
    if (screen === "race") sound.stopMusic();
    else if (sound.ctx) sound.startMusic();
  }, [screen]);

  // günlük ödül
  useEffect(() => {
    if (screen === "menu" && !shownDaily.current && dailyStatus(save).claimable) {
      shownDaily.current = true;
      const t = setTimeout(() => setOverlay("daily"), 800);
      return () => clearTimeout(t);
    }
  }, [screen, save]);

  const onPreview = useCallback((id: string, color: string) => setPreview((p) => (p.id === id && p.color === color ? p : { id, color })), []);

  const startRace = (trackId: string, laps: number) => {
    const sel = save.selected;
    const owned = save.cars[sel];
    const cfg: RaceConfig = { carId: sel, color: owned.color, mods: owned.mods, trackId, laps, level: save.level };
    setRace({ cfg, id: Date.now() });
    setScreen("race");
  };
  const restart = () => {
    if (!race) return;
    const sel = save.selected;
    const owned = save.cars[sel];
    const cfg: RaceConfig = { ...race.cfg, carId: sel, color: owned.color, mods: owned.mods, level: save.level };
    setRace({ cfg, id: Date.now() });
  };

  const selOwned = save.cars[save.selected];
  const stageCar = screen === "garage" ? preview.id : save.selected;
  const stageColor = screen === "garage" ? preview.color : selOwned?.color || "#fff";
  const mode: StageMode = screen === "garage" ? "garage" : screen === "map" ? "map" : "menu";

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#04060c]">
      {screen !== "race" && <StageHost carId={stageCar} color={stageColor} mode={mode} />}

      {screen === "onboarding" && <Onboarding onDone={() => setScreen("menu")} />}
      {screen === "menu" && <Menu onRace={() => setScreen("garage")} onProfile={() => setOverlay("profile")} onSettings={() => setOverlay("settings")} onDaily={() => setOverlay("daily")} />}
      {screen === "garage" && <Garage onBack={() => setScreen("menu")} onPlay={() => setScreen("map")} onPreview={onPreview} />}
      {screen === "map" && <MapSelect onBack={() => setScreen("garage")} onStart={startRace} />}
      {screen === "race" && race && (
        <RaceScreen key={race.id} cfg={race.cfg} onMenu={() => setScreen("menu")} onGarage={() => setScreen("garage")} onRestart={restart} />
      )}

      {overlay === "settings" && <Settings onClose={() => setOverlay(null)} />}
      {overlay === "profile" && <Profile onClose={() => setOverlay(null)} />}
      {overlay === "daily" && <Daily onClose={() => setOverlay(null)} />}
      <ToastHost />
    </div>
  );
}
