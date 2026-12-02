/**
 * Conteúdo editável da página da campanha.
 * Os valores abaixo são o texto original; o que for salvo no editor
 * (Painel → Editar página) fica no banco e substitui estes valores.
 * Em parágrafos, **texto entre asteriscos** aparece em destaque.
 */
import { z } from "zod";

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
    price: "R$ 97,00",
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
      { q: "O que acontece se eu escolher Explorar?", a: "Nada é cobrado. O valor de R$ 97,00 existe apenas na história. A tela de confirmação é um adereço de cena, usa dados de um personagem e não pede cartão, documento ou dados bancários." },
    ],
  },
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
      if (parsed.success) out[key] = parsed.data;
    }
  }
  return out as PageContent;
}
