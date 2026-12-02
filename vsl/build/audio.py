"""Trilha ambiente e efeitos, feitos por código (numpy). Gera assets/audio/trilha.wav e efeitos.wav.
A trilha é um pad grave em Lá menor que "abre" quando o ORÁCULO aparece. Troque por uma música licenciada se preferir."""
import json, os, wave, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = json.load(open(os.path.join(ROOT, "build", "timing.json"))); A = {a["id"]: a for a in T["acts"]}
SR = 48000; N = int(T["total"] * SR); t = np.arange(N) / SR
os.makedirs(os.path.join(ROOT, "assets", "audio"), exist_ok=True)
def at(aid, key=None, edge="s"):
    a = A[aid]; return a["start"] + (0 if key is None else next(l for l in a["lines"] if l["id"] == key)[edge])
def save(name, L, R, peak):
    m = max(np.abs(L).max(), np.abs(R).max()) or 1; x = np.stack([L, R], 1) / m * peak
    with wave.open(os.path.join(ROOT, "assets", "audio", name), "w") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
def ramp(t0, t1):  # 0 antes de t0, 1 depois de t1
    return np.clip((t - t0) / max(t1 - t0, 1e-6), 0, 1)

# ---- trilha
rng = np.random.default_rng(4)
def voice(f, amp, lfo, pan):
    ph = rng.uniform(0, 6.28, 3)
    x = np.sin(2*np.pi*f*t + ph[0]) + np.sin(2*np.pi*f*1.004*t + ph[1]) + 0.35*np.sin(2*np.pi*f*2*t + ph[2])
    x *= amp * (0.6 + 0.4*np.sin(2*np.pi*lfo*t + ph[0]))
    return x * (1 - pan), x * pan
L = np.zeros(N); R = np.zeros(N)
t_open = at("a4", "n6"); t_end = at("a8", "c6") - 0.6
low = [(110.0, .9, .031, .5), (164.81, .7, .047, .3), (220.0, .55, .039, .7), (261.63, .35, .053, .45)]
high = [(329.63, .30, .061, .25), (440.0, .22, .043, .75), (523.25, .14, .071, .5)]
for f, a, l, p in low:
    l_, r_ = voice(f, a, l, p); L += l_; R += r_
g = ramp(t_open - 0.2, t_open + 2.5)
for f, a, l, p in high:
    l_, r_ = voice(f, a, l, p); L += l_ * g; R += r_ * g
env = ramp(0.3, 4.0) * (1 - ramp(t_end, t_end + 1.2))
tail0 = at("a8", "c6") - 0.3
env = env + ramp(tail0, tail0 + 0.8) * (1 - ramp(T["total"] - 1.4, T["total"] - 0.7)) * 0.9
save("trilha.wav", L * env, R * env, 0.30)

# ---- efeitos
S = np.zeros(N)
def put(x, when, gain=1.0):
    i = int(when * SR); j = min(N, i + len(x))
    if 0 <= i < N: S[i:j] += x[: j - i] * gain
def lowpass(x, k):
    return np.convolve(x, np.ones(k) / k, mode="same")
def whoosh(d=0.9):
    n = int(d * SR); u = np.arange(n) / n; x = lowpass(rng.standard_normal(n), 60)
    return x / np.abs(x).max() * np.sin(np.pi * u) ** 2
def impact(d=2.2):
    n = int(d * SR); u = np.arange(n) / SR; f = 38 + 70 * np.exp(-u * 9)
    x = np.sin(2*np.pi*np.cumsum(f) / SR) * np.exp(-u * 2.2)
    nz = lowpass(rng.standard_normal(n), 30); nz = nz / np.abs(nz).max() * np.exp(-u * 7) * 0.5
    return x + nz
def tick(d=0.05):
    n = int(d * SR); u = np.arange(n) / SR; x = rng.standard_normal(n); x = x - lowpass(x, 12)
    return x / np.abs(x).max() * np.exp(-u * 110)
for aid in ["a1", "a3", "a4", "a5", "a6", "a7", "a8"]: put(whoosh(), A[aid]["start"] - 0.45, 0.5)
put(whoosh(1.2), at("a2", "p13") - 0.8, 0.7)
put(impact(), at("a2", "p13") - 0.2, 0.6)
put(impact(), at("a4", "n6") - 0.1, 1.0)
put(impact(), at("a6", "q3") - 0.05, 0.6)
put(impact(), at("a7", "m5") - 0.05, 0.6)
put(impact(2.6), at("a8", "c6") - 0.25, 1.0)
t0 = at("a5", "e4", "e") + 0.55
for n in range(3):
    for k in range(8): put(tick(), t0 + 0.35 + n * 0.85 + k * 0.065, 0.25)
    put(tick(0.08), t0 + 0.35 + n * 0.85 + 0.56, 0.6)
for n in range(6): put(tick(0.09), at("a5", "e5", "e") - 0.5 + n * 0.3 + 0.04, 0.7)
put(tick(0.12), T["total"] - 0.62, 0.9)
save("efeitos.wav", S, S, 0.5)
print("audio ok")
