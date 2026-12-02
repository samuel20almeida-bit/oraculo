"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PageContent } from "@/content/pagina";
import { api } from "@/lib/format";

/** Rótulos dos recursos, na ordem fixa em que aparecem na página. */
const FEATURE_LABEL: Record<string, string> = {
  sequencia: "Sequência Laplace", simulacoes: "Simulações", assistente: "Assistente",
  historico: "Histórico", comparador: "Comparador", laboratorio: "Laboratório",
};

function Field({ id, label, value, onChange, max, area, hint }: {
  id: string; label: string; value: string; onChange: (v: string) => void; max: number; area?: boolean; hint?: string;
}) {
  const over = value.length > max;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm text-mute">{label}</label>
        <span className={`num text-xs ${over ? "text-rubro" : "text-mute"}`}>{value.length}/{max}</span>
      </div>
      {area
        ? <textarea id={id} className="field min-h-24 py-3 leading-relaxed" rows={Math.min(8, Math.max(3, Math.ceil(value.length / 60)))} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={over} />
        : <input id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={over} />}
      {hint && <p className="mt-1 text-xs text-mute">{hint}</p>}
    </div>
  );
}

function Group({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="group border-b border-line" open={open}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-lg [&::-webkit-details-marker]:hidden">
        {title}
        <svg className="shrink-0 text-mute transition-transform duration-200 group-open:rotate-180" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </summary>
      <div className="space-y-4 pb-6 pt-1">{children}</div>
    </details>
  );
}

