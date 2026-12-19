# per-line mouth data at 60 Hz: open amount (RMS env) + spectral shape -> viseme weights
import json, numpy as np, soundfile as sf
lines = json.load(open('voice/lines.json')); out = {}
for L in lines:
    a, sr = sf.read(f"voice/{L['id']}.wav"); a = a.astype(np.float32)
    hop = sr // 60; win = hop * 2; frames = []
    n = len(a) // hop
    rms = np.array([np.sqrt(np.mean(a[i*hop:i*hop+win]**2)+1e-9) for i in range(n)])
    ref = np.percentile(rms, 95) + 1e-6
    for i in range(n):
        seg = a[i*hop:i*hop+win]
        if len(seg) < win: seg = np.pad(seg, (0, win-len(seg)))
        sp = np.abs(np.fft.rfft(seg * np.hanning(win)))
        f = np.fft.rfftfreq(win, 1/sr)
        e = sp.sum() + 1e-9
        cen = (sp * f).sum() / e
        lo = sp[(f > 200) & (f < 900)].sum() / e; hi = sp[(f > 3000)].sum() / e
        o = float(np.clip((rms[i] / ref) ** 0.8, 0, 1.1))
        frames.append([round(o, 3), round(float(cen), 0), round(float(lo), 3), round(float(hi), 3)])
    # smooth open
    op = np.array([fr[0] for fr in frames]); k = np.array([.25, .5, .25]); op = np.convolve(op, k, 'same')
    for i, fr in enumerate(frames): fr[0] = round(float(op[i]), 3)
    out[L['id']] = frames
json.dump(out, open('voice/visemes.json', 'w'))
print('ok', sum(len(v) for v in out.values()))
