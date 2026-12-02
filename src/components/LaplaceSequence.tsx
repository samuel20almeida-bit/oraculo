"use client";
import { useEffect, useState } from "react";
import type { PipelineStep } from "@/server/services";
import { Sphere } from "./Sphere";

/**
 * Sequência Laplace — assinatura visual da revelação.
 * 0 inicialização · 1 processamento · 2 convergência · 3 revelação.
 * As linhas exibidas são as etapas reais do registro, já concluídas no
 * servidor: a animação reproduz o processamento, não o simula. É breve,
 * opcional e pode ser pulada a qualquer momento.
 */
const STAGES = ["Inicialização", "Processamento", "Convergência", "Revelação"];
const AT = [0, 900, 3400, 4700, 5400];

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
    <div data-stage={stage} className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-obsidian px-6 transition-opacity duration-300 ${stage === 3 ? "opacity-0" : ""}`}
      role="status" aria-label="Sequência Laplace em andamento">
      <h2 className="text-2xl font-light">Sequência Laplace</h2>
      <Sphere className="w-[min(78vw,320px)]" />
      <p className="num text-sm uppercase tracking-[0.18em] text-gold">{STAGES[stage]}</p>
      <ul className="num mt-4 h-36 w-full max-w-sm space-y-1 overflow-hidden text-[0.68rem] leading-snug text-mute">
        {stage >= 1 && steps.map((s, i) => (
          <li key={s.step} className="seq-line truncate" style={{ animationDelay: `${i * perLine}ms` }}>
            <span className="text-gold">{String(s.step).padStart(2, "0")}</span> {s.label}: {s.detail}
          </li>
        ))}
        {stage >= 2 && <li className="seq-line truncate text-ivory">sha256 {recordHash}</li>}
      </ul>
      <button className="btn btn-secondary mt-5 w-full max-w-xs" onClick={onDone}>Mostrar agora</button>
    </div>
  );
}
