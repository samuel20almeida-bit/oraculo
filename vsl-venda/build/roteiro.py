# -*- coding: utf-8 -*-
"""Roteiro falado da VSL de venda do ORÁCULO (voz feminina).

Base: vsl/VSL-UNIFICADA.md. Cada linha: (id, texto da narração, pausa depois em segundos).
Os números estão por extenso e "Laplace" está escrito como se fala ("Laplás"), para a voz sintética.
Os trechos com [DADO REAL] da VSL unificada ficaram de fora ou em versão neutra: a história do acerto
e os detalhes do método comprado entram quando houver os dados verdadeiros.
"""

ATOS = [
 ("a1", "Gancho", [
  ("g1", "E se, numa noite dessas, os seus seis números saíssem?", 0.6),
  ("g2", "Você confere uma vez. Confere de novo. E liga pra alguém.", 0.5),
  ("g3", "Quem joga conhece essa cena de cor, porque já imaginou ela mil vezes.", 0.5),
  ("g4", "Agora imagina essa mesma noite, só que com dez vezes mais chances de ela acontecer.", 0.9),
 ]),
 ("a2", "Agenda", [
  ("p1", "Nos próximos minutos, eu vou te mostrar duas coisas.", 0.3),
  ("p2", "A regra de mil oitocentos e catorze que mudou o meu jeito de jogar.", 0.35),
  ("p3", "E o erro que faz quase todo bolão jogar chance fora.", 0.8),
 ]),
 ("a3", "Identificação", [
  ("i1", "Mas antes, deixa eu te contar quem eu sou.", 0.3),
  ("i2", "Eu não sou matemática. Não sou milionária. Eu jogo há anos.", 0.4),
  ("i3", "Data de aniversário, número da casa, surpresinha. Uma aposta por vez, uma chance por vez.", 0.5),
  ("i4", "E já paguei por método. Prometiam uma inteligência artificial que acertava os números.", 0.3),
  ("i5", "Quando eu entrei, não tinha sistema nenhum.", 0.5),
  ("i6", "Só um desses aplicativos juntou mais de trezentos relatos de golpe.", 0.9),
 ]),
 ("a4", "Inimigo", [
  ("n1", "E dá pra entender por que tanta gente cai. Olha o que a inteligência artificial já fez.", 0.4),
  ("n2", "Em dois mil e dezesseis, uma IA derrotou um dos maiores jogadores de Go do mundo.", 0.35),
  ("n3", "Em dois mil e vinte e dois, outra encontrou jeitos mais rápidos de fazer cálculos estudados havia décadas.", 0.35),
  ("n4", "Em dois mil e vinte e três, uma IA passou a prever o tempo de dez dias, em menos de um minuto.", 0.35),
  ("n5", "E em dois mil e vinte e quatro, pesquisadores ganharam o Nobel de Química, com uma IA que resolveu um problema de cinquenta anos.", 0.6),
  ("n6", "Depois disso, quando alguém diz que a IA dele acerta a loteria, parece possível.", 0.4),
  ("n7", "E é exatamente disso que vivem os vendedores de número da sorte.", 0.3),
  ("n8", "Eles pegam a fama da IA, colam num app de loteria, e te vendem uma previsão que não existe.", 0.5),
  ("n9", "E quando você não ganha, a culpa é sua. Você não seguiu o método direito. Você não teve paciência.", 0.6),
  ("n10", "Eu ouvi isso por anos. E se você também ouviu, a culpa nunca foi sua.", 0.3),
  ("n11", "Você só estava jogando com as regras erradas.", 0.9),
 ]),
 ("a5", "A regra de 1814", [
  ("l1", "Em mil oitocentos e catorze, um matemático francês chamado Piér Simôn Laplás escreveu um dos livros mais importantes sobre o acaso.", 0.4),
  ("l2", "E deixou uma lição que nenhum vendedor de número da sorte te conta: o acaso não tem padrão pra ser descoberto, mas tem regras.", 0.4),
  ("l3", "Quem conhece as regras, joga diferente.", 0.6),
  ("l4", "A primeira regra é simples. Na Mega-Sena, um jogo tem uma chance em cinquenta milhões.", 0.3),
  ("l5", "Ninguém escolhe os números do sorteio.", 0.4),
  ("l6", "Mas você escolhe quantas chances você tem.", 1.0),
 ]),
 ("a6", "As caixas", [
  ("c1", "Imagina cem caixas. Só uma tem o prêmio.", 0.5),
  ("c2", "Sozinho, você abre uma. Uma chance em cem.", 0.5),
  ("c3", "Agora junta dez pessoas, cada uma com o mesmo dinheiro de sempre. O grupo abre dez caixas.", 0.4),
  ("c4", "Dez vezes mais possibilidades de vencer, sem ninguém gastar um real a mais.", 0.6),
  ("c5", "Na Mega-Sena não são cem caixas, são cinquenta milhões. Mas a regra é a mesma.", 0.3),
  ("c6", "Dez pessoas com trinta reais cada entram em cinquenta jogos, em vez de cinco.", 0.5),
  ("c7", "É o bolão. E é aqui que entra o erro que eu te prometi.", 0.9),
 ]),
 ("a7", "O erro do bolão", [
  ("e1", "Bolão feito na mão tem caixa repetida.", 0.3),
  ("e2", "Duas pessoas marcam a mesma data, o mesmo número da sorte, e o grupo paga por dez caixas e abre nove.", 0.6),
  ("e3", "E quase todo mundo escolhe data. Data só vai até trinta e um.", 0.3),
  ("e4", "Quando sai um resultado cheio de número baixo, o prêmio costuma ser dividido com muita gente de fora do grupo.", 0.6),
  ("e5", "Tem briga. Em Goiânia, um aposentado de setenta e oito anos pagou a cota, ficou de fora da divisão, e levou dois anos na Justiça pra receber a parte dele.", 0.6),
  ("e6", "E tem prêmio que se perde. Num bolão da Mega da Virada, um apostador deixou passar o prazo de noventa dias, e perdeu cerca de um milhão e quatrocentos mil reais.", 0.9),
 ]),
 ("a8", "Protocolo Laplace", [
  ("m1", "Foi pra resolver isso que nasceu o Protocolo Laplás. Três passos, usando as regras que Laplás deixou.", 0.5),
  ("m2", "Analisar: todos os concursos desde mil novecentos e noventa e seis, com as contas feitas.", 0.4),
  ("m3", "Simular: você diz quantas pessoas e quanto cada uma põe, e o app calcula os jogos.", 0.3),
  ("m4", "Nenhuma caixa aberta duas vezes. Cada real do grupo vira uma chance diferente.", 0.3),
  ("m5", "E ele foge das datas que todo mundo joga, pra que, se o prêmio vier, ele fique com o grupo.", 0.5),
  ("m6", "Registrar: quem entrou, quanto pagou, quantas cotas tem, e quais jogos foram feitos. Você manda o link no grupo, e todo mundo vê a mesma tela.", 0.4),
  ("m7", "E no dia do sorteio, o app confere tudo, e te lembra do prazo pra buscar o prêmio.", 0.9),
 ]),
 ("a9", "A pegadinha", [
  ("q1", "Se você já caiu em golpe, deve estar pensando: onde está a pegadinha?", 0.5),
  ("q2", "Os vendedores de número da sorte vendem uma previsão. O Oráculo não vende cota, não recebe dinheiro de aposta, e não diz que sabe os números.", 0.4),
  ("q3", "A aposta é feita na lotérica, do jeito de sempre. Ele só faz cada real do seu grupo virar uma chance a mais.", 0.9),
 ]),
 ("a10", "A noite", [
  ("o1", "Agora volta comigo praquela noite do começo. Só que dessa vez você não está sozinho, e não está com um jogo só.", 0.5),
  ("o2", "O grupo todo com o app aberto. Cinquenta jogos na tela, nenhum repetido.", 0.3),
  ("o3", "O globo gira, e cada número que sai acende em mais de um jogo.", 0.5),
  ("o4", "Alguém grita no grupo. A casa quitada. O telefonema pra sua mãe. Cada um com a sua parte, tudo anotado.", 0.6),
  ("o5", "Quanto mais jogos na mesa, mais vezes essa noite pode ser a sua.", 1.0),
 ]),
 ("a11", "Oferta", [
  ("f1", "Você leva o Laboratório com todos os concursos, o gerador de bolão sem jogo repetido, o registro de cotas e pagamentos, os lembretes de sorteio e de resgate, e o seu histórico.", 0.6),
  ("f2", "Aquelas inteligências artificiais do começo do vídeo custaram milhões pra ser feitas.", 0.3),
  ("f3", "Pra colocar mais chances do seu lado, você não precisa de nada disso.", 0.4),
  ("f4", "Não custa milhões.", 0.3),
  ("f5", "Não custa milhares.", 0.3),
  ("f6", "Nem centenas.", 0.7),
  ("f7", "Vinte e nove e noventa. Uma vez. Sem assinatura.", 0.3),
  ("f8", "Dividido no bolão, sai mais barato que uma aposta.", 0.5),
  ("f9", "O acesso chega na hora. E você tem sete dias pra testar. Se não fizer sentido, eu devolvo tudo.", 0.9),
 ]),
 ("a12", "Mega da Virada", [
  ("v1", "E tem um motivo pra montar o seu bolão agora, e não depois.", 0.3),
  ("v2", "A Mega da Virada é no dia trinta e um de dezembro. É o maior prêmio do ano, e é a época em que todo mundo monta bolão: no trabalho, na família, entre amigos.", 0.5),
  ("v3", "Juntar o grupo, recolher as cotas e registrar tudo leva dias.", 0.3),
  ("v4", "Quem deixa pra última semana monta bolão na pressa, do jeito do caderninho, com jogo repetido e sem saber quem pagou.", 0.9),
 ]),
 ("a13", "Fechamento", [
  ("z1", "Então você tem duas escolhas.", 0.4),
  ("z2", "Continuar pagando quem promete adivinhar, jogando com uma chance por vez.", 0.4),
  ("z3", "Ou entrar na Mega da Virada com dez vezes mais.", 0.7),
  ("z4", "Cada sorteio que você joga sozinho é um sorteio com uma chance só.", 0.3),
  ("z5", "O botão está aqui embaixo. Monta o seu bolão hoje, e chega na Mega da Virada com mais caixas abertas.", 0.8),
  ("z6", "Oráculo.", 0.4),
  ("z7", "Mais jogos. Mais chances. Nenhum repetido.", 2.6),
 ]),
]
