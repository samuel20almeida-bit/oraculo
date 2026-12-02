# -*- coding: utf-8 -*-
"""Roteiro da VSL "ORÁCULO — A Revolução Laplace" (versão melhorada).

Cada linha: (id, texto para a narração, pausa depois em segundos).
O texto da narração escreve números por extenso e alguns nomes como se fala
("Laplás", "Mêin"), para a voz sintética pronunciar certo. O texto que aparece
na tela fica em build.py.
"""

ATOS = [
 ("a0", "O gancho", [
  ("h1", "Até onde uma máquina consegue compreender o acaso?", 0.55),
  ("h2", "Esta é uma história de ficção.", 0.25),
  ("h3", "Mas ela começa com fatos reais.", 0.5),
  ("h4", "Em quatro minutos: os fatos, a ficção, a experiência, e uma escolha.", 0.7),
 ]),
 ("a1", "O impossível", [
  ("i1", "Durante muito tempo, disseram que existiam coisas que uma máquina jamais seria capaz de fazer.", 0.5),
  ("i2", "Em dois mil e dezesseis, uma inteligência artificial derrotou um dos maiores jogadores de Go do mundo.", 0.25),
  ("i3", "Um feito que muitos consideravam distante daquela época.", 0.5),
  ("i4", "Em dois mil e vinte e dois, outra inteligência artificial encontrou soluções mais eficientes para cálculos estudados havia décadas.", 0.5),
  ("i5", "Em dois mil e vinte e três, uma inteligência artificial passou a produzir previsões do tempo de dez dias, em menos de um minuto.", 0.5),
  ("i6", "Em dois mil e vinte e quatro, pesquisadores receberam o Nobel de Química, por avanços com inteligência artificial em um desafio de cerca de cinquenta anos.", 0.6),
  ("i7", "A inteligência artificial mudou a nossa compreensão do que é possível.", 0.45),
  ("i8", "Mas uma pergunta continua fascinando a humanidade.", 0.35),
  ("i9", "Até onde conseguimos compreender o acaso?", 0.9),
 ]),
 ("a2", "O poder do acaso", [
  ("p1", "Outubro de dois mil e dezoito. Carolina do Sul, Estados Unidos.", 0.3),
  ("p2", "Uma pessoa ganhou um prêmio de loteria anunciado em cerca de um bilhão e meio de dólares.", 0.35),
  ("p3", "Escolheu permanecer anônima. Seu bilhete havia sido gerado aleatoriamente.", 0.6),
  ("p4", "Em dois mil e vinte e três, no estado do Mêin, outra pessoa ganhou cerca de um bilhão, trezentos e cinquenta milhões de dólares.", 0.3),
  ("p5", "E também preservou sua identidade.", 0.6),
  ("p6", "No Brasil, na Mega da Virada de dois mil e vinte e quatro, oito apostas dividiram mais de seiscentos e trinta e cinco milhões de reais.", 0.3),
  ("p7", "Duas delas foram registradas em Curitiba.", 0.6),
  ("p8", "Acontecimentos reais.", 0.2),
  ("p9", "Pessoas reais.", 0.2),
  ("p10", "Resultados determinados pelo acaso.", 0.55),
  ("p11", "E nenhum desses casos demonstra a existência de uma tecnologia de previsão.", 0.6),
  ("p12", "Mas essa imprevisibilidade inspirou a pergunta central da nossa história.", 0.6),
  ("p13", "A partir daqui, tudo é ficção.", 1.0),
 ]),
 ("a3", "A descoberta", [
  ("d1", "Imagine dez caixas.", 0.35),
  ("d2", "Apenas uma contém o objeto que você procura.", 0.4),
  ("d3", "Sem nenhuma informação, todas parecem igualmente possíveis.", 0.5),
  ("d4", "Agora, imagine receber uma informação confiável, que permite eliminar cinco delas.", 0.5),
  ("d5", "O objeto continua no mesmo lugar.", 0.3),
  ("d6", "O que mudou foi aquilo que você sabe.", 0.8),
  ("d7", "Neste universo, esse princípio inspirou uma inteligência artificial experimental.", 0.4),
  ("d8", "Seu nome de código era Laplás.", 0.6),
  ("d9", "A proposta: investigar se informações antes inacessíveis ajudariam uma máquina a compreender acontecimentos aparentemente imprevisíveis.", 0.5),
  ("d10", "Os pesquisadores chamaram essa descoberta fictícia de Reconstrução Causal.", 0.5),
  ("d11", "E decidiram transformá-la em algo que qualquer pessoa pudesse experimentar.", 0.9),
 ]),
 ("a4", "O nascimento", [
  ("n1", "Anos de pesquisa.", 0.3),
  ("n2", "Uma nova arquitetura de inteligência artificial.", 0.3),
  ("n3", "Diferentes sistemas, trabalhando em conjunto.", 0.3),
  ("n4", "Tudo reunido em uma única interface.", 0.6),
  ("n5", "Apresentamos:", 0.7),
  ("n6", "Oráculo.", 1.1),
  ("n7", "Uma experiência digital, criada para explorar os limites da previsão em ambientes simulados.", 0.5),
  ("n8", "Você não precisa entender programação.", 0.25),
  ("n9", "Não precisa conhecer matemática avançada.", 0.3),
  ("n10", "Toda a complexidade acontece por trás da interface.", 0.9),
 ]),
 ("a5", "A experiência", [
  ("e1", "O funcionamento é simples.", 0.4),
  ("e2", "Um: escolha uma modalidade.", 0.45),
  ("e3", "Dois: configure a sua simulação.", 0.45),
  ("e4", "Três: inicie o Protocolo Laplás.", 3.6),
  ("e5", "A esfera se abre. E surge a combinação simulada.", 2.4),
  ("e6", "Cada combinação fica registrada no seu histórico.", 0.3),
  ("e7", "Ali, você acompanha os resultados dos experimentos, e explora as suas probabilidades.", 0.5),
  ("e8", "Simulações, histórico, análise estatística e controle de orçamento. Tudo em um só lugar.", 1.2),
  ("e9", "Uma tecnologia complexa, apresentada de maneira surpreendentemente simples.", 0.9),
 ]),
 ("a6", "A pergunta", [
  ("q1", "E a pergunta que todo mundo faz:", 0.3),
  ("q2", "o Oráculo prevê sorteios reais?", 0.6),
  ("q3", "Não.", 0.6),
  ("q4", "Nenhuma tecnologia prevê. Um sorteio é aleatório, e continua sendo.", 0.45),
  ("q5", "O Oráculo é uma experiência: simulações, histórico e estatística, dentro de uma história de ficção.", 0.45),
  ("q6", "Por isso, a própria tela avisa: combinação simulada, sem vantagem preditiva comprovada.", 0.9),
 ]),
 ("a7", "A democratização", [
  ("m1", "Durante décadas, tecnologias de ponta estiveram restritas a grandes instituições.", 0.35),
  ("m2", "Mas a inteligência artificial começou a mudar isso.", 0.45),
  ("m3", "O Oráculo nasceu dessa mesma visão: tornar uma experiência tecnológica complexa acessível a pessoas comuns.", 0.5),
  ("m4", "No universo Laplás, o acesso à plataforma foi estabelecido em um único valor.", 0.5),
  ("m5", "Noventa e sete reais.", 1.3),
 ]),
 ("a8", "A escolha", [
  ("c1", "Agora, você tem duas escolhas.", 0.5),
  ("c2", "A pílula azul encerra a sua experiência.", 0.5),
  ("c3", "A pílula vermelha abre as portas do universo Laplás.", 0.6),
  ("c4", "A decisão é sua.", 0.5),
  ("c5", "Para entrar, toque em Explorar.", 1.4),
  ("c6", "Oráculo.", 0.5),
  ("c7", "Além dos limites do acaso.", 2.6),
 ]),
]
