import Link from "next/link";
import { Wordmark } from "@/components/OracleMark";
import { Sphere } from "@/components/Sphere";
import { ACCESS_PRICE, COMBINATION_EXAMPLE, FAQ, NUCLEI, REFERENCES } from "@/content/campanha";
import { RecordingPanel } from "./RecordingPanel";
import { Showcase } from "./Showcase";
import { VslPlayer } from "./VslPlayer";

export interface LandingProps {
  /** Modo de gravação: oculta as marcações de produção e habilita o painel do diretor. */
  recording: boolean;
  scene?: string;
  act?: number;
  feature?: string;
  videoUrl?: string;
}

const HISTORY_DEMO: [string[], string][] = [
  [COMBINATION_EXAMPLE, "25 de jan. de 2025"],
  [["07", "12", "19", "26", "41", "49"], "22 de jan. de 2025"],
  [["03", "09", "18", "27", "34", "60"], "18 de jan. de 2025"],
];

const NAV = [["projeto", "Projeto Laplace"], ["oraculo", "O ORÁCULO"], ["experiencia", "A experiência"], ["acesso", "Acesso"], ["faq", "Perguntas"]] as const;

function SectionTitle({ title, lead }: { title: string; lead?: string }) {
  return (
    <header className="scroll-in mx-auto mb-12 max-w-2xl text-center">
      <h2 className="text-[2rem] font-light leading-tight tracking-tight sm:text-5xl">{title}</h2>
      {lead && <p className="mt-4 text-lg text-mute">{lead}</p>}
    </header>
  );
}

/** Marcação de obra de ficção: visível ao público, oculta no modo de gravação. */
function FictionMark({ recording, className = "" }: { recording: boolean; className?: string }) {
  if (recording) return null;
  return <span className={`text-[0.7rem] tracking-[0.32em] text-mute ${className}`}>CONCEITO FICCIONAL</span>;
}

