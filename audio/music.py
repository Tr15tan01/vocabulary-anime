# Generates the score: one MIDI per section -> FluidSynth (FluidR3_GM) -> section WAVs (48 kHz stereo)
import mido, random, subprocess, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'music'); os.makedirs(OUT, exist_ok=True)
SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
R = random.Random(7)
N = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def nt(s):  # 'C4' -> midi
    name, octv = (s[:-1], int(s[-1])); return 12 * (octv + 1) + N[name]
def chord(root, kind, octv=3):
    r = nt(root + str(octv)); iv = {'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], '7': [0, 4, 7, 10], 'maj': [0, 4, 7], 'm': [0, 3, 7], 'sus': [0, 5, 7], 'add9': [0, 4, 7, 14], 'm9': [0, 3, 7, 10, 14], 'maj9': [0, 4, 7, 11, 14]}[kind]
    return [r + i for i in iv]

class Song:
    def __init__(s, bpm, length): s.bpm = bpm; s.len = length; s.ev = {}; s.prog = {}
    def beats(s): return s.len * s.bpm / 60
    def inst(s, ch, prog, vol=100, pan=64, rev=40, cho=0): s.prog[ch] = (prog, vol, pan, rev, cho)
    def n(s, ch, beat, dur, note, vel):
        if beat >= s.beats() or vel <= 0: return
        dur = min(dur, s.beats() - beat - 0.01)
        s.ev.setdefault(ch, []).append((beat, 1, note, max(1, min(127, int(vel))))); s.ev[ch].append((beat + max(0.02, dur), 0, note, 0))
    def cc(s, ch, beat, num, val): s.ev.setdefault(ch, []).append((beat, 2, num, int(val)))
    def save(s, path):
        mf = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); mf.tracks.append(tr)
        tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(s.bpm)))
        allev = []
        for ch, (p, v, pan, rev, cho) in s.prog.items():
            tr.append(mido.Message('program_change', channel=ch, program=p)) if ch != 9 else None
            for c, val in ((7, v), (10, pan), (91, rev), (93, cho)): tr.append(mido.Message('control_change', channel=ch, control=c, value=val))
        for ch, evs in s.ev.items():
            for (b, typ, a, v) in evs: allev.append((b, typ, ch, a, v))
        allev.sort(key=lambda e: (e[0], e[1] != 0))
        last = 0
        for b, typ, ch, a, v in allev:
            tk = int(round(b * 480)); d = max(0, tk - last); last = max(last, tk)
            if typ == 1: tr.append(mido.Message('note_on', channel=ch, note=a, velocity=v, time=d))
            elif typ == 0: tr.append(mido.Message('note_off', channel=ch, note=a, velocity=0, time=d))
            else: tr.append(mido.Message('control_change', channel=ch, control=a, value=v, time=d))
        mf.save(path)

def hv(v, j=10): return v + R.randint(-j, j)

