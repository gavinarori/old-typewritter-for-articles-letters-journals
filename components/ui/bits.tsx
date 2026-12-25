"use client";
import { useId, type ReactNode } from "react";

export function Switch({ label, checked, onChange, hint, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <span className="min-w-0">
        <span id={id} className="block">{label}</span>
        {hint && <span className="block text-[15px] leading-snug text-dim">{hint}</span>}
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={id} disabled={disabled} className="switch disabled:opacity-40" onClick={() => onChange(!checked)} />
    </div>
  );
}

export function Slide({ label, value, onChange, ends, track, disabled }: { label: string; value: number; onChange: (v: number) => void; ends: [string, string]; track?: string; disabled?: boolean }) {
  const id = useId();
  const pct = Math.round(value * 100);
  return (
    <div className="py-1">
      <label htmlFor={id} className="block">{label}</label>
      <input
        id={id} type="range" min={0} max={100} step={1} value={pct} disabled={disabled} className="slide" aria-valuetext={`${pct}%`}
        style={{ "--at": `${pct}%`, ...(track ? { "--track": track } : {}) } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
      />
      <div className="-mt-0.5 flex justify-between text-[15px] text-dim"><span>{ends[0]}</span><span>{ends[1]}</span></div>
    </div>
  );
}

export function Choices<T extends string>({ label, value, options, onChange, columns = 2 }: { label: string; value: T; options: { id: T; name: ReactNode }[]; onChange: (v: T) => void; columns?: number }) {
  const id = useId();
  return (
    <div className="py-1">
      <div id={id} className="mb-1.5">{label}</div>
      <div role="radiogroup" aria-labelledby={id} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        onKeyDown={(e) => {
          const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          const i = (options.findIndex((o) => o.id === value) + d + options.length) % options.length;
          onChange(options[i].id);
          (e.currentTarget.children[i] as HTMLElement).focus();
        }}>
        {options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={o.id === value} tabIndex={o.id === value ? 0 : -1} className="choice" onClick={() => onChange(o.id)}>{o.name}</button>
        ))}
      </div>
    </div>
  );
}
