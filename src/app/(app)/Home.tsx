"use client";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Sphere } from "@/components/Sphere";
import { api } from "@/lib/format";

export interface ModalityCard { id: string; name: string; rule: string; oneIn: string }

const KEY = "oraculo:modalidade";
const subscribe = () => () => undefined;

export function Home({ firstName, modalities, cinematic }: { firstName: string; modalities: ModalityCard[]; cinematic: boolean }) {
  const router = useRouter();
  // Lembra a última modalidade neste aparelho (conveniência; funciona sem isso).
  const remembered = useSyncExternalStore(subscribe, () => { try { return localStorage.getItem(KEY); } catch { return null; } }, () => null);
  const [chosen, setChosen] = useState<string | null>(null);
  const selected = modalities.find((m) => m.id === (chosen ?? remembered)) ?? modalities[0];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function choose(id: string) {
    setChosen(id);
    try { localStorage.setItem(KEY, id); } catch { /* armazenamento indisponível */ }
  }

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const { simulation } = await api<{ simulation: { id: string } }>("/api/simulations", { method: "POST", body: { modalityId: selected.id } });
      router.push(`/simulacao/${simulation.id}${cinematic ? "?sequencia=1" : ""}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="text-center">
        <p className="text-mute">Olá, {firstName}.</p>
        <h1 className="mt-1 text-[2.5rem] font-light leading-[1.15] tracking-tight sm:text-6xl">Além dos limites do acaso.</h1>
        <Sphere className="mx-auto -my-2 w-[min(78vw,320px)]" />
        <button className="btn btn-primary w-full max-w-sm" onClick={start} disabled={busy}>
          {busy ? "Iniciando…" : "Iniciar simulação"}
        </button>
        <p className="mt-3 text-sm text-mute" aria-live="polite">
          {selected.name}: {selected.rule}.
        </p>
        {error && <p role="alert" className="mt-2 text-rubro">{error}</p>}
      </section>

      <section aria-labelledby="modalidades">
        <h2 id="modalidades" className="mb-3 text-xl">Modalidades</h2>
        <div role="radiogroup" aria-labelledby="modalidades" className="grid gap-2.5 sm:grid-cols-2">
          {modalities.map((m) => {
            const on = m.id === selected.id;
            return (
              <button key={m.id} role="radio" aria-checked={on} onClick={() => choose(m.id)}
                className={`panel text-left transition-colors ${on ? "border-gold" : "hover:border-mute"}`}>
                <span className="flex items-center justify-between gap-3">
                  <span className="text-lg">{m.name}</span>
                  <span className={`h-2.5 w-2.5 rounded-full ${on ? "bg-gold" : "border border-line"}`} aria-hidden="true" />
                </span>
                <span className="mt-0.5 block text-sm leading-snug text-mute">{m.rule}</span>
                <span className="num mt-2 block text-sm text-mute">1 em {m.oneIn}</span>
              </button>
            );
          })}
        </div>
      </section>

      <p className="text-sm text-mute">
        Simulação combinatória em experimentos fictícios. O ORÁCULO não prevê sorteios reais: toda combinação tem
        exatamente a mesma chance.
      </p>
    </div>
  );
}
