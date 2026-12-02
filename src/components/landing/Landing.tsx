/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Wordmark } from "@/components/OracleMark";
import { Sphere } from "@/components/Sphere";
import { COMBINATION_EXAMPLE, NUCLEI } from "@/content/campanha";
import type { PageContent } from "@/content/pagina";
import { RecordingPanel } from "./RecordingPanel";
import { Showcase } from "./Showcase";
import { Tracker } from "./Tracker";
import { VslPlayer } from "./VslPlayer";

export interface LandingProps {
  /** Modo de gravação: oculta as marcações de produção e habilita o painel do diretor. */
  recording: boolean;
  scene?: string;
  act?: number;
  feature?: string;
  /** Textos da página: o original ou o que foi salvo no editor. */
  content: PageContent;
}

const HISTORY_DEMO: [string[], string][] = [
  [COMBINATION_EXAMPLE, "25 de jan. de 2025"],
  [["07", "12", "19", "26", "41", "49"], "22 de jan. de 2025"],
  [["03", "09", "18", "27", "34", "60"], "18 de jan. de 2025"],
];

const NAV = [["projeto", "Projeto Laplace"], ["oraculo", "O ORÁCULO"], ["experiencia", "A experiência"], ["acesso", "Acesso"], ["faq", "Perguntas"]] as const;

const h2 = "text-[2rem] font-light leading-tight tracking-tight sm:text-5xl";

/** Marcação de obra de ficção: visível ao público, oculta no modo de gravação. */
function FictionMark({ recording, className = "" }: { recording: boolean; className?: string }) {
  if (recording) return null;
  return <span className={`text-[0.7rem] tracking-[0.32em] text-mute ${className}`}>CONCEITO FICCIONAL</span>;
}

/** Parágrafo com **trechos em destaque**. */
function Rich({ text }: { text: string }) {
  return <>{text.split("**").map((part, i) => (i % 2 ? <span key={i} className="text-ivory">{part}</span> : part))}</>;
}

