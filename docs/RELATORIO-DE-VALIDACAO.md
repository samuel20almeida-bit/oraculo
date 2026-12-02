# Relatório de validação

Executado em 02/12/2026, Node 22, Next.js 16.4.

## 1. Critérios de aceitação

| Critério | Situação | Evidência |
|---|---|---|
| Gera combinações numéricas válidas | Atendido | `tests/core.test.ts` (todas as modalidades, 12 jogos cada) e e2e |
| Respeita as regras de cada modalidade | Atendido | Teste das regras 6/60, 15/25, 5/80, 6/50×2, 50/100; validação dupla (HORIZON + serviço) |
| Identifica o concurso selecionado | Atendido com ressalva | Ver §4: a API do operador não pôde ser alcançada deste ambiente |
| Registra e preserva as combinações | Atendido | Gatilhos de imutabilidade testados; cadeia de hashes verificada |
| Diferencia ficção de simulação real | Atendido | `CHECK` no banco, rótulo em toda tela, teste "os dois ambientes nunca se misturam" |
| Apresenta o histórico de desempenho | Atendido | Tela Histórico: acertos × acaso, z, veredito |
| Executa a Sequência Laplace | Atendido | e2e captura as etapas Processamento e Convergência e o botão de pular |
| Funciona em desktop e celular | Atendido | e2e em iPhone 13 e 1280×860 |
| Testes automatizados | Atendido | 38 testes vitest + roteiro e2e |
| Documentação técnica | Atendido | README e `docs/` |

## 2. Testes automatizados

`npm test` → **38 de 38 aprovados**. A integração usa PostgreSQL real em memória (PGlite) com as
migrações de produção. Cobrem, entre outros: recusa de registro após a data do sorteio; recusa de
apuração antes dela; resultado definitivo; bloqueio por orçamento; previsão exata no simulador para
seis modalidades; degradação com medição imprecisa.

`npm run e2e` → **9 de 9 fluxos aprovados**, sem erros no console do navegador.

`npm run typecheck`, `npm run lint`, `npm run build` → sem erros.

## 3. Resultados experimentais (`npm run experiment -- laplace`)

**Sensibilidade (LAPLACE).** λ = 0,920. Um erro inicial ε atinge a ordem de 1 em
t* = 30,0 (ε = 10⁻¹²), 22,5 (10⁻⁹), 15,0 (10⁻⁶), 7,5 (10⁻³).

**Precisão × acertos (CHRONOS)**, 200 concursos simulados por célula, média de acertos:

| ε | Mega-Sena (acaso 0,60) | Lotofácil (9,00) | Quina (0,31) | Dupla Sena (0,72) | Lotomania (4,00) |
|---|---|---|---|---|---|
| 0 (exata) | 6,00 | 15,00 | 5,00 | 6,00 | 20,00 |
| 10⁻¹² | 6,00 | 14,72 | 5,00 | 6,00 | 14,82 |
| 10⁻⁹ | 5,99 | 11,93 | 5,00 | 6,00 | 10,48 |
| 10⁻⁶ | 4,33 | 10,16 | 3,96 | 4,62 | 6,68 |
| 10⁻³ | 0,82 | 9,11 | 0,55 | 0,93 | 3,90 |
| 1 | 0,60 | 9,05 | 0,28 | 0,74 | 3,90 |

Leitura: a previsão só é garantida com estado exato; quanto mais bolas (mais tempo de simulação),
mais cedo o caos a destrói. Na Lotomania, um erro de 10⁻¹² já impede a previsão completa.

**Hipóteses (ATHENA)**, Mega-Sena, 1.000 sorteios — todas eliminadas nos dois históricos:

| Hipótese | Gêmeo digital (p) | Controle uniforme (p) |
|---|---|---|
| Frequência desigual | 0,526 | 0,239 |
| Dependência serial | 0,434 | 0,871 |
| Viés na soma | 0,881 | 0,885 |
| Sequências no tempo | 0,410 | 0,412 |

**Modelos (QUANTUM)**, 950 sorteios fora da amostra, acaso = 0,600:

| Modelo | Gêmeo digital | Controle uniforme |
|---|---|---|
| Uniforme (referência) | 0,625 (z = 1,11) | 0,598 (z = −0,09) |
| Frequência | 0,566 (z = −1,48) | 0,601 (z = 0,05) |
| Atraso | 0,560 (z = −1,75) | 0,601 (z = 0,05) |
| Bayes | 0,627 (z = 1,20) | 0,585 (z = −0,65) |

Nenhum modelo superou o acaso. O ambiente real permanece em amostragem uniforme.

## 4. O que não foi validado

- **API de resultados da Caixa.** `servicebus2.caixa.gov.br` respondeu **403** tanto do ambiente de
  construção (EUA) quanto da Vercel em São Paulo (`gru1`, 02/12/2026): o operador recusa chamadas de
  servidores em nuvem. O cliente (`src/server/official.ts`) segue no código e **nunca recebeu uma
  resposta válida**; por decisão do projeto, o caminho em uso é a entrada manual do número do concurso
  e do resultado (marcado como "oficial (digitado)"), que está testado. `/api/health` mostra o estado atual.
- **Supabase/PostgreSQL remoto.** Testado apenas em PGlite (mesmo dialeto). O driver `pg` e
  `npm run db:migrate` não foram exercitados contra um servidor.
- **Preços das apostas.** Conferidos em notícias de 2026, não em tabela oficial da Caixa.
- **Desempenho prospectivo no mundo real.** Não existe: nenhum concurso real foi apurado. A tela de
  histórico mostrará esses números à medida que surgirem — e a expectativa é que coincidam com o acaso.
- Carga, concorrência entre vários servidores (o limite de tentativas é por processo) e auditoria de
  segurança independente.
