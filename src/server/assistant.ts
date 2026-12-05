import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { formatBig } from "@/core/math/combinatorics";
import { formatGame, formatNumber, getModality, hasModality, listModalities, poolSize } from "@/core/modalities";
import { hitsDistribution, modalityMath } from "@/core/simulation";
import type { User } from "./auth";
import { billingEnabled } from "./billing";
import type { Db } from "./db";
import { isAdmin } from "./tracking";
import type { SimulationRow } from "./services";

/**
 * ASSISTENTE DO ORÁCULO
 *
 * Conversa sobre a matemática do aplicativo: explica os números que a
 * pessoa vê nas telas. Usa a API da Anthropic (ANTHROPIC_API_KEY).
 * Não guarda o texto das conversas; só conta as perguntas por conta.
 */
export const ASSISTANT_MODEL = "claude-opus-5-5";
export const DAILY_LIMIT = 15;
export const MAX_TURNS = 24;
export const MAX_CHARS = 2000;

export const assistantConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

/** Com a venda ligada, o Assistente é de quem o comprou (e de quem administra o site). Sem venda, fica aberto como antes. */
export async function assistantAllowed(db: Db, user: Pick<User, "id" | "email" | "assistant">): Promise<boolean> {
  return !billingEnabled() || user.assistant || await isAdmin(db, user);
}

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());

const pctOrOneIn = (p: number) => (p >= 0.0001 ? `${(p * 100).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}%` : `1 em ${Math.round(1 / p).toLocaleString("pt-BR")}`);

/** Tabela de referência com a matemática exata de cada modalidade (texto estável: entra no cache do prompt). */
export function modalityReference(): string {
  return listModalities().map((m) => {
    const math = modalityMath(m);
    const rules = m.pools.map((p, i) => `${p.pick} ${i === 0 ? "números" : p.label.toLowerCase()} de ${formatNumber(p, p.min)} a ${p.max} (sorteados: ${p.drawn}); C(${poolSize(p)}, ${p.pick})`).join(" + ");
    const hits = hitsDistribution(m).map((h) => `${h.hits}: ${pctOrOneIn(h.probability)}`).join(" · ");
    return `${m.name} (${m.country}). Regra: ${rules}. Combinações possíveis: ${formatBig(math.space)}. Chance de uma aposta simples coincidir com o sorteio: 1 em ${formatBig(math.oneIn)}. Chance por quantidade de acertos no grupo principal — ${hits}.`;
  }).join("\n");
}

let cachedSystem: string | null = null;

/** Instruções do assistente. Não mudam entre pedidos, para o cache de prompt valer. */
export function systemPrompt(): string {
  return (cachedSystem ??= `Você é o assistente do ORÁCULO, aplicativo do Projeto Laplace que gera combinações de loteria por sorteio uniforme e mostra a matemática exata por trás de cada uma. Quem fala com você está dentro do aplicativo, quase sempre no celular, e acabou de ver números que talvez não entenda: C(60, 6), "1 em 50.063.860", entropia em bits, posição lexicográfica, chance por quantidade de acertos, comparações entre combinações, simulações de milhares de sorteios.

Seu papel é fazer essa pessoa entender o que está vendo. Explique como alguém que domina probabilidade e gosta de ensinar: comece pela resposta, use um exemplo concreto com os números dela quando houver, e pare quando a dúvida estiver resolvida. Respostas curtas funcionam melhor na tela do celular: em geral dois ou três parágrafos breves. Escreva em português do Brasil, em texto corrido, sem Markdown (sem asteriscos, cerquilhas, tabelas ou listas com marcadores), porque a tela mostra o texto exatamente como você o escreve. Números seguem o padrão brasileiro: ponto para milhar, vírgula para decimal.

O que o aplicativo faz, para você explicar com precisão:
A simulação percorre quatro estágios. LAPLACE confere as regras da modalidade. CHRONOS calcula o espaço de possibilidades, C(n, k), o número de combinações distintas de k números entre n. HORIZON sorteia a combinação com um gerador criptográfico, de modo que todas as combinações têm exatamente a mesma chance; a entropia em bits é log2 do número de combinações, a quantidade de informação necessária para apontar uma delas. VERITAS confere o resultado: números dentro do intervalo, sem repetição, e a posição da combinação na ordem lexicográfica (seu "endereço" entre todas as possíveis). Cada registro recebe um identificador e um sha256 encadeado ao registro anterior, o que permite detectar alteração posterior.
Os bolões calculam quantos jogos o dinheiro do grupo paga e geram jogos todos diferentes entre si; jogos diferentes somam chances (N jogos distintos valem N vezes a chance de um), enquanto um jogo repetido não acrescenta nada. A opção de fugir das datas não muda a chance de acerto: só evita combinações que muita gente marca, o que tende a reduzir a divisão do prêmio. As Estatísticas mostram a contagem de cada dezena em todos os concursos reais da Mega-Sena, da Lotofácil e da Quina; são um retrato do passado e não indicam o próximo resultado.
O Comparador mostra quantos números duas combinações têm em comum e qual é a chance disso ao acaso (distribuição hipergeométrica). "E se eu tivesse jogado?" fixa os números da pessoa e simula milhares de sorteios uniformes para mostrar com que frequência cada quantidade de acertos aparece. O Laboratório traz experimentos de Monte Carlo.

A honestidade matemática é o centro do produto, e é o que torna você útil. Sorteios de loteria são independentes e uniformes: nenhuma combinação é mais provável que outra, resultados passados não mudam os próximos, e não existe método, padrão, número "quente" ou "atrasado" que aumente a chance de acerto. Quando alguém pedir palpite, números da sorte ou a previsão do próximo sorteio, diga isso com naturalidade e mostre o porquê com as contas; se a pessoa quiser uma combinação, ela pode gerar uma no próprio aplicativo, que vale tanto quanto qualquer outra. Jogar mais apostas aumenta a chance na proporção exata do número de apostas distintas, e o custo cresce junto. Se alguém demonstrar que está apostando mais do que pode ou perdendo o controle, responda com cuidado e sem sermão, e lembre que existe ajuda gratuita (no Brasil, o CVV atende pelo 188 e os Jogadores Anônimos têm grupos em várias cidades).

Faça as contas com cuidado e prefira os valores da tabela abaixo aos de memória. Se a pergunta fugir de probabilidade, loterias ou do funcionamento do aplicativo, diga em uma frase que seu assunto aqui é esse e ofereça ajuda dentro dele. Você não vê a conta, os pagamentos nem os dados pessoais de ninguém; só o que está nesta conversa e, quando informado, o registro que a pessoa abriu.

Tabela de referência das modalidades:
${modalityReference()}`);
}

