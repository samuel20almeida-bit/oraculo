"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const POINTS = [
  "Explica cada número que aparece no ORÁCULO, com as contas",
  "Responde sobre seus jogos, bolões e as estatísticas dos concursos",
  "Não dá palpite nem prevê sorteio: mostra a matemática",
];

/** Tela de quem ainda não tem o Assistente: o que é, quanto custa e a saída para o pagamento. */
export function Offer({ onSale, limit, returning }: { onSale: boolean; limit: number; returning: boolean }) {
  const router = useRouter();
  const [tries, setTries] = useState(0);

  // De volta do pagamento: o aviso da Stripe chega em segundos; a tela se atualiza sozinha até lá.
  useEffect(() => {
    if (!returning || tries >= 20) return;
    const t = setTimeout(() => { setTries((n) => n + 1); router.refresh(); }, 3000);
    return () => clearTimeout(t);
  }, [returning, tries, router]);

  if (returning) {
    return (
      <div className="panel mt-6" role="status">
        <p className="text-lg">{tries < 20 ? "Confirmando o pagamento" : "O pagamento ainda não foi confirmado"}</p>
        <p className="mt-1 text-mute">{tries < 20 ? "Leva alguns segundos. No boleto, a liberação acontece quando o banco confirmar." : "No boleto, a liberação acontece quando o banco confirmar. Volte a esta tela mais tarde."}</p>
      </div>
    );
  }
  return (
    <div className="panel mt-6 space-y-4" data-oferta-assistente>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-lg">Assistente</p>
        {onSale && <p className="num whitespace-nowrap text-2xl font-light text-gold">R$ 19,90</p>}
      </div>
      <ul className="space-y-2 text-[0.95rem]">
        {POINTS.map((x) => (
          <li key={x} className="flex items-start gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" /><span>{x}</span></li>
        ))}
      </ul>
      {onSale ? (
        <>
          <a href="/api/checkout/assistente" className="btn btn-primary w-full">Incluir o Assistente</a>
          <p className="text-sm text-mute">Pagamento único, na página da Stripe. Até {limit} perguntas por dia. Você pode desistir em até 7 dias e receber o valor de volta.</p>
        </>
      ) : (
        <p className="text-mute">O Assistente não faz parte desta conta e ainda não está à venda.</p>
      )}
    </div>
  );
}
