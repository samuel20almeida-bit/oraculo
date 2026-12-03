# Arquitetura — ORÁCULO 2.0

```
src/
  core/                 TypeScript puro, sem framework
    modalities/         regras de cada modalidade (configuração)
    math/               combinatorics (C(n,k) em BigInt, posição lexicográfica), rng, stats
    simulation/         motor: os quatro estágios e a probabilidade teórica
    montecarlo/         laboratório Monte Carlo
    compare/            comparador: números em comum e chance exata da coincidência
    laplace/ chronos/ athena/ quantum/ evolution/   experimentos avançados do laboratório
  server/               db (PGlite | pg), auth, serviços, helpers HTTP
  app/                  Next.js App Router: telas e rotas /api
  components/           Sphere (esfera reativa), Dezenas, Charts, Nav, marca
  lib/                  format, sensory (som sintetizado e vibração)
supabase/migrations/    esquema PostgreSQL
tests/  scripts/        vitest · migrate, experiment, e2e
```

## Motor matemático (`src/core/simulation`)

`runSimulation(modalidade, rng)` executa quatro operações e devolve, para cada uma, o texto que a
interface exibirá — derivado dos valores calculados, nunca escrito à mão na interface.

| Estágio | Função | Cálculo |
|---|---|---|
| I · LAPLACE | `validateModalityDefinition` | intervalos não vazios; 1 ≤ k ≤ n em cada grupo |
| II · CHRONOS | `choose`, `modalityMath` | C(n, k) exato em BigInt; espaço total = produto dos grupos; probabilidade = Π C(k, s)/C(n, s), com *s* números sorteados |
| III · HORIZON | `sampleWithoutReplacement` | Fisher–Yates parcial com `crypto.randomInt` (sem viés de módulo) |
| IV · VERITAS | `validateGame`, `rankCombination` | quantidade, intervalo, unicidade; posição lexicográfica da combinação entre 1 e C(n, k) |

A probabilidade é guardada como fração exata (numerador/denominador), como "1 em N" e como número.
`hitsDistribution` dá a chance de cada quantidade de acertos (hipergeométrica). Nenhum histórico de
resultados entra na geração.

## Sequência Laplace (`simulacao/[id]/Experience.tsx`)

O servidor conclui e registra a simulação **antes** de a sequência começar; a sequência apresenta os
quatro estágios já executados (1,6 s cada), depois "Simulação concluída." enquanto a esfera se abre, e
então a combinação. Não há barra de progresso, percentual nem indicador de "precisão". `Sphere.tsx`
recebe `stage` (1–6) e reage só com CSS: faixa de luz (I), órbitas e partículas (II), separação em
camadas (III), anel (IV), abertura (5) e clarão (6).

## Persistência

Tabela `simulations` (migração `0002`): `code` (identificador do experimento), `modality_id`,
`created_at`, `combination`, `space`, fração e "1 em N" da probabilidade, `pools` (C(n, k) e posição),
`stages`, `engine_version`, cadeia de hashes (`prev_hash`, `record_hash`) e `saved`.

Um gatilho torna o registro imutável: só `saved` pode mudar; `DELETE` é recusado. As tabelas
`contests` e `predictions` da versão 1 continuam no banco, sem uso.

## Conteúdo editável e rastreamento

- `src/content/pagina.ts` define o esquema (zod) e o texto original da página; `site_content` guarda o
  que foi salvo no editor e `site_content_history` cada versão (migração `0004`). `getPageContent`
  junta os dois, seção por seção.
- `events` (migração `0003`) guarda os eventos anônimos da jornada; `src/lib/track.ts` só envia após o
  aceite do aviso de cookies. `src/server/tracking.ts` monta o relatório do painel.
- `/api/content` (PUT, POST) e `/painel*` exigem a conta administradora; `/api/track` (POST) é público,
  validado e com limite de requisições.

## API

| Rota | Método | Função |
|---|---|---|
| `/api/auth/register` · `login` · `logout` | POST | sessão por cookie `httpOnly`; senha com scrypt |
| `/api/simulations` | POST · GET | executa e registra uma simulação · lista (`?salvos=1`) |
| `/api/simulations/[id]` | GET · PUT | um registro · marcar/desmarcar como salvo |
| `/api/account` | PUT | nome e preferências (sequência, movimento, som, vibração) |
| `/api/lab` | POST | Monte Carlo e experimentos avançados |
| `/api/modalities` · `/api/health` | GET | regras · diagnóstico |

Entradas validadas com zod; erros em `{ error: { message, code } }`; checagem de origem nas escritas;
limite de requisições em login, cadastro, simulação e laboratório.

## Identidade visual

Brand Kit ORÁCULO 2.0 (Dark Tech Minimalism), tokens em `src/app/globals.css`: fundo `#050505`,
superfícies `#141414`, bordas `#282828`, ouro `#D9BC75`, texto `#F4F2EA` / `#A1A1A1`; verde só para
confirmação. Open Sans nos textos, DejaVu Sans Mono em números e códigos. Marca em `public/brand/`
(vetores do kit). A esfera é uma só em todo o produto: `Sphere.tsx` usa os renders oficiais
(`public/arte/esfera.webp` e `esfera-aberta.webp`) como base e sobrepõe, em SVG, o que reage aos estágios.
