# Gerado por build/make_build.py. Edite build/cenas.py.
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

def cap(s, key, text, t_out, cls="t-md", top=132):
    i = s.uid("c")
    s.to(f"#{i}", t_out - 0.3, {"opacity": 0}, 0.25)
    return f'<div id="{i}" style="position:absolute;left:192px;right:192px;top:{top}px;display:flex;justify-content:center;text-align:center">{s.line(key, text, cls)}</div>'

def abs_t(aid, key=None, edge="s"):
    a = ACTS[aid]
    return a["start"] + (0 if key is None else next(l for l in a["lines"] if l["id"] == key)[edge])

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
    <title>ORÁCULO — VSL de venda</title>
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

# -*- coding: utf-8 -*-
# Cenas da VSL de venda. Este arquivo é concatenado depois dos helpers em build/make_build.py.
import calendar

MARK = False  # True: mostra a marca "Material de cena" (uso dentro do filme)

def news(s, name, t0, t1, outlet, date, headline, extra=""):
    card = (f'<style>.newsx .t-sm{{color:#333}}.newsx .g{{color:#8D6A29}}</style><div class="newsx" style="width:1180px;border:1px solid #282828;border-radius:20px;background:#F4F2EA;color:#111;padding:56px 64px;text-align:left;box-shadow:0 40px 90px -40px rgba(0,0,0,.9)">'
            f'<div class="mono" style="font-size:28px;letter-spacing:.14em;color:#8D6A29;text-transform:uppercase">{outlet} · {date}</div>'
            f'<div style="font-size:58px;line-height:1.2;font-weight:400;margin-top:22px">{headline}</div>{extra}</div>')
    c = s.uid("nc")
    s.fx(f"#{c}", t0 + 0.05, {"opacity": 0, "y": 40, "rotation": -1.2}, {"opacity": 1, "y": 0, "rotation": 0}, 0.6, "power3.out")
    s.clip(name, t0, t1, f'<div class="ctr"><div id="{c}" class="o0">{card}</div></div>')

def phone(inner, title):
    return (f'<div style="width:470px;height:820px;border-radius:64px;border:2px solid #8D6A29;background:#0b0b0b;padding:34px 30px;box-shadow:0 40px 90px -30px rgba(217,188,117,.45);display:flex;flex-direction:column;gap:22px;text-align:left">'
            f'<div style="display:flex;justify-content:space-between" class="mono"><span style="font-size:22px;color:#A1A1A1">10:24</span><span style="font-size:22px;color:#A1A1A1">●●●</span></div>'
            f'<div style="text-align:center"><img src="assets/logos/oraculo-simbolo-ouro.svg" alt="" style="width:46px;height:46px"><div style="font-size:30px;margin-top:6px">{title}</div></div>'
            f'<div style="height:1px;background:#282828"></div>{inner}</div>')

# ------------------------------------------------------------- a1 gancho
def a1():
    s = Scene("a1"); S, E = s.S, s.E
    i = s.uid()
    s.clip("clock", 0, S("g1") - 0.1, f'<div class="ctr"><div id="{i}" class="mono" style="font-size:120px;letter-spacing:.08em;color:#F4F2EA">22<span id="{i}c">:</span>04</div></div>', fade_in=0)
    s.fx(f"#{i}c", 0.55, {"opacity": 1}, {"opacity": 0.15}, 0.3); s.to(f"#{i}c", 0.95, {"opacity": 1}, 0.2)
    s.text_clip("q", ["g1"], ["*E se,* numa noite dessas, os seus seis números saíssem?"], "t-xl", end=S("g2") - 0.15)
    s.text_clip("f", ["g2", "g3"], ["Você confere uma vez. Confere de novo. E liga pra alguém.", "Quem joga conhece essa cena de cor, porque já imaginou ela mil vezes."], ["t-lg", "t-sm"], end=S("g4") - 0.15)
    t0 = S("g4") - 0.12; d = E("g4") - S("g4"); vols = ""
    for n in range(10):
        v = s.uid("vo")
        nums = "".join(f'<span style="display:inline-block;width:28px;height:28px;border-radius:50%;border:1.5px solid {"#D9BC75" if (k*7+n*3)%5==0 else "#3a3a3a"};margin:3px"></span>' for k in range(12))
        vols += f'<div id="{v}" class="o0" style="width:200px;height:150px;border:1px solid #8D6A29;border-radius:12px;background:#141414;padding:14px">{nums}</div>'
        s.fx(f"#{v}", S("g4") + (0 if n == 0 else d * 0.45 + n * 0.08), {"opacity": 0, "scale": 0.8}, {"opacity": 1, "scale": 1}, 0.35, "back.out(1.8)")
    s.clip("vols", t0, s.D, f'<div class="ctr" style="gap:50px">{s.line("g4", "Agora imagina essa mesma noite, só que com *dez vezes mais chances* de ela acontecer.", "t-md")}<div style="display:grid;grid-template-columns:repeat(5,200px);gap:22px">{vols}</div></div>')
    s.write()

# ------------------------------------------------------------- a2 agenda
def a2():
    s = Scene("a2"); S, E = s.S, s.E
    rows = ""
    for n, (k, tx) in enumerate([("p2", "A regra de *1814* que mudou o meu jeito de jogar."), ("p3", "O erro que faz quase todo bolão *jogar chance fora.*")]):
        rows += f'<div style="display:flex;gap:34px;align-items:baseline;border-top:1px solid #8D6A29;padding-top:26px;width:1300px;text-align:left">{s.show(f"0{n+1}", S(k), "mono g", style="font-size:34px")}{s.line(k, tx, "t-md")}</div>'
    s.clip("ag", 0.05, s.D, f'<div class="ctr" style="gap:40px">{s.show("Neste vídeo", 0.1, "k")}{s.line("p1", "Nos próximos minutos, eu vou te mostrar duas coisas.", "t-lg")}{rows}</div>')
    s.write()

