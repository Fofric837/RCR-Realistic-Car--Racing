import { useState } from "react";
import { DAILY_REWARDS, dailyAmount, fmtMoney } from "../game/data";
import { claimDaily } from "../game/progress";
import { dailyStatus, toast, useL, useSave } from "../game/store";
import { Btn, Modal } from "./common";

export default function Daily({ onClose }: { onClose: () => void }) {
  const l = useL();
  const s = useSave();
  const st = dailyStatus(s);
  const [got, setGot] = useState(0);
  const today = st.claimable ? st.day : (s.daily.streak - 1 + 7) % 7;
  return (
    <Modal title={l("GÜNLÜK GİRİŞ ÖDÜLÜ", "DAILY LOGIN REWARD")} icon="🎁" onClose={onClose}>
      <div className="p-5">
        <p className="mb-4 text-center text-slate-300">{l("Her gün giriş yap, seriyi bozma! 7. gün büyük ödül seni bekliyor.", "Log in every day and keep the streak! A big prize awaits on day 7.")}</p>
        <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-7">
          {DAILY_REWARDS.map((_, i) => {
            const claimed = st.claimable ? i < st.day : i <= today;
            const isToday = st.claimable && i === st.day;
            return (
              <div key={i} className={`relative flex flex-col items-center rounded-xl p-2.5 text-center ${isToday ? "anim-glow bg-gradient-to-b from-amber-400/30 to-orange-500/20 ring-2 ring-amber-400" : claimed ? "bg-emerald-500/15 ring-1 ring-emerald-400/40" : "bg-white/5"} ${i === 6 ? "col-span-2 sm:col-span-1" : ""}`}>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{l("Gün", "Day")} {i + 1}</div>
                <div className="my-1 text-3xl">{i === 6 ? "💎" : claimed ? "✅" : "💵"}</div>
                <div className="font-display text-sm font-black text-amber-300">{fmtMoney(dailyAmount(i, s.level))}</div>
              </div>
            );
          })}
        </div>
        <div className="mt-5 text-center text-sm text-slate-400">{l("Mevcut seri", "Current streak")}: <b className="text-white">{s.daily.streak}</b> {l("gün", "days")}</div>
        <div className="mt-4 flex justify-center">
          {st.claimable ? (
            <Btn variant="gold" size="xl" onClick={() => { const a = claimDaily(); setGot(a); toast(`+${fmtMoney(a)}`, "🎁"); setTimeout(onClose, 900); }}>🎁 {l("Ödülü Al", "Claim Reward")} · {fmtMoney(dailyAmount(st.day, s.level))}</Btn>
          ) : (
            <div className="rounded-xl bg-white/5 px-6 py-3 text-center font-bold text-slate-300">{got ? `+${fmtMoney(got)} ✓` : l("Bugünkü ödülü aldın. Yarın tekrar gel!", "You already claimed today. Come back tomorrow!")}</div>
          )}
        </div>
      </div>
    </Modal>
  );
}
