"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { nextDrawDate } from "@/core/bets";
import { canAvoidDates, canPlan, combinations, type Budget } from "@/core/bolao";
import { formatBig } from "@/core/math/combinatorics";
import { formatNumber, type Modality } from "@/core/modalities";
import { api, money, parseMoney } from "@/lib/format";

interface Plan { budget: Budget; games: number[][]; modalityId: string; drawDate: string }

/** Calcula os jogos que o dinheiro do grupo paga, todos diferentes, e registra a lista no bolão. */
export function Planner({ id, modalities, today, members, quotaCents }: { id: string; modalities: Modality[]; today: string; members: number; quotaCents: number | null }) {
  const router = useRouter();
  const options = modalities.filter(canPlan);
  const [modalityId, setModalityId] = useState(options[0]?.id ?? "");
  const m = options.find((x) => x.id === modalityId) ?? options[0];
  const [people, setPeople] = useState(String(members || 10));
  const [each, setEach] = useState(((quotaCents ?? 3000) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 }));
  const [drawDate, setDrawDate] = useState(() => (m ? nextDrawDate(m, today) : today));
  const [avoidDates, setAvoidDates] = useState(true);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  if (!m) return null;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  const calculate = () => run(async () => {
    const perPersonCents = parseMoney(each);
    if (!perPersonCents) throw new Error("Informe quanto cada pessoa põe.");
    setAdded(null);
    const res = await api<{ budget: Budget; games: number[][] }>("/api/syndicates", {
      method: "POST",
      body: { action: "plan", id, modalityId: m.id, drawDate, people: Number(people), perPersonCents, avoidDates: avoidDates && canAvoidDates(m) },
    });
    setPlan({ ...res, modalityId: m.id, drawDate });
  });

  const save = () => run(async () => {
    if (!plan) return;
    const res = await api<{ added: number }>("/api/syndicates", { method: "POST", body: { action: "games-add", id, modalityId: plan.modalityId, drawDate: plan.drawDate, games: plan.games } });
    setAdded(res.added);
    setPlan(null);
    router.refresh();
  });

  const pm = plan ? options.find((x) => x.id === plan.modalityId)! : m;
  return (
    <section aria-labelledby="calcular" className="panel scroll-mt-6 space-y-4" data-planejar>
      <div>
        <h2 id="calcular" className="text-lg">Jogos do grupo</h2>
        <p className="mt-1 text-sm text-mute">Diga quantas pessoas e quanto cada uma põe. O cálculo devolve os jogos que esse valor paga, nenhum repetido.</p>
      </div>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); calculate(); }}>
        <div>
          <label className="label" htmlFor="plano-modalidade">Modalidade</label>
          <select id="plano-modalidade" className="field" value={m.id}
            onChange={(e) => { const next = options.find((x) => x.id === e.target.value)!; setModalityId(next.id); setDrawDate(nextDrawDate(next, today)); setPlan(null); }}>
            {options.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="plano-data">Data do sorteio</label>
          <input id="plano-data" className="field num" type="date" required min={today} value={drawDate} onChange={(e) => { setDrawDate(e.target.value); setPlan(null); }} />
        </div>
        <div>
          <label className="label" htmlFor="plano-pessoas">Pessoas</label>
          <input id="plano-pessoas" className="field num" type="number" inputMode="numeric" min={1} max={1000} required value={people} onChange={(e) => setPeople(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="plano-valor">Valor por pessoa (R$)</label>
          <input id="plano-valor" className="field num" inputMode="decimal" required value={each} onChange={(e) => setEach(e.target.value)} />
        </div>
        {canAvoidDates(m) && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm sm:col-span-2">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#d9bc75]" checked={avoidDates} onChange={(e) => setAvoidDates(e.target.checked)} />
            <span>Fugir das datas: ao menos duas dezenas acima de 31 em cada jogo</span>
          </label>
        )}
        <button className="btn btn-primary sm:col-span-2" disabled={busy}>{plan ? "Calcular de novo" : "Calcular jogos"}</button>
      </form>
      {error && <p role="alert" className="text-rubro">{error}</p>}
      {added !== null && <p role="status" className="text-verde">{added} jogos registrados no bolão.</p>}
      {plan && (
        <div className="space-y-3 border-t border-line pt-4" data-plano>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[0.95rem]">
            <dt className="text-mute">Valor do grupo</dt><dd className="num text-right">{money(plan.budget.totalCents)}</dd>
            <dt className="text-mute">Jogos de {money(pm.priceCents)}</dt><dd className="num text-right text-gold" data-plano-jogos>{plan.budget.games}</dd>
            <dt className="text-mute">Sobra</dt><dd className="num text-right">{money(plan.budget.leftoverCents)}</dd>
            <dt className="text-mute">Chance do grupo no prêmio principal</dt>
            <dd className="num text-right">{plan.budget.games} em {formatBig(combinations(pm))}</dd>
          </dl>
          <ol className="max-h-80 space-y-1 overflow-y-auto rounded-xl border border-line p-3">
            {plan.games.map((g, i) => (
              <li key={g.join("-")} data-plano-jogo className="num flex gap-3 text-[0.95rem]">
                <span className="w-7 shrink-0 text-right text-mute">{i + 1}</span>
                <span className={pm.pools[0].pick > 8 ? "text-sm" : ""}>{g.map((n) => formatNumber(pm.pools[0], n)).join(" ")}</span>
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-secondary w-full" disabled={busy} onClick={save}>Registrar os {plan.budget.games} jogos no bolão</button>
        </div>
      )}
    </section>
  );
}