# ------------------------------------------------------------- a3 identificação
def a3():
    s = Scene("a3"); S, E = s.S, s.E
    s.text_clip("who", ["i1", "i2"], ["Mas antes, deixa eu te contar quem eu sou.", "Eu não sou matemática. Não sou milionária. *Eu jogo há anos.*"], ["t-sm", "t-lg"], end=S("i3") - 0.15)
    t0 = S("i3") - 0.12; picks = [5, 8, 12, 23, 31, 47]; cells = ""; d = E("i3") - S("i3")
    for n in range(1, 61):
        c = s.uid("v"); on = n in picks
        ring = f'<div id="{c}" class="o0" style="position:absolute;inset:4px;border-radius:50%;border:2.5px solid #D9BC75"></div>' if on else ""
        cells += f'<div style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;font-size:28px;color:{"#F4F2EA" if on else "#6a6a6a"}" class="mono">{n:02d}{ring}</div>'
        if on: s.fx(f"#{c}", S("i3") + d * (0.05 + 0.1 * picks.index(n)), {"opacity": 0, "scale": 1.6}, {"opacity": 1, "scale": 1}, 0.3, "back.out(2)")
    s.clip("vol", t0, S("i4") - 0.15, f'<div style="position:absolute;left:192px;top:150px;bottom:150px;width:800px;display:flex;flex-direction:column;justify-content:center;text-align:left">{s.line("i3", "Data de aniversário, número da casa, surpresinha. *Uma aposta por vez, uma chance por vez.*", "t-md")}</div>'
           f'<div style="position:absolute;left:1120px;top:290px;width:696px;padding:28px;border:1px solid #282828;border-radius:20px;background:#141414;display:grid;grid-template-columns:repeat(10,64px)">{cells}</div>')
    s.text_clip("met", ["i4", "i5"], ["E já paguei por método. Prometiam uma *inteligência artificial que acertava os números.*", "Quando eu entrei, não tinha sistema nenhum."], ["t-md", "t-lg"], end=S("i6") - 0.15)
    news(s, "lupa", S("i6") - 0.12, s.D, "Agência Lupa", "set. 2025", "É golpe aplicativo que promete acertar números para ganhar na Loteria",
         f'<div style="margin-top:30px">{s.line("i6", "Só um desses aplicativos juntou *mais de 300 relatos de golpe.*", "t-sm")}</div>')
    s.write()

# ------------------------------------------------------------- a4 IA + inimigo
def a4():
    s = Scene("a4"); S, E = s.S, s.E
    s.text_clip("n1", ["n1"], ["E dá pra entender por que tanta gente cai. Olha o que a *inteligência artificial* já fez."], end=S("n2") - 0.15)
    fact(s, "f16", ["n2"], "2016", "Jogo de Go", "Uma IA derrota um dos maiores jogadores do mundo.", None, "Registro · AlphaGo × Lee Sedol", viz_go)
    fact(s, "f22", ["n3"], "2022", "Matemática", "Jeitos mais rápidos de fazer cálculos estudados havia décadas.", None, "Registro · AlphaTensor", viz_matrix)
    fact(s, "f23", ["n4"], "2023", "Meteorologia", "Previsão do tempo de dez dias em menos de um minuto.", None, "Registro · GraphCast", viz_weather)
    fact(s, "f24", ["n5"], "2024", "Nobel de Química", "Uma IA resolve um problema de cinquenta anos.", None, "Registro · AlphaFold", viz_protein)
    s.text_clip("n6", ["n6"], ["Depois disso, quando alguém diz que a IA dele acerta a loteria, *parece possível.*"], end=S("n7") - 0.15)
    t0 = S("n7") - 0.12; ads = ""
    for n, (tx, x, y, r) in enumerate([("IA que acerta a Mega-Sena", 230, 330, -4), ("Método infalível · 97% de acerto", 1010, 300, 3), ("Os números que a Caixa esconde", 280, 640, 2), ("Robô da loteria", 1100, 640, -3)]):
        a = s.uid("ad")
        ads += f'<div id="{a}" class="o0" style="position:absolute;left:{x}px;top:{y}px;width:600px;padding:30px 34px;border-radius:16px;background:#1b1b1b;border:1px solid #3a3a3a;transform:rotate({r}deg)"><div class="mono" style="font-size:20px;color:#6a6a6a;letter-spacing:.14em">PATROCINADO</div><div style="font-size:40px;margin-top:10px;filter:blur(1.2px)">{tx}</div></div>'
        s.fx(f"#{a}", S("n7") + 0.3 + n * 0.45, {"opacity": 0, "scale": 0.9}, {"opacity": 0.85, "scale": 1}, 0.4, "power2.out")
    st = s.uid("st")
    s.fx(f"#{st}", S("n8") + (E("n8") - S("n8")) * 0.7, {"opacity": 0, "scale": 1.8}, {"opacity": 1, "scale": 1}, 0.35, "back.out(2)")
    s.clip("ads", t0, S("n9") - 0.15, f'{ads}<div style="position:absolute;left:192px;right:192px;top:130px;text-align:center">{s.line("n7", "É disso que vivem os *vendedores de número da sorte.*", "t-md")}</div>'
           f'<div id="{st}" class="o0 mono" style="position:absolute;left:560px;top:500px;width:800px;white-space:nowrap;text-align:center;font-size:72px;letter-spacing:.2em;color:#F0444C;border:4px solid #F0444C;border-radius:12px;padding:10px 0;transform:rotate(-8deg)">PREVISÃO FALSA</div>'
           f'<div style="position:absolute;left:192px;right:192px;bottom:150px;text-align:center">{s.line("n8", "Eles pegam a fama da IA, colam num app de loteria e te vendem uma previsão que não existe.", "t-sm")}</div>')
    t0 = S("n9") - 0.12; d = E("n9") - S("n9"); acc = ""
    for tx, c in [("“Você não seguiu o método direito.”", 0.42), ("“Você não teve paciência.”", 0.75)]:
        acc += s.show(tx, S("n9") + d * c, "t-md it", style="color:#A1A1A1")
    s.clip("culpa", t0, S("n10") - 0.15, f'<div class="ctr" style="gap:34px">{s.words("E quando você não ganha, *a culpa é sua.*", S("n9"), S("n9") + d * 0.38, "t-lg")}{acc}</div>')
    s.text_clip("n10", ["n10", "n11"], ["Eu ouvi isso por anos. E se você também ouviu, a culpa nunca foi sua.", "Você só estava jogando com *as regras erradas.*"], ["t-md", "t-xl"], end=s.D)
    s.write()

