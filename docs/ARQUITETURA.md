# Arquitetura

```
src/
  core/            núcleos — TypeScript puro, sem framework, testável isoladamente
    modalities/    regras de cada loteria (configuração independente)
    math/          RNG (CSPRNG e semeado) e estatística (hipergeométrica, χ², normal)
    laplace/       01 · motor de causalidade
    chronos/       02 · motor de simulação
    athena/        03 · motor de descoberta
    quantum/       04 · motor de inferência
    horizon/       05 · motor de geração numérica
    veritas/       06 · motor de validação
    evolution/     07 · motor de experimentação contínua
  server/          db (PGlite | pg), auth, serviços, API oficial, helpers HTTP
  app/             Next.js App Router: telas e rotas /api
  components/      Sequência Laplace, dezenas, gráficos, navegação
supabase/migrations/   esquema PostgreSQL
tests/             vitest (núcleos + integração)
scripts/           migrate, experiment, e2e
```

## Os sete núcleos

| Núcleo | Responsabilidade | Implementação |
|---|---|---|
| **01 LAPLACE** | Causa e efeito; peso das condições iniciais | Atrator de Lorenz integrado por RK4 (só + − × ÷, reproduzível bit a bit). Curva de divergência, expoente de Lyapunov (Benettin), horizonte `t* = ln(Δ/ε)/λ`. |
| **02 CHRONOS** | Gêmeo digital e ensembles | Globo simulado: a cada 150 passos o estado escolhe a próxima bola. Estado inicial = SHA-256(semente do universo, modalidade, concurso). `reconstructState` mede o estado com erro ε; `ensembleForecast` roda 64 trajetórias perturbadas; `precisionSweep` mede acertos × ε. |
| **03 ATHENA** | Hipóteses × acaso | Quatro testes (frequência, dependência serial, soma, sequências) com correção de Bonferroni. Veredito: *eliminada* ou *anomalia a replicar* — nunca "descoberta". |
| **04 QUANTUM** | Modelos concorrentes | Uniforme, frequência, atraso, Bayes Dirichlet-multinomial. Backtest walk-forward (o modelo só vê o passado), z contra a hipergeométrica exata. Não seleciona nada por conta própria. |
| **05 HORIZON** | Gera as dezenas | Real: Fisher–Yates com `crypto.randomInt`. Ficcional: trajetória central → variantes do ensemble → complemento uniforme (cada jogo rotulado com seu método). Valida quantidade, intervalo, unicidade; remove duplicatas. |
| **06 VERITAS** | Registro e validação | Hash SHA-256 encadeado por usuário; barreira anti-vazamento; pontuação; comparação agregada com o acaso (Σ(h−μ)/√Σσ²). |
| **07 EVOLUTION** | Versões e substituição | `model_versions` + `evaluations`. Promoção só com dados **oficiais**, n ≥ 300, p ajustado < 0,01 e 2 replicações sem falha — e mesmo assim apenas *recomendada* para revisão humana. |

## Fluxo de uma consulta (`consult` em `src/server/services.ts`)

1. Identifica o concurso (API do operador → registro local → número informado).
2. Consolida os sorteios **anteriores** já apurados naquele ambiente.
3. Executa o modelo em uso do ambiente (`uniforme-v1` ou `causal-lorenz-v1`).
4. Gera as combinações. 5. Valida. 6. Elimina duplicatas.
7. Sela o registro (hash encadeado, data/hora) **antes** do sorteio.

Cada etapa grava uma linha em `meta.pipeline`; é isso que a Sequência Laplace exibe.

## Banco de dados

`users`, `sessions`, `contests`, `predictions`, `model_versions`, `evaluations` — ver
`supabase/migrations/0001_init.sql`. Garantias impostas pelo próprio PostgreSQL:

- `predictions` é imutável (gatilho): nada de `UPDATE` nas combinações nem `DELETE`; a apuração é gravada uma única vez.
- `contests` apurado não aceita mais alterações.
- `CHECK`: registro real ⇔ `simulacao`; ficcional ⇔ `previsao-ficcional`.
- `UNIQUE (user_id, prev_hash)`: a cadeia não bifurca.

O mesmo SQL roda em PGlite (desenvolvimento, testes) e em Supabase/PostgreSQL (`DATABASE_URL`).

## API

| Rota | Método | Função |
|---|---|---|
| `/api/auth/register` · `login` · `logout` | POST | Sessão por cookie `httpOnly`; senha com scrypt; token guardado só como hash |
| `/api/modalities` | GET | Regras das modalidades |
| `/api/contests/next?modality=&environment=` | GET | Próximo concurso |
| `/api/consultations` | POST · GET | Gera e registra · lista |
| `/api/consultations/[id]` | GET | Um registro |
| `/api/contests/[id]/resolve` | POST | Apura (simulador, API oficial ou resultado digitado) |
| `/api/performance` | GET | Desempenho × acaso e verificação da cadeia |
| `/api/lab` | POST | Experimentos do laboratório |
| `/api/budget` · `/api/account` | GET/PUT | Orçamento · preferências |

Entradas validadas com zod; erros no formato `{ error: { message, code } }`; checagem de origem em
toda escrita; limite de tentativas em login, cadastro e laboratório.

## Identidade visual

Segue o **Brand Kit ORÁCULO 2.0** (Dark Tech Minimalism); os tokens estão em `src/app/globals.css`.

| Item | Aplicação |
|---|---|
| Cores | Obsidiana `#050505` (fundo), grafite `#141414` (cartões), contorno `#282828`, marfim `#F4F2EA` (texto e ação principal), cinza `#A1A1A1`, ouro champanhe `#D9BC75` (marca, foco, contornos) |
| Sinais | Verde `#00C981` só para confirmação; azul `#2594EF` e vermelho `#F0444C` só para os dois caminhos (mundo real / universo Laplace) e erros — sempre com rótulo |
| Tipografia | Open Sans (títulos 300–400, corpo 400, botões 600); DejaVu Sans Mono para números, códigos e datas |
| Marca | Arquivos do kit em `public/brand/` (extraídos do PDF em PNG); o lettering nunca é recriado com fonte |
| Componentes | Ação principal em marfim, secundária com contorno em ouro, confirmação com rótulo + sinal; raio 16 px (cartão) e 12 px (botão); alvo de toque ≥ 44 px; transições de 180 ms |
| Direção de arte | A esfera (`src/components/Sphere.tsx`, SVG) é a protagonista do início e da Sequência Laplace: núcleo intacto → órbitas → abertura em camadas → revelação |

Sem barras de progresso falsas, sem indicador de "precisão", sem contagem regressiva, confete ou sequência de dias.