/** Lista de textos com acrescentar e remover. */
function TextList({ id, label, items, onChange, max, limit, area, addLabel }: {
  id: string; label: string; items: string[]; onChange: (v: string[]) => void; max: number; limit: number; area?: boolean; addLabel: string;
}) {
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Field id={`${id}-${i}`} label={`${label} ${i + 1}`} value={item} max={max} area={area} onChange={(v) => onChange(items.map((x, j) => (j === i ? v : x)))} />
          </div>
          <button type="button" className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-mute hover:border-rubro hover:text-ivory"
            aria-label={`Remover ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      {items.length < limit && <button type="button" className="btn btn-secondary min-h-11 text-sm" onClick={() => onChange([...items, ""])}>{addLabel}</button>}
    </div>
  );
}

const HIGHLIGHT_HINT = "Para destacar um trecho, escreva entre asteriscos duplos: **assim**.";

export function Editor({ initial, original, edited, canUndo }: { initial: PageContent; original: PageContent; edited: boolean; canUndo: boolean }) {
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(c) !== JSON.stringify(initial);

  const set = <K extends keyof PageContent>(key: K, value: PageContent[K]) => { setC((cur) => ({ ...cur, [key]: value })); setState("idle"); };
  const patch = <K extends keyof PageContent>(key: K, part: Partial<PageContent[K]>) => set(key, { ...(c[key] as object), ...part } as PageContent[K]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setError(null);
    try {
      await api("/api/content", { method: "PUT", body: c });
      setState("saved");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }

  async function act(action: "restaurar-original" | "desfazer", confirmText: string) {
    if (!window.confirm(confirmText)) return;
    setState("busy");
    setError(null);
    try {
      const res = await api<{ content?: PageContent }>("/api/content", { method: "POST", body: { action } });
      setC(res.content ?? original);
      setState("saved");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }

  return (
    <form onSubmit={save} className="pb-24">
      <div className="border-t border-line">
        <Group title="Topo da página" open>
          <Field id="hero-title" label="Título" value={c.hero.title} max={80} onChange={(v) => patch("hero", { title: v })} />
          <Field id="hero-sub" label="Subtítulo" value={c.hero.subtitle} max={200} area onChange={(v) => patch("hero", { subtitle: v })} />
          <Field id="vsl-url" label="Endereço do vídeo da VSL (https)" value={c.vslUrl} max={300} onChange={(v) => set("vslUrl", v.trim())}
            hint="Deixe vazio para manter o animatic do roteiro. Use o link direto de um arquivo .mp4." />
        </Group>

        <Group title="Texto abaixo do vídeo">
          <TextList id="expo" label="Parágrafo" items={c.exposicao} max={400} limit={5} area addLabel="Acrescentar parágrafo" onChange={(v) => set("exposicao", v)} />
          <p className="text-xs text-mute">{HIGHLIGHT_HINT}</p>
        </Group>

        <Group title="Projeto Laplace">
          <Field id="proj-title" label="Título" value={c.projeto.title} max={80} onChange={(v) => patch("projeto", { title: v })} />
          <Field id="proj-lead" label="Linha de apoio" value={c.projeto.lead} max={160} onChange={(v) => patch("projeto", { lead: v })} />
          <TextList id="proj-p" label="Parágrafo" items={c.projeto.paragraphs} max={600} limit={6} area addLabel="Acrescentar parágrafo" onChange={(v) => patch("projeto", { paragraphs: v })} />
          <p className="text-xs text-mute">{HIGHLIGHT_HINT}</p>
        </Group>

        <Group title="Conheça o ORÁCULO">
          <Field id="ora-title" label="Título" value={c.oraculo.title} max={80} onChange={(v) => patch("oraculo", { title: v })} />
          <Field id="ora-lead" label="Linha de apoio" value={c.oraculo.lead} max={160} onChange={(v) => patch("oraculo", { lead: v })} />
          {c.oraculo.features.map((f, i) => {
            const upd = (part: Partial<typeof f>) => patch("oraculo", { features: c.oraculo.features.map((x, j) => (j === i ? { ...x, ...part } : x)) });
            return (
              <fieldset key={f.id} className="space-y-3 rounded-2xl border border-line p-4">
                <legend className="px-1 text-sm text-mute">Recurso: {FEATURE_LABEL[f.id]}</legend>
                <Field id={`feat-${f.id}-name`} label="Nome" value={f.name} max={50} onChange={(v) => upd({ name: v })} />
                <Field id={`feat-${f.id}-text`} label="Descrição" value={f.text} max={160} onChange={(v) => upd({ text: v })} />
              </fieldset>
            );
          })}
        </Group>

        <Group title="A experiência">
          <Field id="exp-title" label="Título" value={c.experiencia.title} max={80} onChange={(v) => patch("experiencia", { title: v })} />
          <Field id="exp-lead" label="Linha de apoio" value={c.experiencia.lead} max={160} onChange={(v) => patch("experiencia", { lead: v })} />
          {c.experiencia.steps.map((s, i) => (
            <Field key={i} id={`step-${i}`} label={`Passo ${i + 1}`} value={s} max={80} onChange={(v) => patch("experiencia", { steps: c.experiencia.steps.map((x, j) => (j === i ? v : x)) })} />
          ))}
          <Field id="hist-title" label="Título do bloco de histórico" value={c.experiencia.historyTitle} max={80} onChange={(v) => patch("experiencia", { historyTitle: v })} />
        </Group>

        <Group title="Acesso e preço">
          <Field id="ace-title" label="Título" value={c.acesso.title} max={120} onChange={(v) => patch("acesso", { title: v })} />
          <Field id="ace-lead" label="Linha de apoio" value={c.acesso.lead} max={160} onChange={(v) => patch("acesso", { lead: v })} />
          <Field id="ace-label" label="Nome da oferta" value={c.acesso.cardLabel} max={80} onChange={(v) => patch("acesso", { cardLabel: v })} />
          <Field id="ace-price" label="Preço exibido" value={c.acesso.price} max={20} onChange={(v) => patch("acesso", { price: v })}
            hint="Aparece no cartão, na escolha, na tela de acesso e na VSL. Nenhuma cobrança é feita, qualquer que seja o valor." />
          <TextList id="ace-item" label="Item" items={c.acesso.items} max={120} limit={6} addLabel="Acrescentar item" onChange={(v) => patch("acesso", { items: v })} />
        </Group>

        <Group title="A escolha">
          <Field id="esc-title" label="Título" value={c.escolha.title} max={80} onChange={(v) => patch("escolha", { title: v })} />
          <Field id="esc-text" label="Texto" value={c.escolha.text} max={300} area onChange={(v) => patch("escolha", { text: v })} />
          <Field id="esc-pl" label="Legenda do preço" value={c.escolha.priceLabel} max={60} onChange={(v) => patch("escolha", { priceLabel: v })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="esc-exp" label="Pílula vermelha" value={c.escolha.explorar} max={18} onChange={(v) => patch("escolha", { explorar: v })} />
            <Field id="esc-vol" label="Pílula azul" value={c.escolha.voltar} max={18} onChange={(v) => patch("escolha", { voltar: v })} />
            <Field id="esc-expn" label="Frase da vermelha" value={c.escolha.explorarNote} max={120} area onChange={(v) => patch("escolha", { explorarNote: v })} />
            <Field id="esc-voln" label="Frase da azul" value={c.escolha.voltarNote} max={120} area onChange={(v) => patch("escolha", { voltarNote: v })} />
          </div>
          <Field id="esc-close" label="Frase final" value={c.escolha.closing} max={80} onChange={(v) => patch("escolha", { closing: v })} />
        </Group>

        <Group title="Perguntas frequentes">
          <Field id="faq-title" label="Título" value={c.faq.title} max={80} onChange={(v) => patch("faq", { title: v })} />
          {c.faq.items.map((f, i) => {
            const upd = (part: Partial<typeof f>) => patch("faq", { items: c.faq.items.map((x, j) => (j === i ? { ...x, ...part } : x)) });
            return (
              <fieldset key={i} className="space-y-3 rounded-2xl border border-line p-4">
                <legend className="px-1 text-sm text-mute">Pergunta {i + 1}</legend>
                <Field id={`faq-q-${i}`} label="Pergunta" value={f.q} max={160} onChange={(v) => upd({ q: v })} />
                <Field id={`faq-a-${i}`} label="Resposta" value={f.a} max={900} area onChange={(v) => upd({ a: v })} />
                <button type="button" className="min-h-11 text-sm text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={() => patch("faq", { items: c.faq.items.filter((_, j) => j !== i) })}>Remover pergunta</button>
              </fieldset>
            );
          })}
          {c.faq.items.length < 12 && <button type="button" className="btn btn-secondary min-h-11 text-sm" onClick={() => patch("faq", { items: [...c.faq.items, { q: "", a: "" }] })}>Acrescentar pergunta</button>}
        </Group>

        <Group title="Personagem da tela de acesso">
          <p className="text-sm text-mute">Dados fictícios exibidos no checkout de cena. Não use dados de uma pessoa real.</p>
          <Field id="per-name" label="Nome" value={c.personagem.name} max={60} onChange={(v) => patch("personagem", { name: v })} />
          <Field id="per-email" label="E-mail" value={c.personagem.email} max={80} onChange={(v) => patch("personagem", { email: v })} />
          <Field id="per-method" label="Forma de acesso" value={c.personagem.method} max={60} onChange={(v) => patch("personagem", { method: v })} />
          <Field id="per-detail" label="Detalhe" value={c.personagem.methodDetail} max={40} onChange={(v) => patch("personagem", { methodDetail: v })} />
        </Group>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
        <a href="/?pagina=1" target="_blank" rel="noreferrer" className="flex min-h-11 items-center text-ivory underline underline-offset-4">Abrir a página em outra aba</a>
        {canUndo && <button type="button" className="min-h-11 text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={() => act("desfazer", "Voltar à versão salva anterior?")}>Desfazer a última alteração salva</button>}
        {edited && <button type="button" className="min-h-11 text-mute underline-offset-4 hover:text-ivory hover:underline" onClick={() => act("restaurar-original", "Voltar toda a página ao texto original?")}>Restaurar o texto original</button>}
      </div>

      {/* Barra fixa: a ação de salvar fica sempre à mão. */}
      <div className="fixed inset-x-0 bottom-[60px] z-30 border-t border-line bg-obsidian/95 px-6 py-3 backdrop-blur lg:bottom-0 lg:left-auto lg:w-[min(100%,calc(1120px-15rem))]">
        <div className="mx-auto flex max-w-2xl items-center gap-4">
          <button className="btn btn-primary" disabled={state === "busy" || !dirty}>{state === "busy" ? "Salvando…" : "Salvar alterações"}</button>
          <p className="min-w-0 text-sm" role="status">
            {error ? <span className="text-rubro">{error}</span>
              : state === "saved" && !dirty ? <span className="flex items-center gap-2 text-ivory"><span className="h-2 w-2 rounded-full bg-verde" aria-hidden="true" />Página atualizada</span>
              : dirty ? <span className="text-mute">Alterações não salvas</span> : null}
          </p>
        </div>
      </div>
    </form>
  );
}