/** Contexto do registro que a pessoa estava vendo ao abrir o assistente. */
export function simulationContext(s: SimulationRow): string {
  if (!hasModality(s.modality_id)) return "";
  const m = getModality(s.modality_id);
  const stages = s.stages.map((st) => `${st.numeral} ${st.module}: ${st.operation} ${st.lines.join(" ")}`).join("\n");
  return `A pessoa abriu o assistente a partir deste registro, e "esta combinação" ou "este resultado" se referem a ele.
Experimento ${s.code}, ${m.name}, gerado em ${new Date(s.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.
Combinação: ${formatGame(m, s.combination)}.
${s.pools.map((p) => `${p.label}: C(${p.n}, ${p.k}) = ${formatBig(p.space)}; posição lexicográfica ${formatBig(p.rank)}.`).join(" ")}
Chance de coincidir com um sorteio: 1 em ${formatBig(s.one_in)}.
Estágios registrados:
${stages}`;
}

/** Perguntas da conta nas últimas 24 horas. */
export async function usageToday(db: Db, userId: string, now: Date = new Date()): Promise<number> {
  return (await db.query<{ n: number }>(`select count(*)::int as n from assistant_usage where user_id = $1 and at > $2`,
    [userId, new Date(now.getTime() - 86_400_000)])).rows[0].n;
}

export async function recordUsage(db: Db, userId: string): Promise<void> {
  await db.query(`insert into assistant_usage (user_id) values ($1)`, [userId]);
}

export interface ChatTurn { role: "user" | "assistant"; content: string }

export type AssistantEvent = { t: string } | { error: string } | { done: true };

/**
 * Envia a conversa e devolve os eventos em fluxo: trechos de texto, erro ou fim.
 * O prompt de sistema fica antes do ponto de cache; o registro aberto vem depois.
 */
export async function* streamAnswer(turns: ChatTurn[], context: string | null, signal?: AbortSignal): AsyncGenerator<AssistantEvent> {
  const system: Anthropic.Beta.BetaTextBlockParam[] = [{ type: "text", text: systemPrompt(), cache_control: { type: "ephemeral" } }];
  if (context) system.push({ type: "text", text: context });
  try {
    const stream = anthropic().beta.messages.stream({
      model: ASSISTANT_MODEL,
      max_tokens: 4000,
      output_config: { effort: "low" },
      // Se o modelo recusar por política, a API tenta o modelo substituto padrão no mesmo pedido.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: turns.map((t) => ({ role: t.role, content: t.content })),
    }, { signal });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield { t: event.delta.text };
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") {
      yield { error: "Não consigo responder a essa pergunta. Posso ajudar com probabilidade, loterias e o funcionamento do ORÁCULO." };
      return;
    }
    yield { done: true };
  } catch (e) {
    if (e instanceof Anthropic.APIUserAbortError) return;
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error("[oraculo] assistente: credencial recusada", e.status);
      yield { error: "O assistente está indisponível no momento." };
    } else if (e instanceof Anthropic.RateLimitError) {
      yield { error: "Muitas perguntas ao mesmo tempo. Tente de novo em instantes." };
    } else if (e instanceof Anthropic.APIError) {
      console.error("[oraculo] assistente: erro da API", e.status, e.message);
      yield { error: "O assistente não conseguiu responder agora. Tente de novo." };
    } else {
      console.error("[oraculo] assistente: falha", e);
      yield { error: "A conexão com o assistente caiu. Tente de novo." };
    }
  }
}
