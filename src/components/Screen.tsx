"use client";
import { usePathname } from "next/navigation";
import { ViewTransition } from "react";

/**
 * Transição entre telas. Links marcados com `transitionTypes` deslizam na
 * direção da navegação (avançar/voltar); as demais trocas fazem um
 * esmaecimento curto. Onde o navegador não oferece a API, a troca é direta.
 */
const MAP = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "screen" };

export function Screen({ children }: { children: React.ReactNode }) {
  // A chave por rota faz a tela antiga sair e a nova entrar na mesma transição.
  const pathname = usePathname();
  return <ViewTransition key={pathname} enter={MAP} exit={MAP} default="none"><div>{children}</div></ViewTransition>;
}

/** A esfera é o mesmo objeto em todas as telas: ela viaja de uma para a outra. */
export function SharedNucleus({ children }: { children: React.ReactNode }) {
  return <ViewTransition name="nucleo" share="nucleo" default="none">{children}</ViewTransition>;
}
