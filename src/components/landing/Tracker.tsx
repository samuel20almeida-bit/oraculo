"use client";
import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { disableTracking, getConsent, onConsentChange, setConsent, track, type TrackEvent } from "@/lib/track";

const noop = () => () => undefined;

/**
 * Aviso de cookies e coleta de eventos da página.
 *  · Sem consentimento, nada é registrado.
 *  · No modo de gravação não há aviso nem registro (a equipe não entra nas métricas).
 *  · Cliques em elementos com `data-track` viram eventos; seções com `data-section` são contadas ao aparecer.
 */
export function Tracker({ recording, view, sections = false }: { recording: boolean; view: TrackEvent; sections?: boolean }) {
  const consent = useSyncExternalStore(onConsentChange, getConsent, () => "denied" as const);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const viewed = useRef(false);

  useEffect(() => { if (recording) disableTracking(); }, [recording]);

  useEffect(() => {
    if (recording || consent !== "granted") return;
    if (!viewed.current) { viewed.current = true; track(view); }

    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-track]");
      if (!el) return;
      const props: Record<string, string> = {};
      if (el.dataset.trackValue) props.valor = el.dataset.trackValue;
      track(el.dataset.track as TrackEvent, props);
    };
    document.addEventListener("click", onClick);

    let io: IntersectionObserver | undefined;
    if (sections && typeof IntersectionObserver !== "undefined") {
      const seen = new Set<string>();
      io = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).id;
          if (entry.isIntersecting && !seen.has(id)) { seen.add(id); track("section_view", { secao: id }); }
        }
      }, { threshold: 0.25 });
      document.querySelectorAll("main > section[id]").forEach((s) => io!.observe(s));
    }
    return () => { document.removeEventListener("click", onClick); io?.disconnect(); };
  }, [recording, consent, view, sections]);

  if (recording || !mounted || consent !== null) return null;
  return (
    <aside role="dialog" aria-label="Aviso de cookies" className="fixed inset-x-0 bottom-0 z-[55] border-t border-line bg-obsidian/95 px-6 py-4 backdrop-blur">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-snug text-mute">
          Usamos armazenamento próprio para medir visitas e a reprodução do vídeo. Nada é enviado a terceiros.{" "}
          <Link href="/privacidade" className="text-ivory underline underline-offset-4">Saiba mais</Link>
        </p>
        <div className="grid shrink-0 grid-cols-2 gap-2">
          <button className="btn btn-secondary min-h-11 px-5 text-sm" onClick={() => setConsent("denied")}>Recusar</button>
          <button className="btn btn-secondary min-h-11 px-5 text-sm" onClick={() => setConsent("granted")}>Aceitar</button>
        </div>
      </div>
    </aside>
  );
}
