"use client";
import { useEffect, useState } from "react";
import { VSL_ACTS } from "@/content/campanha";

/**
 * Modo de gravação (?gravacao=1): painel do diretor com estados predefinidos.
 * Fica oculto até a tecla G ser pressionada, para não aparecer em cena.
 */
const SCENES = [
  ["hero", "01 Hero"], ["projeto", "02 Projeto Laplace"], ["oraculo", "03 Conheça"], ["experiencia", "04 Experiência"],
  ["acesso", "05 Acesso"], ["escolha", "06 A escolha"], ["faq", "07 FAQ"],
] as const;

export function RecordingPanel({ scene }: { scene?: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      if (e.key.toLowerCase() === "g") setOpen((v) => !v);
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Estado inicial pela URL: ?cena=escolha posiciona a página sem animação de rolagem.
  useEffect(() => {
    if (scene) document.getElementById(scene)?.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "start" });
  }, [scene]);

  if (!open) return null;
  const go = (id: string) => { document.getElementById(id)?.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "start" }); setOpen(false); };
  const act = (n: number) => {
    document.getElementById("hero")?.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "start" });
    window.dispatchEvent(new CustomEvent("oraculo:vsl", { detail: { ato: n } }));
    setOpen(false);
  };
  const chip = "num min-h-11 rounded-lg border border-line px-3 text-sm text-ivory hover:border-gold";
  return (
    <aside role="dialog" aria-label="Modo de gravação" className="fixed bottom-4 right-4 z-[60] w-[min(92vw,360px)] space-y-4 rounded-2xl border border-gold/50 bg-obsidian/95 p-4 backdrop-blur">
      <div className="flex items-center justify-between">
        <h2 className="num text-sm tracking-[0.14em] text-gold">MODO DE GRAVAÇÃO</h2>
        <button className="min-h-11 px-2 text-sm text-mute hover:text-ivory" onClick={() => setOpen(false)}>Fechar (G)</button>
      </div>
      <div>
        <p className="mb-2 text-sm text-mute">Seções</p>
        <div className="flex flex-wrap gap-1.5">{SCENES.map(([id, label]) => <button key={id} className={chip} onClick={() => go(id)}>{label}</button>)}</div>
      </div>
      <div>
        <p className="mb-2 text-sm text-mute">VSL: iniciar no ato</p>
        <div className="flex flex-wrap gap-1.5">{VSL_ACTS.map((a, i) => <button key={a.numeral} className={chip} onClick={() => act(i + 1)}>{a.numeral}</button>)}</div>
      </div>
      <div>
        <p className="mb-2 text-sm text-mute">Tela de acesso</p>
        <div className="flex flex-wrap gap-1.5">
          {[["resumo", "Resumo"], ["processando", "Processando"], ["confirmado", "Confirmado"]].map(([s, label]) => (
            <a key={s} className={`${chip} inline-flex items-center`} href={`/acesso?gravacao=1&estado=${s}`}>{label}</a>
          ))}
        </div>
      </div>
      <p className="text-xs leading-snug text-mute">
        Também pela URL: <span className="num">?gravacao=1&amp;cena=escolha</span>, <span className="num">&amp;ato=5</span>, <span className="num">&amp;recurso=historico</span>.
      </p>
    </aside>
  );
}
