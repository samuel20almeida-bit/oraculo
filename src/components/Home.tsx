"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Nucleus } from "@/components/Nucleus";
import { SharedNucleus } from "@/components/Screen";
import { Welcome } from "@/components/Welcome";
import { api } from "@/lib/format";

export interface ModalityCard { id: string; name: string; rule: string; oneIn: string }

const KEY = "oraculo:modalidade";
const TOOLS = [
  { href: "/jogos", icon: "simulacoes", title: "Meus jogos", text: "Anote, confira e acompanhe o prazo de resgate" },
  { href: "/boloes", icon: "controle-orcamento", title: "Bolões", text: "Cotas, pagamentos e divisão do prêmio" },
  { href: "/estatisticas", icon: "historico", title: "Estatísticas", text: "Mega-Sena, Lotofácil e Quina: todos os concursos e jogos com filtros" },
  { href: "/e-se", icon: "analise-estatistica", title: "E se eu tivesse jogado?", text: "Seus números contra os sorteios reais e simulados" },
  { href: "/comparar", icon: "comparador", title: "Comparar", text: "Duas combinações lado a lado" },
  { href: "/assistente", icon: "assistente", title: "Assistente", text: "Pergunte sobre qualquer número" },
];
const subscribe = () => () => undefined;

/** Jogos com algo a fazer antes do prazo de resgate. */
export interface HomeAlert { claim: number; check: number; daysLeft: number | null }

/** Etapa dos primeiros passos (ver `server/tour`). */
export interface HomeStep { key: string; title: string; text: string; href: string; done: boolean }

interface HomeProps {
  firstName: string; modalities: ModalityCard[]; cinematic: boolean; alert?: HomeAlert | null;
  /** Primeiros passos ainda em aberto; `null` quando concluídos ou dispensados. */
  steps?: HomeStep[] | null;
  /** Reabre a apresentação inicial (vindo de Minha conta). */
  replayWelcome?: boolean;
}