# ------------------------------------------------------------- a5 regra de 1814
def a5():
    s = Scene("a5"); S, E = s.S, s.E
    d = E("l1") - S("l1")
    s.clip("face", S("l1") - 0.12, S("l2") - 0.2, f'<div class="glow"></div><div class="ctr" style="gap:24px">{s.show("1814", S("l1"), "mono g", style="font-size:64px;letter-spacing:.2em")}'
           f'{s.words("Pierre-Simon *Laplace*", S("l1") + d * 0.35, S("l1") + d * 0.6, "t-xl")}{s.show("Matemático francês · 1749–1827", S("l1") + d * 0.6, "t-sm")}'
           f'{s.show("Ensaio filosófico sobre as probabilidades", S("l1") + d * 0.75, "t-md it")}</div>')
    t0 = S("l2") - 0.2; t1 = S("l4") - 0.2; im = s.uid("im")
    s.fx(f"#{im}", t0, {"scale": 1.0, "transformOrigin": "50% 55%"}, {"scale": 1.08}, t1 - t0, "none")
    s.clip("orb", t0, t1, f'<div class="fill" data-layout-allow-overflow><img id="{im}" class="bg" src="assets/img/01-nucleo-laplace-capa-vsl.png" alt=""></div>'
           f'<div class="fill" style="background:linear-gradient(180deg,rgba(5,5,5,.75) 0%,rgba(5,5,5,0) 30%,rgba(5,5,5,0) 55%,rgba(5,5,5,.92) 78%)"></div>'
           + cap(s, "l2", "O acaso não tem padrão pra ser descoberto. *Mas tem regras.*", S("l3"), top=800)
           + cap(s, "l3", "Quem conhece as regras, *joga diferente.*", t1 + 0.4, cls="t-lg", top=790))
    t0 = S("l4") - 0.12; n = s.uid("n")
    s.fx(f"#{n}", S("l4") + 1.6, {"opacity": 0, "scale": 0.85}, {"opacity": 1, "scale": 1}, 0.6, "power3.out")
    s.clip("odds", t0, S("l6") - 0.2, f'<div class="ctr" style="gap:30px">{s.show("Mega-Sena · um jogo simples", t0 + 0.1, "k")}<div id="{n}" class="o0" style="font-size:150px;letter-spacing:-0.02em;white-space:nowrap"><span style="font-size:70px;color:#A1A1A1">1 em </span>50.063.860</div>'
           f'{s.line("l5", "Ninguém escolhe os números do sorteio.", "t-md")}</div>')
    s.text_clip("l6", ["l6"], ["Mas você escolhe *quantas chances você tem.*"], "t-xl", end=s.D)
    s.write()

# ------------------------------------------------------------- a6 caixas
def boxes(s, opens, t_open, dup=None):
    out = ""
    for k in range(100):
        b = s.uid("bx"); g = s.uid("bg")
        out += (f'<div id="{b}" class="o0" style="position:relative;width:52px;height:52px;border:1.5px solid #8D6A29;border-radius:8px;background:#141414">'
                f'<div id="{g}" class="o0" style="position:absolute;inset:-1px;border-radius:8px;background:#D9BC75"></div></div>')
        s.fx(f"#{b}", 0.2 + (k * 37 % 100) * 0.008, {"opacity": 0, "scale": 0.6}, {"opacity": 1, "scale": 1}, 0.3)
        for t, ks in opens:
            if k in ks: s.fx(f"#{g}", t + ks.index(k) * 0.05, {"opacity": 0, "scale": 0.4}, {"opacity": 0.9, "scale": 1}, 0.35, "back.out(2)")
    return f'<div style="display:grid;grid-template-columns:repeat(20,52px);gap:12px">{out}</div>'

def a6():
    s = Scene("a6"); S, E = s.S, s.E
    ten = [7, 23, 31, 44, 52, 68, 75, 81, 90, 99]
    grid = boxes(s, [(S("c2") + 0.8, [44]), (S("c3") + (E("c3") - S("c3")) * 0.7, [k for k in ten if k != 44])], 0)
    s.clip("box", 0.05, S("c5") - 0.2, f'<div style="position:absolute;left:192px;right:192px;top:150px;bottom:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:48px">'
           f'{grid}<div style="height:150px;display:flex;align-items:center;text-align:center;position:relative;width:1500px;justify-content:center">'
           + cap(s, "c1", "Imagina cem caixas. *Só uma tem o prêmio.*", S("c2"), top=0).replace("left:192px;right:192px;", "left:0;right:0;")
           + cap(s, "c2", "Sozinho, você abre uma. *Uma chance em cem.*", S("c3"), top=0).replace("left:192px;right:192px;", "left:0;right:0;")
           + cap(s, "c3", "Dez pessoas, o mesmo dinheiro de sempre. *O grupo abre dez caixas.*", S("c4"), top=0).replace("left:192px;right:192px;", "left:0;right:0;")
           + cap(s, "c4", "*Dez vezes mais possibilidades de vencer,* sem ninguém gastar um real a mais.", S("c5") + 0.4, top=0).replace("left:192px;right:192px;", "left:0;right:0;")
           + '</div></div>')
    t0 = S("c5") - 0.12; d = E("c6") - S("c6")
    def col(title, who, n, key_t, gold):
        cid = s.uid("cn")
        s.js.append(f'(function(){{const o={{v:0}},el=document.getElementById("{cid}");tl.fromTo(o,{{v:0}},{{v:{n},duration:1.2,ease:"power2.out",onUpdate:()=>{{el.textContent=Math.round(o.v)}}}},{key_t:.2f});}})();')
        return s.show(f'<div class="mono" style="font-size:28px;letter-spacing:.16em;color:#A1A1A1">{title}</div><div style="font-size:40px;margin-top:12px">{who}</div>'
                      f'<div style="font-size:170px;line-height:1;margin-top:20px;color:{"#D9BC75" if gold else "#F4F2EA"}"><span id="{cid}">0</span></div><div style="font-size:36px;color:#A1A1A1">jogos</div>', key_t - 0.3,
                      style="width:560px;text-align:center;border:1px solid #282828;border-radius:20px;background:#141414;padding:40px 30px")
    s.clip("conta", t0, S("c7") - 0.15, f'<div class="ctr" style="gap:40px">{s.line("c5", "Na Mega-Sena não são cem caixas, são cinquenta milhões. *A regra é a mesma.*", "t-md")}'
           f'<div style="display:flex;gap:60px">{col("SOZINHO", "R$ 30", 5, S("c6") + 0.2, False)}{col("BOLÃO DE 10", "R$ 30 cada", 50, S("c6") + d * 0.55, True)}</div></div>')
    s.text_clip("c7", ["c7"], ["É o bolão. E é aqui que entra *o erro que eu te prometi.*"], "t-lg", end=s.D)
    s.write()

