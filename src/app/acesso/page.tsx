import { Checkout, type CheckoutState } from "./Checkout";

export const metadata = { title: "Acesso" };

const STATES: CheckoutState[] = ["resumo", "processando", "confirmado"];

export default async function AcessoPage({ searchParams }: { searchParams: Promise<{ gravacao?: string; estado?: string }> }) {
  const sp = await searchParams;
  const recording = sp.gravacao === "1";
  const initial = recording && STATES.includes(sp.estado as CheckoutState) ? (sp.estado as CheckoutState) : "resumo";
  return <Checkout recording={recording} initial={initial} />;
}