export function Home({ firstName, modalities, cinematic, alert, steps, replayWelcome = false }: HomeProps) {
  const router = useRouter();
  // Lembra a última modalidade neste aparelho (conveniência; funciona sem isso).
  const remembered = useSyncExternalStore(subscribe, () => { try { return localStorage.getItem(KEY); } catch { return null; } }, () => null);
  const [chosen, setChosen] = useState<string | null>(null);
  const selected = modalities.find((m) => m.id === (chosen ?? remembered)) ?? modalities[0];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hideSteps, setHideSteps] = useState(false);

  async function closeSteps() {
    setHideSteps(true);
    try { await api("/api/account", { method: "PUT", body: { closeTour: true } }); } catch { /* volta a aparecer na próxima visita */ }
  }

  function choose(id: string) {
    setChosen(id);
    try { localStorage.setItem(KEY, id); } catch { /* armazenamento indisponível */ }
  }

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const { simulation } = await api<{ simulation: { id: string } }>("/api/simulations", { method: "POST", body: { modalityId: selected.id } });
      router.push(`/simulacao/${simulation.id}${cinematic ? "?sequencia=1" : ""}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <Welcome firstName={firstName} force={replayWelcome} />
      {alert && (
        <Link href="/jogos" transitionTypes={["nav-forward"]} data-alerta className={`panel block transition-colors hover:border-gold ${alert.daysLeft !== null && alert.daysLeft <= 7 ? "border-rubro" : "border-gold"}`}>
          <span className="block">
            {alert.claim > 0
              ? `${alert.claim} ${alert.claim === 1 ? "prêmio" : "prêmios"} a resgatar`
              : `${alert.check} ${alert.check === 1 ? "jogo" : "jogos"} para conferir`}
            {alert.daysLeft !== null && <span className="num text-gold">{alert.daysLeft === 0 ? " · o prazo termina hoje" : alert.daysLeft === 1 ? " · falta 1 dia" : ` · faltam ${alert.daysLeft} dias`}</span>}
          </span>
          <span className="block text-sm text-mute">Abrir meus jogos</span>
        </Link>
      )}
      <section id="inicio" className="scroll-mt-6 text-center">
        <p className="text-mute">Olá, {firstName}.</p>
        <h1 className="mt-1 text-[2.5rem] font-light leading-[1.15] tracking-tight sm:text-6xl">Além dos limites do acaso.</h1>
        <SharedNucleus><Nucleus className="mx-auto -my-6 w-[min(86vw,360px)]" /></SharedNucleus>
        <button className="btn btn-primary relative z-10 w-full max-w-sm" onClick={start} disabled={busy}>
          {busy ? "Iniciando…" : "Iniciar simulação"}
        </button>
        <p className="mt-3 text-sm text-mute" aria-live="polite">
          {selected.name}: {selected.rule}.
        </p>
        {error && <p role="alert" className="mt-2 text-rubro">{error}</p>}
      </section>

      <section aria-labelledby="modalidades">
        <h2 id="modalidades" className="mb-3 text-xl">Modalidades</h2>
        <div role="radiogroup" aria-labelledby="modalidades" className="border-t border-line">
          {modalities.map((m) => {
            const on = m.id === selected.id;
            return (
              <button key={m.id} role="radio" aria-checked={on} onClick={() => choose(m.id)}
                className="group flex min-h-14 w-full items-center gap-4 border-b border-line py-2.5 text-left">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full transition-colors ${on ? "bg-gold" : "border border-mute/60 group-hover:border-ivory"}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className={`block transition-colors ${on ? "text-ivory" : "text-mute group-hover:text-ivory"}`}>{m.name}</span>
                  <span className="block truncate text-sm text-mute">{m.rule}</span>
                </span>
                <span className="num shrink-0 text-right text-xs text-mute">1 em<span className="block">{m.oneIn}</span></span>
              </button>
            );
          })}
        </div>
      </section>

      {steps && !hideSteps && (
        <section className="panel" aria-labelledby="passos" data-passos>
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="passos" className="text-lg">Primeiros passos</h2>
            <span className="num text-sm text-mute">{steps.filter((s) => s.done).length} de {steps.length}</span>
          </div>
          <ol className="mt-3">
            {steps.map((s) => {
              const body = (
                <>
                  <span aria-hidden="true" className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-sm ${s.done ? "border-verde bg-verde text-obsidian" : "border-line text-mute"}`}>{s.done ? "✓" : ""}</span>
                  <span>
                    <span className={`block ${s.done ? "text-mute line-through decoration-line" : ""}`}>{s.title}{s.done && <span className="sr-only"> (feito)</span>}</span>
                    {!s.done && <span className="block text-sm text-mute">{s.text}</span>}
                  </span>
                </>
              );
              return (
                <li key={s.key} data-done={s.done} className="border-t border-line first:border-0">
                  {s.done
                    ? <span className="flex min-h-11 items-start gap-3 py-2.5">{body}</span>
                    : s.href.startsWith("#")
                      ? <a href={s.href} className="flex min-h-11 items-start gap-3 py-2.5 transition-colors hover:text-gold">{body}</a>
                      : <Link href={s.href} transitionTypes={["nav-forward"]} className="flex min-h-11 items-start gap-3 py-2.5 transition-colors hover:text-gold">{body}</Link>}
                </li>
              );
            })}
          </ol>
          <button type="button" onClick={closeSteps} className="mt-1 min-h-11 text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Ocultar</button>
        </section>
      )}

      <section aria-labelledby="explorar">
        <h2 id="explorar" className="mb-3 text-xl">Explorar</h2>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {TOOLS.map((t) => (
            <Link key={t.href} href={t.href} transitionTypes={["nav-forward"]} className="panel flex items-center gap-4 transition-colors hover:border-gold sm:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/brand/icones/${t.icon}.svg`} alt="" width={36} height={36} className="shrink-0" />
              <span className="min-w-0 sm:mt-3 sm:block">
                <span className="block">{t.title}</span>
                <span className="block text-sm text-mute">{t.text}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
