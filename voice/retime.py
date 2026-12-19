# 1) shorten long internal pauses in voice/<id>.wav  2) re-time timeline.json from timeline_base.json with a story time-warp
import json, numpy as np, soundfile as sf
B = json.load(open('src/timeline_base.json'))
MAXP, KEEP = 0.46, 0.40           # pauses longer than MAXP shrink to KEEP
dur = {}
for L in B['lines']:
    x, sr = sf.read(f"voice/{L['id']}.wav"); x = x if x.ndim == 1 else x.mean(1)
    w = int(sr * 0.01); n = len(x) // w
    db = 20 * np.log10(np.sqrt((x[:n * w].reshape(n, w) ** 2).mean(1) + 1e-12))
    sil = db < -38; cuts = []; s = None
    for i, v in enumerate(list(sil) + [False]):
        if v and s is None: s = i
        if not v and s is not None:
            if (i - s) * 0.01 > MAXP and s > 0 and i < n: cuts.append((s * w, i * w))
            s = None
    if cuts:
        out = []; p = 0; fd = int(sr * 0.01)
        for a, b in cuts:
            mid = (a + b) // 2; h = int(KEEP * sr / 2)
            out.append(x[p:mid - h]); p = mid + h
        out.append(x[p:]); y = out[0]
        for seg in out[1:]:
            r = np.linspace(0, 1, fd); y = np.concatenate([y[:-fd], y[-fd:] * (1 - r) + seg[:fd] * r, seg[fd:]])
        x = y; sf.write(f"voice/{L['id']}.wav", x, sr)
    dur[L['id']] = round(len(x) / sr, 3)
json.dump(dur, open('voice/durations.json', 'w'), indent=1)

# ---- new starts: never before old start + accumulated shift, never overlapping previous line
lines = B['lines']; new = []; shift = 0.0; prev_end = 0; prev_sp = None
for L in lines:
    gap = 0.35 if L['sp'] == prev_sp else 0.28
    st = max(L['start'] + shift, prev_end + gap); shift = st - L['start']
    new.append(st); prev_end = st + dur[L['id']]; prev_sp = L['sp']
# knots old->new at line starts; stretch only outside pinned (action) intervals
PIN = [(14.1, 20.6), (53.65, 55.0), (106.9, 110.4), (113.55, 999)]
olds = [0.0] + [L['start'] for L in lines]; news = [0.0] + new
def pinned_len(a, b): return sum(max(0, min(b, q) - max(a, p)) for p, q in PIN)
warp = []
for i in range(len(olds) - 1):
    a, b, A, Bn = olds[i], olds[i + 1], news[i], news[i + 1]
    extra = (Bn - A) - (b - a); free = (b - a) - pinned_len(a, b)
    # breakpoints inside [a,b] at pin edges
    pts = sorted({a, b, *[p for p, q in PIN if a < p < b], *[q for p, q in PIN if a < q < b]})
    T = A
    for j in range(len(pts) - 1):
        u, v = pts[j], pts[j + 1]; warp.append([round(u, 4), round(T, 4)])
        isp = pinned_len(u, v) > 1e-6
        T += (v - u) + (0 if isp or free <= 0 else extra * (v - u) / free)
warp.append([olds[-1], news[-1]])
end_old = B['duration']; end_new = news[-1] + (end_old - olds[-1]); warp.append([end_old, round(end_new, 4)])
# ---- cinematic inserts: extra render time inside a story interval (story knots -> gained seconds), e.g. the slow-motion wallet drop
INSERTS = [[(7.7, 0.0), (8.0, 1.1), (8.6, 2.9), (9.0, 3.8)]]
def W0(o):
    for a, b in zip(warp, warp[1:]):
        if o <= b[0]: return a[1] + (o - a[0]) / max(1e-9, b[0] - a[0]) * (b[1] - a[1])
    return o - warp[-1][0] + warp[-1][1]
def gain(o):
    g = 0.0
    for ins in INSERTS:
        if o <= ins[0][0]: continue
        if o >= ins[-1][0]: g += ins[-1][1]; continue
        for (a, ga), (b, gb) in zip(ins, ins[1:]):
            if a <= o <= b: g += ga + (o - a) / (b - a) * (gb - ga); break
    return g
render_gain = [(W0(ins[-1][0]), ins[-1][1]) for ins in INSERTS]          # lines starting after an insert shift by its total
knots = sorted({round(k[0], 4) for k in warp} | {round(o, 4) for ins in INSERTS for o, _ in ins})
warp = [[o, round(W0(o) + gain(o), 4)] for o in knots]
shiftR = lambda r: r + sum(g for at, g in render_gain if r >= at - 1e-6)
new = [shiftR(st) for st in new]
end_new = warp[-1][1]
T = dict(B); T['lines'] = []
for L, st in zip(lines, new): T['lines'].append({**L, 'start': round(st, 3), 'end': round(st + dur[L['id']], 3)})
T['warp'] = warp; T['duration'] = round(end_new, 3)
json.dump(T, open('src/timeline.json', 'w'), ensure_ascii=False, indent=1)
print('duration', T['duration'], 'speech', round(sum(dur.values()), 2))
for L in T['lines']: print(L['id'], L['start'], L['end'])
