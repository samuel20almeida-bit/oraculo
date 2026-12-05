"""Corta o áudio de um ato da ElevenLabs nas pausas de <break> e salva uma fala por arquivo.
Uso: python3 build/el_split.py <ato> <url-do-mp3>"""
import os, re, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from roteiro import ATOS
aid, url = sys.argv[1], sys.argv[2]
D = os.path.join(H, "..", "assets", "voice", "el"); src = os.path.join(D, "act", f"{aid}.mp3")
subprocess.run(["curl", "-sS", "-m", "120", "-o", src, url], check=True)
lines = next(l for a, _, l in ATOS if a == aid)
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src], capture_output=True, text=True).stdout)
for th in (1.2, 1.0, 0.9, 1.4):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", src, "-af", f"silencedetect=noise=-42dB:d={th}", "-f", "null", "-"], capture_output=True, text=True).stderr
    ss = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", out)]; se = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", out)]
    gaps = [(a, b) for a, b in zip(ss, se) if a > 0.3 and b < dur - 0.3]
    if len(gaps) == len(lines) - 1: break
else:
    sys.exit(f"{aid}: achei {len(gaps)} pausas, esperava {len(lines)-1}")
cuts = [0.0] + [(a + b) / 2 for a, b in gaps] + [dur]
for (lid, _, _), a, b in zip(lines, cuts, cuts[1:]):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ss", f"{a:.3f}", "-to", f"{b:.3f}", "-ar", "48000", "-ac", "1", os.path.join(D, f"{lid}.wav")], check=True)
print(aid, "ok", len(lines), "falas, limiar", th)
