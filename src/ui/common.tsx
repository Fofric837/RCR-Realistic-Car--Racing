import { ReactNode, ButtonHTMLAttributes, useEffect } from "react";
import { sound } from "../game/audio";
import { fmtMoney } from "../game/data";
import { useSave, useToasts, useL } from "../game/store";

type Variant = "primary" | "ghost" | "danger" | "good" | "gold";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 shadow-[0_0_24px_rgba(34,211,238,0.35)]",
  ghost: "bg-white/8 text-slate-100 hover:bg-white/15 border border-white/10",
  danger: "bg-gradient-to-r from-rose-600 to-red-700 text-white hover:from-rose-500 hover:to-red-600",
  good: "bg-gradient-to-r from-emerald-500 to-green-600 text-white hover:from-emerald-400 hover:to-green-500 shadow-[0_0_20px_rgba(52,211,153,0.3)]",
  gold: "bg-gradient-to-r from-amber-400 to-orange-500 text-slate-900 hover:from-amber-300 hover:to-orange-400 shadow-[0_0_24px_rgba(251,191,36,0.4)]",
};

export function Btn({ variant = "ghost", size = "md", className = "", onClick, children, disabled, ...rest }: {
  variant?: Variant; size?: "sm" | "md" | "lg" | "xl"; children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const sz = { sm: "px-3 py-1.5 text-sm", md: "px-5 py-2.5 text-base", lg: "px-7 py-3 text-lg", xl: "px-10 py-4 text-2xl" }[size];
  return (
    <button
      {...rest}
      disabled={disabled}
      onClick={(e) => { sound.init(); sound.click(); onClick?.(e); }}
      onMouseEnter={() => sound.hover()}
      className={`relative overflow-hidden rounded-lg font-bold uppercase tracking-wider transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:grayscale ${VARIANTS[variant]} ${sz} ${className}`}
    >
      {children}
    </button>
  );
}

export function Modal({ title, onClose, children, wide, icon }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean; icon?: string }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm anim-fade" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`glass anim-up flex max-h-[94vh] w-full ${wide ? "max-w-6xl" : "max-w-xl"} flex-col overflow-hidden rounded-2xl`}>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <h2 className="font-display text-lg font-black tracking-wider text-cyan-300 sm:text-xl">{icon && <span className="mr-2">{icon}</span>}{title}</h2>
          {onClose && (
            <button onClick={() => { sound.back(); onClose(); }} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-xl text-slate-200 transition hover:bg-rose-500/80">✕</button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; icon?: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-white/10 px-3 pt-2">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => { sound.click(); onChange(t.id); }}
          className={`whitespace-nowrap rounded-t-lg px-4 py-2.5 text-sm font-bold uppercase tracking-wider transition sm:text-base ${value === t.id ? "bg-cyan-500/20 text-cyan-300 shadow-[inset_0_-2px_0_#22d3ee]" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"}`}
        >
          {t.icon && <span className="mr-1.5">{t.icon}</span>}{t.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => { sound.click(); onChange(!value); }} className={`relative h-7 w-13 shrink-0 rounded-full transition ${value ? "bg-cyan-500 shadow-[0_0_14px_rgba(34,211,238,0.6)]" : "bg-white/15"}`} style={{ width: 52 }}>
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${value ? "left-[27px]" : "left-1"}`} />
    </button>
  );
}

export function Slider({ value, min, max, step = 0.01, onChange, fmt }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <div className="flex w-full items-center gap-3 sm:w-64">
      <input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
      <span className="w-14 text-right font-display text-xs text-cyan-300">{fmt ? fmt(value) : Math.round(value * 100) + "%"}</span>
    </div>
  );
}

export function Seg<T extends string | number>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-lg bg-black/30 p-1">
      {options.map((o) => (
        <button
          key={String(o.id)}
          onClick={() => { sound.click(); onChange(o.id); }}
          className={`rounded-md px-3 py-1.5 text-sm font-bold uppercase tracking-wide transition ${value === o.id ? "bg-cyan-500 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.5)]" : "text-slate-300 hover:bg-white/10"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Row({ label, desc, children }: { label: string; desc?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-white/5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <div className="text-base font-bold text-slate-100">{label}</div>
        {desc && <div className="text-sm leading-snug text-slate-400">{desc}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function Bar({ value, max = 1, color = "#22d3ee", h = 8, label, right }: { value: number; max?: number; color?: string; h?: number; label?: string; right?: string }) {
  const p = Math.max(0, Math.min(1, value / max)) * 100;
  return (
    <div>
      {(label || right) && (
        <div className="mb-1 flex justify-between text-xs font-bold uppercase tracking-wider text-slate-400"><span>{label}</span><span className="text-slate-200">{right}</span></div>
      )}
      <div className="overflow-hidden rounded-full bg-white/10" style={{ height: h }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: p + "%", background: `linear-gradient(90deg, ${color}99, ${color})`, boxShadow: `0 0 10px ${color}88` }} />
      </div>
    </div>
  );
}

export function MoneyChip({ className = "" }: { className?: string }) {
  const money = useSave().money;
  return (
    <div className={`glass flex items-center gap-2 rounded-xl px-4 py-2 ${className}`}>
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-500 text-sm font-black text-slate-900">$</span>
      <span className="font-display text-lg font-black tracking-wide text-amber-300 sm:text-xl">{fmtMoney(money).slice(1)}</span>
    </div>
  );
}

export function ToastHost() {
  const toasts = useToasts();
  return (
    <div className="pointer-events-none fixed left-1/2 top-20 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="glass anim-pop flex items-center gap-3 rounded-xl border-cyan-400/40 px-5 py-3 text-lg font-bold text-white shadow-[0_0_30px_rgba(34,211,238,0.35)]">
          <span className="text-2xl">{t.icon || "✨"}</span>{t.text}
        </div>
      ))}
    </div>
  );
}

export function BackBtn({ onClick, label }: { onClick: () => void; label?: string }) {
  const l = useL();
  return (
    <Btn onClick={() => { sound.back(); onClick(); }} variant="ghost" size="md">
      ← {label || l("Geri", "Back")}
    </Btn>
  );
}
