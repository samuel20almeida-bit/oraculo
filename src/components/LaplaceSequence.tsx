"use client";
import { useEffect, useState } from "react";
import type { PipelineStep } from "@/server/services";

/**
 * Sequência Laplace — assinatura visual da revelação.
 * 0 inicialização · 1 processamento · 2 convergência · 3 revelação.
 * As linhas exibidas são as etapas reais do registro, já concluídas no
 * servidor: a animação reproduz o processamento, não o simula.
 */
const STAGES = ["Inicialização", "Processamento", "Convergência", "Revelação"];
const AT = [0, 900, 3400, 4600, 5300];

export function LaplaceSequence({ steps, recordHash, onDone }: { steps: PipelineStep[]; recordHash: string; onDone: () => void }) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { onDone(); return; }
    const timers = [1, 2, 3].map((s) => window.setTimeout(() => setStage(s), AT[s]));
    timers.push(window.setTimeout(onDone, AT[4]));
    return () => timers.forEach(clearTimeout);
  }, [onDone]);

  const perLine = (AT[2] - AT[1] - 300) / Math.max(1, steps.length);
  return (
    <div data-stage={stage} className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-obsidian px-5 transition-opacity duration-500 ${stage === 3 ? "opacity-0" : ""}`}
      role="status" aria-label="Sequência Laplace em andamento">
      <svg viewBox="0 0 320 320" className="w-[min(72vw,300px)]" aria-hidden="true">
        {[{ rx: 138, ry: 46, rot: -30, dur: "9s" }, { rx: 138, ry: 46, rot: 30, dur: "13s" }, { rx: 96, ry: 96, rot: 0, dur: "7s" }].map((o, i) => (
          <g key={i} className="seq-orbit">
            <g style={{ animationDuration: o.dur, animationDirection: i === 1 ? "reverse" : "normal" }}>
              <g transform={`rotate(${o.rot} 160 160)`}>
                <ellipse cx="160" cy="160" rx={o.rx} ry={o.ry} fill="none" stroke="#d9bc75" strokeOpacity=".35" strokeWidth="1" />
                <circle cx={160 + o.rx} cy="160" r="3.2" fill="#d9bc75" />
              </g>
            </g>
          </g>
        ))}
        <circle className="seq-pole" cx="30" cy="160" r="6" fill="#6c9bff" style={{ "--to-x": "124px" } as React.CSSProperties} />
        <circle className="seq-pole" cx="290" cy="160" r="6" fill="#f0575b" style={{ "--to-x": "-124px" } as React.CSSProperties} />
        <circle className="seq-flare" cx="160" cy="160" r="40" fill="#d9bc75" />
        <circle className="seq-nucleus" cx="160" cy="160" r="11" fill="#d9bc75" />
      </svg>

      <p className="mt-6 text-lg tracking-[0.2em] text-gold">{STAGES[stage]}</p>
      <ul className="mt-4 h-40 w-full max-w-sm space-y-1 overflow-hidden font-mono text-[0.7rem] leading-snug text-mute">
        {stage >= 1 && steps.map((s, i) => (
          <li key={s.step} className="seq-line truncate" style={{ animationDelay: `${i * perLine}ms` }}>
            <span className="text-gold">{String(s.step).padStart(2, "0")}</span> {s.label}: {s.detail}
          </li>
        ))}
        {stage >= 2 && <li className="seq-line truncate text-ivory">sha256 {recordHash}</li>}
      </ul>

      <button className="btn btn-line mt-6" onClick={onDone}>Ver dezenas agora</button>
    </div>
  );
}
