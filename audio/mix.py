# Mix: voices (timeline) + music sections (level per section, ducked under speech) + synthesized SFX -> mix.wav
import numpy as np, soundfile as sf, json, os, subprocess
from scipy import signal
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from warp import W, DURATION
SR = 48000; DUR = DURATION; N = int(DUR * SR)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
rng = np.random.default_rng(3)
def sec(t): return int(t * SR)
def lp(x, f, o=2): b, a = signal.butter(o, f / (SR / 2), 'low'); return signal.lfilter(b, a, x, axis=0)
def hp(x, f, o=2): b, a = signal.butter(o, f / (SR / 2), 'high'); return signal.lfilter(b, a, x, axis=0)
def bp(x, f1, f2, o=2): b, a = signal.butter(o, [f1 / (SR / 2), f2 / (SR / 2)], 'band'); return signal.lfilter(b, a, x, axis=0)
def env(n, a, d): e = np.ones(n); na = max(1, int(a * SR)); nd = max(1, int(d * SR)); e[:na] = np.linspace(0, 1, na); e[-nd:] *= np.linspace(1, 0, nd); return e
def add(buf, x, t, g=1.0, pan=0.0, render_time=False):   # t in story time unless render_time
    i = sec(t if render_time else W(t)); x = np.asarray(x)
    if x.ndim == 1: x = np.stack([x * np.sqrt(0.5 * (1 - pan)), x * np.sqrt(0.5 * (1 + pan))], 1) * np.sqrt(2)
    j = min(N, i + len(x)); buf[i:j] += x[:j - i] * g

# ---------------- voice ----------------
TL = json.load(open(os.path.join(ROOT, 'src/timeline.json')))
voice = np.zeros((N, 2))
for L in TL['lines']:
    d, sr = sf.read(os.path.join(ROOT, 'voice', L['id'] + '.wav'))
    d = signal.resample_poly(d, SR, sr)
    d = hp(d, 80); d = d / (np.max(np.abs(d)) + 1e-9) * 0.5
    # light "room": short early reflections, more inside the office
    office = L['start'] > W(50.5) and L['start'] < W(106.9)
    rv = np.zeros(int(0.09 * SR)); 
    for k, g in ((int(0.017 * SR), 0.18), (int(0.031 * SR), 0.12), (int(0.053 * SR), 0.08 if office else 0.04), (int(0.081 * SR), 0.05 if office else 0.02)): rv[k] = g
    rv[0] = 1.0; d = signal.fftconvolve(d, rv)[:len(d) + len(rv) - 1]
    pan = 0.0
    add(voice, d, L['start'], 1.0, pan, render_time=True)
# voice activity envelope for ducking
va = np.zeros(N)
for L in TL['lines']: va[sec(L['start'] - 0.12):sec(L['end'] + 0.25)] = 1
k = np.exp(-np.arange(int(0.25 * SR)) / (0.08 * SR)); k /= k.sum()
va_s = np.clip(signal.fftconvolve(va, k, 'same'), 0, 1)