export function Landing({ recording, scene, act, feature, videoUrl }: LandingProps) {
  const q = recording ? "?gravacao=1" : "";
  return (
    <div className="bg-obsidian">
      {recording && <RecordingPanel scene={scene} />}

      <header className="sticky top-0 z-30 border-b border-line/60 bg-obsidian/85 backdrop-blur">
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
        <section id="hero" className="mx-auto max-w-[1120px] scroll-mt-16 px-6 pb-24 pt-14 text-center sm:pt-20">
          <FictionMark recording={recording} className="lg:hidden" />
          <h1 className="mt-4 text-[2.75rem] font-light leading-[1.08] tracking-tight sm:text-[4rem]">Além dos limites do acaso.</h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-mute">Você escolhe seis números. A gente te mostra tudo o que existe por trás deles.</p>
          <div className="mx-auto mt-10 max-w-4xl">
            <VslPlayer videoUrl={videoUrl} startAct={act} showNote={!recording} />
          </div>
          <div className="scroll-in mx-auto mt-24 max-w-xl space-y-5 text-left text-xl font-light leading-relaxed text-mute sm:text-2xl">
            <p>
              <span className="text-ivory">Você já fez isso.</span> Os aniversários da família. A placa do primeiro carro. Os
              mesmos seis números, toda semana, há anos.
            </p>
            <p>
              Você sabe que é sorte. E mesmo assim, toda vez que confere o resultado, fica aquela pergunta:{" "}
              <span className="text-ivory">e se desse pra saber?</span>
            </p>
            <p>Essa pergunta não é só sua. Ela tem mais de duzentos anos.</p>
          </div>
        </section>

        {/* 02 — PROJETO LAPLACE */}
        <section id="projeto" className="scroll-mt-16 border-t border-line/60 px-6 py-24">
          <div className="mx-auto max-w-[1120px]">
            <SectionTitle title="O Projeto Laplace." lead="Explore a ciência por trás das probabilidades." />
            <div className="grid items-center gap-12 md:grid-cols-2">
              <figure className="scroll-in mx-auto w-full max-w-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/arte/nucleo-camadas.webp" width={940} height={941} alt="O Núcleo Laplace aberto em três camadas" loading="lazy" className="art-fade w-full" />
                <figcaption className="-mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                  {[["Simulação", "camada externa"], ["Análise", "camada intermediária"], ["Validação", "núcleo"]].map(([name, where]) => (
                    <span key={name}><span className="block text-ivory">{name}</span><span className="block text-mute">{where}</span></span>
                  ))}
                </figcaption>
              </figure>
              <div className="scroll-in space-y-5 text-lg leading-relaxed text-mute">
                <p>
                  Em 1814, um matemático francês imaginou uma inteligência que conhecesse a posição de cada coisa no
                  universo. Para ela, nada seria incerto. <span className="text-ivory">No universo do filme, alguém resolveu
                  construir essa inteligência.</span>
                </p>
                <p>
                  Imagine dez caixas. Apenas uma contém o objeto que você procura. Sem nenhuma informação, todas parecem
                  igualmente possíveis.
                </p>
                <p>
                  Agora imagine receber uma informação confiável que elimina cinco delas. <span className="text-ivory">O objeto
                  continua no mesmo lugar. O que mudou foi aquilo que você sabe.</span>
                </p>
                <p>
                  Esse princípio inspirou uma inteligência artificial experimental. Seu nome de código era Laplace. Os
                  pesquisadores chamaram a descoberta de <span className="text-ivory">Reconstrução Causal</span> e decidiram
                  transformá-la em algo que qualquer pessoa pudesse experimentar.
                </p>
                {!recording && <p className="text-base">O Projeto Laplace e a Reconstrução Causal são invenções do filme.</p>}
              </div>
            </div>
            <ol className="scroll-in mt-16 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              {NUCLEI.map((n) => (
                <li key={n.name} className="bg-obsidian p-5">
                  <p className="num text-sm text-gold">{n.n} <span className="tracking-[0.14em] text-ivory">{n.name}</span></p>
                  <p className="mt-1.5 text-sm leading-snug text-mute">{n.role}</p>
                </li>
              ))}
              <li className="flex items-center bg-obsidian p-5 text-sm leading-snug text-mute">Sete núcleos. Uma única interface.</li>
            </ol>
          </div>
        </section>

        {/* 03 — CONHEÇA O ORÁCULO */}
        <section id="oraculo" className="scroll-mt-16 border-t border-line/60 px-6 py-24">
          <div className="mx-auto max-w-[1120px]">
            <SectionTitle title="Conheça o ORÁCULO." lead="Toda a complexidade acontece por trás da interface." />
            <Showcase initial={feature} />
            <p className="mt-8 text-center text-sm text-mute">Telas demonstrativas. Todos os resultados exibidos são simulados.</p>
          </div>
        </section>

        {/* 04 — A EXPERIÊNCIA */}
        <section id="experiencia" className="scroll-mt-16 border-t border-line/60 px-6 py-24">
          <div className="mx-auto max-w-[1120px]">
            <SectionTitle title="Leva menos de um minuto." lead="Três passos. Nenhum conhecimento técnico." />
            <ol className="grid gap-4 md:grid-cols-3">
              <li className="scroll-in panel flex flex-col">
                <p className="num text-sm text-gold">1</p>
                <h3 className="mt-1 text-xl">Selecione uma modalidade simulada</h3>
                <div className="mt-5 flex flex-1 flex-col justify-end gap-2">
                  {["Mega-Sena", "Lotofácil", "Quina"].map((m, i) => (
                    <div key={m} className={`flex items-center justify-between rounded-xl border px-4 py-3 ${i === 0 ? "border-gold text-ivory" : "border-line text-mute"}`}>
                      {m}<span className={`h-2.5 w-2.5 rounded-full ${i === 0 ? "bg-gold" : "border border-line"}`} aria-hidden="true" />
                    </div>
                  ))}
                </div>
              </li>
              <li className="scroll-in panel flex flex-col">
                <p className="num text-sm text-gold">2</p>
                <h3 className="mt-1 text-xl">Inicie a Sequência Laplace</h3>
                <div className="mt-2 flex flex-1 flex-col items-center justify-end">
                  <Sphere stage={2} className="w-48" />
                  <p className="num text-xs tracking-[0.12em] text-gold">ESTÁGIO II · CHRONOS</p>
                </div>
              </li>
              <li className="scroll-in panel flex flex-col">
                <p className="num text-sm text-gold">3</p>
                <h3 className="mt-1 text-xl">Visualize e registre o resultado</h3>
                <div className="mt-5 flex flex-1 flex-col justify-end gap-3 text-center">
                  <p className="num combination-glow whitespace-nowrap text-[min(1.5rem,5.6vw)] font-light md:text-[min(1.5rem,1.9vw)]">
                    {COMBINATION_EXAMPLE.map((n, i) => <span key={n}>{i > 0 && <span className="mx-[0.2em] text-gold">·</span>}{n}</span>)}
                  </p>
                  <p className="text-sm text-mute">Combinação simulada</p>
                  <p className="confirm justify-center">Registro salvo</p>
                </div>
              </li>
            </ol>

            <h3 className="scroll-in mb-8 mt-24 text-center text-[1.75rem] font-light tracking-tight sm:text-4xl">Cada consulta, um registro.</h3>
            <div className="scroll-in mx-auto max-w-2xl rounded-2xl border border-gold/30 bg-surface p-5 shadow-[0_24px_60px_-28px_rgb(217_188_117/.5)] sm:p-7">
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
        <section id="acesso" className="scroll-mt-16 border-t border-line/60 px-6 py-24">
          <div className="mx-auto max-w-[1120px]">
            <SectionTitle title="Durante décadas, isso ficou trancado em laboratório." lead="No universo Laplace, o acesso custa um único valor." />
            <div className="scroll-in panel mx-auto max-w-md p-8 text-center">
              <p className="text-mute">Acesso à experiência ORÁCULO</p>
              <p className="num mt-3 whitespace-nowrap text-5xl font-light tracking-tight sm:text-6xl">{ACCESS_PRICE}</p>
              <ul className="mt-7 space-y-2.5 text-left text-mute">
                {["A Sequência Laplace, do primeiro estágio à revelação", "Simulações em nove modalidades", "Seu histórico, com data e código de cada experimento", "O laboratório, para ver a teoria acontecer"].map((x) => (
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

        {/* 06 — A ESCOLHA */}
        <section id="escolha" className="scroll-mt-16 border-t border-line/60 px-6 py-28">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="scroll-in text-[2rem] font-light leading-tight tracking-tight sm:text-5xl">Agora, você tem duas escolhas.</h2>
            <p className="scroll-in mx-auto mt-5 max-w-lg text-lg text-mute">
              Você pode fechar esta página e continuar jogando os mesmos números. Ou pode ver o que existe por trás deles.
            </p>
            {/* Render oficial das cápsulas: vermelha à esquerda, azul à direita. Cada cápsula também é clicável. */}
            <div className="scroll-in relative mx-auto mt-6 max-w-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/arte/capsulas.webp" width={1200} height={400} alt="" loading="lazy" className="art-fade w-full" />
              <Link href={`/acesso${q}`} aria-hidden="true" tabIndex={-1} className="absolute left-[4.3%] top-[17.5%] h-[52.5%] w-[41.4%] rounded-full" />
              <a href="#hero" aria-hidden="true" tabIndex={-1} className="absolute left-[54.3%] top-[17.5%] h-[52.5%] w-[41.4%] rounded-full" />
            </div>
            <div className="mx-auto grid max-w-2xl grid-cols-2 gap-3 sm:gap-8">
              <div className="flex flex-col">
                <Link href={`/acesso${q}`} className="btn btn-rubro min-h-16 w-full px-2 text-center text-sm leading-tight sm:text-base"><span>Simular acesso — <span className="whitespace-nowrap">{ACCESS_PRICE}</span></span></Link>
                <p className="mt-4 text-sm text-mute sm:text-base">A pílula vermelha abre as portas do universo Laplace.</p>
              </div>
              <div className="flex flex-col">
                <a href="#hero" className="btn btn-azul min-h-16 w-full px-2 text-sm sm:text-base">Voltar</a>
                <p className="mt-4 text-sm text-mute sm:text-base">A pílula azul encerra sua experiência.</p>
              </div>
            </div>
            <p className="mt-14 text-xl font-light text-ivory">A decisão é sua.</p>
          </div>
        </section>

        {/* 07 — PERGUNTAS FREQUENTES */}
        <section id="faq" className="scroll-mt-16 border-t border-line/60 px-6 py-24">
          <div className="mx-auto max-w-3xl">
            <SectionTitle title="Perguntas frequentes." />
            <div className="divide-y divide-line border-y border-line">
              {FAQ.map((f) => (
                <details key={f.q} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg text-ivory [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <svg className="shrink-0 text-mute transition-transform duration-200 group-open:rotate-180" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                  </summary>
                  <p className="pb-5 leading-relaxed text-mute">{f.a}</p>
                </details>
              ))}
            </div>

            <h3 className="mb-1 mt-16 text-xl">Créditos e referências</h3>
            <p className="mb-5 text-sm text-mute">
              O que é real tem fonte. As conquistas e os casos citados na VSL são reais em seus domínios e não têm vínculo
              com o ORÁCULO; nenhum deles demonstra previsão de sorteios.
            </p>
            <ol className="grid gap-2 sm:grid-cols-2">
              {REFERENCES.map((r) => (
                <li key={r.n}>
                  <a href={r.url} target="_blank" rel="noreferrer noopener" className="panel block h-full transition-colors hover:border-gold">
                    <span className="num text-sm text-gold">[{r.n}]</span> <span className="text-ivory">{r.title}</span>
                    <span className="mt-1 block text-sm leading-snug text-mute">{r.note}</span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/60 px-6 py-10">
        <div className="mx-auto flex max-w-[1120px] flex-col items-center gap-4 text-center">
          <Wordmark width={120} />
          <p className="text-sm text-mute">ORÁCULO — A Revolução Laplace. Uma obra de ficção científica.</p>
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
