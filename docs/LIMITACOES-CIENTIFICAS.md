# Limitações científicas

## O que o ORÁCULO não faz

**Não prevê sorteios reais.** No ambiente real, cada combinação tem exatamente a probabilidade de
qualquer outra: 1 em 50.063.860 para a sena da Mega-Sena. Nenhum modelo, histórico ou "padrão" muda isso.

## Por que a teoria não autoriza previsão

- **Laplace.** O determinismo diz que o futuro *seria* calculável por quem conhecesse o estado completo
  do sistema. Não diz que alguém o conhece.
- **Lorenz.** Num sistema caótico o erro de medição cresce exponencialmente. No simulador (λ ≈ 0,92),
  um erro de 10⁻⁶ no estado inicial já derruba a taxa de previsão exata da Mega-Sena para ~17%; um de
  10⁻³ a leva ao acaso. Um globo físico tem dezenas de bolas, colisões, ar turbulento e nenhum sensor:
  o horizonte de previsibilidade é uma fração de segundo.
- **Shannon.** Sorteios bem conduzidos são independentes: o histórico carrega zero bit de informação
  sobre o próximo resultado. Frequências e "atrasos" não têm conteúdo preditivo — o laboratório mede isso.
- **Bayes.** Com priori uniforme e dados compatíveis com a uniforme, a posteriori continua uniforme.
- **Monte Carlo, ensembles, gêmeos digitais.** Quantificam incerteza de um modelo; não criam informação
  que o modelo não tem.

## O que a "Reconstrução Causal" é

Um dispositivo **de ficção**. No simulador, o estado inicial é conhecido porque nós o criamos (ele sai
de uma semente). A previsão "perfeita" do universo Laplace é a constatação trivial de que um programa
determinístico, rodado duas vezes com a mesma entrada, dá a mesma saída. Não há análogo no mundo real.

## Limitações do simulador

- O gêmeo digital é um atrator de Lorenz de três variáveis, não a mecânica de um globo. Serve para
  demonstrar sensibilidade às condições iniciais, não para modelar um sorteio físico.
- A extração (`parte fracionária de 32·x`) é aproximadamente uniforme; os testes não rejeitam a
  uniformidade em 1.000–3.000 sorteios, mas não há garantia matemática de uniformidade exata.
- O compromisso do estado (commit–reveal) protege contra troca posterior do resultado, mas quem conhece
  `ORACULO_UNIVERSE_SEED` conhece todos os sorteios simulados — por construção.

## Limitações estatísticas

- Com poucos concursos apurados, qualquer média de acertos é ruído. O veredito "acima do acaso" num
  punhado de jogos reais **não** é evidência; por isso a promoção de modelos exige n ≥ 300, correção
  para múltiplas comparações e replicação.
- Os testes do ATHENA detectam apenas os quatro desvios que procuram.
- O resultado oficial pode ser digitado pelo usuário (marcado como "oficial (digitado)"); um resultado
  digitado errado contamina a apuração daquele concurso.
- A cadeia de hashes detecta adulteração de registros, mas não prova a data perante terceiros: para
  isso seria preciso ancorar os hashes em um serviço externo de carimbo de tempo.

## Uso responsável

Loteria tem retorno esperado negativo. O ORÁCULO não faz apostas, não processa pagamentos e inclui um
limite mensal de orçamento. Dentro do filme, as previsões pertencem ao universo ficcional; fora dele,
são números aleatórios.