# ------------------------------------------------------------- a7 erro do bolão
def a7():
    s = Scene("a7"); S, E = s.S, s.E
    t0 = 0.05; d = E("e2") - S("e2"); msgs = ""
    for n, (who, nums, rep) in enumerate([("Carla", "05 12 18 23 31 47", True), ("Beto", "03 09 27 38 44 59", False), ("Dona Lúcia", "05 12 18 23 31 47", True), ("Rafa", "11 16 22 35 41 53", False)]):
        m = s.uid("m"); tag = s.uid("tg")
        msgs += (f'<div id="{m}" class="o0" style="background:#1b1b1b;border:1px solid {"#F0444C" if rep else "#282828"};border-radius:16px;padding:16px 22px;width:560px;position:relative">'
                 f'<div style="font-size:24px;color:#D9BC75">{who}</div><div class="mono" style="font-size:32px;margin-top:6px">{nums}</div>'
                 + (f'<div id="{tag}" class="o0 mono" style="position:absolute;right:18px;top:16px;font-size:20px;color:#F0444C;letter-spacing:.14em">REPETIDO</div>' if rep else "") + '</div>')
        s.fx(f"#{m}", S("e1") + 0.2 + n * 0.5, {"opacity": 0, "y": 20}, {"opacity": 1, "y": 0}, 0.35, "power3.out")
        if rep: s.fx(f"#{tag}", S("e2") + d * 0.55, {"opacity": 0}, {"opacity": 1}, 0.3)
    s.clip("chat", t0, S("e3") - 0.15, f'<div style="position:absolute;left:192px;top:150px;bottom:150px;width:820px;display:flex;flex-direction:column;justify-content:center;gap:30px;text-align:left">{s.line("e1", "Bolão feito na mão *tem caixa repetida.*", "t-lg")}'
           f'{s.line("e2", "O grupo paga por dez caixas e abre nove.", "t-md")}</div><div style="position:absolute;left:1120px;top:230px;display:flex;flex-direction:column;gap:18px">{msgs}</div>')
    t0 = S("e3") - 0.12; cells = ""; zone = s.uid("z")
    for n in range(1, 61):
        cells += f'<div style="width:64px;height:64px;display:flex;align-items:center;justify-content:center;font-size:28px;color:{"#F4F2EA" if n <= 31 else "#6a6a6a"}" class="mono">{n:02d}</div>'
    s.fx(f"#{zone}", S("e3") + 1.2, {"opacity": 0}, {"opacity": 1}, 0.6); s.fx(f"#{zone}b", S("e3") + 1.2, {"opacity": 0}, {"opacity": 1}, 0.6)
    grid = (f'<div style="position:absolute;left:1120px;top:300px;width:696px;padding:28px;border:1px solid #282828;border-radius:20px;background:#141414">'
            f'<div id="{zone}" class="o0" style="position:absolute;left:28px;top:28px;width:640px;height:192px;background:rgba(240,68,76,.16);border:1px solid rgba(240,68,76,.55);border-radius:10px"></div>'
            f'<div id="{zone}b" class="o0" style="position:absolute;left:28px;top:220px;width:64px;height:64px;background:rgba(240,68,76,.16);border:1px solid rgba(240,68,76,.55);border-radius:10px"></div>'
            f'<div style="position:relative;display:grid;grid-template-columns:repeat(10,64px)">{cells}</div></div>')
    s.clip("datas", t0, S("e5") - 0.15, f'<div style="position:absolute;left:192px;top:150px;bottom:150px;width:840px;display:flex;flex-direction:column;justify-content:center;gap:30px;text-align:left">'
           f'{s.line("e3", "Quase todo mundo escolhe data. *Data só vai até 31.*", "t-lg")}{s.line("e4", "Quando sai um resultado cheio de número baixo, o prêmio costuma ser dividido com muita gente de fora do grupo.", "t-sm")}</div>{grid}')
    news(s, "goi", S("e5") - 0.12, S("e6") - 0.15, "Correio 24 Horas", "mar. 2026", "Excluído de bolão da Mega-Sena premiado, idoso recebe valor dois anos depois",
         f'<div style="margin-top:30px;color:#444">{s.line("e5", "Pagou a cota, ficou de fora da divisão e levou dois anos na Justiça.", "t-sm")}</div>')
    news(s, "osa", S("e6") - 0.12, s.D, "Diário do Comércio", "2025", "Acertou os 6 números da Mega-Sena, mas esqueceu de resgatar o prêmio",
         f'<div style="margin-top:30px;color:#444">{s.line("e6", "Bolão da Mega da Virada: o prazo de 90 dias passou, e cerca de R$ 1,4 milhão se perdeu.", "t-sm")}</div>')
    s.write()

