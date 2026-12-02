"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Wordmark } from "@/components/OracleMark";
import { Sphere } from "@/components/Sphere";
import { ACCESS_PRICE, CHARACTER } from "@/content/campanha";

export type CheckoutState = "resumo" | "processando" | "confirmado";

/**
 * Tela cenográfica de aquisição. Não há formulário de pagamento: os dados
 * são do personagem (sintéticos), nada é enviado a servidor algum e nenhum
 * gateway é chamado. A "confirmação" é apenas uma troca de estado na tela.
 */
const PROCESSING_MS = 3200;
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function Checkout({ recording, initial }: { recording: boolean; initial: CheckoutState }) {
  const [state, setState] = useState<CheckoutState>(initial);
  const q = recording ? "?gravacao=1" : "";
  // Protocolo de cena: fixo no modo de gravação, para continuidade entre tomadas.
  const protocol = useMemo(() => {
    if (recording) return "LPX-2204-AC97";
    const part = () => Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");
    return `LPX-${part()}-${part()}`;
  }, [recording]);

  useEffect(() => {
    if (state !== "processando" || (recording && initial === "processando")) return; // estado congelado para a tomada
    const t = window.setTimeout(() => setState("confirmado"), PROCESSING_MS);
    return () => clearTimeout(t);
  }, [state, recording, initial]);

  return (
    <div className="flex min-h-dvh flex-col bg-obsidian">
      <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-6">
        <Link href={`/${q}`} aria-label="ORÁCULO, voltar à página"><Wordmark width={132} /></Link>
        {!recording && <span className="num hidden text-xs tracking-[0.18em] text-mute sm:inline">ADEREÇO DE CENA / SEM COBRANÇA</span>}
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16 pt-6">
        {state === "resumo" && (
          <div className="page-in space-y-6">
            <div className="text-center">
              <h1 className="text-3xl font-light">Confirmar acesso</h1>
              <p className="mt-2 text-mute">Acesso à experiência ORÁCULO</p>
            </div>
            <dl className="panel space-y-4">
              <div><dt className="text-sm text-mute">Titular</dt><dd className="text-lg">{CHARACTER.name}</dd></div>
              <div><dt className="text-sm text-mute">E-mail</dt><dd className="num break-all">{CHARACTER.email}</dd></div>
              <div><dt className="text-sm text-mute">Forma de acesso</dt><dd>{CHARACTER.method} <span className="num text-mute">{CHARACTER.methodDetail}</span></dd></div>
              <div className="flex items-baseline justify-between border-t border-line pt-4">
                <dt className="text-mute">Total</dt><dd className="num text-3xl font-light">{ACCESS_PRICE}</dd>
              </div>
            </dl>
            <div className="grid grid-cols-2 gap-3">
              <Link href={`/${q}#escolha`} className="btn btn-azul">Voltar</Link>
              <button className="btn btn-rubro" onClick={() => setState("processando")}>Confirmar</button>
            </div>
            {!recording && (
              <p className="text-center text-sm leading-snug text-mute">
                Simulação de cena com dados de um personagem. Nada é cobrado e nenhum dado seu é pedido ou enviado.
              </p>
            )}
          </div>
        )}

        {state === "processando" && (
          <div className="fade-in flex flex-col items-center text-center" role="status">
            <Sphere stage={2} className="w-64" />
            <p className="num mt-2 text-sm tracking-[0.2em] text-gold">PROJETO LAPLACE</p>
            <p className="caret mt-3 text-xl font-light">Estabelecendo acesso</p>
          </div>
        )}

        {state === "confirmado" && (
          <div className="fade-in flex flex-col items-center text-center">
            <Sphere stage={5} className="w-56" />
            <p className="num mt-2 text-sm tracking-[0.3em] text-gold">PROJETO LAPLACE</p>
            <h1 className="mt-4 text-[1.75rem] font-light leading-tight tracking-wide sm:text-4xl">ACESSO SIMULADO CONFIRMADO</h1>
            <p className="confirm mt-7"><span className="num">{protocol}</span></p>
            <p className="mt-4 text-mute">{CHARACTER.name}, sua experiência está liberada.</p>
            <Link href="/entrar" className="btn btn-primary mt-8 w-full">Acessar o ORÁCULO</Link>
            {!recording && <p className="mt-5 text-sm text-mute">Nenhuma cobrança foi feita. O protocolo é fictício.</p>}
          </div>
        )}
      </main>
    </div>
  );
}