# ---------------- music ----------------
MS = json.load(open(os.path.join(HERE, 'music/sections.json')))
LEVEL = {'hook': 0.16, 'lofi1': 0.16, 'chase': 0.2, 'plaza': 0.17, 'hq': 0.17, 'reveal': 0.17, 'awk': 0.18, 'emo': 0.18, 'end': 0.15}
DUCK = {'chase': 0.45, 'emo': 0.55}   # music gain while speaking (default 0.42)
LOFI = {'lofi1', 'plaza', 'hq', 'end'}
music = np.zeros((N, 2))
for m in MS:
    d, sr = sf.read(os.path.join(HERE, 'music', m['name'] + '.wav'))
    if sr != SR: d = signal.resample_poly(d, SR, sr)
    if m['name'] in LOFI:   # lo-fi colour: band limit, gentle saturation, wow, vinyl crackle
        d = lp(d, 4800); d = hp(d, 90); d = np.tanh(d * 1.6) / 1.6
        cr = (rng.random(len(d)) < 0.0009) * rng.normal(0, 0.25, len(d)); cr = hp(cr, 1500)
        d = d + np.stack([cr, cr], 1) * 0.12 + np.stack([rng.normal(0, 0.004, len(d))] * 2, 1)
    rms = np.sqrt(np.mean(d[:int((m['end'] - m['start']) * SR)] ** 2)) + 1e-9
    d = d / rms * LEVEL[m['name']] * 0.25
    L = int((m['end'] - m['start'] + (0.05 if m['name'] == 'reveal' else 0.5)) * SR); d = d[:L]
    fi = 0.02 if m['name'] in ('hook', 'chase', 'reveal') else 0.35
    d *= env(len(d), fi, 0.05 if m['name'] == 'reveal' else 0.5)[:, None]
    if m['name'] == 'awk':   # flashback moment stays quiet, music enters after
        e = np.ones(len(d)); a = sec(W(55.0) - m['start']); e[:a] = 0; e[a:a + sec(0.4)] = np.linspace(0, 1, sec(0.4)); d *= e[:, None]
    seg = np.zeros((N, 2)); add(seg, d, m['start'], render_time=True)
    dk = DUCK.get(m['name'], 0.42)
    music += seg * (1 - va_s * (1 - dk))[:, None]
# slow-motion orbit: music muffled (low-pass) and dipped, then back
a_, b_ = sec(9.05), sec(11.75)
muf = lp(music[a_:b_], 700, 2); k_ = np.ones(b_ - a_); fd = sec(0.25); k_[:fd] = np.linspace(0, 1, fd); k_[-fd:] = np.linspace(1, 0, fd)
music[a_:b_] = music[a_:b_] * (1 - k_[:, None]) + muf * 0.75 * k_[:, None]
# emotional build: lift the emo section towards the end
t = np.arange(N) / SR
music *= (1 + 0.3 * np.clip((t - W(88)) / (W(106) - W(88)), 0, 1) * (t < W(107)))[:, None]
# end fade
music *= np.clip((DUR - t) / 1.5, 0, 1)[:, None]

# ---------------- sfx ----------------
sfx = np.zeros((N, 2))
def noise(d): return rng.normal(0, 1, int(d * SR))
def tone(f, d, ph=0): tt = np.arange(int(d * SR)) / SR; return np.sin(2 * np.pi * f * tt + ph)
def whoosh(d, f0=300, f1=3000, g=0.5):
    x = noise(d); n = len(x); out = np.zeros(n); fs = np.geomspace(f0, f1, 8)
    for i in range(8): seg = slice(i * n // 8, (i + 1) * n // 8); out[seg] = bp(x, fs[i] * 0.7, fs[i] * 1.3)[seg]
    return out * np.sin(np.linspace(0, np.pi, n)) ** 2 * g
def thud(f=70, d=0.35, g=1.0): tt = np.arange(int(d * SR)) / SR; return (np.sin(2 * np.pi * f * tt * (1 - 0.4 * tt / d)) * np.exp(-tt * 14) + lp(noise(d), 900) * 0.3 * np.exp(-tt * 40)) * g
def step(g=0.3, bright=1.0): tt = np.arange(int(0.12 * SR)) / SR; return (lp(noise(0.12), 1200 * bright) * np.exp(-tt * 45) + np.sin(2 * np.pi * 90 * tt) * np.exp(-tt * 60) * 0.6) * g
def buzz(d=0.5): tt = np.arange(int(d * SR)) / SR; return np.sign(np.sin(2 * np.pi * 160 * tt)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 6 * tt))) * 0.08 * env(len(tt), 0.01, 0.05)
def chime(fs=(1318, 1760), d=0.9): x = sum(tone(f, d) * np.exp(-np.arange(int(d * SR)) / SR * 5) * (0.5 if i else 1) for i, f in enumerate(fs)); return x * 0.15
# city ambience (street scenes): traffic rumble + air + distant horns
def city(d, g):
    x = lp(noise(d), 300) * 0.5 + bp(noise(d), 500, 2500) * 0.08
    rum = lp(noise(d), 120) * (0.6 + 0.4 * np.sin(np.arange(len(x)) / SR * 0.7))
    return (x + rum * 0.8) * g
