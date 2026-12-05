"use client";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

const noSubscribe = () => () => undefined;
import { BetForm } from "@/components/bets/BetForm";
import { splitByQuotas } from "@/core/bets";
import type { Modality } from "@/core/modalities";
import { api, dateTime, money, parseMoney } from "@/lib/format";
import type { SyndicateDetail } from "@/server/bets";
import { Planner } from "./Planner";

const pct = (f: number) => `${(f * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const link = "min-h-11 text-sm text-mute underline-offset-4 hover:text-ivory hover:underline";

/** Edição do bolão: participantes, pagamentos, prêmio, link de consulta e jogos. */
export function Syndicate({ s, modalities, today, haptics }: { s: SyndicateDetail; modalities: Modality[]; today: string; haptics: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [quotas, setQuotas] = useState("1");
  const [prize, setPrize] = useState(s.prizeCents === null ? "" : (s.prizeCents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const shares = splitByQuotas(s.members.map((m) => m.quotas), s.prizeCents ?? 0);
  const unpaid = s.members.filter((m) => !m.paid);
  const whats = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
  const shareUrl = s.shareToken && typeof window !== "undefined" ? `${window.location.origin}/bolao/${s.shareToken}` : null;

  async function act(body: Record<string, unknown>, after?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await api("/api/syndicates", { method: "POST", body });
      after?.();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="text-rubro">{error}</p>}

      <section aria-labelledby="participantes" className="panel space-y-4">
        <h2 id="participantes" className="text-lg">Participantes</h2>
        {s.members.length > 0 && (
          <ul className="border-t border-line">
            {s.members.map((m, i) => (
              <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{m.name}</span>
                  <span className="block text-sm text-mute">
                    <span className="num">{m.quotas}</span> {m.quotas === 1 ? "cota" : "cotas"} · {pct(shares[i].fraction)}
                    {s.prizeCents !== null && <> · <span className="text-gold">{money(shares[i].cents)}</span></>}
                    {m.paid && m.paidAt && <> · pagou em {dateTime(m.paidAt)}</>}
                  </span>
                </span>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" className="h-5 w-5 accent-[#d9bc75]" checked={m.paid} disabled={busy}
                    onChange={(e) => act({ action: "member-update", memberId: m.id, paid: e.target.checked })} />
                  Pagou
                </label>
                <button className={`${link} hover:text-rubro`} disabled={busy} aria-label={`Remover ${m.name}`}
                  onClick={() => { if (window.confirm(`Remover ${m.name} do bolão?`)) act({ action: "member-remove", memberId: m.id }); }}>
                  Remover
                </button>
              </li>
            ))}
          </ul>
        )}
        {unpaid.length > 0 && (
          <a className="btn btn-secondary w-full" target="_blank" rel="noopener noreferrer" data-cobrar
            href={whats(`Bolão ${s.name}: ${unpaid.length === 1 ? "falta pagar" : "faltam pagar"}\n${unpaid.map((m) => `• ${m.name}: ${m.quotas} ${m.quotas === 1 ? "cota" : "cotas"}${s.quotaCents !== null ? ` (${money(m.quotas * s.quotaCents)})` : ""}`).join("\n")}${shareUrl ? `\n\nAcompanhe aqui: ${shareUrl}` : ""}`)}>
            Cobrar quem falta pelo WhatsApp
          </a>
        )}
        <form className="grid gap-3 sm:grid-cols-[1fr_7rem_auto] sm:items-end" aria-label="Adicionar participante"
          onSubmit={(e) => { e.preventDefault(); act({ action: "member-add", id: s.id, name, quotas: Number(quotas) }, () => { setName(""); setQuotas("1"); }); }}>
          <div>
            <label className="label" htmlFor="membro-nome">Nome</label>
            <input id="membro-nome" className="field" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="membro-cotas">Cotas</label>
            <input id="membro-cotas" className="field num" type="number" min={1} max={10000} required value={quotas} onChange={(e) => setQuotas(e.target.value)} />
          </div>
          <button className="btn btn-secondary" disabled={busy || !name.trim()}>Adicionar</button>
        </form>
      </section>

      <Planner id={s.id} modalities={modalities} today={today} members={s.members.length} quotaCents={s.quotaCents} />

      <section aria-labelledby="premio" className="panel space-y-3">
        <h2 id="premio" className="text-lg">Divisão do prêmio</h2>
        <p className="text-sm text-mute">Informe o valor recebido. A parte de cada um aparece ao lado do nome, proporcional às cotas.</p>
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); act({ action: "update", id: s.id, prizeCents: parseMoney(prize) }); }}>
          <div className="min-w-40 flex-1">
            <label className="label" htmlFor="bolao-premio">Prêmio (R$)</label>
            <input id="bolao-premio" className="field num" inputMode="decimal" value={prize} onChange={(e) => setPrize(e.target.value)} />
          </div>
          <button className="btn btn-secondary" disabled={busy}>Calcular divisão</button>
        </form>
      </section>

      <section aria-labelledby="consulta" className="panel space-y-3">
        <h2 id="consulta" className="text-lg">Link de consulta</h2>
        {s.shareToken ? (
          <>
            <p className="text-sm text-mute">Quem tiver este endereço vê participantes, pagamentos, jogos e o registro de alterações. Ninguém altera nada por ele.</p>
            <p className="num break-all text-sm text-gold" data-share-url>{shareUrl ?? `/bolao/${s.shareToken}`}</p>
            {shareUrl && (
              <a className="btn btn-primary w-full" target="_blank" rel="noopener noreferrer" data-chamar
                href={whats(`Pessoal, montei o nosso bolão “${s.name}” no ORÁCULO. Neste link todo mundo vê quem entrou, quem já pagou e os jogos feitos:\n${shareUrl}`)}>
                Chamar o grupo no WhatsApp
              </a>
            )}
            <div className="flex flex-wrap gap-x-5">
              <button className={link} onClick={async () => { if (shareUrl) { await navigator.clipboard?.writeText(shareUrl).catch(() => undefined); setCopied(true); } }}>
                {copied ? "Copiado" : "Copiar endereço"}
              </button>
              <button className={`${link} hover:text-rubro`} disabled={busy} onClick={() => act({ action: "share", id: s.id, on: false })}>Desativar link</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-mute">Crie um endereço para os participantes acompanharem o bolão sem precisar de conta.</p>
            <button className="btn btn-secondary" disabled={busy} onClick={() => act({ action: "share", id: s.id, on: true })}>Criar link de consulta</button>
          </>
        )}
      </section>

      <details className="panel">
        <summary className="flex min-h-11 cursor-pointer items-center text-lg">Registrar um jogo à mão</summary>
        <div className="mt-4"><BetForm modalities={modalities} today={today} syndicateId={s.id} haptics={haptics} /></div>
      </details>
    </div>
  );
}

/** Abre o próximo bolão com o mesmo grupo e leva direto ao cálculo dos jogos. */
export function RepeatSyndicate({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <section className="panel space-y-3" aria-labelledby="repetir">
      <h2 id="repetir" className="text-lg">Próximo sorteio</h2>
      <p className="text-sm text-mute">Abre um bolão novo com os mesmos participantes e cotas, todos como não pagos. Este aqui fica guardado.</p>
      <button className="btn btn-secondary" disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const res = await api<{ id: string }>("/api/syndicates", { method: "POST", body: { action: "repeat", id } });
            router.push(`/boloes/${res.id}#calcular`);
          } catch { setBusy(false); }
        }}>
        Repetir com o mesmo grupo
      </button>
    </section>
  );
}