# ------------------------------------------------------------- a8 protocolo
def a8():
    s = Scene("a8"); S, E = s.S, s.E
    t0 = 0.05; nm, r = s.uid("nm"), s.uid("r"); steps = ""
    s.fx(f"#{nm}", 0.6, {"opacity": 0, "scale": 1.2, "filter": "blur(10px)"}, {"opacity": 1, "scale": 1, "filter": "blur(0px)"}, 0.9, "power3.out")
    s.fx(f"#{r}", 0.4, {"scaleX": 0}, {"scaleX": 1}, 0.9, "power3.inOut")
    d = E("m1") - S("m1")
    for n, (ttl, sub_, c) in enumerate([("Analisar", "todos os concursos", 0.6), ("Simular", "o bolão sem repetição", 0.72), ("Registrar", "cotas, pagamentos e jogos", 0.84)]):
        steps += s.show(f'<div class="mono g" style="font-size:28px;letter-spacing:.2em">0{n+1}</div><div style="font-size:54px;margin-top:10px">{ttl}</div><div style="font-size:30px;color:#A1A1A1;margin-top:6px">{sub_}</div>', S("m1") + d * c, style="width:420px;text-align:left;border-top:1px solid #8D6A29;padding-top:22px")
    s.clip("mech", t0, S("m2") - 0.15, f'<div class="glow" style="top:60px"></div><div class="ctr" style="gap:30px">{s.show("Protocolo", 0.2, "k", style="font-size:40px;letter-spacing:.6em;padding-left:.6em")}<div id="{r}" class="rule" style="width:520px"></div>'
           f'<div id="{nm}" class="o0" style="font-size:120px;letter-spacing:.4em;padding-left:.4em">LAPLACE</div><div style="display:flex;gap:40px;margin-top:40px">{steps}</div></div>')
    def side(name, key_list, texts, cls, right, t_start, t_end):
        txt = "".join(s.line(k, tx, c) for k, tx, c in zip(key_list, texts, cls))
        ph = s.uid("ph")
        s.fx(f"#{ph}", t_start + 0.1, {"opacity": 0, "y": 40}, {"opacity": 1, "y": 0}, 0.6, "power3.out")
        s.clip(name, t_start, t_end, f'<div style="position:absolute;left:192px;top:150px;bottom:150px;width:900px;display:flex;flex-direction:column;justify-content:center;gap:30px;text-align:left">{txt}</div>'
               f'<div id="{ph}" class="o0" style="position:absolute;left:1230px;top:120px">{right}</div>')
    lab = f'<img src="assets/img/tela-laboratorio.png" alt="" class="tela" style="width:446px;height:842px">'
    side("ana", ["m2"], ["*Analisar:* todos os concursos desde 1996, com as contas feitas."], ["t-lg"], lab, S("m2") - 0.12, S("m3") - 0.15)
    jogos = "".join(f'<div class="mono" style="font-size:22px;padding:8px 12px;border:1px solid #282828;border-radius:8px;color:#F4F2EA">{a:02d} {b:02d} {c:02d} {d_:02d} {e:02d} {f:02d}</div>'
                    for a, b, c, d_, e, f in [(4, 17, 32, 38, 49, 56), (9, 21, 33, 40, 52, 58), (2, 14, 36, 43, 47, 60)])
    ger = phone(f'<div style="font-size:26px;color:#A1A1A1">Gerador de bolão</div>'
                f'<div style="display:flex;justify-content:space-between;font-size:28px"><span>Participantes</span><span class="g">10</span></div>'
                f'<div style="display:flex;justify-content:space-between;font-size:28px"><span>Por pessoa</span><span class="g">R$ 30</span></div>'
                f'<div style="display:flex;justify-content:space-between;font-size:28px"><span>Jogos</span><span class="g">50</span></div>'
                f'<div style="display:flex;gap:10px"><span class="mono" style="font-size:20px;padding:6px 12px;border-radius:999px;border:1px solid #00C981;color:#00C981">0 REPETIDOS</span><span class="mono" style="font-size:20px;padding:6px 12px;border-radius:999px;border:1px solid #D9BC75;color:#D9BC75">DATAS EQUILIBRADAS</span></div>'
                f'<div style="display:flex;flex-direction:column;gap:10px">{jogos}<div style="font-size:22px;color:#6a6a6a">+ 47 jogos</div></div>', "Bolão da firma")
    side("sim", ["m3", "m4", "m5"], ["*Simular:* você diz quantas pessoas e quanto cada uma põe. O app calcula os jogos.", "Nenhuma caixa aberta duas vezes. *Cada real vira uma chance diferente.*", "E ele foge das datas, pra que o prêmio fique com o grupo."], ["t-md", "t-md", "t-sm"], ger, S("m3") - 0.12, S("m6") - 0.15)
    ppl = "".join(f'<div style="display:flex;justify-content:space-between;align-items:center;font-size:26px;padding:10px 0;border-bottom:1px solid #1f1f1f"><span>{n}</span><span class="mono" style="font-size:20px;color:{"#00C981" if ok else "#A1A1A1"}">{c} COTA{"S" if c > 1 else ""} · {"PAGO" if ok else "PENDENTE"}</span></div>'
                  for n, c, ok in [("Carla", 1, True), ("Beto", 2, True), ("Dona Lúcia", 1, True), ("Rafa", 1, False), ("Marcos", 1, True), ("Ju", 1, True)])
    reg = phone(f'<div style="font-size:26px;color:#A1A1A1">Participantes · 10</div><div>{ppl}<div style="font-size:22px;color:#6a6a6a;margin-top:10px">+ 4 participantes</div></div>'
                f'<div class="mono" style="font-size:20px;text-align:center;padding:14px;border-radius:12px;background:#F4F2EA;color:#111">COMPARTILHAR LINK NO GRUPO</div>', "Bolão da firma")
    side("reg", ["m6"], ["*Registrar:* quem entrou, quanto pagou, quantas cotas tem e quais jogos foram feitos. Todo mundo vê a mesma tela."], ["t-md"], reg, S("m6") - 0.12, S("m7") - 0.15)
    t0 = S("m7") - 0.12; n1, n2 = s.uid("nt"), s.uid("nt")
    s.fx(f"#{n1}", S("m7") + 0.2, {"opacity": 0, "y": -40}, {"opacity": 1, "y": 0}, 0.5, "back.out(1.6)")
    s.fx(f"#{n2}", S("m7") + (E("m7") - S("m7")) * 0.6, {"opacity": 0, "y": -40}, {"opacity": 1, "y": 0}, 0.5, "back.out(1.6)")
    note = lambda i, t, b: (f'<div id="{i}" class="o0" style="width:900px;display:flex;gap:24px;align-items:center;padding:26px 30px;border-radius:24px;background:#1b1b1b;border:1px solid #282828;text-align:left">'
                            f'<img src="assets/logos/oraculo-simbolo-ouro.svg" alt="" style="width:64px;height:64px"><div><div style="font-size:30px">{t}</div><div style="font-size:26px;color:#A1A1A1;margin-top:4px">{b}</div></div></div>')
    s.clip("notif", t0, s.D, f'<div class="ctr" style="gap:26px">{note(n1, "Sorteio hoje · Bolão da firma", "50 jogos conferidos automaticamente")}{note(n2, "Prazo de resgate", "Faltam 90 dias para buscar o prêmio")}'
           f'<div style="height:20px"></div>{s.line("m7", "No dia do sorteio, o app confere tudo e *te lembra do prazo.*", "t-md")}</div>')
    s.write()