for a, b, g in ((0, 20.6, 0.05), (20.6, 41.8, 0.04), (41.8, 50.5, 0.02), (106.9, 130.4, 0.045)):
    c = city(W(b) - W(a), g); c *= env(len(c), 0.3, 0.4); L_ = city(W(b) - W(a), g) * env(len(c), 0.3, 0.4); add(sfx, np.stack([c, L_], 1), a)
# office room tone
rt = lp(noise(W(106.9) - W(50.5)), 200) * 0.012; add(sfx, rt * env(len(rt), 0.5, 0.5), 50.5)
# passing cars (whoosh pass-bys) during street
for tp in (1.2, 5.6, 9.8, 12.6, 15.0, 22.0, 27.5, 33.8, 39.6, 108.0, 114.5): add(sfx, lp(whoosh(1.6, 150, 900, 0.18), 1200), tp, 1.0, rng.uniform(-0.6, 0.6))
# footsteps: walk (scene 1), run (chase)
for k in range(int((7.7 - 2.8) / 0.52)): add(sfx, step(0.10), 2.8 + k * 0.52, 1.0, 0.1)
for k in range(int((20.6 - 13.9) / 0.19)):
    tt = 13.9 + k * 0.19
    if 17.6 < tt < 19.5: continue
    add(sfx, step(0.16, 1.3), tt)
