/**
 * Conteúdo da campanha "ORÁCULO — A Revolução Laplace".
 * Fonte: Manual Definitivo da Campanha v1.0 (roteiro aprovado de sete atos,
 * referências documentais da p. 20). Textos de locução reproduzidos sem alteração.
 */

export type Visual =
  | { kind: "clock" }
  | { kind: "fact"; year: string; title: string; ref: number }
  | { kind: "case"; year: string; place: string; value: string; ref: number }
  | { kind: "statement" }
  | { kind: "transition" }
  | { kind: "boxes"; open: number }
  | { kind: "sphere"; stage?: number }
  | { kind: "brand" }
  | { kind: "protocol"; lines: number }
  | { kind: "combination" }
  | { kind: "price" }
  | { kind: "pills" }
  | { kind: "signature" }
  | { kind: "egg" };

export interface Cue { text: string; visual: Visual; /** Duração fixa em segundos (senão, proporcional ao texto). */ fixed?: number }
export interface Act { numeral: string; title: string; start: number; end: number; cues: Cue[] }

const t = (m: number, s: number) => m * 60 + s;

export const VSL_ACTS: Act[] = [
  {
    numeral: "I", title: "O impossível", start: t(0, 0), end: t(0, 55),
    cues: [
      { text: "", visual: { kind: "clock" }, fixed: 3 },
      { text: "Durante muito tempo, disseram que existiam coisas que uma máquina jamais seria capaz de fazer.", visual: { kind: "clock" } },
      { text: "Em 2016, uma inteligência artificial derrotou um dos maiores jogadores de Go do mundo, um feito considerado por muitos distante daquela época.", visual: { kind: "fact", year: "2016", title: "AlphaGo vence Lee Sedol por 4 a 1", ref: 1 } },
      { text: "Em 2022, outra inteligência artificial encontrou soluções mais eficientes para cálculos matemáticos estudados havia décadas.", visual: { kind: "fact", year: "2022", title: "AlphaTensor: novos algoritmos de multiplicação de matrizes", ref: 2 } },
      { text: "Em 2023, uma IA passou a produzir previsões meteorológicas de dez dias em menos de um minuto.", visual: { kind: "fact", year: "2023", title: "GraphCast: previsão de 10 dias em menos de 60 segundos", ref: 3 } },
      { text: "Em 2024, pesquisadores receberam o Nobel de Química por avanços com inteligência artificial em um desafio científico de aproximadamente cinquenta anos.", visual: { kind: "fact", year: "2024", title: "Nobel de Química", ref: 4 } },
      { text: "A inteligência artificial mudou nossa compreensão sobre o que é possível.", visual: { kind: "sphere" } },
      { text: "Mas existe uma pergunta que continua fascinando a humanidade: até onde conseguimos compreender o acaso?", visual: { kind: "sphere" } },
    ],
  },
  {
    numeral: "II", title: "O poder do acaso", start: t(0, 55), end: t(1, 40),
    cues: [
      { text: "Em outubro de 2018, uma pessoa da Carolina do Sul, nos Estados Unidos, ganhou um prêmio lotérico anunciado de aproximadamente 1,5 bilhão de dólares.", visual: { kind: "case", year: "2018", place: "Carolina do Sul, EUA", value: "US$ 1,5 bilhão", ref: 5 } },
      { text: "Escolheu permanecer anônima. Seu bilhete havia sido gerado aleatoriamente.", visual: { kind: "case", year: "2018", place: "Carolina do Sul, EUA", value: "US$ 1,5 bilhão", ref: 5 } },
      { text: "Em 2023, no estado do Maine, outra pessoa ganhou um prêmio de aproximadamente 1,35 bilhão de dólares e também preservou sua identidade.", visual: { kind: "case", year: "2023", place: "Maine, EUA", value: "US$ 1,35 bilhão", ref: 6 } },
      { text: "No Brasil, na Mega da Virada de 2024, oito apostas dividiram mais de 635 milhões de reais. Duas delas foram registradas em Curitiba.", visual: { kind: "case", year: "2024", place: "Mega da Virada, Brasil", value: "R$ 635 milhões", ref: 7 } },
      { text: "São acontecimentos reais. Pessoas reais. Resultados determinados pelo acaso.", visual: { kind: "statement" } },
      { text: "E nenhum desses casos demonstra a existência de uma tecnologia de previsão.", visual: { kind: "statement" } },
      { text: "Mas essa imprevisibilidade inspirou uma das perguntas centrais da nossa história.", visual: { kind: "statement" } },
      { text: "", visual: { kind: "transition" }, fixed: 4 },
    ],
  },
  {
    numeral: "III", title: "A descoberta", start: t(1, 40), end: t(2, 24),
    cues: [
      { text: "Imagine dez caixas. Apenas uma contém o objeto que você procura.", visual: { kind: "boxes", open: 10 } },
      { text: "Sem nenhuma informação adicional, todas parecem igualmente possíveis.", visual: { kind: "boxes", open: 10 } },
      { text: "Agora imagine que você recebeu uma informação confiável que permitiu eliminar cinco delas.", visual: { kind: "boxes", open: 5 } },
      { text: "O objeto continua no mesmo lugar. O que mudou foi aquilo que você sabe.", visual: { kind: "boxes", open: 5 } },
      { text: "Esse princípio inspirou, neste universo, o desenvolvimento de uma inteligência artificial experimental. Seu nome de código era Laplace.", visual: { kind: "sphere", stage: 1 } },
      { text: "A proposta era investigar se informações inicialmente inacessíveis poderiam ajudar uma máquina a compreender acontecimentos aparentemente imprevisíveis.", visual: { kind: "sphere", stage: 2 } },
      { text: "Os pesquisadores chamaram essa descoberta fictícia de Reconstrução Causal.", visual: { kind: "sphere", stage: 2 } },
      { text: "E decidiram transformá-la em algo que qualquer pessoa pudesse experimentar.", visual: { kind: "sphere", stage: 3 } },
    ],
  },
  {
    numeral: "IV", title: "O nascimento", start: t(2, 24), end: t(2, 54),
    cues: [
      { text: "Anos de pesquisa. Uma nova arquitetura de inteligência artificial. Diferentes sistemas trabalhando em conjunto.", visual: { kind: "sphere", stage: 4 } },
      { text: "Tudo reunido em uma única interface.", visual: { kind: "sphere", stage: 5 } },
      { text: "Apresentamos: ORÁCULO.", visual: { kind: "brand" }, fixed: 4 },
      { text: "Uma experiência digital criada para explorar os limites da previsão em ambientes simulados.", visual: { kind: "brand" } },
      { text: "Você não precisa entender programação. Não precisa conhecer matemática avançada.", visual: { kind: "brand" } },
      { text: "Toda a complexidade acontece por trás da interface.", visual: { kind: "brand" } },
    ],
  },
  {
    numeral: "V", title: "A experiência", start: t(2, 54), end: t(3, 35),
    cues: [
      { text: "O funcionamento é simples. Escolha uma modalidade.", visual: { kind: "protocol", lines: 0 } },
      { text: "Configure sua simulação. E inicie o Protocolo Laplace.", visual: { kind: "protocol", lines: 1 } },
      { text: "", visual: { kind: "protocol", lines: 2 }, fixed: 2.5 },
      { text: "", visual: { kind: "protocol", lines: 3 }, fixed: 2.5 },
      { text: "", visual: { kind: "combination" }, fixed: 5 },
      { text: "Cada combinação fica registrada no seu histórico, onde você pode acompanhar os resultados dos experimentos e explorar suas probabilidades.", visual: { kind: "combination" } },
      { text: "Uma tecnologia complexa apresentada de maneira surpreendentemente simples.", visual: { kind: "combination" } },
    ],
  },
  {
    numeral: "VI", title: "A democratização", start: t(3, 35), end: t(4, 4),
    cues: [
      { text: "Durante décadas, tecnologias de ponta estiveram restritas a grandes instituições.", visual: { kind: "sphere" } },
      { text: "Mas a inteligência artificial começou a mudar isso.", visual: { kind: "sphere" } },
      { text: "O Oráculo nasceu dessa mesma visão: tornar uma experiência tecnológica complexa acessível a pessoas comuns.", visual: { kind: "brand" } },
      { text: "No universo Laplace, o acesso à plataforma foi estabelecido em um único valor.", visual: { kind: "price" } },
      { text: "", visual: { kind: "price" }, fixed: 4 },
    ],
  },
  {
    numeral: "VII", title: "A escolha", start: t(4, 4), end: t(4, 30),
    cues: [
      { text: "Agora, você tem duas escolhas.", visual: { kind: "pills" } },
      { text: "A pílula azul encerra sua experiência.", visual: { kind: "pills" } },
      { text: "A pílula vermelha abre as portas do universo Laplace.", visual: { kind: "pills" } },
      { text: "A decisão é sua.", visual: { kind: "pills" } },
      { text: "ORÁCULO. Além dos limites do acaso.", visual: { kind: "signature" }, fixed: 5 },
      { text: "", visual: { kind: "egg" }, fixed: 0.4 },
      { text: "", visual: { kind: "signature" }, fixed: 1.6 },
    ],
  },
];

