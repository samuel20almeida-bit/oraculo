"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dezenas } from "@/components/Dezenas";
import { NumberPicker } from "@/components/NumberPicker";
import type { Game, Modality } from "@/core/modalities";
import { api, brDay, money } from "@/lib/format";
import type { BetView } from "@/server/bets";

const left = (n: number) => (n === 0 ? "termina hoje" : n === 1 ? "falta 1 dia" : `faltam ${n} dias`);

function hitsText(m: Modality, hits: number[]): string {
  const main = `${hits[0]} ${hits[0] === 1 ? "acerto" : "acertos"}`;
  return hits.length === 1 ? main : `${main}${hits.slice(1).map((h, i) => ` + ${h} em ${m.pools[i + 1].label.toLowerCase()}`).join("")}`;
}

const SECTIONS: { title: string; statuses: BetView["status"][] }[] = [
  { title: "Prêmio a resgatar", statuses: ["resgatar"] },
  { title: "Para conferir", statuses: ["conferir", "decidir"] },
  { title: "Aguardando o sorteio", statuses: ["aguardando"] },
];
const CLOSED: BetView["status"][] = ["sem-premio", "resgatado", "vencido"];

interface Props { bets: BetView[]; modalities: Modality[]; readOnly?: boolean; showSyndicate?: boolean; haptics?: boolean }

