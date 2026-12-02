"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ENV_COPY, type Environment } from "@/lib/format";

export function AccountForm(props: { name: string; defaultEnvironment: Environment; playSequence: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(props.name);
  const [env, setEnv] = useState(props.defaultEnvironment);
  const [seq, setSeq] = useState(props.playSequence);
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setError(null);
    try {
      await api("/api/account", { method: "PUT", body: { name, defaultEnvironment: env, playSequence: seq } });
      setState("saved");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST", body: {} });
    router.replace("/entrar");
    router.refresh();
  }

  const touch = () => setState("idle");
  return (
    <>
      <form onSubmit={save} className="panel space-y-4">
        <div>
          <label className="label" htmlFor="nome">Nome</label>
          <input id="nome" className="field" value={name} required minLength={2} maxLength={80} onChange={(e) => { setName(e.target.value); touch(); }} />
        </div>
        <div>
          <label className="label" htmlFor="amb">Ambiente ao abrir uma consulta</label>
          <select id="amb" className="field" value={env} onChange={(e) => { setEnv(e.target.value as Environment); touch(); }}>
            {(["real", "ficcional"] as Environment[]).map((x) => <option key={x} value={x}>{ENV_COPY[x].name} ({ENV_COPY[x].kind.toLowerCase()})</option>)}
          </select>
        </div>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" className="mt-1 h-5 w-5 accent-[#d9bc75]" checked={seq} onChange={(e) => { setSeq(e.target.checked); touch(); }} />
          <span>Exibir a Sequência Laplace na revelação
            <span className="block text-sm text-mute">Desligada, as dezenas aparecem imediatamente.</span></span>
        </label>
        {error && <p role="alert" className="text-rubro">{error}</p>}
        <button className="btn btn-gold" disabled={state === "busy"}>{state === "saved" ? "Alterações salvas" : "Salvar alterações"}</button>
      </form>
      <button className="btn btn-line" onClick={logout}>Sair da conta</button>
    </>
  );
}
