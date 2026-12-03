"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/format";

interface Props { name: string; playSequence: boolean; reduceMotion: boolean; sound: boolean; haptics: boolean; remindEmail: boolean }

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[#d9bc75]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}<span className="block text-sm text-mute">{hint}</span></span>
    </label>
  );
}

export function AccountForm(props: Props) {
  const router = useRouter();
  const [v, setV] = useState(props);
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Props>) => { setV((cur) => ({ ...cur, ...patch })); setState("idle"); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setError(null);
    try {
      await api("/api/account", { method: "PUT", body: v });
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

  return (
    <>
      <form onSubmit={save} className="panel space-y-5">
        <div>
          <label className="label" htmlFor="nome">Nome</label>
          <input id="nome" className="field" value={v.name} required minLength={2} maxLength={80} onChange={(e) => set({ name: e.target.value })} />
        </div>
        <fieldset className="space-y-3">
          <legend className="mb-2 text-lg">Experiência</legend>
          <Toggle label="Sequência Laplace" hint="Mostra os quatro estágios antes de revelar a combinação." checked={v.playSequence} onChange={(x) => set({ playSequence: x })} />
          <Toggle label="Reduzir movimento" hint="Sem animações: o resultado aparece direto." checked={v.reduceMotion} onChange={(x) => set({ reduceMotion: x })} />
          <Toggle label="Som ambiente" hint="Ambiência discreta durante a sequência. Desligado por padrão." checked={v.sound} onChange={(x) => set({ sound: x })} />
          <Toggle label="Vibração" hint="Toque breve a cada estágio, em aparelhos compatíveis." checked={v.haptics} onChange={(x) => set({ haptics: x })} />
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="mb-2 text-lg">Lembretes</legend>
          <Toggle label="Avisar por e-mail" hint="Quando um jogo está sem conferir ou um prêmio está perto do prazo de resgate." checked={v.remindEmail} onChange={(x) => set({ remindEmail: x })} />
        </fieldset>
        {error && <p role="alert" className="text-rubro">{error}</p>}
        {state === "saved"
          ? <p className="confirm">Alterações salvas</p>
          : <button className="btn btn-primary" disabled={state === "busy"}>Salvar alterações</button>}
      </form>
      <button className="btn btn-secondary" onClick={logout}>Sair da conta</button>
    </>
  );
}
