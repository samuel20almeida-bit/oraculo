# Plano do vídeo de demonstração (OpenScreen)

Pedido: instalar a skill `openscreen-demo` e seguir os passos dela para gravar um vídeo de demonstração do recurso mais recente do ORÁCULO: **Meus jogos, com conferência de uma vez e prazo de resgate**.

Situação: a skill está instalada em `.agents/skills/openscreen-demo`. A gravação não começou, porque a sessão em nuvem não tem o aplicativo OpenScreen nem as ferramentas dele. Continuar a partir do passo 1 (verificar as ferramentas) e depois do passo 3 da skill.

## Decisões já tomadas

- Tipo: demonstração de lançamento, 16:9, 1080p, cerca de 30 s, sem narração (as legendas contam a história).
- Mensagem única: "Anote seus jogos, confira todos de uma vez e não perca o prazo de resgate."
- Cor das placas de legenda: `#d9bc75` (dourado da marca) com texto `#050505`, ou placa `#141414` com texto branco.
- Nada é publicado ou postado sem um "sim" explícito para aquela ação. O vídeo não entra no repositório.

## Roteiro

| Tempo | Na tela | Legenda | Zoom em |
|---|---|---|---|
| 0 a 4 s | `/jogos` com um jogo em "Prêmio a resgatar": 4 acertos, "faltam 80 dias" | **ORÁCULO: seus jogos, conferidos e no prazo** (título) | nenhum, aberto |
| 4 a 11 s | Abrir "Registrar jogo", marcar 6 números, tocar em "Registrar jogo" | Anote o jogo que você fez | grade de números |
| 11 a 19 s | "Conferir resultado", marcar as 6 dezenas sorteadas, "Conferir 2 jogos" | Confira todos de uma vez | grade e botão |
| 19 a 25 s | Cartão com 4 dezenas douradas e "Resgate até … faltam 80 dias" | O prazo de resgate, contado | linha do prazo |
| 25 a 30 s | Tela inicial com o aviso "1 prêmio a resgatar · faltam 80 dias" (segurar 2 s) | O aviso fica no início | o aviso |

## Preparação da cena

- Rodar o app local com banco novo: `ORACULO_DATA_DIR=<pasta vazia> ORACULO_OFFLINE=1 ORACULO_INSECURE_COOKIES=1 PORT=3191 npx next start` (depois de `npx next build`).
- Criar uma conta de demonstração (nome "Ada Laplace", e-mail fictício) e fechar o tour de boas-vindas antes de gravar.
- Dados: Mega-Sena, sorteio de 10 dias atrás, concurso 2950. Jogo 1: 01 02 03 04 05 06. Jogo 2: 11 12 13 14 15 16. Resultado digitado: 01 02 03 04 59 60 (dá 4 acertos no jogo 1).
- Para o primeiro quadro já mostrar o resultado, gravar primeiro os beats 2 a 5 e abrir o filme com um corte curto do cartão premiado, ou deixar um terceiro jogo já conferido antes de iniciar a gravação.
- Janela limpa de 1600×1000, sem barra do navegador: `chrome --app=http://localhost:3191/jogos --window-size=1600,1000 --user-data-dir=<pasta temporária>`.
- O fluxo completo já está roteirizado em `scripts/e2e.mjs` (bloco "Meus jogos"), e serve de base para dirigir a gravação por script; nesse caso, registrar cada clique para `setPointerTrack`.
- Nenhum dado real na tela: sem e-mail pessoal, sem notificações.

## Entrega

Arquivo `demo/demo.mp4` fora do controle de versão. Sem pull request aberto para este trabalho; entregar o arquivo e, se pedido, um rascunho de post.
