# -*- coding: utf-8 -*-
"""Monta o projeto HyperFrames (index.html + compositions/*.html) a partir do
timing.json que o tts.py gerou. Rode:  python3 build/tts.py && python3 build/build.py
"""
import json, os, re, random, html as H

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = json.load(open(os.path.join(ROOT, "build", "timing.json")))
ACTS = {a["id"]: a for a in T["acts"]}
TOTAL = T["total"]
J = lambda v: json.dumps(v, ensure_ascii=False)

CSS = """
@font-face{font-family:"DejaVu Sans Mono";src:url('assets/fonts/DejaVuSansMono.ttf') format('truetype');font-weight:400}
#root{position:absolute;inset:0;background:#050505;color:#F4F2EA;font-family:"Open Sans",sans-serif;font-weight:300;overflow:hidden}
.blk,.w,.fill{position:absolute;inset:0}
.ctr{position:absolute;left:192px;right:192px;top:120px;bottom:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:40px}
.t-xl{font-size:104px;line-height:1.12;letter-spacing:-0.02em;max-width:1500px}
.t-lg{font-size:74px;line-height:1.2;letter-spacing:-0.015em;max-width:1440px}
.t-md{font-size:52px;line-height:1.28;max-width:1320px}
.t-sm{font-size:36px;line-height:1.3;color:#A1A1A1}
.it{font-style:italic}
.t-cap{font-size:42px;line-height:1.3;max-width:1400px}
.wd{display:inline-block;opacity:0}
.g{color:#D9BC75}
.o0{opacity:0}
.k{white-space:nowrap;font-family:"DejaVu Sans Mono",monospace;font-weight:400;font-size:28px;letter-spacing:.28em;text-transform:uppercase;color:#D9BC75}
.mono{font-family:"DejaVu Sans Mono",monospace;font-weight:400}
.rule{width:120px;height:1px;background:#D9BC75}
.chip{display:inline-block;white-space:nowrap;border:1px solid #8D6A29;border-radius:999px;padding:14px 30px;font-family:"DejaVu Sans Mono",monospace;font-weight:400;font-size:28px;letter-spacing:.1em;color:#F4F2EA;background:#141414}
.bg{position:absolute;left:0;top:0;width:1920px;height:1080px;object-fit:cover}
.glow{position:absolute;left:460px;top:140px;width:1000px;height:800px;background:radial-gradient(closest-side,rgba(217,188,117,.20),rgba(217,188,117,0) 70%)}
.fact{position:absolute;left:192px;top:150px;width:800px;bottom:150px;display:flex;flex-direction:column;justify-content:center;gap:26px}
.year{font-size:200px;line-height:1;color:#D9BC75;letter-spacing:-0.03em}
.ftitle{font-size:50px;line-height:1.24}
.fsub{font-size:34px;line-height:1.3;color:#A1A1A1}
.src{font-family:"DejaVu Sans Mono",monospace;font-weight:400;font-size:28px;letter-spacing:.08em;color:#A1A1A1;text-transform:uppercase}
.viz{position:absolute;left:1068px;top:210px;width:660px;height:660px}
.amount{font-size:150px;line-height:1.05;letter-spacing:-0.03em}
.row{display:flex;gap:20px;flex-wrap:wrap}
.tela{-webkit-mask-image:linear-gradient(180deg,#000 86%,transparent 99%);mask-image:linear-gradient(180deg,#000 86%,transparent 99%)}
"""

class Scene:
    def __init__(s, aid):
        s.id = aid; a = ACTS[aid]; s.D = a["dur"]; s.L = {l["id"]: l for l in a["lines"]}
        s.html = []; s.js = []; s.n = 0
    def S(s, k): return s.L[k]["s"]
    def E(s, k): return s.L[k]["e"]
    def uid(s, p="e"):
        s.n += 1; return f"{s.id}-{p}{s.n}"
    def clip(s, name, t0, t1, inner, track=1, fade_in=0.4, fade_out=0.3):
        cid = f"{s.id}-{name}"; t0 = max(0, t0); t1 = min(t1, s.D)
        s.html.append(f'<div id="{cid}" class="clip blk" data-start="{t0:.2f}" data-duration="{t1-t0:.2f}" data-track-index="{track}"><div class="w" id="{cid}-w">{inner}</div></div>')
        if fade_in: s.js.append(f'tl.fromTo("#{cid}-w",{{opacity:0}},{{opacity:1,duration:{fade_in},ease:"power2.out"}},{t0:.2f});')
        if fade_out: s.js.append(f'tl.to("#{cid}-w",{{opacity:0,duration:{fade_out},ease:"power2.in"}},{t1-fade_out-0.04:.2f});')
    def words(s, text, t0, t1, cls="t-lg", span=0.85, tag="p"):
        toks = []; gold = False
        for part in re.split(r"(\*)", text):
            if part == "*": gold = not gold; continue
            toks += [(w, gold) for w in part.split()]
        total = sum(len(w) for w, _ in toks) or 1; acc = 0; out = []
        for w, g in toks:
            i = s.uid("w"); out.append(f'<span id="{i}" class="wd{" g" if g else ""}">{H.escape(w)}</span>')
            t = t0 + (t1 - t0) * span * acc / total; acc += len(w)
            s.js.append(f'tl.fromTo("#{i}",{{opacity:0,y:16}},{{opacity:1,y:0,duration:0.36,ease:"power3.out"}},{t:.2f});')
        return f'<{tag} class="{cls}">' + " ".join(out) + f"</{tag}>"
    def line(s, key, text, cls="t-lg", **kw):
        return s.words(text, s.S(key), s.E(key), cls, **kw)
    def show(s, inner, t, cls="", y=18, dur=0.5, tag="div", style=""):
        i = s.uid()
        s.js.append(f'tl.fromTo("#{i}",{{opacity:0,y:{y}}},{{opacity:1,y:0,duration:{dur},ease:"power3.out"}},{t:.2f});')
        return f'<{tag} id="{i}" class="o0 {cls}" style="{style}">{inner}</{tag}>'
    def fx(s, sel, t, frm, to, dur=0.5, ease="power2.out"):
        to = dict(to, duration=dur, ease=ease)
        s.js.append(f'tl.fromTo({J(sel)},{J(frm)},{J(to)},{t:.2f});')
    def to(s, sel, t, to, dur=0.5, ease="power2.out"):
        to = dict(to, duration=dur, ease=ease)
        s.js.append(f'tl.to({J(sel)},{J(to)},{t:.2f});')
    def text_clip(s, name, keys, texts, cls="t-lg", kicker=None, end=None, extra="", start=None):
        t0 = s.S(keys[0]) - 0.12 if start is None else start; t1 = end if end is not None else s.E(keys[-1]) + 0.3
        inner = "".join(s.line(k, tx, c) for k, tx, c in zip(keys, texts, cls if isinstance(cls, list) else [cls] * len(keys)))
        kk = s.show(kicker, t0 + 0.05, "k") if kicker else ""
        s.clip(name, t0, t1, f'<div class="ctr">{kk}{inner}{extra}</div>')
    def write(s):
        doc = f"""<template>
  <style>{CSS}</style>
  <div id="root" data-composition-id="{s.id}" data-width="1920" data-height="1080">
{chr(10).join("    " + h for h in s.html)}
  </div>
  <script>
    (function(){{
    const tl = gsap.timeline({{ paused: true }});
{chr(10).join("    " + j for j in s.js)}
    tl.set({{}}, {{}}, {s.D});
    window.__timelines["{s.id}"] = tl;
    }})();
  </script>
</template>
"""
        open(os.path.join(ROOT, "compositions", f"{s.id}.html"), "w").write(doc)

def nxt(s, key):
    """início da linha seguinte (ou fim do ato)"""
    ks = list(s.L); i = ks.index(key)
    return s.S(ks[i + 1]) if i + 1 < len(ks) else s.D

