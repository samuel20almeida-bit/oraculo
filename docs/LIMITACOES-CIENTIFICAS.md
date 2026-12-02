# Limitações científicas

## O que o ORÁCULO não faz

**Não prevê sorteios reais.** Cada combinação tem exatamente a probabilidade de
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

## O que os nomes dos estágios significam

LAPLACE, CHRONOS, HORIZON e VERITAS são a identidade narrativa do universo ficcional. Por trás deles há
quatro operações simples e verificáveis: conferir regras, calcular C(n, k), sortear de modo uniforme e
conferir o resultado. A "posição" exibida no estágio IV é apenas o número de ordem da combinação entre
todas as possíveis; não mede qualidade nem chance.

## O laboratório

Os experimentos "Caos" e "Medição" usam um sistema caótico de brinquedo (atrator de Lorenz) cujo estado
inicial nós mesmos criamos. Mostram que, mesmo num mundo determinístico, um erro mínimo de medição
destrói a previsão. Não modelam um globo de sorteio. Os históricos de "Crenças" e "Estratégias" são
sintéticos; nenhum resultado real é usado.

## Limitações estatísticas

- Com poucos concursos apurados, qualquer média de acertos é ruído. O veredito "acima do acaso" num
  punhado de jogos reais **não** é evidência; por isso a promoção de modelos exige n ≥ 300, correção
  para múltiplas comparações e replicação.
- Os testes do ATHENA detectam apenas os quatro desvios que procuram.
- A cadeia de hashes detecta adulteração de registros, mas não prova a data perante terceiros: para
  isso seria preciso ancorar os hashes em um serviço externo de carimbo de tempo.

## Uso responsável

Loteria tem retorno esperado negativo. O ORÁCULO não faz apostas, não processa pagamentos e não usa
recompensas, contagens ou qualquer estímulo a repetir simulações. Dentro do filme, ele pertence ao
universo ficcional; fora dele, entrega números aleatórios e a matemática que os descreve.