export const VSL_DURATION = VSL_ACTS[VSL_ACTS.length - 1].end;

export interface TimedCue extends Cue { start: number; end: number; act: number }

/** Distribui as falas dentro de cada ato: tempos fixos primeiro, o restante proporcional ao texto. */
export const VSL_TIMELINE: TimedCue[] = VSL_ACTS.flatMap((act, actIndex) => {
  const fixed = act.cues.reduce((a, c) => a + (c.fixed ?? 0), 0);
  const weight = (c: Cue) => Math.max(c.text.length, 30);
  const total = act.cues.filter((c) => c.fixed === undefined).reduce((a, c) => a + weight(c), 0);
  const free = act.end - act.start - fixed;
  let at = act.start;
  return act.cues.map((c, i) => {
    const d = c.fixed ?? (free * weight(c)) / total;
    // A última fala termina exatamente no fim do ato (sem resíduo de ponto flutuante).
    const end = i === act.cues.length - 1 ? act.end : at + d;
    const cue = { ...c, start: at, end, act: actIndex };
    at = end;
    return cue;
  });
});

export const COMBINATION_EXAMPLE = ["04", "11", "17", "28", "33", "52"];

export const REFERENCES = [
  { n: 1, title: "Google DeepMind — AlphaGo", note: "2016: vitória sobre Lee Sedol por 4 a 1.", url: "https://deepmind.google/research/alphago/" },
  { n: 2, title: "Google DeepMind — AlphaTensor", note: "2022: novos algoritmos de multiplicação de matrizes.", url: "https://deepmind.google/blog/discovering-novel-algorithms-with-alphatensor/" },
  { n: 3, title: "Google DeepMind — GraphCast", note: "2023: previsões de 10 dias em menos de 60 segundos.", url: "https://deepmind.google/research/publications/22598/" },
  { n: 4, title: "Nobel Prize — Química 2024", note: "Reconhecimento de avanço em problema científico de 50 anos.", url: "https://www.nobelprize.org/uploads/2024/10/press-chemistryprize2024-3.pdf" },
  { n: 5, title: "Mega Millions — Carolina do Sul", note: "2018: prêmio anunciado de US$ 1,5 bi; anonimato e Quick Pick.", url: "https://www.megamillions.com/News/2019/Winner-Claims-%241-5-Billion-Mega-Millions-Jackpot-i.aspx" },
  { n: 6, title: "Associated Press — Maine", note: "2023: prêmio de US$ 1,35 bi; ganhador optou por anonimato.", url: "https://apnews.com/article/4e71682820c68ec218a93311769fca2b" },
  { n: 7, title: "CAIXA Notícias — Mega da Virada 2024", note: "Oito apostas; mais de R$ 635 mi; duas em Curitiba.", url: "https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2024/12-DEZEMBRO/Mega-da-Virada-2024-premia-8-apostas-com-RS-79-milhoes-para-cada-uma.aspx" },
  { n: 8, title: "CAIXA Notícias — Aleatoriedade e IA", note: "Sorteios aleatórios; IA não prevê dezenas premiadas.", url: "https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2024/12-DEZEMBRO/Mega-da-Virada-2024-o-uso-da-Inteligencia-Artificial-como-aliada-na-escolha-dos-numeros.aspx" },
];

