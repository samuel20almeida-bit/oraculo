"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/format";

/** `paid`: a venda está ligada; criar conta exige uma compra paga com o mesmo e-mail. */
export function EntrarForm({ paid = false }: { paid?: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">(paid ? "login" : "register");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api(`/api/auth/${mode}`, { method: "POST", body: Object.fromEntries(f) });
      // Conta nova começa pelo bolão; quem já tem conta volta ao início.
      router.replace(mode === "register" ? "/boloes?inicio=1" : "/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-9 space-y-4">
      {mode === "register" && (
        <div>
          <label className="label" htmlFor="name">Nome</label>
          <input className="field" id="name" name="name" autoComplete="name" required minLength={2} />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="field" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Senha</label>
        <input className="field" id="password" name="password" type="password" required minLength={mode === "register" ? 8 : 1}
          autoComplete={mode === "register" ? "new-password" : "current-password"} />
        {mode === "register"
          ? <p className="mt-1.5 text-sm text-mute">Ao menos 8 caracteres.</p>
          : <Link href="/esqueci-a-senha" className="mt-1.5 inline-flex min-h-11 items-center text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Esqueci a senha</Link>}
      </div>
      {error && <p role="alert" className="text-rubro">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{mode === "register" ? "Criar conta" : "Entrar"}</button>
      <button type="button" className="w-full py-2 text-mute underline-offset-4 hover:text-ivory hover:underline"
        onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(null); }}>
        {mode === "register" ? "Já tenho conta" : paid ? "Já comprei e ainda não criei a conta" : "Criar uma conta"}
      </button>
      {paid && mode === "register" && <p className="text-center text-sm text-mute">Use o mesmo e-mail informado no pagamento.</p>}
      {paid && <Link href="/acesso" className="flex min-h-11 items-center justify-center text-mute underline-offset-4 hover:text-ivory hover:underline">Ainda não tenho acesso</Link>}
    </form>
  );
}