# ---------------------------------------------------------------- a0: gancho
def a0():
    s = Scene("a0")
    i = s.uid()
    s.clip("clock", 0, s.S("h1") - 0.1, f'<div class="ctr"><div id="{i}" class="mono" style="font-size:120px;letter-spacing:.08em;color:#F4F2EA">22<span id="{i}c">:</span>04</div></div>', fade_in=0)
    s.fx(f"#{i}c", 0.55, {"opacity": 1}, {"opacity": 0.15}, 0.3); s.to(f"#{i}c", 0.95, {"opacity": 1}, 0.2)
    s.text_clip("q", ["h1"], ["Até onde uma máquina consegue compreender o *acaso?*"], "t-xl", end=s.S("h4") - 0.15)
    t0, t1 = s.S("h4"), s.E("h4"); d = t1 - t0
    names = ["Os fatos", "A descoberta", "A experiência", "A escolha"]; cues = [0.28, 0.47, 0.63, 0.86]
    chips = []
    for n, (nm, c) in enumerate(zip(names, cues)):
        chips.append(s.show(f'<span class="mono" style="color:#D9BC75;font-size:28px;letter-spacing:.2em">0{n+1}</span><div style="font-size:50px;margin-top:14px">{nm}</div>', t0 + d * c - 0.1, style="width:350px;flex:none;text-align:left;border-top:1px solid #8D6A29;padding-top:22px"))
    s.clip("map", t0 - 0.12, s.D, f'<div class="ctr">{s.show("Em quatro minutos", t0, "k")}<div style="display:flex;gap:36px;margin-top:30px;justify-content:center;width:1536px">{"".join(chips)}</div></div>')
    s.write()

# ---------------------------------------------------------------- a1: o impossível
def viz_go(s, t):
    rnd = random.Random(7); n = 9; c = 66; o = 66; out = ['<svg viewBox="0 0 660 660" width="660" height="660">']
    for k in range(n):
        out.append(f'<line x1="{o}" y1="{o+k*c}" x2="{o+(n-1)*c}" y2="{o+k*c}" stroke="#282828" stroke-width="2"/><line x1="{o+k*c}" y1="{o}" x2="{o+k*c}" y2="{o+(n-1)*c}" stroke="#282828" stroke-width="2"/>')
    cells = rnd.sample([(x, y) for x in range(n) for y in range(n)], 26)
    for k, (x, y) in enumerate(cells):
        i = s.uid("g"); last = k == len(cells) - 1
        fill = "#D9BC75" if last else ("#F4F2EA" if k % 2 else "#141414")
        out.append(f'<circle id="{i}" cx="{o+x*c}" cy="{o+y*c}" r="25" fill="{fill}" stroke="#A1A1A1" stroke-width="1.5" opacity="0"/>')
        s.fx(f"#{i}", t + 0.3 + k * 0.17, {"opacity": 0, "scale": 0.4, "transformOrigin": "50% 50%"}, {"opacity": 1, "scale": 1}, 0.25, "back.out(2)")
    return "".join(out) + "</svg>"

def viz_matrix(s, t):
    out = ['<svg viewBox="0 0 660 660" width="660" height="660">']; c = 62
    def grid(x0, y0, gold=False):
        ids = []
        for r in range(4):
            for q in range(4):
                i = s.uid("m"); ids.append(i)
                out.append(f'<rect id="{i}" x="{x0+q*c}" y="{y0+r*c}" width="{c-12}" height="{c-12}" rx="8" fill="{"#D9BC75" if gold else "#141414"}" stroke="{"#D9BC75" if gold else "#8D6A29"}" stroke-width="1.5" opacity="0"/>')
        return ids
    a = grid(30, 40); b = grid(380, 40); r = grid(205, 380, True)
    out.append('<text x="330" y="175" text-anchor="middle" fill="#A1A1A1" font-size="54" font-family="Open Sans" font-weight="300">×</text>')
    for k, i in enumerate(a + b): s.fx(f"#{i}", t + 0.3 + k * 0.04, {"opacity": 0}, {"opacity": 1}, 0.3)
    for k, i in enumerate(r): s.fx(f"#{i}", t + 2.4 + k * 0.16, {"opacity": 0, "scale": 0.5, "transformOrigin": "50% 50%"}, {"opacity": 0.9, "scale": 1}, 0.3, "back.out(2)")
    return "".join(out) + "</svg>"

def viz_weather(s, t):
    import math
    out = ['<svg viewBox="0 0 660 660" width="660" height="660" fill="none">']
    for k in range(7):
        r = 60 + k * 38; pts = []
        for a in range(0, 361, 6):
            th = math.radians(a); rr = r + 14 * math.sin(3 * th + k * 0.9) + 9 * math.sin(5 * th - k)
            pts.append(f"{330+rr*math.cos(th):.1f},{290+rr*math.sin(th)*0.82:.1f}")
        i = s.uid("i")
        out.append(f'<polyline id="{i}" points="{" ".join(pts)}" stroke="{"#D9BC75" if k == 2 else "#8D6A29"}" stroke-width="{2.5 if k == 2 else 1.5}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>')
        s.fx(f"#{i}", t + 0.3 + k * 0.18, {"strokeDashoffset": 1}, {"strokeDashoffset": 0}, 1.4, "power2.inOut")
    for d in range(10):
        i = s.uid("d")
        out.append(f'<rect id="{i}" x="{66+d*54}" y="596" width="42" height="10" rx="5" fill="#D9BC75" opacity="0"/>')
        s.fx(f"#{i}", t + 3.2 + d * 0.09, {"opacity": 0}, {"opacity": 1}, 0.12)
    out.append('<text x="66" y="648" fill="#A1A1A1" font-size="28" font-family="DejaVu Sans Mono" letter-spacing="2">10 DIAS · MENOS DE 1 MINUTO</text>')
    return "".join(out) + "</svg>"

def viz_protein(s, t):
    import math
    out = ['<svg viewBox="0 0 660 660" width="660" height="660" fill="none">']; pts = []
    for k in range(46):
        u = k / 45; th = u * math.pi * 7
        pts.append((330 + (60 + 190 * math.sin(u * math.pi)) * math.cos(th), 60 + u * 540 + 46 * math.sin(th)))
    i = s.uid("p")
    out.append(f'<polyline id="{i}" points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" stroke="#8D6A29" stroke-width="2" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>')
    s.fx(f"#{i}", t + 0.3, {"strokeDashoffset": 1}, {"strokeDashoffset": 0}, 3.2, "power1.inOut")
    for k, (x, y) in enumerate(pts):
        j = s.uid("p")
        out.append(f'<circle id="{j}" cx="{x:.1f}" cy="{y:.1f}" r="{9 if k % 5 else 14}" fill="{"#141414" if k % 5 else "#D9BC75"}" stroke="#D9BC75" stroke-width="1.5" opacity="0"/>')
        s.fx(f"#{j}", t + 0.4 + k * 0.07, {"opacity": 0, "scale": 0.3, "transformOrigin": "50% 50%"}, {"opacity": 1, "scale": 1}, 0.25, "back.out(2)")
    return "".join(out) + "</svg>"

def fact(s, name, keys, year, kicker, title, sub, src, viz):
    t0 = s.S(keys[0]) - 0.12; t1 = nxt(s, keys[-1]) - 0.15
    yi = s.uid("y")
    s.fx(f"#{yi}", t0 + 0.05, {"opacity": 0, "x": -30}, {"opacity": 1, "x": 0}, 0.6, "power3.out")
    left = s.show(kicker, t0 + 0.1, "k") + f'<div id="{yi}" class="year o0">{year}</div>' + s.words(title, s.S(keys[0]) + 1.2, s.E(keys[0]), "ftitle")
    if sub: left += s.words(sub, s.S(keys[1]), s.E(keys[1]), "fsub")
    left += s.show(src, s.E(keys[0]) - 0.6, "src")
    s.clip(name, t0, t1, f'<div class="fact">{left}</div><div class="viz">{viz(s, t0)}</div>')

