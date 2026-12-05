# ORÁCULO 2.0 — Além dos limites do acaso

Protótipo interativo do universo ficcional do **Projeto Laplace**: uma experiência de **simulação
combinatória** com identidade cinematográfica. O usuário escolhe uma modalidade, assiste à Sequência
Laplace e recebe uma combinação simulada, com a matemática real por trás.

**Não prevê sorteios reais, não faz apostas, não processa pagamentos e não promete ganhos.**
Toda combinação tem exatamente a mesma chance.

**Modo imersivo.** Por exigência de cena, as telas da experiência não exibem avisos. Eles ficam em
*Minha conta → Sobre*. O aplicativo não faz nenhuma afirmação de previsão: mostra apenas operações e
probabilidades matemáticas reais.

## A página da campanha

A raiz do site (`/`), para quem não tem sessão aberta, é a página comercial cenográfica de
*ORÁCULO — A Revolução Laplace*, construída a partir do Manual Definitivo da Campanha:

1. **Hero e VSL** — player com controles (reproduzir, pausar, linha do tempo dividida por ato, ato
   anterior/próximo, legendas, som ambiente, tela cheia); os controles somem durante a reprodução. Enquanto a VSL não é filmada, o player reproduz o **animatic do roteiro aprovado** em sete
   atos (4:30), com a locução em legendas. Defina `NEXT_PUBLIC_VSL_URL` para tocar o vídeo final.
2. **Projeto Laplace** — a origem ficcional, com a esfera se abrindo em camadas.
3. **Conheça o ORÁCULO** — mockups animados de seis recursos.
4. **A experiência** — os três passos de uso.
5. **Acesso** — o valor do universo do filme, R$ 97,00.
6. **A escolha** — em tela cheia: as cápsulas do render oficial são os próprios botões (*Explorar* e
   *Voltar*), com o mesmo tamanho, e o valor R$ 97,00 logo acima.
7. **Perguntas frequentes.** (As referências documentais da VSL saíram da página a pedido; continuam
   registradas em `src/content/campanha.ts`.)

As artes (capa da VSL, núcleo em camadas, smartphone, cápsulas), os logos em SVG e os ícones vêm do
Kit de Referências da PV e ficam em `public/arte` e `public/brand`; a composição segue as duas pranchas
aprovadas.

`/acesso` é a tela de aquisição **cenográfica**: mostra dados sintéticos do personagem
(`src/content/campanha.ts`), não tem nenhum campo de formulário, não chama gateway e não envia nada a
servidor algum. Termina em "PROJETO LAPLACE / ACESSO SIMULADO CONFIRMADO" e leva ao aplicativo.

### Modo de gravação

Acrescente `?gravacao=1` à URL. As marcações de produção ("CONCEITO FICCIONAL", notas de adereço)
somem da tela, e a tecla **G** abre o painel do diretor com estados predefinidos.

| URL | Estado |
|---|---|
| `/?gravacao=1&cena=escolha` | abre já na seção (hero, projeto, oraculo, experiencia, acesso, escolha, faq) |
| `/?gravacao=1&ato=5` | VSL posicionada no ato (1 a 7) |
| `/?gravacao=1&recurso=historico` | mockup inicial (sequencia, simulacoes, assistente, historico, comparador, laboratorio) |
| `/acesso?gravacao=1&estado=confirmado` | tela de acesso em resumo, processando (congelado) ou confirmado |

No modo de gravação o protocolo de confirmação é fixo (`LPX-2204-AC97`), para continuidade entre tomadas.
Com sessão aberta, `/?pagina=1` mostra a página em vez do aplicativo.

### Edição da página

Quem administra o site edita a página de dois jeitos:

- **Direto na página** (`/?editar=1`, ou o botão *Editar página* que aparece no canto para a conta
  administradora): todo texto ganha um contorno e pode ser alterado no lugar — títulos, parágrafos,
  menu, recursos, passos, preço, o que vai escrito nas pílulas, perguntas e respostas, rodapé. As
  imagens da capa da VSL e do Projeto Laplace ganham *Trocar imagem*. Uma barra fixa salva ou descarta.
- **Formulário completo** (`/painel/pagina`): os mesmos textos, mais o que não cabe na página:
  acrescentar e remover parágrafos, itens e perguntas; as **legendas da VSL**, fala por fala; os textos
  e o personagem da **tela de acesso**; o endereço do vídeo final.

Regras: o que é salvo vale na hora, sem deploy; cada gravação fica no histórico (*desfazer* e
*restaurar o texto original*); cada campo tem limite de tamanho; imagens até 3 MB, em PNG, JPEG ou
WebP, conferidas pelo conteúdo do arquivo.

Não são editáveis: a marcação "CONCEITO FICCIONAL" e os avisos de adereço (somem só no modo de
gravação), o logo, e as artes que têm encaixe fixo com a interface (esfera, smartphone e cápsulas).

### Rastreamento próprio

A página mede a jornada sem nenhum serviço de terceiros (sem pixel, sem Analytics):

