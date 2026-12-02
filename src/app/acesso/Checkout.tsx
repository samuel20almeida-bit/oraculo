"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Wordmark } from "@/components/OracleMark";
import { Sphere } from "@/components/Sphere";
import { Tracker } from "@/components/landing/Tracker";
import type { PageContent } from "@/content/pagina";
import { track } from "@/lib/track";

export type CheckoutState = "resumo" | "processando" | "confirmado";

/**
 * Tela cenográfica de aquisição. Não há formulário de pagamento: os dados
 * são do personagem (sintéticos), nada é enviado a servidor algum e nenhum
 * gateway é chamado. A "confirmação" é apenas uma troca de estado na tela.
 */
const PROCESSING_MS = 3200;
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function Checkout({ recording, initial, character: CHARACTER, price: ACCESS_PRICE, cardLabel, text: t }: { recording: boolean; initial: CheckoutState; character: PageContent["personagem"]; price: string; cardLabel: string; text: PageContent["telaAcesso"] }) {
  const [state, setState] = useState<CheckoutState>(initial);
  const q = recording ? "?gravacao=1" : "";
  // Protocolo de cena: fixo no modo de gravação, para continuidade entre tomadas.
  const protocol = useMemo(() => {
    if (recording) return "LPX-2204-AC97";
    const part = () => Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");
    return `LPX-${part()}-${part()}`;
  }, [recording]);

  useEffect(() => { if (state === "confirmado") track("checkout_done"); }, [state]);

  useEffect(() => {
    if (state !== "processando" || (recording && initial === "processando")) return; // estado congelado para a tomada
    const t = window.setTimeout(() => setState("confirmado"), PROCESSING_MS);
    return () => clearTimeout(t);
  }, [state, recording, initial]);

  return (
    <div className="flex min-h-dvh flex-col bg-obsidian">
      <Tracker recording={recording} view="checkout_view" />
      <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-6">
        <Link href={`/${q}`} aria-label="ORÁCULO, voltar à página"><Wordmark width={132} /></Link>
        {!recording && <span className="num hidden text-xs tracking-[0.18em] text-mute sm:inline">ADEREÇO DE CENA / SEM COBRANÇA</span>}
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16 pt-6">
        {state === "resumo" && (
          <div className="page-in">
            <Sphere orbit={false} className="mx-auto -mb-10 w-44" />
            <h1 className="relative z-10 text-center text-3xl font-light">{t.titulo}</h1>
            <div className="mt-8 rounded-2xl border border-gold/30 bg-surface p-6 shadow-[0_24px_60px_-28px_rgb(217_188_117/.5)]">
              <p className="text-sm text-mute">{cardLabel}</p>
              <p className="mt-1 text-2xl font-light">{CHARACTER.name}</p>
              <p className="num mt-1 break-all text-sm text-mute">{CHARACTER.email}</p>
              <div className="mt-6 flex items-end justify-between gap-4 border-t border-line pt-5">
                <p className="text-sm text-mute">{CHARACTER.method}<span className="num block">{CHARACTER.methodDetail}</span></p>
                <p className="whitespace-nowrap text-3xl font-light tabular-nums sm:text-4xl">{ACCESS_PRICE}</p>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Link href={`/${q}#escolha`} className="btn btn-azul">{t.voltar}</Link>
              <button className="btn btn-rubro" data-track="checkout_confirm" onClick={() => setState("processando")}>{t.confirmar}</button>
            </div>
            {!recording && (
              <p className="mt-6 text-center text-sm leading-snug text-mute">
                Simulação de cena com dados de um personagem. Nada é cobrado e nenhum dado seu é pedido ou enviado.
              </p>
            )}
          </div>
        )}

        {state === "processando" && (
          <div className="fade-in flex flex-col items-center text-center" role="status">
            <Sphere stage={2} className="-mb-6 w-72" />
            <p className="relative z-10 text-sm tracking-[0.34em] text-gold">{t.marca}</p>
            <p className="caret mt-3 text-xl font-light">{t.processando}</p>
          </div>
        )}

        {state === "confirmado" && (
          <div className="flex flex-col items-center text-center">
            {/* A esfera se abre (render em camadas) e o texto entra em seguida. */}
            <Sphere stage={5} orbit={false} className="fade-in -mb-4 w-72 sm:w-80" />
            <p className="rise-in relative z-10 text-sm tracking-[0.34em] text-gold" style={{ animationDelay: "500ms" }}>{t.marca}</p>
            <h1 className="number-in mt-4 text-[1.75rem] font-light leading-tight tracking-wide sm:text-4xl" style={{ animationDelay: "900ms" }}>{t.confirmado}</h1>
            <div className="rise-in flex flex-col items-center" style={{ animationDelay: "1500ms" }}>
              <p className="confirm mt-7"><span className="num">{protocol}</span></p>
              <p className="mt-4 text-mute">{CHARACTER.name}{t.liberado ? `, ${t.liberado}` : ""}</p>
            </div>
            <Link href="/entrar" data-track="app_enter" className="btn btn-primary rise-in mt-8 w-full" style={{ animationDelay: "1900ms" }}>{t.entrar}</Link>
            {!recording && <p className="mt-5 text-sm text-mute">Nenhuma cobrança foi feita. O protocolo é fictício.</p>}
          </div>
        )}
      </main>
    </div>
  );
}
