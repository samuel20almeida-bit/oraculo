"""Gera a narração com Qwen3-TTS (licença Apache 2.0), clonando a voz desenhada em build/amostra-voz-0.wav.

Rodar com o venv que tem qwen-tts:  /home/user/ext/tts-venv/bin/python build/gen_qwen.py
Saída: assets/voice/qwen/<id>.wav. Depois: QWEN=1 python3 build/tts.py
"""
import hashlib, json, os, sys, time
import soundfile as sf, torch
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from roteiro import ATOS
from qwen_tts import Qwen3TTSModel
REF = os.path.join(H, "amostra-voz-0.wav")
REF_TEXT = "Eu não sou matemática. Não sou milionária. Eu jogo há anos. E já paguei por método."
OUT = os.path.join(H, "..", "assets", "voice", "qwen"); os.makedirs(OUT, exist_ok=True)
cp = os.path.join(OUT, "cache.json"); cache = json.load(open(cp)) if os.path.exists(cp) else {}
torch.set_num_threads(os.cpu_count() or 4)
m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-Base", device_map="cpu", dtype=torch.float32)
prompt = m.create_voice_clone_prompt(ref_audio=REF, ref_text=REF_TEXT) if hasattr(m, "create_voice_clone_prompt") else None
for aid, title, lines in ATOS:
    for lid, text, _ in lines:
        h = hashlib.md5((text + REF_TEXT).encode()).hexdigest(); p = os.path.join(OUT, f"{lid}.wav")
        if cache.get(lid) == h and os.path.exists(p): continue
        t = time.time()
        kw = dict(voice_clone_prompt=prompt) if prompt is not None else dict(ref_audio=REF, ref_text=REF_TEXT)
        wavs, sr = m.generate_voice_clone(text=text, language="Portuguese", **kw)
        sf.write(p, wavs[0], sr); cache[lid] = h; json.dump(cache, open(cp, "w"), indent=1)
        print(lid, round(time.time() - t, 1), round(len(wavs[0]) / sr, 1), flush=True)
print("done")