export const NUCLEI = [
  { n: "01", name: "LAPLACE", role: "Núcleo da hipótese causal. Origem da pesquisa dentro do filme." },
  { n: "02", name: "CHRONOS", role: "Simulações temporais em ambiente controlado." },
  { n: "03", name: "ATHENA", role: "Descoberta e interpretação." },
  { n: "04", name: "QUANTUM", role: "Nome de código da inferência." },
  { n: "05", name: "HORIZON", role: "Exibição das combinações geradas para a simulação." },
  { n: "06", name: "VERITAS", role: "Registro, comparação e validação do experimento." },
  { n: "07", name: "EVOLUTION", role: "Aprendizado e revisão de hipóteses." },
];

export const FAQ = [
  { q: "O que é o ORÁCULO?", a: "Uma experiência digital do universo de ficção científica A Revolução Laplace. No aplicativo você escolhe uma modalidade, assiste à Sequência Laplace e recebe uma combinação simulada, registrada no seu histórico." },
  { q: "O ORÁCULO prevê sorteios reais?", a: "Não. Sorteios de loteria são aleatórios e nenhuma inteligência artificial prevê as dezenas premiadas. As combinações do ORÁCULO são geradas por sorteio uniforme: todas têm exatamente a mesma chance." },
  { q: "O que é o Projeto Laplace?", a: "É a origem ficcional da tecnologia: uma pesquisa imaginária que teria descoberto a Reconstrução Causal. Os sete núcleos (Laplace, Chronos, Athena, Quantum, Horizon, Veritas e Evolution) são papéis do roteiro e da interface, não sistemas reais." },
  { q: "O que o aplicativo calcula de verdade?", a: "A matemática é real: a quantidade de combinações possíveis, C(n, k), a probabilidade teórica de cada resultado e a posição da combinação gerada entre todas as possíveis. O laboratório repete milhares de simulações para mostrar como a distribuição observada se aproxima da teórica." },
  { q: "Quais são os limites das simulações?", a: "Uma simulação descreve o acaso; não o reduz. Conhecer a probabilidade de um resultado não aumenta a chance de ele acontecer, e resultados passados não trazem informação sobre os próximos." },
  { q: "O que acontece se eu escolher Explorar?", a: "Nada é cobrado. O valor de R$ 97,00 existe apenas na história. A tela de confirmação é um adereço de cena, usa dados de um personagem e não pede cartão, documento ou dados bancários." },
];

/** Dados sintéticos do personagem, usados na tela de acesso. Não correspondem a nenhuma pessoa. */
export const CHARACTER = {
  name: "Ícaro Valente",
  email: "icaro.valente@laplace.example",
  method: "Crédito de demonstração",
  methodDetail: "LPX •••• 2204",
};

export const ACCESS_PRICE = "R$ 97,00";

/** Fala em exibição no instante `time` (o início de um ato pertence a esse ato). */
export function cueAt(time: number): TimedCue {
  return VSL_TIMELINE.find((c) => time >= c.start && time < c.end) ?? VSL_TIMELINE[VSL_TIMELINE.length - 1];
}