def a1():
    s = Scene("a1")
    s.text_clip("i1", ["i1"], ["Durante muito tempo, disseram que existiam coisas que uma máquina *jamais* seria capaz de fazer."], end=s.S("i2") - 0.15)
    fact(s, "f16", ["i2", "i3"], "2016", "Jogo de Go", "Uma inteligência artificial derrota um dos maiores jogadores do mundo.", "Um feito que muitos consideravam distante daquela época.", "Registro · AlphaGo × Lee Sedol", viz_go)
    fact(s, "f22", ["i4"], "2022", "Matemática", "Soluções mais eficientes para cálculos estudados havia décadas.", None, "Registro · AlphaTensor, multiplicação de matrizes", viz_matrix)
    fact(s, "f23", ["i5"], "2023", "Meteorologia", "Previsões do tempo de dez dias em menos de um minuto.", None, "Registro · GraphCast", viz_weather)
    fact(s, "f24", ["i6"], "2024", "Nobel de Química", "Avanços com inteligência artificial em um desafio de cerca de cinquenta anos.", None, "Registro · estrutura de proteínas, AlphaFold", viz_protein)
    s.text_clip("i7", ["i7"], ["A inteligência artificial mudou a nossa compreensão do que é *possível.*"], end=s.S("i8") - 0.15)
    s.text_clip("i9", ["i8", "i9"], ["Mas uma pergunta continua fascinando a humanidade.", "Até onde conseguimos compreender o *acaso?*"], ["t-sm", "t-xl"], end=s.D)
    s.write()

# ---------------------------------------------------------------- a2: o poder do acaso
def dots(s, t, seed):
    rnd = random.Random(seed); out = ['<svg viewBox="0 0 660 660" width="660" height="660">']; n = 13; pick = rnd.randrange(n * n)
    order = list(range(n * n)); rnd.shuffle(order)
    for k in range(n * n):
        x, y = k % n, k // n; i = s.uid("o"); g = k == pick
        out.append(f'<circle id="{i}" cx="{30+x*50}" cy="{30+y*50}" r="{11 if g else 5}" fill="{"#D9BC75" if g else "#3a3a3a"}" opacity="0"/>')
        if g:
            s.fx(f"#{i}", t + 2.6, {"opacity": 0, "scale": 0.2, "transformOrigin": "50% 50%"}, {"opacity": 1, "scale": 1}, 0.5, "back.out(3)")
            s.to(f"#{i}", t + 3.4, {"scale": 1.5, "repeat": 5, "yoyo": True}, 0.7, "sine.inOut")
        else:
            s.fx(f"#{i}", t + 0.2 + order[k] * 0.011, {"opacity": 0}, {"opacity": 1}, 0.3)
    return "".join(out) + "</svg>"

def case(s, name, keys, kicker, pre, cur, val, dec, unit, count_key, chips, seed):
    t0 = s.S(keys[0]) - 0.12; t1 = nxt(s, keys[-1]) - 0.15
    ni = s.uid("n"); tc = s.S(count_key) + (s.E(count_key) - s.S(count_key)) * 0.45
    s.js.append(f'(function(){{const o={{v:0}},el=document.getElementById("{ni}");tl.fromTo(o,{{v:0}},{{v:{val},duration:1.5,ease:"power2.out",onUpdate:()=>{{el.textContent=o.v.toFixed({dec}).replace(".",",")}}}},{tc:.2f});}})();')
    amount = s.show(f'<span style="font-size:60px;color:#A1A1A1">{cur} </span><span id="{ni}">0</span><span style="font-size:60px"> {unit}</span>', tc - 0.2, "amount")
    left = s.show(kicker, s.S(keys[0]), "k") + s.show(pre, tc - 0.3, "fsub") + amount
    left += '<div class="row" style="margin-top:18px">' + "".join(s.show(c, t, "chip", y=10) for c, t in chips) + "</div>"
    s.clip(name, t0, t1, f'<div class="fact" style="width:860px">{left}</div><div class="viz">{dots(s, t0, seed)}</div>')

def a2():
    s = Scene("a2"); S, E = s.S, s.E
    case(s, "c1", ["p1", "p2", "p3"], "Outubro de 2018 · Carolina do Sul, EUA", "Prêmio de loteria anunciado · aprox.", "US$", 1.5, 1, "bilhão", "p2",
         [("Identidade anônima", S("p3") + 0.3), ("Bilhete gerado aleatoriamente", S("p3") + (E("p3") - S("p3")) * 0.5)], 11)
    case(s, "c2", ["p4", "p5"], "2023 · Maine, EUA", "Prêmio de loteria · aprox.", "US$", 1.35, 2, "bilhão", "p4",
         [("Identidade preservada", S("p5") + 0.4)], 23)
    case(s, "c3", ["p6", "p7"], "Mega da Virada 2024 · Brasil", "Prêmio dividido · mais de", "R$", 635, 0, "milhões", "p6",
         [("8 apostas", S("p6") + (E("p6") - S("p6")) * 0.55), ("2 registradas em Curitiba", S("p7") + 0.5)], 37)
    s.text_clip("real", ["p8", "p9", "p10"], ["Acontecimentos reais.", "Pessoas reais.", "Resultados determinados pelo *acaso.*"], end=S("p11") - 0.15)
    s.text_clip("p11", ["p11"], ["E nenhum desses casos demonstra a existência de uma *tecnologia de previsão.*"], end=S("p12") - 0.15)
    s.text_clip("p12", ["p12"], ["Mas essa imprevisibilidade inspirou a pergunta central da nossa história."], "t-md", end=S("p13") - 0.3)
    t = S("p13") - 0.25; r = s.uid("r")
    s.fx(f"#{r}", t + 0.2, {"scaleX": 0}, {"scaleX": 1}, 0.9, "power3.inOut")
    inner = f'<div class="ctr">{s.show("Projeto", t + 0.1, "k", style="font-size:40px;letter-spacing:.6em;padding-left:.6em")}<div id="{r}" class="rule" style="width:520px"></div>{s.show("Laplace", t + 0.4, "", style="font-size:120px;letter-spacing:.4em;text-transform:uppercase;padding-left:.4em")}</div>'
    s.clip("fic", t, s.D, f'<div class="glow"></div>{inner}', fade_out=0.45)
    s.write()

# ---------------------------------------------------------------- a3: a descoberta
def cap(s, key, text, t_out, cls="t-md", top=132):
    i = s.uid("c")
    s.to(f"#{i}", t_out - 0.3, {"opacity": 0}, 0.25)
    return f'<div id="{i}" style="position:absolute;left:192px;right:192px;top:{top}px;display:flex;justify-content:center;text-align:center">{s.line(key, text, cls)}</div>'

