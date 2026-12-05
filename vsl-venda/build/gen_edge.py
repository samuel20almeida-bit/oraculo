"""Gera a narração com a voz pt-BR-ThalitaMultilingualNeural (Microsoft, via edge-tts).

Rodar: /home/user/ext/tts-venv/bin/python build/gen_edge.py   (precisa de edge-tts e de acesso a speech.platform.bing.com)
Saída: assets/voice/edge/<id>.mp3. Depois: EDGE=1 python3 build/tts.py
Para anúncio, gere as mesmas falas pelo Azure Speech (uso comercial) com a mesma voz.
"""
import asyncio, hashlib, json, os, sys
import edge_tts
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from roteiro import ATOS
VOICE, RATE = "pt-BR-ThalitaMultilingualNeural", "+0%"
OUT = os.path.join(H, "..", "assets", "voice", "edge"); os.makedirs(OUT, exist_ok=True)
cp = os.path.join(OUT, "cache.json"); cache = json.load(open(cp)) if os.path.exists(cp) else {}
PROXY = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
async def main():
    for aid, title, lines in ATOS:
        for lid, text, _ in lines:
            h = hashlib.md5((text + VOICE + RATE).encode()).hexdigest(); p = os.path.join(OUT, f"{lid}.mp3")
            if cache.get(lid) == h and os.path.exists(p) and os.path.getsize(p) > 0: continue
            for tries in range(4):
                try:
                    await edge_tts.Communicate(text, VOICE, rate=RATE, proxy=PROXY).save(p); break
                except Exception as e:
                    print("retry", lid, e, flush=True); await asyncio.sleep(3)
            cache[lid] = h; json.dump(cache, open(cp, "w"), indent=1); print(lid, flush=True)
asyncio.run(main()); print("done")