/** Jogos registrados, agrupados pelo que falta fazer em cada um. */
export function BetList({ bets, modalities, readOnly = false, showSyndicate = false, haptics }: Props) {
  const router = useRouter();
  const [checking, setChecking] = useState<string | null>(null);
  const [drawn, setDrawn] = useState<Game[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const modality = (id: string) => modalities.find((m) => m.id === id)!;

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      await api("/api/bets", { method: "POST", body });
      setChecking(null);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function openCheck(b: BetView) {
    const m = modality(b.modalityId);
    setDrawn(Array.from({ length: m.drawsPerContest }, () => m.pools.map(() => [])));
    setError(null);
    setChecking(b.id);
  }

  function card(b: BetView) {
    const m = modality(b.modalityId);
    const sameDraw = bets.filter((x) => x.modalityId === b.modalityId && x.drawDate === b.drawDate && x.status !== "resgatado").length;
    const urgent = b.daysLeft !== null && b.daysLeft <= 7;
    const ready = checking === b.id && drawn.every((d) => m.pools.every((p, i) => (d[i]?.length ?? 0) === p.drawn));
    const best = b.drawn && b.hits ? b.drawn.find((d) => m.pools.every((_, i) => d[i].filter((n) => b.game[i].includes(n)).length === b.hits![i])) ?? b.drawn[0] : undefined;
    return (
      <li key={b.id} className="panel space-y-3" data-status={b.status}>
        <div className="flex items-baseline justify-between gap-3">
          <span className="whitespace-nowrap text-lg">{m.name}</span>
          <span className="num text-right text-sm text-mute">{b.contest ? `Concurso ${b.contest} · ` : ""}{brDay(b.drawDate)}</span>
        </div>
        {showSyndicate && b.syndicateName && <p className="text-sm text-mute">Bolão: {b.syndicateName}</p>}
        <Dezenas modality={m} game={b.game} drawn={best} />

        {b.status === "aguardando" && <p className="text-sm text-mute">Sorteio em {brDay(b.drawDate)}.{b.costCents ? ` Valor: ${money(b.costCents, m.currency)}.` : ""}</p>}
        {b.status === "conferir" && (
          <p className="text-sm">
            Ainda não conferido.
            {b.deadline && b.daysLeft !== null && <> Se houver prêmio, o resgate vai até <span className="num">{brDay(b.deadline)}</span>: <span className={urgent ? "text-rubro" : "text-gold"}>{left(b.daysLeft)}</span>.</>}
          </p>
        )}
        {b.status === "decidir" && b.hits && <p className="text-sm"><span className="text-ivory">{hitsText(m, b.hits)}.</span> Este jogo tem prêmio?</p>}
        {b.status === "resgatar" && b.hits && (
          <p className="text-sm">
            <span className="text-gold">{hitsText(m, b.hits)}.</span>
            {b.deadline && b.daysLeft !== null
              ? <> Resgate até <span className="num">{brDay(b.deadline)}</span>: <span className={urgent ? "text-rubro" : "text-gold"}>{left(b.daysLeft)}</span>. Leve o bilhete original.</>
              : <> Leve o bilhete original para resgatar.</>}
          </p>
        )}
        {b.status === "sem-premio" && b.hits && <p className="text-sm text-mute">{hitsText(m, b.hits)}. Sem prêmio.</p>}
        {b.status === "resgatado" && <p className="flex items-center gap-2 text-sm text-mute"><span className="h-2 w-2 rounded-full bg-verde" aria-hidden="true" />Prêmio resgatado.</p>}
        {b.status === "vencido" && b.deadline && <p className="text-sm text-mute">Prazo de resgate encerrado em {brDay(b.deadline)}.</p>}

        {!readOnly && checking !== b.id && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {b.status === "conferir" && <button className="btn btn-primary" onClick={() => openCheck(b)}>Conferir resultado</button>}
            {b.status === "decidir" && (<>
              <button className="btn btn-primary" disabled={busy} onClick={() => act({ action: "prize", id: b.id, prize: true })}>Tem prêmio</button>
              <button className="btn btn-secondary" disabled={busy} onClick={() => act({ action: "prize", id: b.id, prize: false })}>Sem prêmio</button>
            </>)}
            {b.status === "resgatar" && <button className="btn btn-primary" disabled={busy} onClick={() => act({ action: "claim", id: b.id, claimed: true })}>Já resgatei</button>}
            {(b.status === "resgatar" || b.status === "sem-premio") && (
              <button className="min-h-11 text-sm text-mute underline-offset-4 hover:text-ivory hover:underline" disabled={busy}
                onClick={() => act({ action: "prize", id: b.id, prize: b.status === "sem-premio" })}>
                {b.status === "resgatar" ? "Não tem prêmio" : "Na verdade, tem prêmio"}
              </button>
            )}
            {(b.status === "decidir" || b.status === "sem-premio" || b.status === "resgatar") && (
              <button className="min-h-11 text-sm text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={() => openCheck(b)}>Corrigir resultado</button>
            )}
            <button className="min-h-11 text-sm text-mute underline-offset-4 hover:text-rubro hover:underline" disabled={busy}
              onClick={() => { if (window.confirm("Apagar este jogo do registro?")) act({ action: "delete", id: b.id }); }}>
              Apagar
            </button>
          </div>
        )}

        {checking === b.id && (
          <div className="space-y-4 border-t border-line pt-4">
            <p>Resultado de {m.name} em <span className="num">{brDay(b.drawDate)}</span></p>
            {drawn.map((d, k) => m.pools.map((p, i) => (
              <NumberPicker key={`${k}-${p.id}`} pool={p} limit={p.drawn} chosen={d[i] ?? []} haptics={haptics}
                legend={`${m.drawsPerContest > 1 ? `${k + 1}º sorteio: ` : ""}${i === 0 ? "números sorteados" : p.label.toLowerCase()}`}
                onChange={(next) => setDrawn((cur) => cur.map((x, kk) => (kk === k ? m.pools.map((_, j) => (j === i ? next : x[j] ?? [])) : x)))} />
            )))}
            <div className="flex flex-wrap gap-3">
              <button className="btn btn-primary" disabled={!ready || busy}
                onClick={() => act({ action: "check", modalityId: b.modalityId, drawDate: b.drawDate, drawn })}>
                {busy ? "Conferindo…" : sameDraw > 1 ? `Conferir ${sameDraw} jogos` : "Conferir"}
              </button>
              <button className="btn btn-secondary" onClick={() => setChecking(null)}>Cancelar</button>
            </div>
          </div>
        )}
      </li>
    );
  }

  const closed = bets.filter((b) => CLOSED.includes(b.status));
  return (
    <div className="space-y-6">
      {error && <p role="alert" className="text-rubro">{error}</p>}
      {SECTIONS.map((s) => {
        const items = bets.filter((b) => s.statuses.includes(b.status)).sort((a, b) => (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));
        return items.length > 0 && (
          <section key={s.title} aria-label={s.title}>
            <h2 className="mb-3 text-xl">{s.title} <span className="num text-base text-mute">{items.length}</span></h2>
            <ul className="space-y-3">{items.map(card)}</ul>
          </section>
        );
      })}
      {closed.length > 0 && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-xl">Encerrados <span className="num ml-2 text-base text-mute">{closed.length}</span></summary>
          <ul className="mt-3 space-y-3">{closed.map(card)}</ul>
        </details>
      )}
    </div>
  );
}
