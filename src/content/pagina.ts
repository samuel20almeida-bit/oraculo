/**
 * Conteúdo editável da página da campanha.
 * Os valores abaixo são o texto original; o que for salvo no editor
 * (Painel → Editar página) fica no banco e substitui estes valores.
 * Em parágrafos, **texto entre asteriscos** aparece em destaque.
 */
import { z } from "zod";
import { VSL_TIMELINE } from "./campanha";

/** Falas do roteiro aprovado, na ordem em que aparecem (só as que têm texto). */
export const SCRIPT_CAPTIONS: string[] = VSL_TIMELINE.filter((c) => c.text).map((c) => c.text);

const line = (max: number) => z.string().trim().min(1, "não pode ficar vazio").max(max);
const optional = (max: number) => z.string().trim().max(max);

export const FEATURE_IDS = ["sequencia", "simulacoes", "assistente", "historico", "comparador", "laboratorio"] as const;

export const pageContentSchema = z.object({
  hero: z.object({ title: line(80), subtitle: line(200) }),
  exposicao: z.array(line(400)).max(5),
  projeto: z.object({ title: line(80), lead: optional(160), paragraphs: z.array(line(600)).min(1).max(6) }),
  oraculo: z.object({
    title: line(80), lead: optional(160),
    features: z.array(z.object({ id: z.enum(FEATURE_IDS), name: line(50), text: line(160) })).length(FEATURE_IDS.length),
  }),
  experiencia: z.object({ title: line(80), lead: optional(160), steps: z.array(line(80)).length(3), historyTitle: line(80) }),
  acesso: z.object({ title: line(120), lead: optional(160), cardLabel: line(80), price: line(20), items: z.array(line(120)).max(6) }),
  escolha: z.object({
    title: line(80), text: optional(300), priceLabel: optional(60),
    explorar: line(18), voltar: line(18), explorarNote: optional(120), voltarNote: optional(120), closing: optional(80),
  }),
  faq: z.object({ title: line(80), items: z.array(z.object({ q: line(160), a: line(900) })).max(12) }),
  personagem: z.object({ name: line(60), email: line(80), method: line(60), methodDetail: optional(40) }),
  /** Textos menores espalhados pela página. */
  detalhes: z.object({
    nav: z.array(line(30)).length(5),
    entrar: line(20),
    camadas: z.array(z.object({ nome: line(30), onde: optional(40) })).length(3),
    nucleos: optional(120),
    notaTelas: optional(160),
    rotuloCombinacao: line(40),
    registroSalvo: line(40),
    historicoPainel: line(60),
    historicoRodape: optional(60),
    notaAcesso: optional(160),
    rodape: optional(160),
  }),
  /** Tela de acesso (checkout de cena). */
  telaAcesso: z.object({
    titulo: line(60), voltar: line(18), confirmar: line(18),
    processando: line(60), marca: line(40), confirmado: line(60),
    liberado: optional(120), entrar: line(40),
  }),
  /** Legendas da VSL, na ordem das falas do roteiro. */
  vsl: z.object({ legendas: z.array(line(400)) }),
  /** Endereço do vídeo final da VSL (https). Vazio: o player reproduz o animatic do roteiro. */
  vslUrl: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(300)]),
});

export type PageContent = z.infer<typeof pageContentSchema>;

