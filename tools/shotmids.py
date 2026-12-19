# render-time midpoints of every shot (for contact sheets): python3 tools/shotmids.py [frac]
import json, re, sys
W = json.load(open('src/timeline.json'))['warp']
def fwd(t):
    for a, b in zip(W, W[1:]):
        if t <= b[0]: return a[1] + (t - a[0]) / max(1e-6, b[0] - a[0]) * (b[1] - a[1])
    return t - W[-1][0] + W[-1][1]
fr = float(sys.argv[1]) if len(sys.argv) > 1 else 0.5
shots = [(float(a), float(b), n) for a, b, n in re.findall(r"shot\(([\d.]+), ([\d.]+), '([^']+)'", open('src/story.js').read())]
print(','.join('%.2f' % fwd(a + (b - a) * fr) for a, b, n in shots))
