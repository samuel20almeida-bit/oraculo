"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Modality } from "@/core/modalities";
import { api, dateLong, ENV_COPY, epsilonLabel, money, type Environment } from "@/lib/format";
import type { BudgetStatus, NextContest } from "@/server/services";

interface Props {
  modalities: Modality[];
  defaultEnvironment: Environment;
  playSequence: boolean;
  budget: BudgetStatus;
  precisions: number[];
}

const MAX = 50;

function rule(m: Modality): string {
  return m.pools.map((p, i) => `${p.pick} ${i === 0 ? "dezenas" : p.label.toLowerCase()} de ${String(p.min).padStart(p.pad, "0")} a ${p.max}`).join(" + ");
}

/** Converte ISO → valor de <input type="datetime-local"> no fuso do navegador. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function ConsultaFlow({ modalities, defaultEnvironment, playSequence, budget, precisions }: Props) {
  const router = useRouter();
  const [environment, setEnvironment] = useState<Environment>(defaultEnvironment);
  const [modality, setModality] = useState<Modality | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [contest, setContest] = useState<NextContest | null>(null);
  const [contestNumber, setContestNumber] = useState("");
  const [drawAt, setDrawAt] = useState("");
  const [quantity, setQuantity] = useState(3);
  const [epsilon, setEpsilon] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!modality) return;
    let cancelled = false;
    api<NextContest>(`/api/contests/next?modality=${modality.id}&environment=${environment}`)
      .then((c) => {
        if (cancelled) return;
        setContest(c);
        setContestNumber(c.contestNumber ? String(c.contestNumber) : "");
        setDrawAt(toLocalInput(c.drawAt));
      })
      .catch((e) => !cancelled && setError((e as Error).message));
    return () => { cancelled = true; };
  }, [modality, environment]);

  const real = environment === "real";
  const cost = modality && real && modality.currency === "BRL" ? modality.priceCents * quantity : 0;
  const overBudget = real && budget.limitCents !== null && budget.spentCents + cost > budget.limitCents;
  const contestReady = !!contest && (!real || (Number(contestNumber) > 0 && !!drawAt));

  async function consult() {
    if (!modality) return;
    setBusy(true);
    setError(null);
    try {
      const { prediction } = await api<{ prediction: { id: string } }>("/api/consultations", {
        method: "POST",
        body: {
          modalityId: modality.id, environment, quantity,
          ...(real ? { contestNumber: Number(contestNumber), drawAt: new Date(drawAt).toISOString() } : { epsilon }),
        },
      });
      router.push(`/revelacao/${prediction.id}${playSequence ? "?sequencia=1" : ""}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-light">Nova simulação</h1>

      <fieldset>
        <legend className="label">Ambiente</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["real", "ficcional"] as Environment[]).map((env) => (
            <label key={env} className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${environment === env ? (env === "real" ? "border-azul bg-surface" : "border-rubro bg-surface") : "border-line"}`}>
              <input type="radio" name="environment" className="sr-only" checked={environment === env} onChange={() => { if (env !== environment) setContest(null); setEnvironment(env); setError(null); }} />
              <span className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${env === "real" ? "bg-azul" : "bg-rubro"}`} aria-hidden="true" />
                {ENV_COPY[env].name}
              </span>
              <span className="mt-1 block text-sm leading-snug text-mute">
                {env === "real" ? "Simulação por sorteio uniforme. Sem vantagem sobre o acaso." : "Previsão de um sorteio simulado, com estado inicial conhecido."}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <ol className="flex gap-2 text-sm" aria-label="Etapas">
        {["Modalidade", "Concurso", "Combinações"].map((label, i) => (
          <li key={label} aria-current={step === i + 1 ? "step" : undefined}
            className={`flex-1 border-t-2 pt-2 ${step >= i + 1 ? "border-gold text-ivory" : "border-line text-mute"}`}>
            <span className="num">{i + 1}.</span> {label}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {modalities.map((m) => (
            <li key={m.id}>
              <button className="panel w-full text-left hover:border-gold" onClick={() => { if (m !== modality) setContest(null); setModality(m); setStep(2); setError(null); }}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-xl">{m.name}</span>
                  <span className="text-sm text-mute">{m.country}</span>
                </span>
                <span className="mt-1 block text-sm leading-snug text-mute">{rule(m)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === 2 && modality && (
        <section className="panel space-y-4">
          <h2 className="text-xl">{modality.name}</h2>
          {!contest ? <p className="text-mute">Identificando o próximo concurso…</p> : real ? (
            <>
              <div>
                <label className="label" htmlFor="numero">Número do concurso</label>
                <input id="numero" className="field num" inputMode="numeric" value={contestNumber} placeholder="Conforme o operador"
                  onChange={(e) => setContestNumber(e.target.value.replace(/\D/g, "").slice(0, 6))} />
              </div>
              <div>
                <label className="label" htmlFor="data">Data e hora do sorteio</label>
                <input id="data" type="datetime-local" className="field num" value={drawAt} onChange={(e) => setDrawAt(e.target.value)} />
              </div>
              <p className="text-sm text-mute">{contest.note}</p>
            </>
          ) : (
            <>
              <p><span className="num text-4xl font-light">nº {contest.contestNumber}</span></p>
              <p className="text-mute">Sorteio simulado previsto para {dateLong(contest.drawAt)}. {contest.note}</p>
            </>
          )}
          <div className="flex gap-2">
            <button className="btn btn-secondary" onClick={() => setStep(1)}>Voltar</button>
            <button className="btn btn-primary flex-1" disabled={!contestReady} onClick={() => setStep(3)}>Continuar</button>
          </div>
        </section>
      )}

      {step === 3 && modality && contest && (
        <section className="panel space-y-5">
          <div>
            <h2 className="text-xl">{modality.name} <span className="num text-mute">nº {real ? contestNumber : contest.contestNumber}</span></h2>
            <p className="text-sm text-mute">{rule(modality)}</p>
          </div>
          <div>
            <span className="label" id="qtd">Quantidade de jogos</span>
            <div className="flex items-center gap-3" role="group" aria-labelledby="qtd">
              <button className="btn btn-secondary w-12 px-0 text-xl" aria-label="Um jogo a menos" disabled={quantity <= 1} onClick={() => setQuantity((q) => q - 1)}>−</button>
              <output className="num w-14 text-center text-3xl font-light" aria-live="polite">{quantity}</output>
              <button className="btn btn-secondary w-12 px-0 text-xl" aria-label="Um jogo a mais" disabled={quantity >= MAX} onClick={() => setQuantity((q) => q + 1)}>+</button>
            </div>
          </div>
          {!real && (
            <div>
              <label className="label" htmlFor="eps">Precisão da Reconstrução Causal</label>
              <select id="eps" className="field" value={epsilon} onChange={(e) => setEpsilon(Number(e.target.value))}>
                {precisions.map((p) => (
                  <option key={p} value={p}>{p === 0 ? "Exata (premissa do filme)" : `Erro de medição de ${epsilonLabel(p)}`}</option>
                ))}
              </select>
              <p className="mt-1.5 text-sm text-mute">Com qualquer erro de medição, o caos corrói a previsão. Experimente.</p>
            </div>
          )}
          {real && (
            <p className={overBudget ? "text-rubro" : "text-mute"}>
              {modality.currency === "BRL"
                ? <>Se você apostar estes jogos: <span className="num text-ivory">{money(cost)}</span>.{" "}
                    {budget.limitCents !== null && (overBudget
                      ? `Ultrapassa o que resta do seu orçamento (${money(Math.max(0, budget.limitCents - budget.spentCents))}).`
                      : `Restam ${money(budget.limitCents - budget.spentCents - cost)} no mês.`)}</>
                : "Modalidade internacional: fora do orçamento em reais."}
            </p>
          )}
          {error && <p role="alert" className="text-rubro">{error}</p>}
          <div className="flex gap-2">
            <button className="btn btn-secondary" onClick={() => setStep(2)}>Voltar</button>
            <button className="btn btn-primary flex-1" disabled={busy || (overBudget && budget.block)} onClick={consult}>
              {busy ? "Registrando…" : "Gerar combinações"}
            </button>
          </div>
          <p className="text-sm text-mute">
            As combinações são registradas com data e hora antes do sorteio e ficam salvas no histórico.
          </p>
        </section>
      )}
      {step !== 3 && error && <p role="alert" className="text-rubro">{error}</p>}
    </div>
  );
}