# ------------------------------------------------------------- a9 pegadinha
def a9():
    s = Scene("a9"); S, E = s.S, s.E
    s.text_clip("q1", ["q1"], ["Se você já caiu em golpe, deve estar pensando: *onde está a pegadinha?*"], "t-lg", kicker="A pergunta de quem já foi enganado", end=S("q2") - 0.15, start=0.05)
    d = E("q2") - S("q2"); chips = ""
    for tx, c in [("Não vende cota", 0.42), ("Não recebe dinheiro de aposta", 0.6), ("Não diz que sabe os números", 0.82)]:
        chips += s.show(tx, S("q2") + d * c, "chip", style="font-size:32px;border-color:#D9BC75")
    s.clip("q2", S("q2") - 0.12, s.D, f'<div class="ctr" style="gap:40px">{s.words("Eles vendem uma previsão.", S("q2"), S("q2") + d * 0.3, "t-lg")}<div style="display:flex;gap:20px;justify-content:center;width:1700px">{chips}</div>'
           f'{s.line("q3", "A aposta é feita na lotérica, do jeito de sempre. *O Oráculo só faz cada real do seu grupo virar uma chance a mais.*", "t-sm")}</div>')
    s.write()

# ------------------------------------------------------------- a10 noite
def a10():
    s = Scene("a10"); S, E = s.S, s.E
    i = s.uid()
    s.clip("clk", 0.05, S("o2") - 0.15, f'<div class="ctr" style="gap:40px"><div id="{i}" class="mono" style="font-size:110px;letter-spacing:.08em;color:#A1A1A1">22:04</div>'
           f'{s.line("o1", "Agora volta comigo praquela noite. Só que dessa vez *você não está sozinho.*", "t-md")}</div>')
    t0 = S("o2") - 0.12; drawn = [5, 17, 23, 38, 44, 56]; cells = ""; js_t = S("o3")
    combos = [sorted({(k * 7 + j * 11 + 3) % 60 + 1 for j in range(9)})[:6] for k in range(50)]
    for c in combos:
        nums = ""
        for x in c:
            nid = s.uid("dn")
            nums += f'<span id="{nid}" class="mono" style="display:inline-block;width:30px;font-size:18px;color:#6a6a6a">{x:02d}</span>'
            if x in drawn: s.fx(f"#{nid}", js_t + 0.3 + drawn.index(x) * 0.5, {"color": "#6a6a6a"}, {"color": "#D9BC75"}, 0.2)
        cells += f'<div style="padding:6px 8px;border:1px solid #282828;border-radius:6px;background:#141414">{nums}</div>'
    balls = "".join(s.show(f"{x:02d}", js_t + 0.3 + k * 0.5, "mono", style="width:84px;height:84px;border-radius:50%;background:#D9BC75;color:#111;display:flex;align-items:center;justify-content:center;font-size:38px") for k, x in enumerate(drawn))
    s.clip("jogos", t0, S("o4") - 0.15, f'<div style="position:absolute;left:150px;right:150px;top:110px;display:flex;flex-direction:column;align-items:center;gap:24px">'
           f'{s.line("o2", "Cinquenta jogos na tela, *nenhum repetido.*", "t-md")}<div style="display:flex;gap:18px">{balls}</div>'
           f'<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:10px">{cells}</div></div>')
    s.text_clip("o4", ["o4"], ["Alguém grita no grupo. A casa quitada. O telefonema pra sua mãe. *Cada um com a sua parte.*"], "t-md", end=S("o5") - 0.15)
    s.text_clip("o5", ["o5"], ["Quanto mais jogos na mesa, *mais vezes essa noite pode ser a sua.*"], "t-xl", end=s.D)
    s.write()