- **Eventos:** visita, seções vistas, play da VSL, ato alcançado, quartos do vídeo, pílula escolhida,
  etapas da tela de acesso e entrada no aplicativo.
- **Origem:** parâmetros UTM do link (`utm_source`, `utm_campaign`…) e site de referência.
- **Consentimento:** nada é registrado antes de o visitante aceitar o aviso de cookies. Recusar e
  aceitar têm o mesmo peso visual. O modo de gravação não mostra o aviso nem gera eventos.
- **Privacidade:** não se guarda IP, nome ou e-mail; os identificadores são aleatórios e ficam no
  navegador. O que é coletado está descrito em `/privacidade`.
- **Painel:** `/painel` (em Minha conta) mostra a jornada, a retenção da VSL por ato, a escolha, o
  aparelho e a origem das visitas. Só a conta mais antiga do banco o vê, ou os e-mails listados em
  `ORACULO_ADMIN_EMAILS`. `/painel?demo=1` exibe dados sintéticos fixos, para aparecer em cena.

Exemplo de link de campanha: `/?utm_source=instagram&utm_campaign=revolucao-laplace`.

## A experiência

Três áreas: **Início**, **Histórico** e **Minha conta**. O laboratório e os ajustes ficam dentro de Minha conta.

1. **Início** — a esfera, as modalidades e uma ação: *Iniciar simulação*.
2. **Sequência Laplace** — quatro estágios, cada um exibindo o resultado de uma operação que o servidor de fato executou:

   | Estágio | Operação real | O que aparece (ex.: Mega-Sena) |
   |---|---|---|
   | I · LAPLACE | valida as regras do experimento | 6 números distintos de 01 a 60 |
   | II · CHRONOS | calcula o espaço de possibilidades | C(60, 6) = 50.063.860 · 1 em 50.063.860 |
   | III · HORIZON | gera a combinação por amostragem uniforme | sorteio sem reposição · entropia do espaço: 25,6 bits |
   | IV · VERITAS | valida matematicamente o resultado | quantidade, intervalo, unicidade · posição entre as C(n, k) |

   A esfera reage a cada estágio (faixa de luz, órbitas, camadas, anel) e se abre na revelação.
   *Revelar agora* pula para o resultado a qualquer momento.
3. **Resultado** — "Simulação concluída.", a combinação (`04 · 11 · 17 · 28 · 33 · 52`), com
   *Salvar combinação* e *Ver probabilidades*.
4. **Histórico** — modalidade, data e horário, identificador do experimento (`LPX-XXXX-XXXX`), combinação e
   probabilidade teórica de cada registro; filtro de salvas.

5. **Comparar** (em Histórico, ou a partir de um resultado) — duas combinações da mesma modalidade lado
   a lado, ou uma simulação contra números digitados: destaca o que têm em comum e mostra a chance
   exata de duas combinações ao acaso coincidirem naquela quantidade.

Opcionais, em Minha conta: Sequência Laplace, **reduzir movimento**, **som ambiente** (desligado por padrão)
e **vibração**. `prefers-reduced-motion` do sistema também é respeitado. Não há recompensas aleatórias,
contagens, sequências de dias nem estímulo a repetir.

## Como rodar

Requisitos: Node.js 20.9+ (testado no 22).

```bash
npm install
npm run dev          # http://localhost:3000
```

Sem configuração, o banco é um PostgreSQL embutido (PGlite) em `.data/pglite`, com migrações automáticas.

### Produção (Vercel + Supabase)

Defina `DATABASE_URL` (ou `POSTGRES_URL`) e `ORACULO_AUTO_MIGRATE=1`, ou rode `npm run db:migrate`.
`vercel.json` fixa a região `gru1`. `/api/health` informa região e estado do banco.

Endereço de produção: `https://projetooraculo.vercel.app`. O site envia `noindex` em todas as páginas
(é um adereço de produção); para liberar a indexação, remova `robots` em `src/app/layout.tsx`.

### Comandos

| Comando | O que faz |
|---|---|
| `npm test` | 59 testes: combinatória exata, motor de simulação, Monte Carlo, linha do tempo da VSL, rastreamento, editor da página, comparador e integração em PostgreSQL real em memória |
| `npm run e2e` | Fluxo completo no navegador, celular e desktop (app no ar + Playwright) |
| `npm run experiment -- [semente]` | Experimentos do laboratório em linha de comando |
| `npm run typecheck` · `npm run lint` | Verificações estáticas |

## Modalidades

Mega-Sena, Lotofácil, Quina, Dupla Sena, Lotomania, +Milionária, Dia de Sorte, Powerball e EuroMillions —
usadas apenas como **regras** de simulação (quantos números, de qual intervalo). Cada uma é um objeto de
configuração em `src/core/modalities/registry.ts`.

## Documentação

- [Arquitetura](docs/ARQUITETURA.md)
- [Relatório de validação](docs/RELATORIO-DE-VALIDACAO.md)
- [Limitações científicas](docs/LIMITACOES-CIENTIFICAS.md)

## Assistente, "E se eu tivesse jogado?", senha por e-mail e 3D

