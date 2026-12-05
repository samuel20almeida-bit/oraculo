import { assistantOnSale, billingEnabled, protocoloBumpOnSale } from "@/server/billing";
import { getPageContent } from "@/server/content";
import { getDb } from "@/server/db";
import { Checkout, type CheckoutState } from "./Checkout";
import { Compra } from "./Compra";

export const metadata = { title: "Acesso" };
export const dynamic = "force-dynamic";

const STATES: CheckoutState[] = ["resumo", "processando", "confirmado"];

/** Itens do que a compra libera: só o que o aplicativo faz de fato. */
const INCLUDED = [
  "Meus jogos: registro, conferência e aviso do prazo de resgate",
  "Bolões: cotas, pagamentos e divisão do prêmio",
  "Estatísticas de todos os concursos da Mega-Sena, da Lotofácil e da Quina",
  "Simulações em nove modalidades e o laboratório de probabilidade",
];

export default async function AcessoPage({ searchParams }: { searchParams: Promise<{ gravacao?: string; estado?: string; encerrado?: string; cancelado?: string }> }) {
  const sp = await searchParams;
  const recording = sp.gravacao === "1";
  const content = await getPageContent(await getDb());
  // Com a venda ligada, a tela é a compra de verdade. O modo de gravação mantém o adereço de cena.
  if (billingEnabled() && !recording) {
    return <Compra price="R$ 47,00" label="Acesso ao aplicativo ORÁCULO" items={INCLUDED} assistant={assistantOnSale()} protocolo={protocoloBumpOnSale()} ended={sp.encerrado === "1"} canceled={sp.cancelado === "1"} />;
  }
  const initial = recording && STATES.includes(sp.estado as CheckoutState) ? (sp.estado as CheckoutState) : "resumo";
  return <Checkout recording={recording} initial={initial} character={content.personagem} price={content.acesso.price} cardLabel={content.acesso.cardLabel} text={content.telaAcesso} />;
}
