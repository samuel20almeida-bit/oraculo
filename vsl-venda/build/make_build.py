"""Monta build/build.py juntando os helpers da VSL do filme (../vsl/build/build.py) com build/cenas.py."""
import os
H = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(H, "..", "..", "vsl", "build", "build.py")).read().splitlines(keepends=True)
def block(start, end_marker):
    i = next(k for k, l in enumerate(src) if l.startswith(start))
    j = next(k for k in range(i + 1, len(src)) if src[k].startswith(end_marker))
    return "".join(src[i:j])
head = "".join(src[:next(k for k, l in enumerate(src) if l.startswith("def a0"))])
parts = [head, block("def viz_go", "def a1"), block("def cap", "def a3"), block("def abs_t", "def hud"),
         block("def index", "os.makedirs").replace("ORÁCULO — A Revolução Laplace (VSL)", "ORÁCULO — VSL de venda")]
open(os.path.join(H, "build.py"), "w").write("# Gerado por build/make_build.py. Edite build/cenas.py.\n" + "".join(parts) + open(os.path.join(H, "cenas.py")).read())
print("build.py ok")