def a3():
    s = Scene("a3"); S, E = s.S, s.E
    # espelho: a volante
    t0 = 0.05; t1 = S("d1") - 0.2; picks = [5, 8, 12, 23, 31, 47]; cells = ""; d2_ = E("x2") - S("x2"); dim = s.uid("vg")
    for n in range(1, 61):
        c = s.uid("v"); on = n in picks
        ring = f'<div id="{c}" class="o0" style="position:absolute;inset:4px;border-radius:50%;border:2.5px solid #D9BC75"></div>' if on else ""
        cells += f'<div style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;font-size:28px;color:{"#F4F2EA" if on else "#6a6a6a"}" class="mono">{n:02d}{ring}</div>'
        if on: s.fx(f"#{c}", S("x2") + d2_ * (0.08 + 0.13 * picks.index(n)), {"opacity": 0, "scale": 1.6}, {"opacity": 1, "scale": 1}, 0.3, "back.out(2)")
    s.fx(f"#{dim}", S("x3"), {"opacity": 1}, {"opacity": 0.25}, 0.8)
    left = (s.line("x1", "E você, como escolhe *os seus números?*", "t-lg") + s.line("x2", "A data de aniversário do filho. O número da casa. A surpresinha da lotérica.", "t-sm")
            + s.line("x3", "Depois de uns meses, você não lembra o que já jogou, *nem quanto gastou.*", "t-md") + s.line("x4", "Ninguém te deu uma ferramenta pra isso.", "t-sm"))
    s.clip("mirror", t0, t1, f'<div style="position:absolute;left:192px;top:150px;bottom:150px;width:820px;display:flex;flex-direction:column;justify-content:center;gap:30px;text-align:left">{left}</div>'
           f'<div id="{dim}" style="position:absolute;left:1120px;top:290px;width:640px;padding:28px;border:1px solid #282828;border-radius:20px;background:#141414;display:grid;grid-template-columns:repeat(10,64px);gap:0">{cells}</div>')
    t0 = S("d1") - 0.15; t1 = S("b1") - 0.2
    caps = "".join(cap(s, k, tx, nxt(s, k) if k != "d6" else t1 + 0.4) for k, tx in [
        ("d1", "Imagine *dez caixas.*"), ("d2", "Apenas uma contém o objeto que você procura."),
        ("d3", "Sem nenhuma informação, todas parecem igualmente possíveis."),
        ("d4", "Agora imagine uma informação confiável, que permite *eliminar cinco* delas."),
        ("d5", "O objeto continua no mesmo lugar."), ("d6", "O que mudou foi *aquilo que você sabe.*")])
    out_idx = [0, 3, 4, 6, 8]; boxes = []
    cut = S("d4") + (E("d4") - S("d4")) * 0.7
    for k in range(10):
        b, p1, p2, gl = s.uid("b"), s.uid("b"), s.uid("b"), s.uid("b")
        x = 400 + (k % 5) * 232; y = 440 + (k // 5) * 262
        boxes.append(f'<div id="{b}" class="o0" style="position:absolute;left:{x}px;top:{y}px;width:192px;height:192px">'
                     f'<div style="position:absolute;inset:0;border:1.5px solid #8D6A29;border-radius:16px;background:#141414"></div>'
                     f'<div id="{gl}" class="o0" style="position:absolute;inset:0;border-radius:16px;border:1.5px solid #D9BC75;background:radial-gradient(closest-side,rgba(217,188,117,.55),rgba(217,188,117,.05))"></div>'
                     f'<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:64px;color:#A1A1A1">?</div>'
                     f'<div id="{p1}" class="mono o0" style="position:absolute;left:0;right:0;top:204px;text-align:center;font-size:28px;color:#A1A1A1">10%</div>'
                     f'<div id="{p2}" class="mono o0" style="position:absolute;left:0;right:0;top:204px;text-align:center;font-size:28px;color:#D9BC75">20%</div></div>')
        s.fx(f"#{b}", S("d1") + 0.25 + k * 0.07, {"opacity": 0, "y": 24}, {"opacity": 1, "y": 0}, 0.4, "power3.out")
        s.fx(f"#{p1}", S("d3") + 0.9 + k * 0.04, {"opacity": 0}, {"opacity": 1}, 0.3)
        s.to(f"#{p1}", cut + 0.25, {"opacity": 0}, 0.3)
        if k in out_idx:
            s.to(f"#{b}", cut + out_idx.index(k) * 0.12, {"opacity": 0.13, "scale": 0.92}, 0.4, "power2.inOut")
        else:
            s.fx(f"#{p2}", cut + 0.6, {"opacity": 0}, {"opacity": 1}, 0.3)
        if k == 7:
            s.fx(f"#{gl}", S("d5") + 0.5, {"opacity": 0}, {"opacity": 1}, 0.9, "sine.inOut")
    s.clip("box", t0, t1, caps + "".join(boxes))
    # ponte honesta
    q = s.uid("q")
    s.fx(f"#{q}", S("b1"), {"opacity": 0, "scale": 0.8}, {"opacity": 1, "scale": 1}, 0.5, "power3.out")
    s.clip("bridge", S("b1") - 0.15, S("k1") - 0.2, f'<div class="ctr"><div id="{q}" class="o0" style="width:192px;height:192px;border:1.5px solid #8D6A29;border-radius:16px;background:#141414;display:flex;align-items:center;justify-content:center;font-size:64px;color:#A1A1A1">?</div>'
           f'{s.line("b1", "Num sorteio, ninguém abre caixa nenhuma antes da hora. O acaso vale igual pra todo mundo.", "t-md")}{s.line("b2", "O que dá pra mudar é *como você chega até ele.*", "t-lg")}</div>')
    # mecanismo: um nome só
    t0 = S("k1") - 0.15; nm, r = s.uid("nm"), s.uid("r"); dk = E("k2") - S("k2"); steps = ""
    s.fx(f"#{nm}", S("k1") + 0.5, {"opacity": 0, "scale": 1.2, "filter": "blur(10px)"}, {"opacity": 1, "scale": 1, "filter": "blur(0px)"}, 0.9, "power3.out")
    s.fx(f"#{r}", S("k1") + 0.3, {"scaleX": 0}, {"scaleX": 1}, 0.9, "power3.inOut")
    for n, (ttl, sub_, c) in enumerate([("Analisar", "a modalidade", 0.02), ("Simular", "as combinações", 0.3), ("Registrar", "o que jogou e gastou", 0.55)]):
        steps += s.show(f'<div class="mono g" style="font-size:28px;letter-spacing:.2em">0{n+1}</div><div style="font-size:54px;margin-top:10px">{ttl}</div><div style="font-size:30px;color:#A1A1A1;margin-top:6px">{sub_}</div>', S("k2") + dk * c, style="width:400px;text-align:left;border-top:1px solid #8D6A29;padding-top:22px")
    s.clip("mech", t0, S("l1") - 0.2, f'<div class="glow" style="top:60px"></div><div class="ctr" style="gap:30px">{s.show("Protocolo", t0 + 0.1, "k", style="font-size:40px;letter-spacing:.6em;padding-left:.6em")}<div id="{r}" class="rule" style="width:520px"></div>'
           f'<div id="{nm}" class="o0" style="font-size:120px;letter-spacing:.4em;padding-left:.4em">LAPLACE</div><div style="display:flex;gap:40px;margin-top:40px">{steps}</div></div>')
    # rosto real
    d = E("l1") - S("l1")
    s.clip("face", S("l1") - 0.15, S("d7") - 0.25, f'<div class="ctr" style="gap:26px">{s.show("A origem do nome", S("l1"), "k")}{s.words("Pierre-Simon *Laplace*", S("l1") + d * 0.1, S("l1") + d * 0.35, "t-xl")}'
           f'{s.show("Matemático francês · 1749–1827", S("l1") + d * 0.38, "t-sm")}<div class="rule" style="width:200px;margin:14px 0"></div>'
           f'{s.show("<span class=\"g\">1812</span> · Théorie analytique des probabilités", S("l1") + d * 0.55, "t-md it")}{s.show("Um dos primeiros grandes tratados sobre probabilidade", S("l1") + d * 0.7, "t-sm")}</div>')
    # esfera
    t0 = S("d7") - 0.25; t1 = S("d11") - 0.2; im = s.uid("im")
    s.fx(f"#{im}", t0, {"scale": 1.0, "transformOrigin": "50% 55%"}, {"scale": 1.08}, t1 - t0, "none")
    s.clip("orb", t0, t1, f'<div class="fill" data-layout-allow-overflow><img id="{im}" class="bg" src="assets/img/01-nucleo-laplace-capa-vsl.png" alt=""></div>'
           f'<div class="fill" style="background:linear-gradient(180deg,rgba(5,5,5,.72) 0%,rgba(5,5,5,0) 28%,rgba(5,5,5,0) 55%,rgba(5,5,5,.9) 76%,rgba(5,5,5,.96) 100%)"></div>'
           + cap(s, "d7", "Em cima desse princípio, os pesquisadores construíram uma *inteligência artificial experimental.*", t1 + 0.4, top=812))
    s.text_clip("d11", ["d11"], ["E decidiram transformá-la em algo que *qualquer pessoa* pudesse experimentar."], end=s.D)
    s.write()

# ---------------------------------------------------------------- a4: o nascimento
def a4():
    s = Scene("a4"); S, E = s.S, s.E
    t0 = 0.05; t1 = S("n5") - 0.15; im = s.uid("im")
    s.fx(f"#{im}", t0, {"scale": 1.0, "x": 330, "transformOrigin": "60% 50%"}, {"scale": 1.07, "x": 370}, t1 - t0, "none")
    lines = "".join(s.line(k, tx, "t-md") for k, tx in [("n1", "Anos de pesquisa."), ("n2", "Uma nova arquitetura de inteligência artificial."), ("n3", "Diferentes sistemas trabalhando em conjunto."), ("n4", "*Tudo reunido em uma única interface.*")])
    s.clip("lay", t0, t1, f'<div class="fill" data-layout-allow-overflow><img id="{im}" class="bg" src="assets/img/02-nucleo-laplace-em-camadas.png" alt=""></div>'
           f'<div class="fill" style="background:linear-gradient(90deg,#050505 0%,rgba(5,5,5,.9) 38%,rgba(5,5,5,0) 60%)"></div>'
           f'<div style="position:absolute;left:192px;top:150px;bottom:150px;width:640px;display:flex;flex-direction:column;justify-content:center;gap:34px">{lines}</div>')
    s.text_clip("n5", ["n5"], ["Apresentamos"], "k", end=S("n6") - 0.25)
    t0 = S("n6") - 0.2; t1 = S("n7") - 0.2; lg, gw = s.uid("lg"), s.uid("gw")
    s.fx(f"#{lg}", t0 + 0.1, {"opacity": 0, "scale": 0.86, "filter": "blur(14px)"}, {"opacity": 1, "scale": 1, "filter": "blur(0px)"}, 0.9, "power3.out")
    s.to(f"#{lg}", t0 + 1.0, {"scale": 1.05}, t1 - t0 - 1.0, "none")
    s.fx(f"#{gw}", t0, {"opacity": 0, "scale": 0.5}, {"opacity": 1, "scale": 1.25}, 1.6, "power2.out")
    s.clip("logo", t0, t1, f'<div id="{gw}" class="glow o0"></div><div class="ctr"><img id="{lg}" class="o0" src="assets/logos/oraculo-horizontal-escuro.svg" alt="ORÁCULO" style="width:1000px;height:auto"></div>', fade_in=0.1)
    s.text_clip("n7", ["n7"], ["Uma experiência digital criada para explorar os limites da previsão em *ambientes simulados.*"], end=S("n8") - 0.15)
    s.text_clip("n8", ["n8", "n9", "n10"], ["Você não precisa entender programação.", "Não precisa conhecer matemática avançada.", "*Toda a complexidade acontece por trás da interface.*"], ["t-md", "t-md", "t-md"], end=s.D)
    s.write()

# ---------------------------------------------------------------- a5: a experiência
def a5():
    s = Scene("a5"); S, E = s.S, s.E
    t0 = 0.05; t1 = E("e4") + 0.55
    rows = ""
    for n, (k, tx) in enumerate([("e2", "Escolha uma modalidade."), ("e3", "Configure sua simulação."), ("e4", "Inicie o *Protocolo Laplace.*")]):
        rows += f'<div style="display:flex;gap:30px;align-items:baseline">{s.show(f"0{n+1}", S(k), "mono g", style="font-size:32px;letter-spacing:.1em")}{s.line(k, tx, "t-md")}</div>'
    imgs = ""
    for n, (k, f) in enumerate([("e2", "tela-modalidades"), ("e3", "tela-configurar"), ("e4", "tela-sequencia")]):
        i = s.uid("ph"); imgs += f'<img id="{i}" class="o0 tela" src="assets/img/{f}.png" alt="" style="position:absolute;left:0;top:0;width:446px;height:842px">'
        s.fx(f"#{i}", S(k) - 0.05, {"opacity": 0, "y": 30}, {"opacity": 1, "y": 0}, 0.5, "power3.out")
        if n < 2: s.to(f"#{i}", S(["e3", "e4"][n]) - 0.05, {"opacity": 0}, 0.4)
    s.clip("steps", t0, t1, f'<div style="position:absolute;left:192px;top:150px;bottom:150px;width:900px;display:flex;flex-direction:column;justify-content:center;gap:40px">{s.show("Como funciona", S("e1"), "k")}{s.line("e1", "O funcionamento é simples.", "t-lg")}<div style="height:10px"></div>{rows}</div>'
           f'<div style="position:absolute;left:1240px;top:119px;width:446px;height:842px">{imgs}</div>')
    # terminal
    t0 = t1; t1 = S("e5") - 0.15; term = ""
    for n, (a, b) in enumerate([("LAPLACE", "Inicializado"), ("CHRONOS", "Simulação concluída"), ("HORIZON", "Combinação gerada")]):
        i, d = s.uid("t"), s.uid("t"); t = t0 + 0.35 + n * 0.85
        term += f'<div style="display:flex;align-items:center;gap:26px"><span id="{d}" class="o0" style="width:16px;height:16px;border-radius:50%;background:#00C981"></span><span id="{i}" class="mono" style="font-size:46px;letter-spacing:.06em;white-space:nowrap"><span class="g">{a}</span> — {b}</span></div>'
        s.fx(f"#{i}", t, {"clipPath": "inset(0% 100% 0% 0%)"}, {"clipPath": "inset(0% 0% 0% 0%)"}, 0.55, "steps(22)")
        s.fx(f"#{d}", t + 0.55, {"opacity": 0, "scale": 0.3}, {"opacity": 1, "scale": 1}, 0.2, "back.out(3)")
    s.clip("term", t0, t1, f'<div class="ctr" style="align-items:flex-start;left:480px;gap:44px">{s.show("Protocolo Laplace · ambiente simulado", t0 + 0.1, "k")}{term}</div>')
    # combinação
    t0 = t1; t1 = S("e6") - 0.15; im = s.uid("im")
    s.fx(f"#{im}", t0, {"scale": 1.0, "opacity": 0.3, "transformOrigin": "50% 50%"}, {"scale": 1.12, "opacity": 0.1}, t1 - t0, "none")
    chips = ""
    for n, v in enumerate(["04", "11", "17", "28", "33", "52"]):
        i = s.uid("n"); t = E("e5") - 0.5 + n * 0.3
        chips += f'<div id="{i}" class="o0" style="width:150px;height:176px;border-radius:20px;border:1.5px solid #8D6A29;background:#141414;display:flex;align-items:center;justify-content:center;font-size:76px;box-shadow:0 14px 30px -14px rgba(217,188,117,.7)">{v}</div>'
        s.fx(f"#{i}", t, {"opacity": 0, "y": 40, "scale": 0.8}, {"opacity": 1, "y": 0, "scale": 1}, 0.4, "back.out(1.8)")
    s.clip("combo", t0, t1, f'<div class="fill" data-layout-allow-overflow><img id="{im}" class="bg" src="assets/img/02-nucleo-laplace-em-camadas.png" alt=""></div>'
           f'<div class="ctr">{s.line("e5", "A esfera se abre. E surge a *combinação simulada.*", "t-md")}<div style="display:flex;gap:26px;margin-top:20px">{chips}</div>{s.show("Combinação registrada no seu histórico", E("e5") + 1.2, "src")}</div>')
    # histórico
    t0 = t1; t1 = S("e8") - 0.15; rows = ""
    for n, (nums, date) in enumerate([("04 11 17 28 33 52", "25 de jan. de 2025"), ("07 12 19 26 41 49", "22 de jan. de 2025"), ("03 09 18 27 34 60", "18 de jan. de 2025")]):
        cells = "".join(f'<span class="mono" style="display:inline-block;width:64px;padding:12px 0;text-align:center;border:1px solid #3a3a3a;border-radius:10px;font-size:28px">{v}</span>' for v in nums.split())
        rows += s.show(f'<span style="font-size:28px;width:310px">Combinação simulada</span><span style="display:flex;gap:12px">{cells}</span><span style="font-size:28px;color:#A1A1A1;width:300px;text-align:right">{date}</span>', S("e6") + 0.6 + n * 0.35, style="display:flex;align-items:center;justify-content:space-between;padding:24px 0;border-top:1px solid #282828")
    card = f'<div style="width:1240px;border:1px solid #8D6A29;border-radius:24px;background:#141414;padding:40px 56px 28px;text-align:left;box-shadow:0 30px 80px -40px rgba(217,188,117,.6)"><div style="font-size:34px;padding-bottom:26px">Histórico de simulações</div>{rows}<div style="text-align:right;font-size:28px;color:#A1A1A1;padding-top:14px;border-top:1px solid #282828">Dados de demonstração</div></div>'
    s.clip("hist", t0, t1, f'<div class="ctr">{s.line("e6", "Cada combinação, *um registro.*", "t-lg")}{card}{s.line("e7", "Acompanhe os experimentos e explore as probabilidades.", "t-sm")}</div>')
    # recursos
    t0 = t1; t1 = S("e9") - 0.15; d = E("e8") - S("e8"); feats = ""
    for (ic, lb), c in zip([("simulacoes", "Simulações"), ("historico", "Histórico"), ("analise-estatistica", "Análise estatística"), ("controle-orcamento", "Controle de orçamento")], [0.0, 0.17, 0.31, 0.52]):
        feats += s.show(f'<img src="assets/icons/{ic}.svg" alt="" style="width:110px;height:110px"><div style="font-size:36px;margin-top:26px">{lb}</div>', S("e8") + d * c, style="width:330px;text-align:center")
    s.clip("feat", t0, t1, f'<div class="ctr"><div style="display:flex;gap:30px">{feats}</div><div style="height:30px"></div>{s.words("Tudo em um *só lugar.*", S("e8") + d * 0.78, E("e8"), "t-lg")}</div>')
    s.text_clip("e9", ["e9"], ["Uma tecnologia complexa, apresentada de maneira *surpreendentemente simples.*"], end=s.D)
    s.write()

# ---------------------------------------------------------------- a6: a pergunta
def a6():
    s = Scene("a6"); S, E = s.S, s.E
    s.text_clip("q", ["q2"], ["O ORÁCULO garante que eu vou ganhar?"], "t-xl it", kicker="A pergunta que todo mundo faz", end=S("q3") - 0.2, start=0.05)
    i = s.uid("no")
    s.fx(f"#{i}", S("q3") - 0.05, {"opacity": 0, "scale": 1.5, "filter": "blur(20px)"}, {"opacity": 1, "scale": 1, "filter": "blur(0px)"}, 0.35, "power4.out")
    s.clip("no", S("q3") - 0.15, S("q4") - 0.15, f'<div class="ctr"><div id="{i}" class="o0" style="font-size:300px;line-height:1;letter-spacing:-0.03em">Não.</div></div>', fade_in=0.1)
    s.text_clip("q4", ["q4"], ["Ninguém pode garantir. Todo sorteio envolve *o acaso.*"], end=S("q5") - 0.15)
    s.text_clip("q5", ["q5"], ["Mas o ORÁCULO pode te ajudar a ter *opções mais interessantes.*"], end=S("r1") - 0.15)
    # as chances reais
    t0 = S("r1") - 0.12; ph = s.uid("ph")
    def stat(key, kick, num, note, gold=False):
        return s.show(f'<div class="mono" style="font-size:28px;letter-spacing:.16em;color:#A1A1A1">{kick}</div><div style="font-size:112px;line-height:1.1;letter-spacing:-0.02em;white-space:nowrap;color:{"#D9BC75" if gold else "#F4F2EA"}"><span style="font-size:52px;color:#A1A1A1">1 em </span>{num}</div><div style="font-size:30px;color:#A1A1A1">{note}</div>', S(key) + 0.2)
    s.fx(f"#{ph}", S("r3") - 0.1, {"opacity": 0, "y": 40}, {"opacity": 1, "y": 0}, 0.6, "power3.out")
    s.clip("odds", t0, S("r4") - 0.15, f'<div style="position:absolute;left:192px;top:140px;bottom:150px;width:1000px;display:flex;flex-direction:column;justify-content:center;gap:34px;text-align:left">{s.show("Mega-Sena · chance de acertar a sena", t0 + 0.1, "k")}'
           f'{stat("r1", "6 NÚMEROS", "50.063.860", "o jogo simples")}{stat("r2", "7 NÚMEROS", "7.151.980", "custa sete vezes mais", True)}{s.line("r3", "O Laboratório mostra essa conta *antes de você jogar.*", "t-sm")}</div>'
           f'<img id="{ph}" class="o0 tela" src="assets/img/tela-laboratorio.png" alt="" style="position:absolute;left:1280px;top:119px;width:446px;height:842px">')
    # o detalhe das datas
    t0 = S("r4") - 0.12; cells = ""; zone = s.uid("z"); zl = s.uid("z")
    for n in range(1, 61):
        c = s.uid("u")
        cells += f'<div style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;font-size:28px;color:#8a8a8a" class="mono">{n:02d}<div id="{c}" class="o0" style="position:absolute;inset:6px;border-radius:50%;border:2px solid #D9BC75"></div></div>'
        s.fx(f"#{c}", S("r7") + 0.3 + ((n * 37) % 60) * 0.022, {"opacity": 0, "scale": 1.4}, {"opacity": 0.9, "scale": 1}, 0.25)
    s.fx(f"#{zone}", S("r5") + 0.4, {"opacity": 0}, {"opacity": 1}, 0.6); s.to(f"#{zone}", S("r7"), {"opacity": 0.25}, 0.5)
    s.fx(f"#{zone}b", S("r5") + 0.4, {"opacity": 0}, {"opacity": 1}, 0.6); s.to(f"#{zone}b", S("r7"), {"opacity": 0.25}, 0.5)
    s.fx(f"#{zl}", S("r5") + 0.6, {"opacity": 0}, {"opacity": 1}, 0.5); s.to(f"#{zl}", S("r7"), {"opacity": 0}, 0.4)
    left = (s.line("r4", "Um detalhe que *pouca gente conhece.*", "t-lg") + s.line("r5", "Quem escolhe por data só usa números até 31.", "t-md")
            + s.line("r6", "Quando eles saem, o prêmio costuma ser dividido entre mais gente.", "t-sm") + s.line("r7", "A combinação do ORÁCULO sai de 01 a 60, *sem preferência por nenhum.*", "t-md"))
    grid = (f'<div style="position:absolute;left:1120px;top:300px;width:696px;padding:28px;border:1px solid #282828;border-radius:20px;background:#141414">'
            f'<div id="{zone}" class="o0" style="position:absolute;left:28px;top:28px;width:640px;height:192px;background:rgba(240,68,76,.16);border:1px solid rgba(240,68,76,.55);border-radius:10px"></div>'
            f'<div id="{zone}b" class="o0" style="position:absolute;left:28px;top:220px;width:64px;height:64px;background:rgba(240,68,76,.16);border:1px solid rgba(240,68,76,.55);border-radius:10px"></div>'
            f'<div style="position:relative;display:grid;grid-template-columns:repeat(10,64px)">{cells}</div></div>'
            f'<div id="{zl}" class="mono o0" style="position:absolute;left:1120px;top:248px;font-size:28px;letter-spacing:.14em;color:#F0444C">DATAS: 01 A 31</div>')
    s.clip("dates", t0, S("r8") - 0.15, f'<div style="position:absolute;left:192px;top:150px;bottom:150px;width:840px;display:flex;flex-direction:column;justify-content:center;gap:30px;text-align:left">{left}</div>{grid}')
    s.text_clip("r8", ["r8"], ["A chance de ganhar é a mesma. Com quanta gente você dividiria, *pode ser outra.*"], end=S("q7") - 0.15)
    s.text_clip("q7", ["q7"], ["Você para de escolher no improviso, e passa a jogar *com critério,* dentro do seu orçamento."], end=S("i1") - 0.2)
    # imagine
    s.text_clip("i1", ["i1"], ["Agora imagina *a noite do sorteio.*"], "t-xl", end=S("i2") - 0.15)
    t0 = S("i2") - 0.12; ph2 = s.uid("ph")
    s.fx(f"#{ph2}", t0, {"opacity": 0, "y": 40}, {"opacity": 1, "y": 0}, 0.7, "power3.out")
    s.clip("night", t0, S("i4") - 0.15, f'<div style="position:absolute;left:192px;top:150px;bottom:150px;width:900px;display:flex;flex-direction:column;justify-content:center;gap:36px;text-align:left">{s.line("i2", "Você abre o aplicativo e a sua combinação está lá. *Registrada, com a data e o concurso.*", "t-md")}'
           f'{s.line("i3", "Você sabe quanto jogou no mês. Sabe quais eram as suas chances.", "t-md")}</div>'
           f'<img id="{ph2}" class="o0 tela" src="assets/img/tela-registro.png" alt="" style="position:absolute;left:1240px;top:119px;width:446px;height:842px">')
    s.text_clip("i4", ["i4", "i5"], ["Enquanto o globo gira, você faz o que todo mundo faz: *imagina.*", "A casa quitada. O telefonema pra sua mãe, que você já ensaiou de cabeça."], ["t-lg", "t-md"], end=S("i6") - 0.15)
    s.text_clip("i6", ["i6", "i7"], ["Ninguém pode te prometer essa noite.", "O ORÁCULO te deixa *pronto pra ela:* com o jogo registrado e o orçamento sob controle."], ["t-md", "t-lg"], end=s.D)
    s.write()

# ---------------------------------------------------------------- a7: a democratização
def a7():
    s = Scene("a7"); S, E = s.S, s.E
    s.text_clip("m1", ["m1", "m2"], ["Durante décadas, tecnologias de ponta estiveram restritas a grandes instituições.", "*Mas a inteligência artificial começou a mudar isso.*"], ["t-md", "t-md"], end=S("m3") - 0.15)
    s.text_clip("m3", ["m3"], ["O ORÁCULO nasceu dessa mesma visão: tornar uma experiência tecnológica complexa *acessível a pessoas comuns.*"], end=S("o1") - 0.15)
    t0 = S("o1") - 0.12; rows = ""
    for k, ic, ttl, sub_ in [("o2", "simulacoes", "5 modalidades", "Mega-Sena · Lotofácil · Quina · Dupla Sena · Lotomania"),
                             ("o3", "analise-estatistica", "Laboratório", "Probabilidades · comparador · metodologia"),
                             ("o4", "historico", "Histórico completo", "Todas as consultas, salvas e organizadas"),
                             ("o5", "controle-orcamento", "Controle de orçamento", "Você decide quanto investir")]:
        rows += s.show(f'<img src="assets/icons/{ic}.svg" alt="" style="width:64px;height:64px;flex:none"><div style="flex:1"><div style="font-size:42px">{ttl}</div><div style="font-size:30px;color:#A1A1A1;margin-top:6px">{sub_}</div></div><div class="g" style="font-size:44px">✓</div>', S(k) + 0.1,
                       style="display:flex;align-items:center;gap:30px;padding:34px 36px;border:1px solid #282828;border-radius:16px;background:#141414;width:690px;height:180px;text-align:left")
    tag = s.show("No seu celular · acesso imediato", S("o6"), "chip", style="font-size:30px;border-color:#D9BC75;margin-top:10px")
    s.clip("stack", t0, S("m4") - 0.15, f'<div class="ctr" style="gap:28px">{s.line("o1", "O que você recebe ao *entrar.*", "t-lg")}<div style="display:grid;grid-template-columns:690px 690px;gap:24px;margin-top:20px">{rows}</div>{tag}</div>')
    s.text_clip("m4", ["m4"], ["Para grandes instituições, desenvolver sistemas de inteligência artificial custa *milhões.*"], end=S("m5") - 0.15)
    t0 = S("m5") - 0.12; pr = s.uid("pr"); anc = ""
    for k, tx in [("m6", "Milhões"), ("m7", "Milhares"), ("m8", "Centenas")]:
        w, ln = s.uid("an"), s.uid("an")
        anc += f'<div id="{w}" class="o0" style="position:relative;font-size:64px;padding:0 10px">{tx}<div id="{ln}" style="position:absolute;left:0;right:0;top:54%;height:3px;background:#F0444C"></div></div>'
        s.fx(f"#{w}", S(k), {"opacity": 0, "y": 18}, {"opacity": 1, "y": 0}, 0.3, "power3.out")
        s.fx(f"#{ln}", S(k) + 0.45, {"scaleX": 0, "transformOrigin": "0% 50%"}, {"scaleX": 1}, 0.3, "power2.out")
        s.to(f"#{w}", S(k) + 0.75, {"opacity": 0.3}, 0.3)
    s.fx(f"#{pr}", S("m9") - 0.05, {"opacity": 0, "scale": 0.8, "filter": "blur(12px)"}, {"opacity": 1, "scale": 1, "filter": "blur(0px)"}, 0.6, "power3.out")
    s.clip("price", t0, S("g1") - 0.15, f'<div class="glow" style="top:300px"></div><div class="ctr" style="gap:30px">{s.line("m5", "Para você, o acesso foi estabelecido em *um único valor.*", "t-md")}<div style="display:flex;gap:70px">{anc}</div>'
           f'<div id="{pr}" class="o0" style="font-size:230px;line-height:1;letter-spacing:-0.03em;white-space:nowrap">R$ 49<span style="font-size:120px">,90</span></div>{s.show("Acesso à experiência ORÁCULO", S("m9") + 0.6, "src")}{s.line("m10", "Menos do que um jantar para dois.", "t-md")}</div>', fade_out=0.3)
    guarantee(s)
    s.write()

# a7: garantia (chamado no fim de a7)
def guarantee(s):
    S, E = s.S, s.E; t0 = S("g1") - 0.12; ring = s.uid("rg")
    s.fx(f"#{ring}", t0 + 0.1, {"opacity": 0, "scale": 0.7, "rotation": -30}, {"opacity": 1, "scale": 1, "rotation": 0}, 0.8, "back.out(1.6)")
    seal = (f'<div id="{ring}" class="o0" style="width:300px;height:300px;border-radius:50%;border:2px solid #D9BC75;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 0 80px -20px rgba(217,188,117,.7)">'
            f'<div style="font-size:130px;line-height:1">7</div><div class="mono g" style="font-size:28px;letter-spacing:.24em">DIAS</div></div>')
    s.clip("gar", t0, s.D, f'<div class="ctr">{seal}{s.line("g1", "Sete dias para *experimentar.*", "t-lg")}{s.line("g2", "Se não fizer sentido para você, devolvemos cada centavo. Sem perguntas.", "t-md")}</div>')

# ---------------------------------------------------------------- a8: a escolha
def a8():
    s = Scene("a8"); S, E = s.S, s.E
    t0 = 0.05; t1 = S("c6") - 0.55; im, dl, dr, lr, lb, pu = [s.uid("x") for _ in range(6)]
    s.fx(f"#{im}", t0, {"scale": 1.0, "transformOrigin": "50% 50%"}, {"scale": 1.07}, t1 - t0, "none")
    s.fx(f"#{dl}", S("c2") - 0.1, {"opacity": 0}, {"opacity": 0.8}, 0.5); s.to(f"#{dl}", S("c3") - 0.1, {"opacity": 0}, 0.5)
    s.fx(f"#{dr}", S("c3") - 0.1, {"opacity": 0}, {"opacity": 0.8}, 0.5); s.to(f"#{dr}", S("c4") - 0.1, {"opacity": 0}, 0.5)
    s.fx(f"#{lb}", S("c2") + 0.3, {"opacity": 0}, {"opacity": 1}, 0.5)
    s.fx(f"#{lr}", S("c3") + 0.3, {"opacity": 0}, {"opacity": 1}, 0.5)
    s.fx(f"#{pu}", S("c5"), {"opacity": 0}, {"opacity": 0.9, "repeat": 3, "yoyo": True}, 0.45, "sine.inOut")
    s.to(f"#{dr}", S("c5"), {"opacity": 0.7}, 0.5)
    lab = 'position:absolute;top:478px;width:560px;text-align:center;font-size:56px;font-weight:400'
    caps = "".join(cap(s, k, tx, o, top=150) for k, tx, o in [("c1", "Agora, você tem *duas escolhas.*", S("c2")), ("c2", "A pílula azul encerra sua experiência.", S("c3")),
            ("c3", "A pílula vermelha abre as portas do universo Laplace.", S("c4")), ("c4", "A decisão é sua.", S("c5")), ("c5", "Para entrar, toque em *Explorar.*", t1 + 0.4)])
    s.clip("pills", t0, t1, f'<div class="fill" data-layout-allow-overflow><img id="{im}" class="bg" src="assets/img/04-capsulas-cenograficas.png" alt=""></div>'
           f'<div id="{pu}" class="o0" style="position:absolute;left:214px;top:284px;width:800px;height:500px;background:radial-gradient(closest-side,rgba(240,68,76,.45),rgba(240,68,76,0))"></div>'
           f'<div id="{dl}" class="o0" style="position:absolute;left:0;top:0;width:960px;height:1080px;background:linear-gradient(90deg,#050505 55%,rgba(5,5,5,0))"></div>'
           f'<div id="{dr}" class="o0" style="position:absolute;left:960px;top:0;width:960px;height:1080px;background:linear-gradient(270deg,#050505 55%,rgba(5,5,5,0))"></div>'
           f'<div id="{lr}" class="o0" style="{lab};left:334px">Explorar</div><div id="{lb}" class="o0" style="{lab};left:1023px">Voltar</div>' + caps, fade_out=0.45)
    t0 = S("c6") - 0.35; egg = s.D - 0.62; lg, eg, tg = s.uid("lg"), s.uid("eg"), s.uid("tg")
    s.fx(f"#{lg}", t0 + 0.1, {"opacity": 0, "scale": 0.9, "filter": "blur(12px)"}, {"opacity": 1, "scale": 1, "filter": "blur(0px)"}, 0.9, "power3.out")
    s.to(f"#{lg}", t0 + 1.0, {"scale": 1.04}, egg - t0 - 1.0, "none")
    s.js.append(f'tl.set(["#{lg}","#{tg}"],{{opacity:0}},{egg:.2f});tl.set("#{eg}",{{opacity:1}},{egg:.2f});tl.set("#{eg}",{{opacity:0}},{egg+0.14:.2f});')
    s.clip("end", t0, s.D, f'<div class="ctr"><img id="{lg}" class="o0" src="assets/logos/oraculo-essencial-ouro.svg" alt="ORÁCULO" style="width:920px;height:auto"><div id="{tg}">{s.line("c7", "Além dos limites do acaso.", "t-md")}</div></div>'
           f'<div id="{eg}" class="mono o0" style="position:absolute;left:0;right:0;top:516px;text-align:center;font-size:40px;letter-spacing:.2em;color:#00C981">HUMAN_VARIABLE: UNKNOWN</div>', fade_in=0.1, fade_out=0)
    s.write()

# ---------------------------------------------------------------- hud (rótulos + mapa)
def abs_t(aid, key=None, edge="s"):
    a = ACTS[aid]
    return a["start"] + (0 if key is None else next(l for l in a["lines"] if l["id"] == key)[edge])

def hud():
    t_in = abs_t("a0", "h1"); t_fic = abs_t("a2", "p13"); t_out = abs_t("a8", "c6") - 0.6
    ch = [("Os fatos", abs_t("a1"), abs_t("a3")), ("A descoberta", abs_t("a3"), abs_t("a5")), ("A experiência", abs_t("a5"), abs_t("a7")), ("A escolha", abs_t("a7"), t_out)]
    js = []; segs = ""
    for n, (nm, a, b) in enumerate(ch):
        segs += f'<div style="flex:1"><div style="height:2px;background:#282828;position:relative"><div id="hud-f{n}" style="position:absolute;inset:0;background:#D9BC75"></div></div><div id="hud-l{n}" class="mono" style="font-size:18px;letter-spacing:.22em;text-transform:uppercase;margin-top:12px;color:#A1A1A1">0{n+1} · {nm}</div></div>'
        js.append(f'tl.fromTo("#hud-f{n}",{{scaleX:0,transformOrigin:"0% 50%"}},{{scaleX:1,duration:{b-a:.2f},ease:"none"}},{a:.2f});')
        js.append(f'tl.fromTo("#hud-l{n}",{{color:"#A1A1A1"}},{{color:"#D9BC75",duration:0.4}},{a:.2f});')
        if n < 3: js.append(f'tl.to("#hud-l{n}",{{color:"#A1A1A1",duration:0.4}},{b:.2f});')
    lab = 'position:absolute;right:96px;top:62px;font-size:19px;letter-spacing:.32em;text-transform:uppercase'
    doc = f"""<template>
  <style>{CSS}
  #root{{background:transparent}}</style>
  <div id="root" data-composition-id="hud" data-width="1920" data-height="1080">
    <div id="hud-all" class="clip blk" data-start="{t_in:.2f}" data-duration="{t_out-t_in:.2f}" data-track-index="1" data-layout-ignore><div class="w" id="hud-w">
      <img src="assets/logos/oraculo-horizontal-escuro.svg" alt="" style="position:absolute;left:96px;top:54px;height:40px;width:auto">
      <div style="position:absolute;left:96px;right:96px;top:996px;display:flex;gap:18px">{segs}</div>
    </div></div>
    <div id="hud-mark" class="clip blk" data-start="0" data-duration="{TOTAL:.2f}" data-track-index="2" data-layout-ignore><div class="mono" style="{lab};color:#A1A1A1">Material de cena · filme “A Revolução Laplace”</div></div>
  </div>
  <script>
    (function(){{
    const tl = gsap.timeline({{ paused: true }});
    tl.fromTo("#hud-w",{{opacity:0}},{{opacity:1,duration:0.6}},{t_in:.2f});
    {chr(10).join("    " + j for j in js)}
    tl.to("#hud-w",{{opacity:0,duration:0.4}},{t_out-0.45:.2f});
    tl.set({{}}, {{}}, {TOTAL});
    window.__timelines["hud"] = tl;
    }})();
  </script>
</template>
"""
    open(os.path.join(ROOT, "compositions", "hud.html"), "w").write(doc)

# ---------------------------------------------------------------- index.html
def index():
    hosts = ""; audio = ""
    for a in T["acts"]:
        hosts += f'      <div id="{a["id"]}" data-composition-id="{a["id"]}" data-composition-src="compositions/{a["id"]}.html" data-start="{a["start"]:.2f}" data-duration="{a["dur"]:.2f}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>\n'
        audio += f'      <audio id="voz-{a["id"]}" class="clip" src="assets/voice/{a["id"]}.wav" data-start="{a["start"]:.2f}" data-duration="{a["dur"]:.2f}" data-track-index="3" data-volume="1"></audio>\n'
    doc = f"""<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>ORÁCULO — A Revolução Laplace (VSL)</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #050505; }}
      #root {{ position: relative; width: 1920px; height: 1080px; background: #050505; font-family: "Open Sans", sans-serif; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL:.2f}" data-width="1920" data-height="1080" data-fps="30">
{hosts}      <div id="hud" data-composition-id="hud" data-composition-src="compositions/hud.html" data-start="0" data-duration="{TOTAL:.2f}" data-track-index="2" data-track-kind="graphics" data-width="1920" data-height="1080"></div>
{audio}      <audio id="trilha" class="clip" src="assets/audio/trilha.wav" data-start="0" data-duration="{TOTAL:.2f}" data-track-index="4" data-volume="0.42"></audio>
      <audio id="efeitos" class="clip" src="assets/audio/efeitos.wav" data-start="0" data-duration="{TOTAL:.2f}" data-track-index="5" data-volume="0.9"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      const tl = gsap.timeline({{ paused: true }});
      tl.set({{}}, {{}}, {TOTAL:.2f});
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
"""
    open(os.path.join(ROOT, "index.html"), "w").write(doc)

os.makedirs(os.path.join(ROOT, "compositions"), exist_ok=True)
for f in (a0, a1, a2, a3, a4, a5, a6, a7, a8, hud, index): f()
print("ok", TOTAL)
