"use client";
import { useEffect, useRef, useState } from "react";

interface Turn { role: "user" | "assistant"; content: string; failed?: boolean }

const GENERAL = [
  "Por que todas as combinações têm a mesma chance?",
  "O que significa C(60, 6)?",
  "Jogar mais vezes aumenta minha chance?",
  "Números que não saem há tempo estão atrasados?",
];
const ABOUT = [
  "Explique os números desta combinação.",
  "O que é a posição lexicográfica?",
  "O que são os bits de entropia?",
  "Esta combinação é melhor que 01 02 03 04 05 06?",
];

interface Props {
  available: boolean;
  subject: { id: string; code: string; modality: string } | null;
  remaining: number;
  firstName: string;
}

export function Chat({ available, subject, remaining, firstName }: Props) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(remaining);
  const abort = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [turns]);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    const history = [...turns.filter((t) => !t.failed), { role: "user" as const, content: text }];
    setTurns([...history, { role: "assistant", content: "" }]);
    setDraft("");
    setBusy(true);
    const patch = (fn: (t: Turn) => Turn) => setTurns((cur) => cur.map((t, i) => (i === cur.length - 1 ? fn(t) : t)));
    const failWith = (message: string) => patch((t) => ({ ...t, content: t.content ? `${t.content}\n\n${message}` : message, failed: true }));
    abort.current = new AbortController();
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-24).map(({ role, content }) => ({ role, content })), simulationId: subject?.id }),
        signal: abort.current.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        failWith(data?.error?.message ?? "O assistente não conseguiu responder agora.");
        return;
      }
      setLeft((n) => Math.max(0, n - 1));
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line) continue;
          const event = JSON.parse(line) as { t?: string; error?: string };
          if (event.t) patch((t) => ({ ...t, content: t.content + event.t }));
          if (event.error) failWith(event.error);
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") failWith("A conexão caiu. Tente de novo.");
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(draft); }
  }

  if (!available) {
    return (
      <div className="panel mt-6">
        <p className="text-lg">O assistente ainda não foi ativado.</p>
        <p className="mt-1 text-mute">Enquanto isso, cada registro traz o passo a passo em &ldquo;Como foi calculado&rdquo;.</p>
      </div>
    );
  }

  const suggestions = subject ? ABOUT : GENERAL;
  return (
    <>
      <div className="mt-6 flex-1 space-y-4" role="log" aria-live="polite" aria-label="Conversa">
        {turns.length === 0 && (
          <div className="space-y-3">
            <p className="text-mute">Olá, {firstName}. Por onde começamos?</p>
            <ul className="space-y-2">
              {suggestions.map((s) => (
                <li key={s}>
                  <button className="w-full rounded-xl border border-line px-4 py-3 text-left transition-colors hover:border-gold" onClick={() => ask(s)}>{s}</button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {turns.map((t, i) => t.role === "user" ? (
          <p key={i} className="rise-in ml-auto w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-raised px-4 py-2.5">{t.content}</p>
        ) : (
          <div key={i} className="max-w-[94%]">
            <p className="num mb-1 text-xs tracking-[0.14em] text-gold">ORÁCULO</p>
            {t.content
              ? <p className={`whitespace-pre-wrap break-words leading-relaxed ${t.failed ? "text-mute" : ""} ${busy && i === turns.length - 1 ? "caret" : ""}`}>{t.content}</p>
              : <p className="thinking text-mute" aria-label="Calculando"><span /><span /><span /></p>}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] -mx-2 mt-4 bg-obsidian/95 px-2 pb-3 pt-2 backdrop-blur lg:bottom-0"
        onSubmit={(e) => { e.preventDefault(); void ask(draft); }}>
        <div className="flex items-end gap-2">
          <label className="sr-only" htmlFor="pergunta">Sua pergunta</label>
          <textarea id="pergunta" ref={inputRef} className="field max-h-40 min-h-12 flex-1 resize-none py-3 leading-snug" rows={1} maxLength={2000}
            placeholder="Escreva sua pergunta" value={draft} disabled={left === 0}
            onChange={(e) => { setDraft(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${e.target.scrollHeight}px`; }}
            onKeyDown={onKeyDown} />
          {busy ? (
            <button type="button" className="btn btn-secondary shrink-0 px-4" onClick={() => abort.current?.abort()}>Parar</button>
          ) : (
            <button className="btn btn-primary shrink-0 px-4" disabled={!draft.trim() || left === 0} aria-label="Enviar pergunta">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5m0 0-6 6m6-6 6 6" /></svg>
            </button>
          )}
        </div>
        {left <= 5 && (
          <p className="mt-1.5 text-xs text-mute">{left === 0 ? "Você chegou ao limite de perguntas de hoje." : `Restam ${left} perguntas hoje.`}</p>
        )}
      </form>
    </>
  );
}
