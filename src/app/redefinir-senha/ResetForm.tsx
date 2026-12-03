"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/format";

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    if (password !== String(f.get("confirm") ?? "")) { setError("As duas senhas precisam ser iguais."); return; }
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/reset", { method: "POST", body: { token, password } });
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-9 space-y-4">
      <div>
        <label className="label" htmlFor="password">Nova senha</label>
        <input className="field" id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
        <p className="mt-1.5 text-sm text-mute">Ao menos 8 caracteres.</p>
      </div>
      <div>
        <label className="label" htmlFor="confirm">Repita a nova senha</label>
        <input className="field" id="confirm" name="confirm" type="password" required minLength={8} autoComplete="new-password" />
      </div>
      {error && <p role="alert" className="text-rubro">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Salvando…" : "Salvar nova senha"}</button>
    </form>
  );
}
