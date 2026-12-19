# ElevenLabs v3 voices (key injected by the session proxy). Writes voice/<id>.wav (24 kHz mono) + durations.json
import json, sys, subprocess, urllib.request, os
V = {"alto": "bIHbv24MWmeRgasZH58o",   # Will: young, chill, friendly
     "boss": "cjVigY5qzO86Huf0OWal",   # Eric: smooth, mature, classy
     "recep": "EXAVITQu4vr4xnSDxMaL",  # Sarah: warm, professional
     "narr": "nPczCjzI2devNBz1zQrb"}   # Brian: deep, warm narrator
TAG = {
 "a01": "[nervous] First real job interview... Please don't mess this up, bro.",
 "a02": "[shouting] Yo! Sir! You dropped something!",
 "a03": "[sighs] Ah, come on, man...",
 "a04": "[shouting] Hey! Wait up!",
 "a05": "[out of breath] Yo! Excuse me! I think this is yours, man.",
 "b06": "[surprised] My goodness! My wallet! Thank you so much.",
 "b07": "[relieved] Everything appears to be here. I cannot thank you enough.",
 "a08": "[casually] All good, man. Just doing my thing.",
 "b09": "[impressed] You went to quite some trouble to return it.",
 "a10": "[casually] Yeah, well... wouldn't want someone losing their stuff, right?",
 "b11": "[warmly] That's very decent of you.",
 "a12": "[happy] No worries. Have a good one!",
 "a13": "[panicked] Oh, crap. I'm late!",
 "r14": "[friendly] Good morning. You must be here for the interview?",
 "a15": "[out of breath] Yeah, that's me. Sorry I'm a little late.",
 "r16": "[friendly] That's quite alright. Please come this way.",
 "b17": "[calm] Good morning. Please, come in.",
 "a18": "[shocked] Wait... YOU?",
 "b19": "[chuckles] Ah! We meet again.",
 "a20": "[surprised] Hold up. You're the guy from the street?",
 "b21": "[amused] Indeed. And I believe you are here for an interview.",
 "a22": "[nervous laugh] Yeah... this is awkward.",
 "b23": "[thoughtful] Before we begin, I would like to tell you something.",
 "b24": "I have interviewed hundreds of candidates over the years.",
 "b25": "Many arrive with impressive résumés and carefully rehearsed answers.",
 "b26": "[sincere] But this morning, I witnessed something far more important.",
 "b27": "You had somewhere important to be. You were clearly in a hurry.",
 "b28": "[warmly] Yet you chose to help a stranger, without expecting anything in return.",
 "a29": "[embarrassed] Man, I mean... it was just a wallet.",
 "b30": "[thoughtful] Perhaps. But character is often revealed through the smallest decisions.",
 "b31": "[warmly] I would very much like to see what you could bring to our company.",
 "a32": "[hopeful] Wait... so, does this mean...?",
 "b33": "[smiling] Let's just say you've made an excellent first impression.",
 "a34": "[whispers] No way, bro...",
 "a35": "[happy] Guess today wasn't a waste of time.",
 "n36": "[warmly] Sometimes, the right opportunity finds you... when you're busy doing the right thing.",
}
lines = json.load(open("voice/lines.json")); only = set(sys.argv[1:]); out = {}
os.makedirs("voice/el", exist_ok=True)
for L in lines:
    if only and L["id"] not in only: continue
    body = json.dumps({"text": TAG[L["id"]], "model_id": "eleven_v3", "voice_settings": {"stability": 0.5}, "seed": 7}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{V[L['sp']]}?output_format=mp3_44100_128", data=body,
                                 headers={"xi-api-key": "proxy-injected", "Content-Type": "application/json"})
    mp3 = f"voice/el/{L['id']}.mp3"
    open(mp3, "wb").write(urllib.request.urlopen(req, timeout=180).read())
    # trim leading/trailing silence, 24 kHz mono wav
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", mp3, "-af",
                    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse",
                    "-ar", "24000", "-ac", "1", f"voice/{L['id']}.wav"], check=True)
    d = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f"voice/{L['id']}.wav"], capture_output=True, text=True).stdout)
    out[L["id"]] = round(d, 3); print(L["id"], out[L["id"]], flush=True)
d = json.load(open("voice/durations.json")) if only else {}
d.update(out); json.dump(d, open("voice/durations.json", "w"), indent=1)
print("TOTAL", round(sum(d.values()), 2))