# ---------------- section writers ----------------
def lofi(length, bpm=82, key='C', bright=1.0, drums=True, intro=0.0, prog=None):
    s = Song(bpm, length)
    s.inst(0, 4, 92, 50, 50)      # rhodes
    s.inst(1, 33, 100, 64, 20)    # fingered bass
    s.inst(2, 24, 70, 84, 50)     # nylon guitar
    s.inst(3, 89, 60, 40, 70)     # warm pad
    s.inst(9, 0, 92, 64, 20)
    prog = prog or [('F', 'maj9'), ('E', 'm7'), ('D', 'm9'), ('C', 'maj9')]
    bars = int(s.beats() // 4) + 1
    for bar in range(bars):
        b0 = bar * 4; r, k = prog[bar % len(prog)]
        ch = chord(r, k, 3)
        sw = 0.1
        # rhodes: lazy chord on 1 and the "and" of 2
        for i, nn in enumerate(ch): s.n(0, b0 + i * 0.03, 1.9, nn + 12, hv(62 * bright)); s.n(0, b0 + 2.5 + sw + i * 0.03, 1.4, nn + 12, hv(52 * bright))
        s.n(3, b0, 4.0, ch[0] + 12, 40); s.n(3, b0, 4.0, ch[2] + 12, 36)
        # bass
        root = nt(r + '2')
        for (bb, d, o) in ((0, 1.4, 0), (1.5 + sw, 0.4, 0), (2.5 + sw, 0.9, 7 if bar % 2 else 12), (3.5 + sw, 0.4, 0)): s.n(1, b0 + bb, d, root + o, hv(85))
        # guitar melody snippets every other bar
        if bar % 2 == 1 and b0 >= intro * bpm / 60:
            mel = [ch[-1] + 12, ch[-2] + 12, ch[1] + 12, ch[2] + 12]
            for i, m in enumerate(mel): s.n(2, b0 + 1 + i * 0.5 + (sw if i % 2 else 0), 0.6, m, hv(58 * bright))
        if drums and b0 >= intro * bpm / 60:
            s.n(9, b0, 0.2, 36, hv(88)); s.n(9, b0 + 2.5 + sw, 0.2, 36, hv(70)); s.n(9, b0 + 1, 0.2, 38, hv(70)); s.n(9, b0 + 3, 0.2, 38, hv(74))
            for h in range(8): s.n(9, b0 + h * 0.5 + (sw if h % 2 else 0), 0.1, 42, hv(48 if h % 2 else 60, 8))
    return s

def hook(length):   # tense tick-tock + pulse into lo-fi
    s = Song(120, length); s.inst(0, 48, 90, 64, 60); s.inst(1, 38, 100); s.inst(9, 0, 100)
    bt = s.beats()
    for i in range(int(bt)):
        s.n(9, i, 0.1, 37 if i % 2 else 76, hv(80))  # rim / woodblock tick-tock
        s.n(1, i, 0.4, nt('D2'), hv(80 + i * 3))
    s.n(0, 0, bt, nt('D4'), 60); s.n(0, 0, bt, nt('A4'), 55); s.n(0, 2, bt, nt('C5'), 50)
    for i in range(4): s.cc(0, i * bt / 4, 11, 60 + i * 20)
    return s

def chase(length):
    s = Song(150, length)
    s.inst(0, 48, 105, 50, 40)   # strings staccato
    s.inst(1, 38, 110, 64, 10)   # synth bass
    s.inst(2, 61, 95, 76, 50)    # brass
    s.inst(3, 30, 70, 40, 30)    # distortion guitar
    s.inst(9, 0, 115, 64, 25)
    prog = ['D', 'D', 'A#', 'C']
    bars = int(s.beats() // 4) + 1
    for bar in range(bars):
        b0 = bar * 4; r = prog[bar % 4]; root = nt(r + '2') if r != 'A#' else nt('A#1')
        for i in range(16): s.n(1, b0 + i * 0.25, 0.2, root + (12 if i % 4 == 2 else 0), hv(95))
        m = chord(r, 'm' if r == 'D' else 'maj', 4)
        for i in range(8): s.n(0, b0 + i * 0.5, 0.2, m[i % 3] + (12 if i >= 4 else 0), hv(88))
        if bar % 2 == 0:
            for nn in m: s.n(2, b0, 0.5, nn, 100); s.n(2, b0 + 1.5, 1.5, nn + 2 if False else nn, 92)
        for nn in (root + 12, root + 19): s.n(3, b0, 3.8, nn, 60)
        # drums: driving
        for k in (0, 0.75, 1.5, 2.5, 3.0): s.n(9, b0 + k, 0.2, 36, hv(110))
        for k in (1, 3): s.n(9, b0 + k, 0.2, 38, hv(112))
        for h in range(8): s.n(9, b0 + h * 0.5, 0.1, 42, hv(70))
        if bar % 2 == 1: [s.n(9, b0 + 3 + i * 0.25, 0.2, [50, 48, 47, 45][i], hv(100)) for i in range(4)]
        if bar % 4 == 0: s.n(9, b0, 1, 49, 110)
    return s

def reveal(length):   # suspense swell into the hit
    s = Song(60, length); s.inst(0, 48, 100, 64, 80); s.inst(1, 47, 110); s.inst(2, 89, 80)
    bt = s.beats()
    for nn in (nt('C3'), nt('C#4'), nt('G4')): s.n(0, 0, bt, nn, 70)
    s.n(2, 0, bt, nt('C2'), 80)
    for i in range(int(bt * 6)): s.n(1, i / 6, 0.15, nt('C2'), 40 + i * 3)   # timpani roll crescendo
    for i in range(8): s.cc(0, i * bt / 8, 11, 50 + i * 10)
    return s

def awkward(length):  # light comedic pizzicato
    s = Song(112, length); s.inst(0, 45, 100, 50, 40); s.inst(1, 71, 80, 80, 40); s.inst(2, 32, 95); s.inst(9, 0, 70)
    prog = [('C', 'maj'), ('A', 'm'), ('F', 'maj'), ('G', 'maj')]
    bars = int(s.beats() // 4) + 1
    for bar in range(bars):
        b0 = bar * 4; r, k = prog[bar % 4]; ch = chord(r, k, 4)
        for i in range(4): s.n(0, b0 + i, 0.3, ch[i % 3] if i % 2 == 0 else ch[(i + 1) % 3] + 0, hv(80))
        s.n(2, b0, 0.8, nt(r + '2'), 90); s.n(2, b0 + 2, 0.8, nt(r + '2') + 7, 85)
        if bar % 2 == 1: [s.n(1, b0 + 0.5 + i * 0.5, 0.35, ch[-1] + 12 - i * 2, hv(70)) for i in range(3)]
        s.n(9, b0 + 1, 0.1, 75, 60); s.n(9, b0 + 3, 0.1, 75, 60)
    return s

def emotional(length):   # piano + strings, slow build, peak near the end
    s = Song(72, length)
    s.inst(0, 0, 105, 64, 70)    # piano
    s.inst(1, 48, 90, 50, 80)    # strings
    s.inst(2, 42, 85, 76, 70)    # cello
    s.inst(3, 49, 70, 40, 90)    # slow strings high
    s.inst(9, 0, 60)
    prog = [('A', 'm'), ('F', 'maj'), ('C', 'maj'), ('G', 'maj')]
    bt = s.beats(); bars = int(bt // 4) + 1
    for bar in range(bars):
        b0 = bar * 4; r, k = prog[bar % 4]; ch = chord(r, k, 3)
        prog_u = b0 / bt
        # piano arpeggio 8ths
        arp = [ch[0], ch[1] + 12, ch[2] + 12, ch[0] + 24, ch[2] + 12, ch[1] + 12, ch[0] + 12, ch[2]]
        for i, nn in enumerate(arp): s.n(0, b0 + i * 0.5, 0.9, nn, hv(52 + 14 * prog_u, 6))
        s.n(0, b0, 4, nt(r + '2'), 60)
        if prog_u > 0.15: s.n(2, b0, 4, nt(r + '2'), int(50 + 30 * prog_u))
        if prog_u > 0.3:
            for nn in ch: s.n(1, b0, 4, nn + 12, int(40 + 45 * prog_u))
        if prog_u > 0.55:
            mel = [ch[2] + 24, ch[1] + 24, ch[0] + 24, ch[1] + 24]
            for i, m in enumerate(mel): s.n(3, b0 + i, 1.0, m, int(40 + 50 * prog_u))
        if prog_u > 0.7 and bar % 2 == 0: s.n(9, b0, 0.5, 52 if bar % 4 == 0 else 51, 50)  # soft cymbal swell
    return s

import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from warp import W
SECTIONS = [  # name, start, end, writer (story time; warped to render time below)
    ('hook', 0.0, 2.8, lambda L: hook(L)),
    ('lofi1', 2.8, 14.1, lambda L: lofi(L, 84, intro=0.0)),
    ('chase', 14.1, 20.6, lambda L: chase(L)),
    ('plaza', 20.6, 41.8, lambda L: lofi(L, 88, prog=[('G', 'maj9'), ('D', 'maj'), ('E', 'm7'), ('C', 'maj9')], bright=0.9)),
    ('hq', 41.8, 50.5, lambda L: lofi(L, 92, prog=[('A', 'm9'), ('D', '7'), ('G', 'maj7'), ('C', 'maj7')], bright=0.85)),
    ('reveal', 50.5, 52.65, lambda L: reveal(L)),
    ('awk', 53.65, 65.4, lambda L: awkward(L)),
    ('emo', 65.4, 106.9, lambda L: emotional(L)),
    ('end', 106.9, 134.5, lambda L: lofi(L, 84, intro=1.0, bright=1.0)),
]
meta = []
for name, a, b, fn in SECTIONS:
    a, b = round(W(a), 3), round(W(b), 3)
    L = b - a + 1.2   # tail for crossfade
    song = fn(L); mid = os.path.join(OUT, name + '.mid'); wav = os.path.join(OUT, name + '.wav')
    song.save(mid)
    subprocess.run(['fluidsynth', '-ni', '-g', '0.7', '-r', '48000', '-F', wav, SF, mid], check=True, capture_output=True)
    meta.append({'name': name, 'start': a, 'end': b}); print('rendered', name, L)
json.dump(meta, open(os.path.join(OUT, 'sections.json'), 'w'), indent=1)
