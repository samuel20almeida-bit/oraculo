"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { standings, tierName } from "@/core/noite";
import { brDay } from "@/lib/format";

interface TargetView { key: string; modalityId: string; modality: string; drawDate: string; games: number[][]; minPrize: number; total: number }

const two = (n: number) => String(n).padStart(2, "0");
const FIRST = 10;
const subscribe = () => () => undefined;

/** A sala em si: espera o resultado, revela dezena por dezena e fecha com o resumo do grupo. */
export function Room({ token, name, target, order, rehearsal, drawDay, stepMs }: {
  token: string; name: string; target: TargetView; order: number[] | null; rehearsal: { contest: number; date: string } | null; drawDay: boolean; stepMs: number;
}) {
  const router = useRouter();
  const seenKey = `oraculo:noite:${token}:${target.key}`;
  // Quem já assistiu a este sorteio volta direto ao resultado.
  const watched = useSyncExternalStore(subscribe, () => { try { return !rehearsal && localStorage.getItem(seenKey) === "1"; } catch { return false; } }, () => false);
  // null: segue o que já foi assistido; -1: ainda não começou; total: tudo revelado.
  const [step, setShown] = useState<number | null>(null);
  const shown = step ?? (watched && order ? order.length : -1);

  // No dia do sorteio, enquanto o resultado não chega, a sala pergunta de novo a cada 30 segundos.
  useEffect(() => {
    if (order || !drawDay) return;
    const t = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(t);
  }, [order, drawDay, router]);

  useEffect(() => {
    if (!order || shown < 0 || shown >= order.length) return;
    const t = setTimeout(() => setShown(shown + 1), stepMs);
    return () => clearTimeout(t);
  }, [order, shown, stepMs]);

  const done = Boolean(order) && shown >= (order?.length ?? 0);
  useEffect(() => {
    if (!done || rehearsal) return;
    try { localStorage.setItem(seenKey, "1"); } catch { /* idem */ }
  }, [done, rehearsal, seenKey]);

  const revealed = useMemo(() => (order && shown > 0 ? order.slice(0, shown) : []), [order, shown]);
  const table = useMemo(() => standings(target.games, revealed, target.total, target.modalityId, target.minPrize), [target, revealed]);
  const lit = new Set(revealed);
  const last = revealed[revealed.length - 1];
  const minTier = tierName(target.modalityId, target.minPrize) ?? `${target.minPrize} acertos`;
  const best = table[0];
  const winners = table.filter((g) => g.hits >= target.minPrize);
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  const games = (rows: typeof table) => (
    <ul className="space-y-2">
      {rows.map((g) => (
        <li key={g.index} data-noite-jogo data-acertos={g.hits} className={`rounded-xl border p-3 transition-colors ${g.hits >= target.minPrize ? "border-gold" : "border-line"}`}>
          <p className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-mute">Jogo <span className="num">{g.index + 1}</span></span>
            <span className={g.hits >= target.minPrize ? "text-gold" : "text-mute"}>
              {shown < 0 ? "" : g.tier ? `${g.tier}${g.tier.includes("acertos") ? "" : ` · ${plural(g.hits, "acerto", "acertos")}`}` : g.missing !== null ? `${plural(g.hits, "acerto", "acertos")} · ${g.missing === 1 ? "falta 1" : `faltam ${g.missing}`} para ${minTier.includes("acertos") ? minTier : `a ${minTier}`}` : plural(g.hits, "acerto", "acertos")}
            </span>
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {g.game.map((n) => (
              <li key={n} className={`dezena ${target.games[0].length > 10 ? "h-9 w-9 text-sm" : "h-11 w-10 text-lg"} ${lit.has(n) ? "dezena-hit" : "text-ivory"}`}>{two(n)}{lit.has(n) && <span className="sr-only"> (acerto)</span>}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );

  if (!order) {
    return (
      <div className="space-y-6" data-noite="espera">
        <div className="panel" role="status">
          <p className="text-lg">{drawDay ? "Aguardando o resultado" : `O sorteio é em ${brDay(target.drawDate)}`}</p>
          <p className="mt-1 text-mute">As dezenas entram aqui assim que o resultado é publicado. Deixe esta página aberta ou volte depois do sorteio.</p>
          {drawDay && <p className="caret mt-4 text-gold" aria-hidden="true">&nbsp;</p>}
        </div>
        <section aria-labelledby="jogos-grupo">
          <h2 id="jogos-grupo" className="mb-3 text-lg">{plural(target.games.length, "jogo", "jogos")} do grupo</h2>
          {games(table.slice(0, FIRST))}
          {table.length > FIRST && <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center text-sm text-mute">Ver os outros {table.length - FIRST}</summary><div className="mt-2">{games(table.slice(FIRST))}</div></details>}
        </section>
      </div>
    );
  }

  const shareText = `${name}: ${winners.length ? `${plural(winners.length, "jogo premiado", "jogos premiados")}, o melhor com ${best.tier ?? plural(best.hits, "acerto", "acertos")}` : `nenhum jogo premiado, o melhor fez ${plural(best.hits, "acerto", "acertos")}`} no sorteio de ${brDay(target.drawDate)} (${target.modality}). Dezenas: ${[...order].sort((a, b) => a - b).map(two).join(" ")}.\n${typeof window !== "undefined" ? `${window.location.origin}/bolao/${token}/noite?s=${target.key}` : ""}`;

  return (
    <div className="space-y-6" data-noite={done ? "fim" : shown < 0 ? "pronta" : "revelando"}>
      {rehearsal && <p className="rounded-xl border border-dashed border-line p-3 text-sm text-mute" data-noite-ensaio>Ensaio com o concurso <span className="num">{rehearsal.contest}</span>, de <span className="num">{brDay(rehearsal.date)}</span>. Serve para o grupo ver como a sala funciona.</p>}
      <section aria-label="Dezenas sorteadas" className="panel text-center">
        <ul className="flex flex-wrap justify-center gap-2" aria-live="polite">
          {order.map((n, i) => (
            <li key={i} data-noite-bola className={`dezena ${order.length > 10 ? "h-10 w-10 text-base" : "h-14 w-12 text-2xl"} ${i < shown ? `dezena-hit ${n === last && !done ? "dezena-in" : ""}` : "text-mute"}`}>{i < shown ? two(n) : "·"}</li>
          ))}
        </ul>
        {shown < 0 ? (
          <button className="btn btn-primary mt-5 w-full" onClick={() => setShown(0)} data-noite-comecar>Acompanhar o sorteio</button>
        ) : (
          <p className="mt-4 text-sm text-mute"><span className="num">{Math.min(shown, order.length)}</span> de <span className="num">{order.length}</span> dezenas</p>
        )}
      </section>

      {done && (
        <section className="panel space-y-3" data-noite-fim aria-labelledby="resumo-noite">
          <h2 id="resumo-noite" className="text-lg">{winners.length ? plural(winners.length, "jogo premiado", "jogos premiados") : "Nenhum jogo premiado neste sorteio"}</h2>
          <p className="text-mute">
            {winners.length
              ? `O melhor jogo do grupo fez ${best.tier ?? plural(best.hits, "acerto", "acertos")}. A divisão por cota aparece na página do bolão quando o valor do prêmio for informado.`
              : `O melhor jogo do grupo fez ${plural(best.hits, "acerto", "acertos")}. A menor faixa premiada é ${minTier.includes("acertos") ? minTier : `a ${minTier}`}.`}
          </p>
          {!rehearsal && <a className="btn btn-primary w-full" target="_blank" rel="noopener noreferrer" data-noite-enviar href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}>Mandar o resultado no grupo</a>}
          <button className="min-h-11 text-sm text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={() => setShown(-1)}>Ver de novo</button>
        </section>
      )}

      <section aria-labelledby="jogos-grupo">
        <h2 id="jogos-grupo" className="mb-3 text-lg">{plural(target.games.length, "jogo", "jogos")} do grupo</h2>
        {games(table.slice(0, FIRST))}
        {table.length > FIRST && <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center text-sm text-mute">Ver os outros {table.length - FIRST}</summary><div className="mt-2">{games(table.slice(FIRST))}</div></details>}
      </section>
    </div>
  );
}