# ------------------------------------------------------------- a11 oferta
def a11():
    s = Scene("a11"); S, E = s.S, s.E
    d = E("f1") - S("f1"); rows = ""
    for (ic, ttl, sub_), c in zip([("analise-estatistica", "Laboratório", "todos os concursos desde 1996"), ("simulacoes", "Gerador de bolão", "nenhum jogo repetido"), ("controle-orcamento", "Registro do bolão", "cotas e pagamentos"),
                                  ("historico", "Lembretes", "sorteio e prazo de resgate")], [0.12, 0.3, 0.5, 0.72]):
        rows += s.show(f'<img src="assets/icons/{ic}.svg" alt="" style="width:64px;height:64px;flex:none"><div style="flex:1"><div style="font-size:42px">{ttl}</div><div style="font-size:30px;color:#A1A1A1;margin-top:6px">{sub_}</div></div><div class="g" style="font-size:44px">✓</div>', S("f1") + d * c,
                       style="display:flex;align-items:center;gap:30px;padding:30px 36px;border:1px solid #282828;border-radius:16px;background:#141414;width:690px;height:170px;text-align:left")
    s.clip("stack", 0.05, S("f2") - 0.15, f'<div class="ctr" style="gap:28px">{s.show("O que você recebe", 0.1, "k")}<div style="display:grid;grid-template-columns:690px 690px;gap:24px">{rows}</div></div>')
    yrs = "".join(s.show(y, S("f2") + 0.2 + k * 0.25, "year", style="font-size:120px") for k, y in enumerate(["2016", "2022", "2023", "2024"]))
    s.clip("ias", S("f2") - 0.12, S("f4") - 0.15, f'<div class="ctr" style="gap:40px"><div style="display:flex;gap:60px">{yrs}</div>{s.line("f2", "Essas IAs custaram *milhões* pra ser feitas.", "t-md")}{s.line("f3", "Pra colocar mais chances do seu lado, você não precisa de nada disso.", "t-sm")}</div>')
    t0 = S("f4") - 0.12; pr = s.uid("pr"); anc = ""
    for k, tx in [("f4", "Milhões"), ("f5", "Milhares"), ("f6", "Centenas")]:
        w, ln = s.uid("an"), s.uid("an")
        anc += f'<div id="{w}" class="o0" style="position:relative;font-size:72px;padding:0 10px">{tx}<div id="{ln}" style="position:absolute;left:0;right:0;top:54%;height:4px;background:#F0444C"></div></div>'
        s.fx(f"#{w}", S(k), {"opacity": 0, "y": 18}, {"opacity": 1, "y": 0}, 0.3, "power3.out")
        s.fx(f"#{ln}", S(k) + 0.45, {"scaleX": 0, "transformOrigin": "0% 50%"}, {"scaleX": 1}, 0.3, "power2.out")
        s.to(f"#{w}", S(k) + 0.8, {"opacity": 0.3}, 0.3)
    s.fx(f"#{pr}", S("f7") - 0.05, {"opacity": 0, "scale": 0.8, "filter": "blur(12px)"}, {"opacity": 1, "scale": 1, "filter": "blur(0px)"}, 0.6, "power3.out")
    s.clip("price", t0, S("f9") - 0.15, f'<div class="glow" style="top:300px"></div><div class="ctr" style="gap:34px"><div style="display:flex;gap:70px">{anc}</div>'
           f'<div id="{pr}" class="o0" style="font-size:230px;line-height:1;letter-spacing:-0.03em;white-space:nowrap">R$ 47<span style="font-size:120px">,00</span></div>'
           f'{s.show("Uma vez · sem assinatura", S("f7") + 1.2, "src")}{s.line("f8", "Dividido no bolão, *sai mais barato que uma aposta.*", "t-md")}</div>')
    t0 = S("f9") - 0.12; ring = s.uid("rg")
    s.fx(f"#{ring}", t0 + 0.1, {"opacity": 0, "scale": 0.7, "rotation": -30}, {"opacity": 1, "scale": 1, "rotation": 0}, 0.8, "back.out(1.6)")
    seal = (f'<div id="{ring}" class="o0" style="width:300px;height:300px;border-radius:50%;border:2px solid #D9BC75;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 0 80px -20px rgba(217,188,117,.7)">'
            f'<div style="font-size:130px;line-height:1">7</div><div class="mono g" style="font-size:28px;letter-spacing:.24em">DIAS</div></div>')
    s.clip("gar", t0, s.D, f'<div class="ctr">{seal}{s.line("f9", "Acesso na hora. *Sete dias pra testar.* Se não fizer sentido, eu devolvo tudo.", "t-md")}</div>')
    s.write()

# ------------------------------------------------------------- a12 mega da virada
def a12():
    s = Scene("a12"); S, E = s.S, s.E
    first, ndays = calendar.monthrange(2026, 12); cells = ""
    for wd in ["S", "T", "Q", "Q", "S", "S", "D"]:
        cells += f'<div class="mono" style="font-size:22px;color:#6a6a6a;text-align:center">{wd}</div>'
    cells += "".join('<div></div>' for _ in range(first))
    d31 = s.uid("d31")
    for dday in range(1, ndays + 1):
        if dday == 31:
            cells += f'<div id="{d31}" style="height:70px;display:flex;align-items:center;justify-content:center;font-size:32px;border-radius:12px;border:2px solid #D9BC75;color:#D9BC75">31</div>'
        else:
            cells += f'<div style="height:70px;display:flex;align-items:center;justify-content:center;font-size:30px;color:{"#F4F2EA" if dday >= 3 else "#3a3a3a"}">{dday}</div>'
    s.fx(f"#{d31}", S("v2") + 1.0, {"scale": 1, "boxShadow": "0 0 0px rgba(217,188,117,0)"}, {"scale": 1.15, "boxShadow": "0 0 60px rgba(217,188,117,.8)", "repeat": 3, "yoyo": True}, 0.5, "sine.inOut")
    cal = f'<div style="width:620px;padding:30px;border:1px solid #282828;border-radius:20px;background:#141414"><div style="font-size:34px;margin-bottom:16px">Dezembro</div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px">{cells}</div></div>'
    s.clip("cal", 0.05, S("v3") - 0.15, f'<div style="position:absolute;left:192px;top:150px;bottom:150px;width:900px;display:flex;flex-direction:column;justify-content:center;gap:30px;text-align:left">'
           f'{s.line("v1", "Tem um motivo pra montar o seu bolão *agora.*", "t-lg")}{s.line("v2", "A Mega da Virada é no dia 31 de dezembro. *O maior prêmio do ano,* e a época em que todo mundo monta bolão.", "t-sm")}</div>'
           f'<div style="position:absolute;left:1130px;top:200px">{cal}</div>')
    d = E("v3") - S("v3"); steps = ""
    for tx, c in [("Juntar o grupo", 0.05), ("Recolher as cotas", 0.35), ("Registrar tudo", 0.65)]:
        steps += s.show(f'<span class="g" style="font-size:44px">✓</span> {tx}', S("v3") + d * c, style="font-size:44px;text-align:left")
    s.clip("pressa", S("v3") - 0.12, s.D, f'<div class="ctr" style="gap:34px"><div style="display:flex;flex-direction:column;gap:18px">{steps}</div>{s.line("v3", "Isso leva dias.", "t-md")}'
           f'{s.line("v4", "Quem deixa pra última semana monta bolão na pressa: *jogo repetido e sem saber quem pagou.*", "t-sm")}</div>')
    s.write()