export const DEFAULT_PAGE_CONTENT: PageContent = {
  hero: {
    title: "Além dos limites do acaso.",
    subtitle: "Você escolhe seis números. A gente te mostra tudo o que existe por trás deles.",
  },
  exposicao: [
    "**Você já fez isso.** Os aniversários da família. A placa do primeiro carro. Os mesmos seis números, toda semana, há anos.",
    "Você sabe que é sorte. E mesmo assim, toda vez que confere o resultado, fica aquela pergunta: **e se desse pra saber?**",
    "Essa pergunta não é só sua. Ela tem mais de duzentos anos.",
  ],
  projeto: {
    title: "O Projeto Laplace.",
    lead: "Explore a ciência por trás das probabilidades.",
    paragraphs: [
      "Em 1814, um matemático francês imaginou uma inteligência que conhecesse a posição de cada coisa no universo. Para ela, nada seria incerto. **No universo do filme, alguém resolveu construir essa inteligência.**",
      "Imagine dez caixas. Apenas uma contém o objeto que você procura. Sem nenhuma informação, todas parecem igualmente possíveis.",
      "Agora imagine receber uma informação confiável que elimina cinco delas. **O objeto continua no mesmo lugar. O que mudou foi aquilo que você sabe.**",
      "Esse princípio inspirou uma inteligência artificial experimental. Seu nome de código era Laplace. Os pesquisadores chamaram a descoberta de **Reconstrução Causal** e decidiram transformá-la em algo que qualquer pessoa pudesse experimentar.",
    ],
  },
  oraculo: {
    title: "Conheça o ORÁCULO.",
    lead: "Toda a complexidade acontece por trás da interface.",
    features: [
      { id: "sequencia", name: "Sequência Laplace", text: "Quatro estágios. Você assiste a máquina pensar." },
      { id: "simulacoes", name: "Simulações matemáticas", text: "Quantas combinações existem? O número exato, na sua tela." },
      { id: "assistente", name: "Assistente Oráculo", text: "Pergunte o que quiser. Ele responde sem fórmula." },
      { id: "historico", name: "Histórico", text: "Tudo o que você simulou fica guardado, com data e código." },
      { id: "comparador", name: "Comparador de resultados", text: "Duas combinações lado a lado. Veja o que elas têm em comum." },
      { id: "laboratorio", name: "Laboratório de probabilidades", text: "Vinte mil simulações em segundos. A teoria acontecendo na sua frente." },
    ],
  },
  experiencia: {
    title: "Leva menos de um minuto.",
    lead: "Três passos. Nenhum conhecimento técnico.",
    steps: ["Selecione uma modalidade simulada", "Inicie a Sequência Laplace", "Visualize e registre o resultado"],
    historyTitle: "Cada consulta, um registro.",
  },
  acesso: {
    title: "Durante décadas, isso ficou trancado em laboratório.",
    lead: "No universo Laplace, o acesso custa um único valor.",
    cardLabel: "Acesso à experiência ORÁCULO",
    price: "R$ 47,00",
    items: [
      "A Sequência Laplace, do primeiro estágio à revelação",
      "Simulações em nove modalidades",
      "Seu histórico, com data e código de cada experimento",
      "O laboratório, para ver a teoria acontecer",
    ],
  },
  escolha: {
    title: "Agora, você tem duas escolhas.",
    text: "Você pode fechar esta página e continuar jogando os mesmos números. Ou pode ver o que existe por trás deles.",
    priceLabel: "Acesso ao ORÁCULO",
    explorar: "Explorar",
    voltar: "Voltar",
    explorarNote: "A pílula vermelha abre as portas do universo Laplace.",
    voltarNote: "A pílula azul encerra sua experiência.",
    closing: "A decisão é sua.",
  },
  faq: {
    title: "Perguntas frequentes.",
    items: [
      { q: "O que é o ORÁCULO?", a: "Uma experiência digital do universo de ficção científica A Revolução Laplace. No aplicativo você escolhe uma modalidade, assiste à Sequência Laplace e recebe uma combinação simulada, registrada no seu histórico." },
      { q: "O ORÁCULO prevê sorteios reais?", a: "Não. Sorteios de loteria são aleatórios e nenhuma inteligência artificial prevê as dezenas premiadas. As combinações do ORÁCULO são geradas por sorteio uniforme: todas têm exatamente a mesma chance." },
      { q: "O que é o Projeto Laplace?", a: "É a origem ficcional da tecnologia: uma pesquisa imaginária que teria descoberto a Reconstrução Causal. Os sete núcleos (Laplace, Chronos, Athena, Quantum, Horizon, Veritas e Evolution) são papéis do roteiro e da interface, não sistemas reais." },
      { q: "O que o aplicativo calcula de verdade?", a: "A matemática é real: a quantidade de combinações possíveis, C(n, k), a probabilidade teórica de cada resultado e a posição da combinação gerada entre todas as possíveis. O laboratório repete milhares de simulações para mostrar como a distribuição observada se aproxima da teórica." },
      { q: "Quais são os limites das simulações?", a: "Uma simulação descreve o acaso; não o reduz. Conhecer a probabilidade de um resultado não aumenta a chance de ele acontecer, e resultados passados não trazem informação sobre os próximos." },
      { q: "O que acontece se eu escolher Explorar?", a: "Nada é cobrado. O valor de R$ 47,00 existe apenas na história. A tela de confirmação é um adereço de cena, usa dados de um personagem e não pede cartão, documento ou dados bancários." },
    ],
  },
  detalhes: {
    nav: ["Projeto Laplace", "O ORÁCULO", "A experiência", "Acesso", "Perguntas"],
    entrar: "Entrar",
    camadas: [{ nome: "Simulação", onde: "camada externa" }, { nome: "Análise", onde: "camada intermediária" }, { nome: "Validação", onde: "núcleo" }],
    nucleos: "Sete núcleos trabalham em conjunto, em uma única interface:",
    notaTelas: "Telas demonstrativas. Todos os resultados exibidos são simulados.",
    rotuloCombinacao: "Combinação simulada",
    registroSalvo: "Registro salvo",
    historicoPainel: "Histórico de simulações",
    historicoRodape: "Dados de demonstração",
    notaAcesso: "Experiência demonstrativa de simulação.",
    rodape: "ORÁCULO — A Revolução Laplace. Uma obra de ficção científica.",
  },
  telaAcesso: {
    titulo: "Confirmar acesso", voltar: "Voltar", confirmar: "Confirmar",
    processando: "Estabelecendo acesso", marca: "PROJETO LAPLACE", confirmado: "ACESSO SIMULADO CONFIRMADO",
    liberado: "sua experiência está liberada.", entrar: "Acessar o ORÁCULO",
  },
  vsl: { legendas: SCRIPT_CAPTIONS },
  personagem: { name: "Ícaro Valente", email: "icaro.valente@laplace.example", method: "Crédito de demonstração", methodDetail: "LPX •••• 2204" },
  vslUrl: "",
};