for k in range(5): add(sfx, step(0.14, 1.3), 20.6 + k * 0.2)
# notification buzzes / chimes
add(sfx, buzz(0.45), 3.32); add(sfx, chime(), 3.36, 0.8)
add(sfx, buzz(0.35), 12.12); add(sfx, buzz(0.35), 12.55); add(sfx, chime((1568, 2093)), 12.15, 0.8)
add(sfx, buzz(0.4), 110.4); add(sfx, chime((1046, 1568, 2093)), 110.45, 0.9)
# wallet drop sequence (render time, see story S1d1-3): slip -> slow-motion orbit (sub drop, heartbeat, slowed air) -> heavy landing
add(sfx, (bp(noise(0.25), 400, 2500) * env(int(0.25 * SR), 0.02, 0.15)) * 0.12, 8.85, render_time=True)              # leather slides out of the pocket
add(sfx, thud(38, 1.6, 0.7), 9.1, render_time=True); add(sfx, whoosh(1.0, 3000, 150, 0.22), 8.95, render_time=True)   # time slows
add(sfx, lp(whoosh(2.4, 500, 120, 0.3), 600), 9.15, render_time=True)                                                   # slowed air
for hb in (9.55, 10.45, 11.3): add(sfx, thud(48, 0.35, 0.55), hb, render_time=True); add(sfx, thud(44, 0.3, 0.35), hb + 0.22, render_time=True)
add(sfx, thud(58, 0.9, 1.0), 11.8, render_time=True); add(sfx, lp(noise(0.08), 2200) * np.exp(-np.arange(int(0.08 * SR)) / SR * 50) * 0.45, 11.8, render_time=True)
add(sfx, thud(140, 0.12, 0.25), 12.02, render_time=True)                                                                # little bounce
add(sfx, thud(120, 0.15, 0.3), 9.95)   # pickup
# bike bell + whoosh
for k in range(2): add(sfx, (tone(2700, 0.4) + 0.6 * tone(3400, 0.4)) * np.exp(-np.arange(int(0.4 * SR)) / SR * 9) * 0.1, 15.45 + k * 0.16, 1.0, 0.4)
add(sfx, whoosh(0.7, 400, 2500, 0.35), 15.75, 1.0, -0.3)
# tire screech + horn
tt = np.arange(int(0.75 * SR)) / SR
# real tyre screech (owner-provided recording, audio/sfx/tire_screech.mp3)
_ts = os.path.join(HERE, 'sfx', 'tire_screech.mp3')
_raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', _ts, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
scr = np.frombuffer(_raw, dtype=np.float32).reshape(-1, 2).astype(np.float64); scr = scr / (np.abs(scr).max() + 1e-9) * 0.55
add(sfx, scr, 16.62)
hn = (np.sign(np.sin(2 * np.pi * 415 * tt[:int(0.55 * SR)])) * 0.5 + np.sign(np.sin(2 * np.pi * 523 * tt[:int(0.55 * SR)])) * 0.5); hn = lp(hn, 2500) * env(len(hn), 0.01, 0.05) * 0.16
add(sfx, hn, 17.05)
# headphones clack, puddle splash, slip squeak
add(sfx, (bp(noise(0.08), 2000, 6000) * np.exp(-np.arange(int(0.08 * SR)) / SR * 60)) * 0.35, 18.35)
add(sfx, whoosh(0.5, 600, 2000, 0.25), 17.75)
sp = bp(noise(0.7), 300, 5000) * np.exp(-np.arange(int(0.7 * SR)) / SR * 6) * 0.35; add(sfx, sp, 18.95)
tt = np.arange(int(0.25 * SR)) / SR; add(sfx, np.sin(2 * np.pi * (1800 + 900 * tt / 0.25) * tt) * env(len(tt), 0.01, 0.08) * 0.08, 19.6)
# reveal: rising whoosh -> hit, silence, flashback whooshes
add(sfx, whoosh(1.2, 200, 4000, 0.3), 51.45); add(sfx, thud(50, 1.2, 0.8) + lp(noise(1.2), 4000) * np.exp(-np.arange(int(1.2 * SR)) / SR * 5) * 0.2, 52.62)
for tp in (53.62, 54.07, 54.52): add(sfx, whoosh(0.45, 3000, 300, 0.3), tp); add(sfx, hp(noise(0.03), 3000) * 0.3, tp + 0.03)
add(sfx, whoosh(0.6, 300, 1500, 0.2), 55.0)
# door click office entry
add(sfx, (bp(noise(0.04), 1500, 5000) * np.exp(-np.arange(int(0.04 * SR)) / SR * 90)) * 0.3, 50.55)
# chair swivel squeak
tt = np.arange(int(0.5 * SR)) / SR; add(sfx, np.sin(2 * np.pi * (700 + 200 * np.sin(tt * 9)) * tt) * env(len(tt), 0.05, 0.2) * 0.03, 51.2)
# headphones on (soft rustle), whoosh into crane, title hit + shimmer
add(sfx, bp(noise(0.3), 800, 4000) * env(int(0.3 * SR), 0.05, 0.2) * 0.08, 109.7)
add(sfx, whoosh(2.5, 200, 1800, 0.2), 114.5)
add(sfx, whoosh(0.8, 300, 2500, 0.18), 118.7)
for i in range(12): add(sfx, (tone(1568 + 110 * (i % 4), 0.12) * np.exp(-np.arange(int(0.12 * SR)) / SR * 30)) * 0.05, 118.9 + 0.45 + i * 0.42 + 0.05)
add(sfx, whoosh(0.6, 2500, 300, 0.15), 130.1); add(sfx, thud(55, 1.5, 0.6), 130.4); sh = sum(tone(f, 2.5) * np.exp(-np.arange(int(2.5 * SR)) / SR * 1.5) for f in (1046, 1318, 1568, 2093)) * 0.05; add(sfx, sh, 130.6)

# ---------------- master ----------------
mix = voice * 1.0 + music + sfx * 1.0
peak = np.max(np.abs(mix)); print('peak pre', peak)
sf.write(os.path.join(HERE, 'mix_raw.wav'), mix / max(1.0, peak) * 0.95, SR, subtype='PCM_24')
for nm, x in (('stem_voice', voice), ('stem_music', music), ('stem_sfx', sfx)): sf.write(os.path.join(HERE, nm + '.wav'), np.clip(x, -1, 1), SR, subtype='PCM_24')
# loudness: two-pass loudnorm to -14 LUFS, -1.5 dBTP
r = subprocess.run(['ffmpeg', '-hide_banner', '-i', os.path.join(HERE, 'mix_raw.wav'), '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
js = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
af = f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', os.path.join(HERE, 'mix_raw.wav'), '-af', af + ',aresample=48000', '-c:a', 'pcm_s24le', os.path.join(HERE, 'mix.wav')], check=True)
print('measured', js['input_i'], js['input_tp'])