# ------------------------------------------------------------- a13 fechamento
def a13():
    s = Scene("a13"); S, E = s.S, s.E
    t0 = 0.05; t1 = S("z4") - 0.25; im, dl, dr, lr, lb = [s.uid("x") for _ in range(5)]
    s.fx(f"#{im}", t0, {"scale": 1.0, "transformOrigin": "50% 50%"}, {"scale": 1.06}, t1 - t0, "none")
    s.fx(f"#{dr}", S("z2") - 0.1, {"opacity": 0}, {"opacity": 0.8}, 0.5); s.to(f"#{dr}", S("z3") - 0.1, {"opacity": 0}, 0.5)
    s.fx(f"#{dl}", S("z3") - 0.1, {"opacity": 0}, {"opacity": 0.8}, 0.5)
    s.fx(f"#{lb}", S("z2") + 0.3, {"opacity": 0}, {"opacity": 1}, 0.5)
    s.fx(f"#{lr}", S("z3") + 0.3, {"opacity": 0}, {"opacity": 1}, 0.5)
    lab = 'position:absolute;top:478px;width:560px;text-align:center;font-size:46px;font-weight:400'
    caps = "".join(cap(s, k, tx, o, top=150) for k, tx, o in [("z1", "Então você tem *duas escolhas.*", S("z2")), ("z2", "Continuar pagando quem promete adivinhar, com uma chance por vez.", S("z3")), ("z3", "Ou entrar na Mega da Virada *com dez vezes mais.*", t1 + 0.4)])
    s.clip("pills", t0, t1, f'<div class="fill" data-layout-allow-overflow><img id="{im}" class="bg" src="assets/img/04-capsulas-cenograficas.png" alt=""></div>'
           f'<div id="{dl}" class="o0" style="position:absolute;left:960px;top:0;width:960px;height:1080px;background:linear-gradient(270deg,#050505 55%,rgba(5,5,5,0))"></div>'
           f'<div id="{dr}" class="o0" style="position:absolute;left:0;top:0;width:960px;height:1080px;background:linear-gradient(90deg,#050505 55%,rgba(5,5,5,0))"></div>'
           f'<div id="{lr}" class="o0" style="{lab};left:334px">Dez vezes mais</div><div id="{lb}" class="o0" style="{lab};left:1023px">Uma chance</div>' + caps, fade_out=0.45)
    t0 = S("z4") - 0.2; bt = s.uid("bt")
    s.fx(f"#{bt}", S("z5") + 0.3, {"opacity": 0, "y": 20}, {"opacity": 1, "y": 0}, 0.5, "power3.out")
    s.clip("cta", t0, S("z6") - 0.3, f'<div class="ctr" style="gap:40px">{s.line("z4", "Cada sorteio que você joga sozinho *é um sorteio com uma chance só.*", "t-md")}'
           f'<div id="{bt}" class="o0" style="padding:32px 60px;border-radius:14px;background:#F4F2EA;color:#111;font-size:44px;font-weight:600">Quero mais chances no meu bolão · R$ 47,00</div>'
           f'{s.line("z5", "Monte o seu bolão hoje.", "t-sm")}{s.show("Pagamento único · Nunca pedimos Pix por WhatsApp", S("z5") + 1.0, "src")}</div>')
    t0 = S("z6") - 0.25; lg = s.uid("lg")
    s.fx(f"#{lg}", t0 + 0.1, {"opacity": 0, "scale": 0.9, "filter": "blur(12px)"}, {"opacity": 1, "scale": 1, "filter": "blur(0px)"}, 0.9, "power3.out")
    s.clip("end", t0, s.D, f'<div class="ctr"><img id="{lg}" class="o0" src="assets/logos/oraculo-essencial-ouro.svg" alt="ORÁCULO" style="width:920px;height:auto">{s.line("z7", "Mais jogos. Mais chances. *Nenhum repetido.*", "t-md")}</div>', fade_in=0.1, fade_out=0)
    s.write()

# ------------------------------------------------------------- hud
def hud():
    t_in = abs_t("a2"); t_out = abs_t("a13", "z6") - 0.6
    ch = [("A história", abs_t("a2"), abs_t("a5")), ("A regra", abs_t("a5"), abs_t("a6")), ("O bolão", abs_t("a6"), abs_t("a10")), ("A escolha", abs_t("a10"), t_out)]
    js = []; segs = ""
    for n, (nm, a, b) in enumerate(ch):
        segs += f'<div style="flex:1"><div style="height:2px;background:#282828;position:relative"><div id="hud-f{n}" style="position:absolute;inset:0;background:#D9BC75"></div></div><div id="hud-l{n}" class="mono" style="font-size:18px;letter-spacing:.22em;text-transform:uppercase;margin-top:12px;color:#A1A1A1">0{n+1} · {nm}</div></div>'
        js.append(f'tl.fromTo("#hud-f{n}",{{scaleX:0,transformOrigin:"0% 50%"}},{{scaleX:1,duration:{b-a:.2f},ease:"none"}},{a:.2f});')
        js.append(f'tl.fromTo("#hud-l{n}",{{color:"#A1A1A1"}},{{color:"#D9BC75",duration:0.4}},{a:.2f});')
        if n < 3: js.append(f'tl.to("#hud-l{n}",{{color:"#A1A1A1",duration:0.4}},{b:.2f});')
    lab = 'position:absolute;right:96px;top:62px;font-size:19px;letter-spacing:.32em;text-transform:uppercase'
    mark = (f'<div id="hud-mark" class="clip blk" data-start="0" data-duration="{TOTAL:.2f}" data-track-index="2" data-layout-ignore><div class="mono" style="{lab};color:#A1A1A1">Material de cena · filme “A Revolução Laplace”</div></div>') if MARK else ""
    doc = f"""<template>
  <style>{CSS}
  #root{{background:transparent}}</style>
  <div id="root" data-composition-id="hud" data-width="1920" data-height="1080">
    <div id="hud-all" class="clip blk" data-start="{t_in:.2f}" data-duration="{t_out-t_in:.2f}" data-track-index="1" data-layout-ignore><div class="w" id="hud-w">
      <img src="assets/logos/oraculo-horizontal-escuro.svg" alt="" style="position:absolute;left:96px;top:54px;height:40px;width:auto">
      <div style="position:absolute;left:96px;right:96px;top:996px;display:flex;gap:18px">{segs}</div>
    </div></div>
    {mark}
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

os.makedirs(os.path.join(ROOT, "compositions"), exist_ok=True)
for f in (a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11, a12, a13, hud, index): f()
print("ok", TOTAL)
