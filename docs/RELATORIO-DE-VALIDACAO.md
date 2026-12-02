# Relatório de validação — ORÁCULO 2.0

Executado em 02/12/2026, Node 22, Next.js 16.4.

## 1. Requisitos

| Requisito | Situação | Evidência |
|---|---|---|
| Três áreas de navegação | Atendido | e2e confere 3 itens; laboratório dentro de Minha conta |
| Início com modalidades e ação principal | Atendido | e2e: 9 modalidades, "Iniciar simulação" |
| Validação dos limites numéricos | Atendido | `validateModalityDefinition`, `validateGame` + testes |
| Espaço combinatório com C(n, k) | Atendido | `choose` em BigInt; regra de Pascal e valores conhecidos testados |
| Probabilidade teórica | Atendido | 9 modalidades conferidas (tabela abaixo) |
| Amostragem aleatória uniforme | Atendido | CSPRNG; teste de uniformidade sobre o espaço inteiro |
| Quantidade, intervalo e unicidade | Atendido | testado em todas as modalidades |
| Registro dos resultados | Atendido | integração: campos, imutabilidade, cadeia de hashes |
| Sequência Laplace em 4 estágios reais | Atendido | e2e lê na tela `C(60, 6) = 50.063.860` e a posição calculada |
| "Simulação concluída." e revelar agora | Atendido | e2e cobre a sequência completa e o atalho |
| Experiência imersiva, sem avisos em cena | Atendido | e2e confere que nenhuma tela do fluxo exibe avisos; eles estão em Minha conta → Sobre. O vocabulário de "simulação" permanece ("Iniciar simulação", "Simulação concluída.") |
| Redução de movimento e som desligável | Atendido | e2e: com movimento reduzido o resultado aparece direto |
| Histórico com os 5 campos | Atendido | e2e e integração |
| Mobile-first, responsivo | Atendido | e2e em iPhone 13 e 1280×860 |
| Sem apostas, pagamentos ou promessas | Atendido | não há código de pagamento nem de aposta |

## 2. Testes

- `npm test` → **54 de 54**.
- `npm run e2e` → **15 de 15 fluxos** (página da campanha, rastreamento, edição na página, formulário e aplicativo), sem erros no console.
- `npm run typecheck`, `npm run lint`, `npm run build` → sem erros.

## 3. Valores conferidos

| Modalidade | Espaço das combinações | Probabilidade teórica |
|---|---|---|
| Mega-Sena | C(60, 6) = 50.063.860 | 1 em 50.063.860 |
| Lotofácil | C(25, 15) = 3.268.760 | 1 em 3.268.760 |
| Quina | C(80, 5) = 24.040.016 | 1 em 24.040.016 |
| Dupla Sena | C(50, 6) = 15.890.700 | 1 em 15.890.700 (por sorteio) |
| Lotomania | C(100, 50) ≈ 1,0 × 10²⁹ | 1 em 11.372.636 (20 sorteados entre os 50 escolhidos) |
| +Milionária | C(50, 6) × C(6, 2) = 238.360.500 | 1 em 238.360.500 |
| Dia de Sorte | C(31, 7) × 12 = 31.554.900 | 1 em 31.554.900 |
| Powerball | C(69, 5) × 26 = 292.201.338 | 1 em 292.201.338 |
| EuroMillions | C(50, 5) × C(12, 2) = 139.838.160 | 1 em 139.838.160 |

Lotomania: o valor exato é 11.372.635,9; o app arredonda ao inteiro mais próximo (materiais do
operador costumam truncar para 11.372.635).

**Uniformidade.** 5.000 simulações de Mega-Sena, posições distribuídas em 10 faixas do espaço:
qui-quadrado abaixo do limite de p = 0,001.

**Monte Carlo.** 50.000 simulações: média de acertos a menos de 0,02 da teórica (0,600); cada
parcela observada a menos de 1 ponto percentual da teórica; reproduzível pela semente.

## 4. Página da campanha

Conferido pelo e2e: sete seções; marcação de ficção visível; VSL reproduz, pausa e salta entre atos;
as duas pílulas têm o mesmo tamanho; a tela de acesso não contém nenhum
campo de formulário; a confirmação exibe "PROJETO LAPLACE / ACESSO SIMULADO CONFIRMADO" e leva ao
aplicativo; no modo de gravação as marcações somem, a cena abre pela URL e o protocolo é fixo.

O roteiro e as referências foram copiados do Manual Definitivo da Campanha v1.0; os links das fontes
foram extraídos do PDF e **não foram abertos** para conferência.

Rastreamento, conferido pelo e2e e por testes de banco: nenhum evento é enviado antes do aceite do aviso;
depois dele, os oito eventos da jornada são registrados; o modo de gravação não gera eventos; o painel
conta um visitante em cada etapa; a tabela de eventos não tem coluna de IP, e-mail ou usuário.

## 5. O que não foi validado
- **Rastreamento com tráfego real**: testado com um visitante; não houve teste de volume, e o limite
  de requisições é por processo.
- **VSL**: o player reproduz o animatic do roteiro; não existe vídeo filmado nem locução gravada.
- **Assistente Oráculo e Comparador de resultados** aparecem como mockups na página, conforme o
  briefing, mas não existem no protótipo do aplicativo.

- **Som e vibração** foram implementados, mas não verificados em aparelho real: o navegador de teste
  não reproduz áudio nem vibra. Em iPhone, o Safari não oferece vibração para sites.
- **Leitores de tela**: a estrutura usa rótulos e regiões `aria-live`, mas não houve teste com
  VoiceOver ou TalkBack.
- **Produção**: verificada por `/api/health` (região e banco). Criar conta e simular em produção
  dependem de teste manual no navegador.
- Carga, concorrência entre vários servidores e auditoria de segurança independente.
