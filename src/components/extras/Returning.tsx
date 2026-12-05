"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** De volta do pagamento: o aviso da Stripe chega em segundos; a tela se atualiza sozinha até lá. */
export function Returning() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries >= 20) return;
    const t = setTimeout(() => { setTries((n) => n + 1); router.refresh(); }, 3000);
    return () => clearTimeout(t);
  }, [tries, router]);
  return (
    <div className="panel" role="status">
      <p className="text-lg">{tries < 20 ? "Confirmando o pagamento" : "O pagamento ainda não foi confirmado"}</p>
      <p className="mt-1 text-mute">{tries < 20 ? "Leva alguns segundos. No boleto, a liberação acontece quando o banco confirmar." : "No boleto, a liberação acontece quando o banco confirmar. Volte a esta tela mais tarde."}</p>
    </div>
  );
}
