import json, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro("assets/tts/kokoro-v1.0.onnx", "assets/tts/voices-v1.0.bin")
V = {"alto": ("am_puck", 1.08), "boss": ("am_michael", 0.98), "recep": ("af_heart", 1.0), "narr": ("am_fenrir", 0.9)}
lines = json.load(open("voice/lines.json"))
only = set(sys.argv[1:])
out = {}
for L in lines:
    if only and L["id"] not in only: continue
    v, sp = V[L["sp"]]
    txt = L["t"].replace("résumés", "resumes").replace("YOU", "you")
    parts = [p.strip() for p in txt.split("...") ]
    segs = []
    for i, p in enumerate(parts):
        if not p: continue
        a, sr = k.create(p + ("..." if i < len(parts)-1 else ""), voice=v, speed=sp, lang="en-us")
        a = np.asarray(a, dtype=np.float32); idx = np.where(np.abs(a) > 0.01)[0]; a = a[max(0, idx[0]-480): idx[-1]+1200]
        segs.append(a)
        if i < len(parts)-1: segs.append(np.zeros(int(sr*0.38), np.float32))
    s = np.concatenate(segs)
    # trim silence
    th = 0.01; idx = np.where(np.abs(s) > th)[0]
    s = s[max(0, idx[0]-int(.03*sr)): idx[-1]+int(.08*sr)]
    sf.write(f"voice/{L['id']}.wav", s, sr)
    out[L["id"]] = round(len(s)/sr, 3)
    print(L["id"], v, out[L["id"]], flush=True)
d = json.load(open("voice/durations.json")) if only else {}
d.update(out); json.dump(d, open("voice/durations.json", "w"), indent=1)
print("TOTAL", round(sum(d.values()), 2))
