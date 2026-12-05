"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/format";
import { track } from "@/lib/track";

type Status = "desconhecida" | "pendente" | "pago" | "usada" | "reembolsado";

/** Enquanto o aviso da Stripe não chega, consulta a situação a cada 3 segundos (por até 2 minutos). */
const POLL_MS = 3000, POLL_MAX = 40;

const EXTRA_NAMES: Record<string, string> = { protocolo: "Protocolo do Ganhador", sala: "Noite do Sorteio", virada: "Noite do Sorteio, só a Virada" };

export function Confirmado({ sessionId, initial, email: initialEmail, extras = [] }: { sessionId: string | null; initial: Status; email: string; extras?: string[] }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>(initial);
  const [tries, setTries] = useState(0);
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (status === "pago") track("checkout_done"); }, [status]);

  useEffect(() => {
    if ((status !== "desconhecida" && status !== "pendente") || tries >= POLL_MAX) return;
    const t = window.setTimeout(async () => {
      try {
        const res = await api<{ status: Status; email: string }>(`/api/checkout/status${sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : ""}`);
        if (res.email) setEmail(res.email);
        setStatus(res.status);
        // Pagamento confirmado durante a espera: a página decide de novo o que mostrar.
        if (res.status === "pago") router.refresh();
      } catch { /* tenta de novo na próxima volta */ }
      setTries((n) => n + 1);
    }, POLL_MS);
    return () => clearTimeout(t);
  }, [status, tries, sessionId, router]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/register", { method: "POST", body: { ...Object.fromEntries(new FormData(e.currentTarget)), sessionId: sessionId ?? undefined } });
      router.replace("/boloes?inicio=1");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (status === "pago") {
    return (
      <div className="page-in">
        <p className="confirm">Pagamento confirmado</p>
        <h1 className="mt-5 text-3xl font-light">Crie sua conta</h1>
        <p className="mt-2 text-mute">É com ela que você entra no aplicativo.</p>
        {extras.length > 0 && <p className="mt-2 text-mute" data-extras>Incluído na sua compra: {extras.map((e) => EXTRA_NAMES[e] ?? e).join(", ")}.</p>}
        <form onSubmit={submit} className="mt-7 space-y-4" aria-label="Criar conta">
          <div>
            <label className="label" htmlFor="name">Nome</label>
            <input className="field" id="name" name="name" autoComplete="name" required minLength={2} />
          </div>
          <div>
            <label className="label" htmlFor="email">E-mail</label>
            <input className="field" id="email" name="email" type="email" autoComplete="email" required defaultValue={email} />
          </div>
          <div>
            <label className="label" htmlFor="password">Senha</label>
            <input className="field" id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
            <p className="mt-1.5 text-sm text-mute">Ao menos 8 caracteres.</p>
          </div>
          {error && <p role="alert" className="text-rubro">{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Criando…" : "Criar conta e entrar"}</button>
        </form>
      </div>
    );
  }

  if (status === "usada") {
    return (
      <div className="page-in text-center">
        <h1 className="text-3xl font-light">Esta compra já tem uma conta</h1>
        <p className="mt-3 text-mute">Entre com o e-mail e a senha que você criou.</p>
        <Link href="/entrar" className="btn btn-primary mt-7 w-full">Entrar</Link>
      </div>
    );
  }

  if (status === "reembolsado") {
    return (
      <div className="page-in text-center">
        <h1 className="text-3xl font-light">Esta compra foi reembolsada</h1>
        <p className="mt-3 text-mute">O valor foi devolvido e o acesso foi encerrado.</p>
        <Link href="/acesso" className="btn btn-secondary mt-7 w-full">Comprar de novo</Link>
      </div>
    );
  }

  const waiting = tries < POLL_MAX;
  return (
    <div className="page-in text-center" role="status">
      <h1 className="text-3xl font-light">{status === "pendente" ? "Aguardando o pagamento" : waiting ? "Confirmando o pagamento" : "Ainda não recebemos a confirmação"}</h1>
      <p className="mt-3 text-mute">
        {status === "pendente"
          ? "O boleto leva até 3 dias úteis para compensar. Quando o pagamento entrar, volte a esta página ou crie sua conta em Entrar, com o mesmo e-mail usado na compra."
          : waiting
            ? "Isso costuma levar alguns segundos."
            : "Se você concluiu o pagamento, atualize esta página em alguns minutos ou crie sua conta em Entrar, com o mesmo e-mail usado na compra."}
      </p>
      {waiting && status !== "pendente" && <p className="caret mt-6 text-gold" aria-hidden="true">&nbsp;</p>}
      {(!waiting || status === "pendente") && <Link href="/entrar" className="btn btn-secondary mt-7 w-full">Ir para Entrar</Link>}
    </div>
  );
}
