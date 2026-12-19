# story-time -> render-time warp (see voice/retime.py); shots/SFX are authored in story time
import json, os
_TL = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src/timeline.json')))
_W = _TL.get('warp', [[0, 0], [1, 1]])
def W(t):
    if t <= _W[0][0]: return t - _W[0][0] + _W[0][1]
    for i in range(1, len(_W)):
        if t <= _W[i][0]:
            a, b = _W[i - 1], _W[i]; return a[1] + (t - a[0]) / max(1e-6, b[0] - a[0]) * (b[1] - a[1])
    return t - _W[-1][0] + _W[-1][1]
DURATION = _TL['duration']
