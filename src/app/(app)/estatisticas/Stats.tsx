"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Dezenas } from "@/components/Dezenas";
import { BASE_SIZE, DEFAULT_FILTERS, type Base, type Filters, type HistoryStats } from "@/core/history";
import type { Modality } from "@/core/modalities";
import { api, brDay } from "@/lib/format";
import { haptic } from "@/lib/sensory";

const int = (n: number) => n.toLocaleString("pt-BR");
const two = (n: number) => String(n).padStart(2, "0");
const share = (part: number, whole: number) => `${((part / whole) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

const BASE_LABEL: Record<Base, string> = {
  todas: "Todas as dezenas",
  "mais-sorteadas": `As ${BASE_SIZE} mais sorteadas`,
  "menos-sorteadas": `As ${BASE_SIZE} menos sorteadas`,
  "mais-atrasadas": `As ${BASE_SIZE} mais atrasadas`,
};
const TOGGLES: { key: Exclude<keyof Filters, "base">; label: string }[] = [
  { key: "avoidLast", label: "Sem dezenas do último concurso" },
  { key: "balanceParity", label: "Pares e ímpares equilibrados" },
  { key: "above31", label: "Ao menos duas acima de 31" },
  { key: "noNeighbors", label: "Sem dezenas vizinhas" },
  { key: "unseen", label: "Combinação que nunca saiu" },
];

function Rank({ title, items }: { title: string; items: { n: number; value: string }[] }) {
  return (
    <div>
      <h3 className="mb-2 text-sm text-mute">{title}</h3>
      <ol className="space-y-1">
        {items.map((x) => (
          <li key={x.n} className="flex items-baseline justify-between gap-3 border-t border-line py-1.5">
            <span className="num text-lg">{two(x.n)}</span>
            <span className="num text-sm text-mute">{x.value}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Bars({ rows, total }: { rows: { label: string; value: number }[]; total: number }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul>
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 py-1.5 text-[0.95rem]">
          <span>{r.label}</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <span className="block h-full rounded-full bg-gold" style={{ width: `${Math.max(r.value ? 2 : 0, (r.value / max) * 100)}%` }} />
          </span>
          <span className="num w-14 text-right text-sm text-mute">{share(r.value, total)}</span>
        </li>
      ))}
    </ul>
  );
}

interface Props {
  modality: Modality;
  windows: { window: number; stats: HistoryStats }[];
  /** Chance de acertar todas as dezenas com um jogo simples, já formatada. */
  oneIn: string;
  haptics: boolean;
}

export function Stats({ modality, windows, oneIn, haptics }: Props) {
  const [win, setWin] = useState(0);
  const [view, setView] = useState<"count" | "delay">("count");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [game, setGame] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gameRef = useRef<HTMLDivElement>(null);

  const s = windows.find((w) => w.window === win)!.stats;
  const values = s.numbers.map((x) => (view === "count" ? x.count : x.delay ?? s.draws));
  const lo = Math.min(...values), hi = Math.max(...values);
  const byCount = [...s.numbers].sort((a, b) => b.count - a.count || a.n - b.n);
  const byDelay = [...s.numbers].sort((a, b) => (b.delay ?? s.draws) - (a.delay ?? s.draws) || a.n - b.n);
  const times = (n: number) => `${int(n)} ${n === 1 ? "vez" : "vezes"}`;
  const ago = (d: number | null) => (d === null ? "não saiu" : d === 0 ? "saiu no último" : `há ${int(d)} ${d === 1 ? "concurso" : "concursos"}`);
  const repeatsTotal = s.repeats.reduce((a, b) => a + b, 0);
  const main = modality.pools[0];
  const size = main.max - main.min + 1;
  // Filtros que não deixariam jogo possível nesta modalidade ficam de fora.
  const possible: Record<Exclude<keyof Filters, "base">, boolean> = {
    avoidLast: size - main.drawn >= main.drawn,
    balanceParity: true,
    above31: main.max - 31 >= 2,
    noNeighbors: main.drawn * 2 - 1 <= size,
    unseen: true,
  };
  const toggles = TOGGLES.filter((t) => possible[t.key]);
  const sent: Filters = { ...filters, avoidLast: filters.avoidLast && possible.avoidLast, above31: filters.above31 && possible.above31, noNeighbors: filters.noNeighbors && possible.noNeighbors };
  // Só as linhas que de fato acontecem (ao menos 0,5% dos concursos).
  const common = (rows: { label: string; value: number }[], total: number) => rows.filter((r) => r.value / total >= 0.005);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ game: number[] }>("/api/history", { method: "POST", body: { action: "generate", modalityId: modality.id, window: win, filters: sent } });
      setGame(res.game);
      haptic(haptics, [12, 50, 18]);
      requestAnimationFrame(() => gameRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    } catch (e) {
      setGame(null);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel space-y-3" aria-label="Último concurso">
        <p className="text-mute">Concurso <span className="num text-ivory">{int(windows[0].stats.last.contest)}</span>, de {brDay(windows[0].stats.last.date)}</p>
        <Dezenas modality={{ ...modality, pools: [{ ...modality.pools[0], pick: modality.pools[0].drawn }] }} game={[windows[0].stats.last.numbers]} />
      </section>

      <div className="flex gap-2" role="radiogroup" aria-label="Concursos considerados">
        {windows.map((w) => (
          <button key={w.window} type="button" role="radio" aria-checked={win === w.window} onClick={() => setWin(w.window)}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-xl border text-sm transition-colors ${win === w.window ? "border-gold text-ivory" : "border-line text-mute"}`}>
            {w.window ? `Últimos ${w.window}` : "Todos"}
          </button>
        ))}
      </div>

      <section className="panel space-y-4" aria-label="Dezenas">
        <div className="flex gap-5 text-sm" role="radiogroup" aria-label="O que mostrar em cada dezena">
          {([["count", "Vezes que saiu"], ["delay", "Concursos sem sair"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={view === k} onClick={() => setView(k)}
              className={`min-h-11 underline-offset-8 ${view === k ? "text-ivory underline decoration-gold" : "text-mute hover:text-ivory"}`}>{label}</button>
          ))}
        </div>
        <ol className={`grid gap-1.5 ${size <= 25 ? "grid-cols-5" : size > 60 ? "grid-cols-8 sm:grid-cols-10" : "grid-cols-6 sm:grid-cols-10"}`} data-mapa>
          {s.numbers.map((x, i) => {
            const t = hi === lo ? 0 : (values[i] - lo) / (hi - lo);
            return (
              <li key={x.n} className="rounded-lg border border-line py-1.5 text-center" style={{ background: `rgba(217,188,117,${(0.04 + t * 0.34).toFixed(3)})` }}
                aria-label={`${two(x.n)}: ${view === "count" ? times(x.count) : ago(x.delay)}`}>
                <span className="num block text-lg leading-tight">{two(x.n)}</span>
                <span className="num block text-xs text-mute">{view === "count" ? x.count : x.delay ?? "—"}</span>
              </li>
            );
          })}
        </ol>
        <p className="text-sm text-mute">
          Com chances iguais, cada dezena sairia perto de <span className="num text-ivory">{int(Math.round(s.expectedCount))}</span> vezes em {int(s.draws)} concursos.
        </p>
        <div className="grid grid-cols-2 gap-6">
          <Rank title="Mais sorteadas" items={byCount.slice(0, 6).map((x) => ({ n: x.n, value: times(x.count) }))} />
          <Rank title="Há mais tempo sem sair" items={byDelay.slice(0, 6).map((x) => ({ n: x.n, value: ago(x.delay) }))} />
        </div>
      </section>

      <section className="panel space-y-5" aria-label="Como os sorteios se distribuem">
        <h2 className="text-lg">Como os sorteios se distribuem</h2>
        <div>
          <h3 className="mb-1 text-sm text-mute">Pares e ímpares</h3>
          <Bars total={s.draws} rows={common(s.evens.map((v, ev) => ({ label: `${ev} par${ev === 1 ? "" : "es"} · ${s.evens.length - 1 - ev}`, value: v })), s.draws)} />
        </div>
        {repeatsTotal > 0 && (
          <div>
            <h3 className="mb-1 text-sm text-mute">Dezenas repetidas do concurso anterior</h3>
            <Bars total={repeatsTotal} rows={common(s.repeats.map((v, k) => ({ label: k === 0 ? "Nenhuma" : `${k}`, value: v })), repeatsTotal)} />
          </div>
        )}
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[0.95rem]">
          <dt className="text-mute">Soma das {main.drawn} dezenas, em metade dos concursos</dt>
          <dd className="num text-right">{s.sum.q1} a {s.sum.q3}</dd>
          <dt className="text-mute">Menor e maior soma</dt>
          <dd className="num text-right">{s.sum.min} e {s.sum.max}</dd>
          {main.max > 31 && (<>
            <dt className="text-mute">Todas as dezenas até 31</dt>
            <dd className="num text-right">{share(s.allUpTo31, s.draws)}</dd>
          </>)}
          {possible.noNeighbors && (<>
            <dt className="text-mute">Com dezenas vizinhas</dt>
            <dd className="num text-right">{share(s.withNeighbors, s.draws)}</dd>
          </>)}
        </dl>
      </section>

      <section className="panel space-y-4" aria-label="Gerar jogo">
        <h2 className="text-lg">Gerar um jogo com filtros</h2>
        <div>
          <label className="label" htmlFor="est-base">Dezenas usadas</label>
          <select id="est-base" className="field" value={filters.base} onChange={(e) => setFilters({ ...filters, base: e.target.value as Base })}>
            {(Object.keys(BASE_LABEL) as Base[]).map((b) => <option key={b} value={b}>{BASE_LABEL[b]}</option>)}
          </select>
        </div>
        <ul>
          {toggles.map((t) => (
            <li key={t.key}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input type="checkbox" className="h-5 w-5 accent-[#d9bc75]" checked={filters[t.key]} onChange={(e) => setFilters({ ...filters, [t.key]: e.target.checked })} />
                {t.label}
              </label>
            </li>
          ))}
        </ul>
        <button className="btn btn-primary w-full" onClick={generate} disabled={busy}>{busy ? "Gerando…" : game ? "Gerar outro jogo" : "Gerar jogo"}</button>
        {error && <p role="alert" className="text-rubro">{error}</p>}
        {game && (
          <div ref={gameRef} className="rise-in space-y-4" data-jogo aria-live="polite">
            <Dezenas key={game.join("-")} modality={modality} game={[game]} animate />
            <p className="text-center text-sm text-mute">
              Chance de acertar as {main.drawn}: <span className="num text-ivory">1 em {oneIn}</span>, a mesma de qualquer jogo.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Link href={`/e-se?m=${modality.id}&n=${game.join("-")}&reais=1`} transitionTypes={["nav-forward"]} className="btn btn-secondary">Testar nos concursos reais</Link>
              <Link href={`/jogos?m=${modality.id}&n=${game.join("-")}`} transitionTypes={["nav-forward"]} className="btn btn-secondary">Fiz este jogo</Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
