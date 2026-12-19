# story(old) time -> render time:  python3 tools/rt.py 108 115 ...
import json, sys
W = json.load(open('src/timeline.json'))['warp']
def fwd(t):
    for a, b in zip(W, W[1:]):
        if t <= b[0]: return a[1] + (t - a[0]) / max(1e-6, b[0] - a[0]) * (b[1] - a[1])
    return t - W[-1][0] + W[-1][1]
print(','.join(str(round(fwd(float(x)), 3)) for x in sys.argv[1:]))
