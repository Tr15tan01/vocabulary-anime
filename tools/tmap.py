# print story(old) time + shot name for render times:  python3 tools/tmap.py 76 95 ...
import json, re, sys
W = json.load(open('src/timeline.json'))['warp']
def inv(t):
    for a, b in zip(W, W[1:]):
        if t <= b[1]: return a[0] + (t - a[1]) / max(1e-6, b[1] - a[1]) * (b[0] - a[0])
    return t - W[-1][1] + W[-1][0]
shots = [(float(a), float(b), n) for a, b, n in re.findall(r"shot\(([\d.]+), ([\d.]+), '([^']+)'", open('src/story.js').read())]
for x in sys.argv[1:]:
    o = inv(float(x)); n = next((s[2] for s in shots if s[0] <= o < s[1]), '?'); print(x, round(o, 2), n)
