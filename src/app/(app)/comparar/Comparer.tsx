"use client";
import { useMemo, useState } from "react";
import { Dezenas } from "@/components/Dezenas";
import { compareGames, parseNumbers, type Comparison } from "@/core/compare";
import { formatNumber, validateGame, type Game, type Modality } from "@/core/modalities";
import { dateTime } from "@/lib/format";

export interface RecordOption { id: string; code: string; modalityId: string; createdAt: string; combination: Game; saved: boolean }

const OWN = "meus-numeros";
/** Frequência em frase: "em 37,9% das vezes" ou "1 vez em 154.518". */
const often = (p: number) => (p >= 0.0001 ? `em ${(p * 100).toLocaleString("pt-BR", { maximumFractionDigits: p < 0.01 ? 3 : 1 })}% das vezes` : `1 vez em ${Math.round(1 / p).toLocaleString("pt-BR")}`);
const pct = (p: number) => (p >= 0.0001 ? `${(p * 100).toLocaleString("pt-BR", { maximumFractionDigits: p < 0.01 ? 3 : 1 })}%` : `1 em ${Math.round(1 / p).toLocaleString("pt-BR")}`);

export function Comparer({ records, modalities, initialA, initialB }: { records: RecordOption[]; modalities: Modality[]; initialA?: string; initialB?: string }) {
  const first = records.find((r) => r.id === initialA) ?? records[0];
  const [aId, setAId] = useState(first.id);
  const a = records.find((r) => r.id === aId) ?? first;
  const m = modalities.find((x) => x.id === a.modalityId)!;
  const sameModality = records.filter((r) => r.modalityId === a.modalityId && r.id !== a.id);
  const [bChoice, setBChoice] = useState(() => (initialB && sameModality.some((r) => r.id === initialB) ? initialB : sameModality[0]?.id ?? OWN));
  // Ao trocar A, a escolha de B só continua valendo se for da mesma modalidade.
  const bId = bChoice === OWN || sameModality.some((r) => r.id === bChoice) ? bChoice : sameModality[0]?.id ?? OWN;
  const [own, setOwn] = useState<string[]>(() => m.pools.map(() => ""));

  const b: { game: Game | null; label: string; errors: string[] } = useMemo(() => {
    if (bId !== OWN) {
      const r = sameModality.find((x) => x.id === bId)!;
      return { game: r.combination, label: r.code, errors: [] };
    }
    const game = m.pools.map((_, i) => parseNumbers(own[i] ?? ""));
    const typed = game.some((g) => g.length > 0);
    const errors = typed ? validateGame(m, game) : [];
    return { game: typed && errors.length === 0 ? game : null, label: "Meus números", errors };
  }, [bId, sameModality, m, own]);

  const result: Comparison | null = useMemo(() => (b.game ? compareGames(m, a.combination, b.game) : null), [m, a, b.game]);
  const option = (r: RecordOption) => `${modalities.find((x) => x.id === r.modalityId)!.name} · ${r.code} · ${dateTime(r.createdAt)}${r.saved ? " · salva" : ""}`;

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="cmp-a">Combinação A</label>
          <select id="cmp-a" className="field" value={a.id} onChange={(e) => setAId(e.target.value)}>
            {records.map((r) => <option key={r.id} value={r.id}>{option(r)}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="cmp-b">Combinação B</label>
          <select id="cmp-b" className="field" value={bId} onChange={(e) => setBChoice(e.target.value)}>
            {sameModality.map((r) => <option key={r.id} value={r.id}>{option(r)}</option>)}
            <option value={OWN}>Meus números (digitar)</option>
          </select>
          {sameModality.length === 0 && <p className="mt-1.5 text-sm text-mute">Não há outra simulação de {m.name}. Digite uma combinação ou faça mais uma simulação.</p>}
        </div>
        {bId === OWN && m.pools.map((p, i) => (
          <div key={p.id}>
            <label className="label" htmlFor={`own-${p.id}`}>{p.pick} {i === 0 ? "números" : p.label.toLowerCase()} de {formatNumber(p, p.min)} a {p.max}</label>
            <input id={`own-${p.id}`} className="field num" inputMode="numeric" placeholder="Separados por espaço" value={own[i] ?? ""}
              onChange={(e) => setOwn((cur) => m.pools.map((_, j) => (j === i ? e.target.value : cur[j] ?? "")))} />
          </div>
        ))}
        {b.errors.length > 0 && <p role="alert" className="text-sm text-rubro">{b.errors.join(". ")}.</p>}
      </div>

      {result && b.game && (
        <section aria-label="Resultado da comparação" className="space-y-6">
          <p className="text-center" aria-live="polite">
            <span className="block text-6xl font-light tabular-nums text-gold">{result.totalCommon}</span>
            <span className="text-lg">{result.identical ? "As duas combinações são idênticas." : result.totalCommon === 1 ? "número em comum" : "números em comum"}</span>
          </p>

          <div className="space-y-5">
            <div>
              <p className="mb-2 text-sm text-mute">A · <span className="num">{a.code}</span></p>
              <Dezenas modality={m} game={a.combination} drawn={b.game} />
            </div>
            <div>
              <p className="mb-2 text-sm text-mute">B · {bId === OWN ? b.label : <span className="num">{b.label}</span>}</p>
              <Dezenas modality={m} game={b.game} drawn={a.combination} />
            </div>
          </div>

          {result.pools.map((p) => (
            <div key={p.poolId} className="panel space-y-3">
              {result.pools.length > 1 && <h2 className="text-lg">{p.label}</h2>}
              <p>
                Duas combinações ao acaso têm <span className="num text-ivory">{p.common.length}</span> em comum{" "}
                <span className="num text-ivory">{often(p.probability)}</span>
                {p.common.length > 0 && <> ({p.common.length} ou mais: <span className="num">{often(p.probabilityAtLeast)}</span>)</>}.
                Em média, coincidem em <span className="num text-ivory">{p.expected.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</span>.
              </p>
              <table className="w-full text-left text-[0.95rem]">
                <caption className="sr-only">Chance de cada quantidade de números em comum</caption>
                <thead className="text-sm text-mute"><tr><th className="py-1 font-normal">Em comum</th><th className="text-right font-normal">Chance</th></tr></thead>
                <tbody className="num">
                  {p.distribution.map((prob, k) => (prob > 0 || k === p.common.length) && (
                    <tr key={k} className={`border-t border-line ${k === p.common.length ? "text-gold" : ""}`} aria-current={k === p.common.length ? "true" : undefined}>
                      <td className="py-1.5">{k}{k === p.common.length && <span className="font-sans text-sm"> (este caso)</span>}</td>
                      <td className="text-right">{pct(prob)}</td>
                    </tr>
                  )).slice(0, 12)}
                </tbody>
              </table>
            </div>
          ))}
          <p className="text-sm text-mute">Coincidências entre combinações acontecem pelo acaso e não indicam tendência.</p>
        </section>
      )}
    </div>
  );
}