- **Assistente** (`/assistente`): conversa em fluxo sobre a matemática do aplicativo, pela API da Anthropic (`ANTHROPIC_API_KEY`). Limite de 15 perguntas por conta por dia; o texto das conversas não é guardado. Sem a chave, a tela informa que ele não foi ativado. Com a venda ligada, é um item à parte (R$ 19,90): opcional na página de pagamento do acesso (`STRIPE_BUMP_LINK_*`) ou comprado depois, de dentro da conta (`STRIPE_ASSISTANT_LINK_*`); só é oferecido quando a chave da API está presente.
- **Extras** (`STRIPE_EXTRA_LINKS`): o **Protocolo do Ganhador** (`/protocolo`, R$ 9,90) é o item opcional da página de pagamento do acesso; a **Noite do Sorteio** (`/bolao/<token>/noite`, R$ 37) é oferecida entre o pagamento e o cadastro e, para quem recusa, o passe **Só a Virada** (R$ 14,90, Mega-Sena de 31/12). Todos também podem ser comprados de dentro da conta. A sala revela as dezenas depois que o resultado é publicado (`?ensaio=1` usa o último concurso conhecido). Sem a venda ligada, os extras ficam abertos a todas as contas.
- **E se eu tivesse jogado?** (`/e-se`): fixa os números da pessoa e simula até 100.000 sorteios uniformes (`src/core/whatif`), comparando com a distribuição teórica.
- **Esqueci a senha**: link de uso único, válido por 30 minutos, enviado pelo Resend (`RESEND_API_KEY`, `ORACULO_EMAIL_FROM`, `ORACULO_PUBLIC_URL`). Em desenvolvimento, `ORACULO_EMAIL_OUTBOX` grava o e-mail em arquivo.
- **Núcleo em 3D** (`src/components/Nucleus.tsx`): Three.js carregado sob demanda; arrasto, cursor e giroscópio. Com movimento reduzido, economia de dados, aparelho modesto ou sem WebGL, fica a esfera em imagem.
- **Aplicativo instalável** (`src/app/manifest.ts`), transições entre telas (View Transitions), primeira visita guiada e cartão em PNG para compartilhar (`/simulacao/[id]/cartao`).

## Meus jogos, lembretes e bolões

- `/jogos`: registro dos jogos feitos, conferência de todos os jogos de um sorteio a partir do resultado digitado e acompanhamento do prazo de resgate (90 dias depois do sorteio nas modalidades da Caixa).
- Lembretes por e-mail: a Vercel chama `/api/cron/lembretes` todo dia às 9h de Brasília (`vercel.json`). A rota exige `CRON_SECRET` e envia um aviso 3 dias depois do sorteio para jogo sem conferir e quando faltam 30, 7 e 1 dia para o prazo. Cada pessoa pode desligar em Minha conta.
- `/boloes`: participantes, cotas, pagamentos, divisão do prêmio e registro de alterações. O link de consulta (`/bolao/<token>`) é só leitura e pode ser desativado.

## Histórico de sorteios (Mega-Sena, Lotofácil e Quina)

- `src/data/mega-sena.json` traz os concursos de 1996 em diante (dados públicos da Caixa, obtidos de `resultadomega.com.br` e conferidos contra `guilhermeasn/loteria.json`).
- `src/data/lotofacil.json` e `src/data/quina.json` vêm de `eitchtee/loterias.json` (conferidos contra `guilhermeasn/loteria.json`), que também é a fonte dos concursos novos dessas duas.
- Concursos novos entram na tabela `draws`: a rota diária `/api/cron/lembretes` busca a lista pública (`ORACULO_DRAWS_URL`), compara com o que já existe e só grava o que continua a sequência. Em `/painel/sorteios` dá para buscar na hora ou registrar um concurso à mão.
- `/estatisticas` mostra frequência, atraso e distribuição, e gera jogos com filtros. Os filtros descrevem o passado e não mudam a chance do jogo, que aparece junto de cada jogo gerado.
- Em `/e-se`, "concursos reais" confere uma combinação contra todos os concursos.

## Venda do acesso (Stripe)

- Sem chave secreta no servidor: a pessoa paga na página da Stripe (link de pagamento) e a Stripe avisa `/api/stripe/webhook` com assinatura (`STRIPE_WEBHOOK_SECRET`).
- Com `STRIPE_PAYMENT_LINK_URL`, `STRIPE_PAYMENT_LINK_ID` e `STRIPE_WEBHOOK_SECRET` definidos, `/acesso` vira a tela de compra, o cadastro passa a exigir uma compra paga (pelo retorno da Stripe, pelo navegador que comprou ou pelo e-mail do pagamento) e a página de vendas troca os textos de "nenhuma cobrança". Sem elas, tudo segue como adereço de cena.
- Só contam sessões criadas pelo link do ORÁCULO; vendas de outros produtos da mesma conta são ignoradas.
- Reembolso total ou contestação marca a compra como reembolsada, encerra as sessões e fecha o aplicativo para aquela conta. Contas criadas antes da venda continuam com acesso.
- O modo de gravação (`?gravacao=1`) mantém a tela cenográfica.