export function Landing({ recording, scene, act, feature, content: c }: LandingProps) {
  const q = recording ? "?gravacao=1" : "";
  return (
    <div className="bg-obsidian">
      {recording && <RecordingPanel scene={scene} />}
      <Tracker recording={recording} view="page_view" sections />

      <header className="sticky top-0 z-30 bg-obsidian/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-6">
          <a href="#hero" aria-label="ORÁCULO, início da página"><Wordmark width={132} /></a>
          <nav aria-label="Seções" className="hidden gap-6 text-sm text-mute md:flex">
            {NAV.map(([id, label]) => <a key={id} href={`#${id}`} className="transition-colors hover:text-ivory">{label}</a>)}
          </nav>
          <div className="flex items-center gap-4">
            <FictionMark recording={recording} className="hidden lg:inline" />
            <Link href="/entrar" className="flex min-h-11 items-center text-sm text-ivory underline-offset-4 hover:underline">Entrar</Link>
          </div>
        </div>
      </header>

      <main>
        {/* 01 — HERO */}
        <section id="hero" className="mx-auto max-w-[1120px] scroll-mt-16 px-6 pb-28 pt-12 text-center sm:pt-20">
          <FictionMark recording={recording} className="lg:hidden" />
          <h1 className="mt-4 text-[2.75rem] font-light leading-[1.08] tracking-tight sm:text-[4rem]">{c.hero.title}</h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-mute">{c.hero.subtitle}</p>
          <div className="mx-auto mt-10 max-w-4xl">
            <VslPlayer videoUrl={c.vslUrl || undefined} startAct={act} showNote={!recording} price={c.acesso.price} />
          </div>
          {c.exposicao.length > 0 && (
            <div className="mx-auto mt-28 max-w-xl space-y-5 text-left text-xl font-light leading-relaxed text-mute sm:text-2xl">
              {c.exposicao.map((p) => <p key={p}><Rich text={p} /></p>)}
            </div>
          )}
        </section>

        <div className="floor-light" aria-hidden="true" />

        {/* 02 — PROJETO LAPLACE: composição em duas colunas, texto alinhado à esquerda */}
        <section id="projeto" className="scroll-mt-16 px-6 py-28">
          <div className="mx-auto grid max-w-[1120px] items-center gap-10 md:grid-cols-[1.05fr_1fr] md:gap-16">
            <figure className="mx-auto w-full max-w-lg md:order-last">
              <img src="/arte/nucleo-camadas.webp" width={940} height={941} alt="O Núcleo Laplace aberto em três camadas" loading="lazy" className="art-fade w-full" />
              <figcaption className="-mt-6 grid grid-cols-3 gap-2 text-center text-sm">
                {[["Simulação", "camada externa"], ["Análise", "camada intermediária"], ["Validação", "núcleo"]].map(([name, where]) => (
                  <span key={name}><span className="block text-ivory">{name}</span><span className="block text-mute">{where}</span></span>
                ))}
              </figcaption>
            </figure>
            <div>
              <h2 className={h2}>{c.projeto.title}</h2>
              {c.projeto.lead && <p className="mt-4 text-lg text-mute">{c.projeto.lead}</p>}
              <div className="mt-8 space-y-5 text-lg leading-relaxed text-mute">
                {c.projeto.paragraphs.map((p) => <p key={p}><Rich text={p} /></p>)}
                <p className="text-base">
                  Sete núcleos trabalham em conjunto, em uma única interface:{" "}
                  {NUCLEI.map((n, i) => <span key={n.name}><span className="text-ivory">{n.name[0] + n.name.slice(1).toLowerCase()}</span>{i < NUCLEI.length - 2 ? ", " : i === NUCLEI.length - 2 ? " e " : "."}</span>)}
                </p>
                {!recording && <p className="text-base">O Projeto Laplace e a Reconstrução Causal são invenções do filme.</p>}
              </div>
            </div>
          </div>
        </section>

        {/* 03 — CONHEÇA O ORÁCULO */}
        <section id="oraculo" className="scroll-mt-16 px-6 py-24">
          <div className="mx-auto max-w-[1120px]">
            <header className="mx-auto mb-6 max-w-2xl text-center">
              <h2 className={h2}>{c.oraculo.title}</h2>
              {c.oraculo.lead && <p className="mt-4 text-lg text-mute">{c.oraculo.lead}</p>}
            </header>
            <Showcase initial={feature} features={c.oraculo.features} />
            <p className="mt-10 text-center text-sm text-mute">Telas demonstrativas. Todos os resultados exibidos são simulados.</p>
          </div>
        </section>

        {/* 04 — A EXPERIÊNCIA: três passos em uma faixa contínua, sem caixas */}
        <section id="experiencia" className="scroll-mt-16 px-6 py-28">
          <div className="mx-auto max-w-[1120px]">
            <header className="mb-16 max-w-2xl">
              <h2 className={h2}>{c.experiencia.title}</h2>
              {c.experiencia.lead && <p className="mt-4 text-lg text-mute">{c.experiencia.lead}</p>}
            </header>
            <ol className="grid gap-14 md:grid-cols-3 md:gap-10">
              <li className="flex flex-col">
                <p className="text-5xl font-light text-gold">1</p>
                <h3 className="mt-3 text-xl">{c.experiencia.steps[0]}</h3>
                <div className="mt-6 flex flex-1 flex-col justify-end">
                  {["Mega-Sena", "Lotofácil", "Quina"].map((m, i) => (
                    <div key={m} className={`flex items-center justify-between border-b border-line py-3 ${i === 0 ? "text-ivory" : "text-mute"}`}>
                      {m}<span className={`h-2.5 w-2.5 rounded-full ${i === 0 ? "bg-gold" : "border border-line"}`} aria-hidden="true" />
                    </div>
                  ))}
                </div>
              </li>
              <li className="flex flex-col">
                <p className="text-5xl font-light text-gold">2</p>
                <h3 className="mt-3 text-xl">{c.experiencia.steps[1]}</h3>
                <div className="flex flex-1 items-end justify-center"><Sphere stage={2} className="-mb-6 w-56" /></div>
              </li>
              <li className="flex flex-col">
                <p className="text-5xl font-light text-gold">3</p>
                <h3 className="mt-3 text-xl">{c.experiencia.steps[2]}</h3>
                <div className="mt-6 flex flex-1 flex-col justify-end gap-3">
                  <p className="num combination-glow whitespace-nowrap text-[min(1.6rem,5.8vw)] font-light md:text-[min(1.6rem,2vw)]">
                    {COMBINATION_EXAMPLE.map((n, i) => <span key={n}>{i > 0 && <span className="mx-[0.2em] text-gold">·</span>}{n}</span>)}
                  </p>
                  <p className="text-sm text-mute">Combinação simulada</p>
                  <p className="confirm self-start">Registro salvo</p>
                </div>
              </li>
            </ol>

            <h3 className="mb-8 mt-32 text-center text-[1.75rem] font-light tracking-tight sm:text-4xl">{c.experiencia.historyTitle}</h3>
            <div className="mx-auto max-w-2xl rounded-2xl border border-gold/30 bg-surface p-5 shadow-[0_24px_60px_-28px_rgb(217_188_117/.5)] sm:p-7">
              <p className="border-b border-line pb-3">Histórico de simulações</p>
              <ul>
                {HISTORY_DEMO.map(([nums, date]) => (
                  <li key={date} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line py-3">
                    <span className="text-sm text-mute">Combinação simulada</span>
                    <span className="flex gap-1.5">{nums.map((n) => <span key={n} className="dezena h-8 w-8 text-sm text-ivory">{n}</span>)}</span>
                    <span className="num text-sm text-mute">{date}</span>
                  </li>
                ))}
              </ul>
              <p className="pt-3 text-right text-xs text-mute">Dados de demonstração</p>
            </div>
          </div>
        </section>

        {/* 05 — ACESSO FICCIONAL */}
        <section id="acesso" className="scroll-mt-16 px-6 py-24">
          <div className="mx-auto max-w-[1120px]">
            <header className="mx-auto mb-12 max-w-2xl text-center">
              <h2 className={h2}>{c.acesso.title}</h2>
              {c.acesso.lead && <p className="mt-4 text-lg text-mute">{c.acesso.lead}</p>}
            </header>
            <div className="panel mx-auto max-w-md p-8 text-center">
              <p className="text-mute">{c.acesso.cardLabel}</p>
              <p className="mt-3 whitespace-nowrap text-6xl font-light tracking-tight tabular-nums">{c.acesso.price}</p>
              <ul className="mt-7 space-y-2.5 text-left text-mute">
                {c.acesso.items.map((x) => (
                  <li key={x} className="flex items-start gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />{x}</li>
                ))}
              </ul>
              <p className="mt-7 border-t border-line pt-5 text-sm leading-snug text-mute">
                Experiência demonstrativa de simulação.
                {!recording && " O valor pertence à história do filme: nenhuma cobrança é feita e nenhum dado de pagamento é pedido."}
              </p>
            </div>
          </div>
        </section>

        {/* 06 — A ESCOLHA: o clímax, em tela cheia e mais escuro que o resto da página */}
        <section id="escolha" className="scroll-mt-16 overflow-hidden bg-black px-6 py-32 sm:py-40">
          <div className="mx-auto max-w-5xl text-center">
            <h2 className="text-[2.25rem] font-light leading-tight tracking-tight sm:text-6xl">{c.escolha.title}</h2>
            {c.escolha.text && <p className="mx-auto mt-6 max-w-lg text-lg text-mute">{c.escolha.text}</p>}
            <p className="mt-12 text-5xl font-light tracking-tight tabular-nums sm:text-6xl">{c.acesso.price}</p>
            {c.escolha.priceLabel && <p className="mt-2 text-mute">{c.escolha.priceLabel}</p>}

            {/* Render oficial das cápsulas; cada uma é o próprio botão, com o mesmo tamanho. */}
            <div className="relative -mx-6 mt-2 sm:mx-0">
              <img src="/arte/capsulas.webp" width={1200} height={400} alt="" loading="lazy" className="art-fade w-full" />
              <Link href={`/acesso${q}`} data-choice="explorar" data-track="choice_click" data-track-value="explorar" aria-label={`${c.escolha.explorar} — ${c.acesso.price}`}
                className="absolute left-[4.3%] top-[17.5%] flex h-[52.5%] w-[41.4%] items-center justify-center rounded-full text-lg font-semibold text-ivory transition-[filter] duration-200 hover:brightness-125 sm:text-3xl sm:font-normal">
                {c.escolha.explorar}
              </Link>
              <a href="#hero" data-choice="voltar" data-track="choice_click" data-track-value="voltar"
                className="absolute left-[54.3%] top-[17.5%] flex h-[52.5%] w-[41.4%] items-center justify-center rounded-full text-lg font-semibold text-ivory transition-[filter] duration-200 hover:brightness-125 sm:text-3xl sm:font-normal">
                {c.escolha.voltar}
              </a>
            </div>
            <div className="mx-auto grid max-w-4xl grid-cols-2 gap-4 text-sm text-mute sm:text-base">
              <p>{c.escolha.explorarNote}</p>
              <p>{c.escolha.voltarNote}</p>
            </div>
            {c.escolha.closing && <p className="mt-16 text-2xl font-light text-ivory">{c.escolha.closing}</p>}
          </div>
        </section>

        {/* 07 — PERGUNTAS FREQUENTES */}
        <section id="faq" className="scroll-mt-16 px-6 py-28">
          <div className="mx-auto max-w-3xl">
            <h2 className={`${h2} mb-10`}>{c.faq.title}</h2>
            <div className="divide-y divide-line border-y border-line">
              {c.faq.items.map((f) => (
                <details key={f.q} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg text-ivory [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <svg className="shrink-0 text-mute transition-transform duration-200 group-open:rotate-180" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                  </summary>
                  <p className="pb-5 leading-relaxed text-mute">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="px-6 pb-12 pt-4">
        <div className="floor-light mb-12" aria-hidden="true" />
        <div className="mx-auto flex max-w-[1120px] flex-col items-center gap-4 text-center">
          <Wordmark width={120} />
          <p className="text-sm text-mute">ORÁCULO — A Revolução Laplace. Uma obra de ficção científica.</p>
          <Link href="/privacidade" className="text-sm text-mute underline underline-offset-4 hover:text-ivory">Privacidade</Link>
          <p className="max-w-xl text-xs leading-relaxed text-mute">
            Esta página é um adereço de produção audiovisual. Não comercializa previsões lotéricas, não realiza apostas e
            não processa pagamentos. Referências a Matrix, De Volta para o Futuro, Sem Limites, Lucy e Black Mirror são
            homenagens conceituais.
          </p>
        </div>
      </footer>
    </div>
  );
}
