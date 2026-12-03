"""Gera o ROTEIRO.md a partir do timing.json."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = json.load(open(os.path.join(ROOT, "build", "timing.json")))
mmss = lambda t: f"{int(t//60)}:{int(t%60):02d}"
nota = {"a0": "**Novo.** Gancho nos primeiros 5 segundos + mapa do vídeo.", "a6": "**Novo.** Bloco de objeção, tirado do FAQ da página.", "a8": "Ganhou uma chamada para ação única (\"toque em Explorar\")."}
out = ["# ORÁCULO — A Revolução Laplace · roteiro da VSL (versão de cena)", "",
       f"Duração: {mmss(T['total'])} · 1920×1080 · 30 fps · narração sintética em português (Kokoro, voz `pm_alex`).", "",
       "Esta é a versão para uso dentro do filme: a narração e as cenas não dizem que é ficção. O arquivo carrega uma marca fixa no canto superior direito, \"Material de cena · filme A Revolução Laplace\", para a montagem cobrir ou recortar.", "",
       "O texto abaixo é o que a narração fala. Números e alguns nomes estão escritos como se pronunciam (\"Laplás\", \"Mêin\") para a voz sintética acertar; na tela aparecem na grafia normal.", ""]
for a in T["acts"]:
    out.append(f"## {a['title']} · {mmss(a['start'])} – {mmss(a['start'] + a['dur'])}")
    if a["id"] in nota: out += ["", nota[a["id"]]]
    out.append("")
    out += [f"- {l['text']}" for l in a["lines"]] + [""]
out += ["## O que mudou em relação ao roteiro aprovado", "",
 "Mudanças feitas com o método da skill `hormozi-vsl`:", "",
 "1. **Gancho nos primeiros 5 segundos.** A cena do \"e se\" abre o vídeo, logo depois do relógio 22:04. A pergunta \"até onde conseguimos compreender o acaso?\" fica no fim do Ato I.",
 "2. **Mapa do vídeo.** A narração diz o que vem (\"os fatos, a descoberta, a experiência e uma escolha\") e uma barra no rodapé mostra em que parte o espectador está.",
 "3. **Bloco de objeção** (ato \"A pergunta\"): \"o Oráculo garante que eu vou ganhar?\" → \"Não. Ninguém pode garantir.\" → \"mas pode te ajudar a ter opções mais interessantes\" → o que ele entrega (combinações analisadas, histórico, estatística, controle de orçamento) → jogar com critério, dentro do orçamento.",
 "4. **Uma ideia por linha**, cada uma com imagem própria na tela.",
 "5. **Mostrar, não só falar.** Os três passos aparecem com as telas do kit; os recursos aparecem com os ícones do kit.",
 "6. **Chamada para ação única.** \"Para entrar, toque em Explorar.\" antes do logotipo final.",
 "7. **Ancoragem antes do preço.** Primeiro o custo para grandes instituições (milhões), depois a escada \"não são milhões, não são milhares, nem centenas\", e só então o valor: R$ 49,90, comparado a um jantar para dois. Não há preço \"de/por\" inventado.",
 "7b. **Entrada no mecanismo único** (método Balaclava, texto revisado com o Humanizer): espelho (como a pessoa escolhe os números hoje) → problema sem culpar quem assiste (não lembra o que jogou nem quanto gastou) → as dez caixas → ponte (\"o acaso vale igual pra todo mundo; o que dá pra mudar é como você chega até ele\") → Protocolo Laplace em três etapas (analisar, simular, registrar) → a origem real do nome (Pierre-Simon Laplace, 1812). O nome \"Reconstrução Causal\" saiu: o mecanismo tem um nome só.",
 "7c. **Ângulo \"o melhor 'e se' da semana\"** (skill copy-that-sells). O gancho abre com a cena da noite do sorteio (\"E se, numa noite dessas, os seus seis números saíssem?\"); depois do bloco de objeção a cena volta (22:04, o app aberto, a combinação registrada, a casa quitada, o telefonema pra mãe) e fecha em \"pode ser que essa noite nunca chegue; ninguém pode te prometer. Mas o 'e se' é seu toda semana\"; e o preço fecha com \"pelo melhor 'e se' da sua semana\". Nenhuma fala diz que o ORÁCULO aumenta a chance de ganhar.",
 "8. **Oferta empilhada antes do preço.** \"O que você recebe ao entrar\": as cinco modalidades, o Laboratório, o histórico e o controle de orçamento, cada um com ícone, mais \"no seu celular, acesso imediato\".",
 "9. **Garantia de 7 dias depois do preço**, para tirar o risco da decisão logo antes da escolha das pílulas.",
 "10. **Cenário das cápsulas escuro**, seguindo a arte do kit, e não a sala branca do roteiro.", "",
 "## Versão de cena: o que saiu e o que ficou", "",
 "Saíram: o rótulo \"ficção\" do canto, o cartão \"Universo Laplace — Ficção\" (virou \"Projeto Laplace\"), as falas \"Esta é uma história de ficção\", \"A partir daqui, tudo é ficção\", \"neste universo\", \"descoberta fictícia\" (e depois o termo \"Reconstrução Causal\") e \"conceito ficcional\".", "",
 "Ficaram: a marca fixa de material de cena; a fala \"nenhum desses casos demonstra a existência de uma tecnologia de previsão\" (é do roteiro aprovado); o \"não garante resultados\" do bloco de objeção; e os textos das telas do app (\"Combinação simulada\", \"Dados de exemplo\"), que vêm das artes do kit. Nenhuma fala diz que o ORÁCULO aumenta as chances de ganhar.", ""]
open(os.path.join(ROOT, "ROTEIRO.md"), "w").write("\n".join(out))
