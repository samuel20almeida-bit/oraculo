"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState } from "react";
import { getPath, setPath, type PageContent } from "@/content/pagina";
import { api } from "@/lib/format";

/**
 * Edição direto na página. Quem administra o site abre a página com
 * `?editar=1`: todo texto vira editável no lugar, as imagens ganham
 * "Trocar imagem" e uma barra fixa salva ou descarta.
 */
interface EditState {
  content: PageContent;
  change: (path: string, value: string) => void;
}
const EditContext = createContext<EditState | null>(null);

export const useEditing = () => useContext(EditContext) !== null;

/** Conteúdo em edição (ou `fallback`, fora do modo de edição). */
export function useContent(fallback: PageContent): PageContent {
  return useContext(EditContext)?.content ?? fallback;
}

/** Trecho com **destaque** entre asteriscos. */
function rich(text: string) {
  return text.split("**").map((part, i) => (i % 2 ? <span key={i} className="text-ivory">{part}</span> : part));
}

/**
 * Um texto da página. `k` é o caminho no conteúdo (ex.: "hero.title") e `v` o valor atual.
 * Fora do modo de edição é só o texto; dentro, um campo editável no próprio lugar.
 */
export function E({ k, v, rich: isRich }: { k: string; v: string; rich?: boolean }) {
  const edit = useContext(EditContext);
  if (!edit) return <>{isRich ? rich(v) : v}</>;
  // No modo de edição o valor vem do estado em edição; `v` só serve fora dele.
  return (
    <span
      role="textbox" tabIndex={0} aria-label={`Editar: ${k}`} data-edit={k}
      contentEditable="plaintext-only" suppressContentEditableWarning
      data-placeholder="(vazio)"
      className="rounded-[4px] empty:before:text-mute empty:before:content-[attr(data-placeholder)] outline outline-1 outline-offset-2 outline-gold/35 transition-[outline-color] hover:outline-gold focus:bg-gold/10 focus:outline-2 focus:outline-gold"
      onBlur={(e) => edit.change(k, (e.currentTarget.textContent ?? "").replace(/\s+/g, " ").trim())}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } e.stopPropagation(); }}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
    >
      {getPath(edit.content, k)}
    </span>
  );
}

/** Imagem da página; no modo de edição, pode ser trocada ou devolvida à original. */
export function EditableImage({ assetKey, src, custom, alt = "", ...img }: { assetKey: "capa-vsl" | "projeto"; src: string; custom: boolean } & Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src">) {
  const editing = useEditing();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!editing) return <img src={src} alt={alt} {...img} />;

  async function send(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      if (file.size > 3 * 1024 * 1024) throw new Error("A imagem passa de 3 MB.");
      const res = await fetch(`/api/asset/${assetKey}`, { method: "PUT", body: file });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error?.message ?? "Não foi possível enviar a imagem.");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  async function restore() {
    setBusy(true);
    await fetch(`/api/asset/${assetKey}`, { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }
  return (
    <span className="relative block">
      <img src={src} alt={alt} {...img} />
      <span className="absolute inset-x-0 top-3 z-20 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-secondary min-h-11 px-4 text-sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Enviando…" : "Trocar imagem"}</button>
        {custom && <button type="button" className="btn btn-secondary min-h-11 px-4 text-sm" disabled={busy} onClick={restore}>Voltar à original</button>}
      </span>
      <input ref={input} type="file" accept="image/webp,image/png,image/jpeg" className="sr-only" aria-label={`Arquivo da imagem ${assetKey}`} onChange={(e) => send(e.target.files?.[0])} />
      {error && <span role="alert" className="absolute inset-x-0 top-16 z-20 mx-auto w-fit rounded-lg bg-obsidian px-3 py-1.5 text-sm text-rubro">{error}</span>}
    </span>
  );
}

export function EditProvider({ initial, children }: { initial: PageContent; children: React.ReactNode }) {
  const router = useRouter();
  const [content, setContent] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(content) !== JSON.stringify(saved);

  const change = (path: string, value: string) => {
    setContent((cur) => (getPath(cur, path) === value ? cur : setPath(cur, path, value)));
    setState("idle");
  };

  async function save() {
    // Um campo ainda em foco só grava ao perder o foco.
    (document.activeElement as HTMLElement | null)?.blur();
    setState("busy");
    setError(null);
    try {
      const latest = await new Promise<PageContent>((resolve) => setContent((cur) => { resolve(cur); return cur; }));
      const res = await api<{ content: PageContent }>("/api/content", { method: "PUT", body: latest });
      setContent(res.content);
      setSaved(res.content);
      setState("saved");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setState("idle");
    }
  }

  return (
    <EditContext.Provider value={{ content, change }}>
      {/* No modo de edição, links e botões da página não navegam: o clique serve para editar. */}
      <div onClickCapture={(e) => {
        const el = e.target as HTMLElement;
        if (el.closest("[data-editbar]") || el.closest("[data-edit-allow]") || el.closest("summary")) return;
        if (el.closest("a")) e.preventDefault();
      }}>
        {children}
      </div>
      <div data-editbar className="fixed inset-x-0 bottom-0 z-[70] border-t border-gold/40 bg-obsidian/95 px-6 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center gap-x-4 gap-y-2">
          <button className="btn btn-primary min-h-11" disabled={state === "busy" || !dirty} onClick={save}>{state === "busy" ? "Salvando…" : "Salvar alterações"}</button>
          <button className="btn btn-secondary min-h-11" disabled={state === "busy" || !dirty} onClick={() => { setContent(saved); setError(null); router.refresh(); }}>Descartar</button>
          <p className="order-first min-w-0 basis-full text-sm sm:order-none sm:flex-1 sm:basis-0" role="status">
            {error ? <span className="text-rubro">{error}</span>
              : state === "saved" && !dirty ? <span className="flex items-center gap-2 text-ivory"><span className="h-2 w-2 rounded-full bg-verde" aria-hidden="true" />Página atualizada</span>
              : dirty ? <span className="text-mute">Alterações não salvas</span>
              : <span className="text-mute">Modo de edição: clique em qualquer texto para alterar.</span>}
          </p>
          <Link href="/painel/pagina" className="flex min-h-11 items-center text-sm text-mute underline-offset-4 hover:text-ivory hover:underline">Formulário completo</Link>
          <Link href="/?pagina=1" className="flex min-h-11 items-center text-sm text-ivory underline underline-offset-4">Sair da edição</Link>
        </div>
      </div>
    </EditContext.Provider>
  );
}

/** Atalho para quem administra: aparece na página fora do modo de edição. */
export function EditShortcut() {
  return (
    <Link href="/?editar=1" className="btn btn-secondary fixed bottom-4 right-4 z-[54] min-h-11 px-4 text-sm shadow-[0_10px_30px_-10px_rgb(0_0_0)]">Editar página</Link>
  );
}
