import { useState } from "react";
import { AVATARS, COUNTRIES, CarType } from "../game/data";
import { update, updateSettings, useL, useSave } from "../game/store";
import { Btn, Seg } from "./common";

const TYPES: { id: CarType; tr: string; en: string; icon: string }[] = [
  { id: "hatch", tr: "Hatchback", en: "Hatchback", icon: "🚗" },
  { id: "sedan", tr: "Sedan", en: "Sedan", icon: "🚘" },
  { id: "muscle", tr: "Kas Araba", en: "Muscle", icon: "💪" },
  { id: "suv", tr: "SUV", en: "SUV", icon: "🚙" },
  { id: "coupe", tr: "Coupe", en: "Coupe", icon: "🏎️" },
  { id: "super", tr: "Süper Araba", en: "Supercar", icon: "⚡" },
  { id: "hyper", tr: "Hiper Araba", en: "Hypercar", icon: "🚀" },
];

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const l = useL();
  const save = useSave();
  const lang = save.settings.lang;
  const [step, setStep] = useState(0);
  const [name, setName] = useState(save.profile.name);
  const [avatar, setAvatar] = useState(save.profile.avatar);
  const [country, setCountry] = useState(save.profile.country);
  const [age, setAge] = useState(String(save.profile.age || 18));
  const [fav, setFav] = useState<string>(save.profile.favType);
  const [bio, setBio] = useState(save.profile.bio);
  const nameOk = name.trim().length >= 2;
  const ageNum = parseInt(age, 10);
  const ageOk = ageNum >= 8 && ageNum <= 99;

  const finish = () => {
    update((s) => {
      s.profile = { ...s.profile, done: true, name: name.trim().slice(0, 16), avatar, country, age: ageNum, favType: fav, bio: bio.trim().slice(0, 60), createdAt: Date.now() };
    });
    onDone();
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-b from-black/60 via-black/40 to-black/70 p-3 backdrop-blur-[2px]">
      <div className="glass anim-up flex max-h-[96vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl">
        <div className="relative overflow-hidden bg-gradient-to-r from-cyan-600/40 via-blue-700/30 to-fuchsia-700/30 px-6 py-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-display text-3xl font-black tracking-widest text-white drop-shadow-[0_0_18px_rgba(34,211,238,0.7)] sm:text-4xl">APEX RUSH</div>
              <div className="mt-1 text-sm font-semibold uppercase tracking-[0.3em] text-cyan-200">{l("Yarışçı Kaydı", "Driver Registration")}</div>
            </div>
            <Seg options={[{ id: "tr", label: "TR" }, { id: "en", label: "EN" }]} value={lang} onChange={(v) => updateSettings((s) => { s.lang = v as "tr" | "en"; })} />
          </div>
          <div className="mt-4 flex gap-2">
            {[0, 1].map((i) => <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-cyan-400 shadow-[0_0_10px_#22d3ee]" : "bg-white/15"}`} />)}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {step === 0 && (
            <div className="space-y-5 anim-fade">
              <p className="text-lg text-slate-300">{l("Pistlere hoş geldin! Önce seni tanıyalım.", "Welcome to the track! Let's get to know you first.")}</p>
              <label className="block">
                <span className="mb-1 block text-sm font-bold uppercase tracking-wider text-slate-400">{l("Yarışçı adı", "Driver name")}</span>
                <input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} placeholder={l("Adın…", "Your name…")} className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-xl font-bold text-white outline-none focus:border-cyan-400" />
              </label>
              <div>
                <span className="mb-2 block text-sm font-bold uppercase tracking-wider text-slate-400">{l("Avatar", "Avatar")}</span>
                <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
                  {AVATARS.map((a) => (
                    <button key={a} onClick={() => setAvatar(a)} className={`flex aspect-square items-center justify-center rounded-xl text-2xl transition sm:text-3xl ${avatar === a ? "bg-cyan-500/30 ring-2 ring-cyan-400" : "bg-white/8 hover:bg-white/15"}`}>{a}</button>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-sm font-bold uppercase tracking-wider text-slate-400">{l("Ülke", "Country")}</span>
                  <select value={country} onChange={(e) => setCountry(parseInt(e.target.value, 10))} className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-3 text-lg font-semibold text-white outline-none focus:border-cyan-400">
                    {COUNTRIES.map((c, i) => <option key={c.en} value={i}>{c.flag} {lang === "tr" ? c.tr : c.en}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-bold uppercase tracking-wider text-slate-400">{l("Yaş", "Age")}</span>
                  <input type="number" min={8} max={99} value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-lg font-semibold text-white outline-none focus:border-cyan-400" />
                </label>
              </div>
            </div>
          )}
          {step === 1 && (
            <div className="space-y-5 anim-fade">
              <div>
                <span className="mb-2 block text-sm font-bold uppercase tracking-wider text-slate-400">{l("Favori araç türün", "Favourite car type")}</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {TYPES.map((t) => (
                    <button key={t.id} onClick={() => setFav(t.id)} className={`rounded-xl px-3 py-3 text-left transition ${fav === t.id ? "bg-cyan-500/25 ring-2 ring-cyan-400" : "bg-white/8 hover:bg-white/15"}`}>
                      <div className="text-2xl">{t.icon}</div>
                      <div className="font-bold">{lang === "tr" ? t.tr : t.en}</div>
                    </button>
                  ))}
                </div>
              </div>
              <label className="block">
                <span className="mb-1 block text-sm font-bold uppercase tracking-wider text-slate-400">{l("Sloganın (isteğe bağlı)", "Your motto (optional)")}</span>
                <input value={bio} maxLength={60} onChange={(e) => setBio(e.target.value)} placeholder={l("Hız benim yaşam tarzım!", "Speed is my lifestyle!")} className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-lg text-white outline-none focus:border-cyan-400" />
              </label>
              <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-500/15 to-orange-500/10 p-4">
                <div className="mb-1 text-lg font-black uppercase tracking-wider text-amber-300">🎁 {l("Hoş geldin hediyesi", "Welcome gift")}</div>
                <ul className="space-y-1 text-slate-200">
                  <li>💵 <b>$8,000</b> {l("başlangıç parası", "starting cash")}</li>
                  <li>🚗 <b>Kestrel S1</b> {l("başlangıç aracı", "starter car")}</li>
                  <li>📅 {l("Her gün girişte günlük ödül!", "A daily reward every login!")}</li>
                </ul>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
          {step === 0 ? <div className="text-sm text-slate-400">{!nameOk ? l("En az 2 karakterli bir ad gir.", "Enter a name of at least 2 characters.") : !ageOk ? l("Geçerli bir yaş gir (8-99).", "Enter a valid age (8-99).") : ""}</div> : <Btn variant="ghost" onClick={() => setStep(0)}>← {l("Geri", "Back")}</Btn>}
          {step === 0 ? (
            <Btn variant="primary" size="lg" disabled={!nameOk || !ageOk} onClick={() => setStep(1)}>{l("Devam", "Next")} →</Btn>
          ) : (
            <Btn variant="gold" size="lg" onClick={finish}>🏁 {l("Yarışa Başla", "Start Racing")}</Btn>
          )}
        </div>
      </div>
    </div>
  );
}
