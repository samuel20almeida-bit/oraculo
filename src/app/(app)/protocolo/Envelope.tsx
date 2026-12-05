"use client";
import { useState, useSyncExternalStore } from "react";

const OPEN_KEY = "oraculo:protocolo:aberto", DONE_KEY = "oraculo:protocolo:feitos";

const subscribe = () => () => undefined;
function safeList(json: string): string[] {
  try { const v: unknown = JSON.parse(json); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; }
}

export interface Step { id: string; title: string; text: string }
export interface Phase { when: string; title: string; steps: Step[] }

/** O envelope: lacrado até a pessoa romper o lacre; depois, a lista dos sete dias com o que já foi feito. */
export function Envelope({ phases }: { phases: Phase[] }) {
  // O que está guardado neste aparelho vale até a pessoa mexer nesta visita.
  const stored = useSyncExternalStore(subscribe, () => { try { return `${localStorage.getItem(OPEN_KEY) ?? ""}|${localStorage.getItem(DONE_KEY) ?? "[]"}`; } catch { return "|[]"; } }, () => "|[]");
  const [opened, setOpen] = useState(false);
  const [changed, setDone] = useState<string[] | null>(null);
  const open = opened || stored.startsWith("1|");
  const done = changed ?? safeList(stored.slice(stored.indexOf("|") + 1));

  function toggle(id: string) {
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    try { localStorage.setItem(DONE_KEY, JSON.stringify(next)); } catch { /* sem armazenamento, vale só nesta visita */ }
    setDone(next);
  }

  if (!open) {
    return (
      <div className="panel text-center" data-envelope="lacrado">
        <svg viewBox="0 0 240 150" className="mx-auto w-56" aria-hidden="true">
          <rect x="6" y="6" width="228" height="138" rx="10" fill="none" stroke="var(--color-gold)" strokeWidth="1.5" />
          <path d="M6 14 120 86 234 14" fill="none" stroke="var(--color-gold)" strokeWidth="1.5" />
          <circle cx="120" cy="88" r="17" fill="var(--color-gold)" />
          <path d="m112 88 6 6 11-12" fill="none" stroke="var(--color-obsidian)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <p className="mt-5 text-lg">Para o dia em que o bolão ganhar.</p>
        <p className="mt-1 text-mute">Você pode abrir agora para saber o que tem dentro, ou guardar para o dia.</p>
        <button className="btn btn-primary mt-5 w-full" onClick={() => { setOpen(true); try { localStorage.setItem(OPEN_KEY, "1"); } catch { /* idem */ } }}>Romper o lacre</button>
      </div>
    );
  }
  const total = phases.reduce((n, p) => n + p.steps.length, 0);
  return (
    <div className="space-y-6" data-envelope="aberto">
      <p className="text-sm text-mute"><span className="num">{done.length}</span> de <span className="num">{total}</span> passos feitos</p>
      {phases.map((p) => (
        <section key={p.when} className="panel" aria-labelledby={`fase-${p.when}`}>
          <p className="text-sm text-gold">{p.when}</p>
          <h2 id={`fase-${p.when}`} className="mt-1 text-lg">{p.title}</h2>
          <ul className="mt-3 border-t border-line">
            {p.steps.map((s) => (
              <li key={s.id} className="border-b border-line py-3 last:border-b-0">
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" className="mt-1.5 h-5 w-5 shrink-0 accent-[var(--color-gold)]" checked={done.includes(s.id)} onChange={() => toggle(s.id)} />
                  <span>
                    <span className={`block ${done.includes(s.id) ? "text-mute line-through" : ""}`}>{s.title}</span>
                    <span className="mt-1 block text-sm leading-snug text-mute">{s.text}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-sm text-mute">Regras, limites e prazos são os da Caixa e podem mudar: confirme no site das Loterias Caixa ou na agência antes de agir. Para valores altos, fale com um contador ou advogado antes de dividir o dinheiro.</p>
    </div>
  );
}
