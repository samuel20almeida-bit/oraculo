"""Gera a narração linha por linha (Kokoro, voz pf_dora) e o timing.json."""
import json, os, subprocess, hashlib, sys, wave
sys.path.insert(0, os.path.dirname(__file__))
from roteiro import ATOS
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(ROOT, "assets", "voice"); os.makedirs(V, exist_ok=True)
CLI = os.environ.get("HF_CLI", "/home/user/heygen-com/hyperframes/skills/hyperframes/scripts/plugin-cli.mjs")
QWEN = os.environ.get("QWEN") == "1"
EDGE = os.environ.get("EDGE") == "1"
EL = os.environ.get("EL") == "1"
VOICE, SPEED, LEAD = ("amanda-kelly-el" if EL else "thalita-edge" if EDGE else "qwen3-design-0" if QWEN else "pf_dora"), "1.0", 0.35
LEADS = {"a1": 1.7}
cache_p = os.path.join(V, "cache.json")
cache = json.load(open(cache_p)) if os.path.exists(cache_p) else {}

def dur(p):
    with wave.open(p) as w: return w.getnframes() / w.getframerate()

timing = {"acts": []}; t_abs = 0.0
for aid, title, lines in ATOS:
    t = LEADS.get(aid, LEAD); out = []; parts = []
    for lid, text, gap in lines:
        p = os.path.join(V, f"{lid}.wav"); h = hashlib.md5((text + VOICE + SPEED).encode()).hexdigest()
        if cache.get(lid) != h or not os.path.exists(p):
            raw = p + ".raw.wav"
            if EL:
                import shutil; shutil.copy(os.path.join(V, "el", f"{lid}.wav"), raw)
            elif EDGE:
                import shutil; shutil.copy(os.path.join(V, "edge", f"{lid}.mp3"), raw)
            elif QWEN:
                import shutil; shutil.copy(os.path.join(V, "qwen", f"{lid}.wav"), raw)
            else:
                subprocess.run(["node", CLI, "tts", text, "-v", VOICE, "-l", "pt-br", "-s", SPEED, "-o", raw, "--json"], check=True, stdout=subprocess.DEVNULL)
            # tira o silêncio das pontas e padroniza em 48 kHz mono
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-af",
                "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse",
                "-ar", "48000", "-ac", "1", p], check=True)
            os.remove(raw); cache[lid] = h; json.dump(cache, open(cache_p, "w"), indent=1)
            print("tts", lid, round(dur(p), 2), flush=True)
        d = dur(p)
        out.append({"id": lid, "text": text, "s": round(t, 3), "e": round(t + d, 3)})
        parts.append((p, t)); t += d + gap
    D = round(t, 2)
    # uma faixa de voz por ato
    inputs = []; filt = []
    for i, (p, s) in enumerate(parts):
        inputs += ["-i", p]; filt.append(f"[{i}]adelay={int(s*1000)}[d{i}]")
    filt.append("".join(f"[d{i}]" for i in range(len(parts))) + f"amix=inputs={len(parts)}:normalize=0,loudnorm=I=-17:TP=-1.5:LRA=11,apad=whole_dur={D}[o]")
    subprocess.run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(filt), "-map", "[o]", "-t", str(D), "-ar", "48000", "-ac", "1", os.path.join(V, f"{aid}.wav")], check=True)
    timing["acts"].append({"id": aid, "title": title, "start": round(t_abs, 2), "dur": D, "lines": out})
    t_abs += D
timing["total"] = round(t_abs, 2)
json.dump(timing, open(os.path.join(ROOT, "build", "timing.json"), "w"), indent=1, ensure_ascii=False)
for a in timing["acts"]: print(a["id"], a["start"], a["dur"])
print("total", timing["total"])