export function DeleteSyndicate({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return (
    <button className={`${link} hover:text-rubro`}
      onClick={async () => {
        if (!window.confirm(`Apagar o bolão “${name}” com participantes e jogos?`)) return;
        await api("/api/syndicates", { method: "POST", body: { action: "delete", id } });
        router.push("/boloes");
        router.refresh();
      }}>
      Apagar bolão
    </button>
  );
}

/** Atalhos da Noite do Sorteio: abrir a sala, chamar o grupo e ensaiar com o último concurso. */
export function NightLinks({ token, name, drawDate }: { token: string; name: string; drawDate: string }) {
  const path = `/bolao/${token}/noite`;
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => null);
  const url = origin ? `${origin}${path}` : null;
  return (
    <div className="space-y-2">
      {url && (
        <a className="btn btn-primary w-full" target="_blank" rel="noopener noreferrer" data-noite-chamar
          href={`https://wa.me/?text=${encodeURIComponent(`Pessoal, no sorteio de ${drawDate} vamos acompanhar juntos os jogos do bolão “${name}”. É só abrir este link depois do sorteio:\n${url}`)}`}>
          Mandar a sala no grupo
        </a>
      )}
      <div className="flex flex-wrap gap-x-5">
        <a className={link + " inline-flex items-center"} href={path} data-noite-abrir>Abrir a sala</a>
        <a className={link + " inline-flex items-center"} href={`${path}?ensaio=1`} data-noite-ensaiar>Ensaiar com o último concurso</a>
      </div>
    </div>
  );
}