/**
 * Junta o que foi salvo ao texto original, seção por seção. Uma seção salva
 * que não passe na validação é descartada (volta ao original), para que um
 * dado antigo ou corrompido nunca derrube a página.
 */
export function mergePageContent(stored: unknown): PageContent {
  const out = structuredClone(DEFAULT_PAGE_CONTENT) as Record<string, unknown>;
  if (stored && typeof stored === "object") {
    for (const key of Object.keys(pageContentSchema.shape) as (keyof PageContent)[]) {
      const value = (stored as Record<string, unknown>)[key];
      if (value === undefined) continue;
      const parsed = pageContentSchema.shape[key].safeParse(value);
      if (!parsed.success) continue;
      // As legendas acompanham o roteiro: com outra quantidade de falas, valem as originais.
      if (key === "vsl" && (parsed.data as PageContent["vsl"]).legendas.length !== SCRIPT_CAPTIONS.length) continue;
      out[key] = parsed.data;
    }
  }
  return out as PageContent;
}

/** Lê um valor do conteúdo por caminho, ex.: "faq.items.2.q". */
export function getPath(content: PageContent, path: string): string {
  let cur: unknown = content;
  for (const part of path.split(".")) cur = (cur as Record<string, unknown> | undefined)?.[part];
  return typeof cur === "string" ? cur : "";
}

/** Devolve uma cópia do conteúdo com o valor do caminho trocado. */
export function setPath(content: PageContent, path: string, value: string): PageContent {
  const out = structuredClone(content) as unknown as Record<string, unknown>;
  const parts = path.split(".");
  let cur = out;
  for (const part of parts.slice(0, -1)) cur = cur[part] as Record<string, unknown>;
  cur[parts[parts.length - 1]] = value;
  return out as unknown as PageContent;
}

const SALE_QUESTION = "O que acontece se eu escolher Explorar?";

/** Versão da página para quando a venda está ligada: preço real e respostas sobre a compra. */
export function withRealSale(c: PageContent): PageContent {
  const items = c.faq.items.filter((x) => x.q !== SALE_QUESTION);
  return {
    ...c,
    acesso: { ...c.acesso, price: "R$ 47,00" },
    faq: {
      ...c.faq,
      items: [
        ...items,
        { q: SALE_QUESTION, a: "Você vai para a tela de compra e, de lá, para a página de pagamento da Stripe. O valor é R$ 47,00, pago uma única vez, com cartão ou boleto. Com o pagamento confirmado, você cria sua conta e entra no aplicativo." },
        { q: "Posso pedir o dinheiro de volta?", a: "Sim. Em até 7 dias depois da compra você pode desistir e receber o valor integral. O acesso da conta é encerrado quando o reembolso é feito." },
      ],
    },
  };
}
