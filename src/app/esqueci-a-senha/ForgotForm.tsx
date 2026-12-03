"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/format";

export function ForgotForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/forgot", { method: "POST", body: { email } });
      setSentTo(email);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div className="rise-in mt-9 space-y-4" role="status">
        <p className="confirm">Pedido recebido</p>
        <p className="text-mute">
          Se existir uma conta com <span className="break-all text-ivory">{sentTo}</span>, o link chega em instantes. Ele vale por 30 minutos.
          Confira também a caixa de spam.
        </p>
        <Link href="/entrar" className="btn btn-secondary w-full">Voltar para entrar</Link>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="mt-9 space-y-4">
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="field" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      {error && <p role="alert" className="text-rubro">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Enviando…" : "Enviar link"}</button>
      <Link href="/entrar" className="block w-full py-2 text-center text-mute underline-offset-4 hover:text-ivory hover:underline">Voltar para entrar</Link>
    </form>
  );
}
