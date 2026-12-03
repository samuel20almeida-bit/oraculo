"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NumberPicker } from "@/components/NumberPicker";
import { nextDrawDate } from "@/core/bets";
import type { Game, Modality } from "@/core/modalities";
import { api, parseMoney } from "@/lib/format";

interface Props {
  modalities: Modality[];
  today: string;
  preset?: { modalityId: string; game: Game } | null;
  syndicateId?: string;
  haptics?: boolean;
  onDone?: () => void;
}

const cents = (c: number) => (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });

/** Registra um jogo feito: números, data do sorteio, concurso e valor. */
export function BetForm({ modalities, today, preset, syndicateId, haptics, onDone }: Props) {
  const router = useRouter();
  const [modalityId, setModalityId] = useState(preset?.modalityId ?? modalities[0].id);
  const m = modalities.find((x) => x.id === modalityId)!;
  const [game, setGame] = useState<Game>(() => preset?.game ?? m.pools.map(() => []));
  const [drawDate, setDrawDate] = useState(() => nextDrawDate(m, today));
  const [contest, setContest] = useState("");
  const [cost, setCost] = useState(() => cents(m.priceCents));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const complete = m.pools.every((p, i) => (game[i]?.length ?? 0) === p.pick);

  function changeModality(id: string) {
    const next = modalities.find((x) => x.id === id)!;
    setModalityId(id);
    setGame(next.pools.map(() => []));
    setDrawDate(nextDrawDate(next, today));
    setCost(cents(next.priceCents));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/bets", { method: "POST", body: { action: "create", modalityId, game, drawDate, contest: contest || null, costCents: parseMoney(cost), syndicateId: syndicateId ?? null } });
      setGame(m.pools.map(() => []));
      setContest("");
      router.refresh();
      onDone?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-5" aria-label="Registrar jogo">
      <div>
        <label className="label" htmlFor="jogo-mod">Modalidade</label>
        <select id="jogo-mod" className="field" value={modalityId} onChange={(e) => changeModality(e.target.value)}>
          {modalities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
      {m.pools.map((p, i) => (
        <NumberPicker key={`${m.id}-${p.id}`} pool={p} limit={p.pick} chosen={game[i] ?? []} haptics={haptics}
          legend={i === 0 ? "Números do bilhete" : p.label}
          onChange={(next) => setGame((cur) => m.pools.map((_, j) => (j === i ? next : cur[j] ?? [])))} />
      ))}
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="jogo-data">Data do sorteio</label>
          <input id="jogo-data" type="date" className="field num" required value={drawDate} onChange={(e) => setDrawDate(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="jogo-concurso">Concurso (opcional)</label>
          <input id="jogo-concurso" className="field num" inputMode="numeric" maxLength={20} value={contest} onChange={(e) => setContest(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="jogo-valor">Valor pago (R$)</label>
          <input id="jogo-valor" className="field num" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />
        </div>
      </div>
      {error && <p role="alert" className="text-rubro">{error}</p>}
      <button className="btn btn-primary w-full" disabled={!complete || busy || !drawDate}>
        {busy ? "Registrando…" : complete ? "Registrar jogo" : `Marque ${m.pools.map((p) => p.pick).join(" + ")} números`}
      </button>
    </form>
  );
}
