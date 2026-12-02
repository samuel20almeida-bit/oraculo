# ORÁCULO — Além dos limites do acaso

Plataforma experimental do **Projeto Laplace**: investiga os limites da previsibilidade de sorteios
e gera combinações numéricas completas para concursos lotéricos, sempre identificadas pela sua natureza.

Feita para uso cinematográfico. **Não é um produto comercial e não alega capacidade preditiva no mundo real.**

| Ambiente | O que entrega | Como |
|---|---|---|
| **Mundo real** (azul) | *Combinação simulada* | Amostragem aleatória uniforme (CSPRNG). Chance de acerto idêntica à do acaso. |
| **Universo Laplace** (vermelho) | *Previsão ficcional* | "Reconstrução Causal": o estado inicial de um sorteio **simulado** (gêmeo digital caótico) é conhecido, então o resultado é calculável. Vale só dentro do simulador. |

Os dois ambientes nunca se misturam: a separação é imposta por tipos, por restrições `CHECK` no banco e por testes.

## Como rodar

Requisitos: Node.js 20.9+ (testado no 22).

```bash
npm install
npm run dev          # http://localhost:3000
```

Sem configuração, o banco é um PostgreSQL embutido (PGlite) gravado em `.data/pglite`, e as migrações
rodam sozinhas. Crie uma conta na tela inicial e faça uma consulta.

### Produção com Supabase / PostgreSQL

```bash
cp .env.example .env.local      # preencha DATABASE_URL e ORACULO_UNIVERSE_SEED
npm run db:migrate              # aplica supabase/migrations/*.sql
npm run build && npm start
```

As mesmas migrações servem para o Supabase CLI (`supabase db push`). As tabelas têm RLS ligado sem
políticas: só o backend (conexão direta) lê e grava.

### Comandos

| Comando | O que faz |
|---|---|
| `npm test` | 38 testes automatizados (núcleos + integração em PostgreSQL real em memória) |
| `npm run e2e` | Fluxo completo no navegador, celular e desktop (precisa do app no ar e do Playwright) |
| `npm run experiment -- [semente]` | Ambiente de experimentação em linha de comando, reproduzível |
| `npm run typecheck` · `npm run lint` | Verificações estáticas |

## Telas

Central de comando · Seleção da modalidade · Seleção do concurso · Consulta · Revelação das dezenas
(Sequência Laplace) · Histórico · Laboratório estatístico · Controle de orçamento · Conta.

A **Sequência Laplace** (inicialização → processamento → convergência → revelação) dura cerca de 5 s,
pode ser pulada a qualquer momento ("Ver dezenas agora"), desligada na conta, e respeita
`prefers-reduced-motion`. As linhas exibidas são as etapas reais do registro, já concluídas no servidor.

## Modalidades

Mega-Sena, Lotofácil, Quina, Dupla Sena, Lotomania, +Milionária, Dia de Sorte, Powerball e EuroMillions.
Cada uma é só um objeto de configuração em `src/core/modalities/registry.ts`; adicionar outra não toca
em nenhum núcleo (há um teste que prova isso).

Regras conferidas em 02/12/2026. Preços e calendário mudam por decisão do operador — confira em
[loterias.caixa.gov.br](https://loterias.caixa.gov.br) antes de qualquer aposta.

## Acesso pago

Valor conceitual de R$ 97 exibido na conta. **Nenhuma cobrança existe no código** (`ACCESS.billingEnabled = false`,
sem integração com meio de pagamento). Ligar isso exige termos comerciais, duração do acesso e autorização.

## Documentação

- [Arquitetura dos núcleos](docs/ARQUITETURA.md)
- [Relatório de validação](docs/RELATORIO-DE-VALIDACAO.md)
- [Limitações científicas](docs/LIMITACOES-CIENTIFICAS.md)
