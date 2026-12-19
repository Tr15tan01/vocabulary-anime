# English After Dark — Alto · Ep. 3: "The Wallet"

A vertical (1080×1920, 30 fps) 3D anime-style short for TikTok, Reels and YouTube Shorts. It is rendered entirely in code with three.js running in headless Chromium.

**Final video:** `release/english-after-dark-alto-ep3-the-wallet.mp4`

## How it works
| Part | Where | Notes |
|---|---|---|
| World | `src/world.js` | Golden-hour avenue, glass towers with reflections, the intersection with the puddle, the plaza, the HQ tower, the reception and the executive office |
| Cars | `src/cars.js` | Procedural glossy clear-coat cars with brake-light glow on the road, plus the three.js Ferrari model |
| Characters | `src/character.js` | Microsoft Rocketbox avatars (MIT) with layered Biped animation, procedural breathing and blinks, head look-at, and facial blendshapes driven by the voice |
| Story & cameras | `src/story.js` | About 60 shots. Every camera is a deterministic function of time: orbits, cranes, whip pans, tilt-shift aerials and slow motion |
| Post-processing | `src/post.js` | Depth of field with tilt-shift, bloom, camera motion blur, ACES tone mapping and a warm grade |
| Captions | `src/overlay.js` | Large English lines revealed word by word, highlighted expressions, Georgian translation underneath, phone UI and the end card |
| Voice | `voice/` | Kokoro TTS (`tts.py`) and viseme analysis (`visemes.py`). Line timing is in `src/timeline.json` |
| Music & SFX | `audio/` | `music.py` writes MIDI for each scene (lo-fi, action, suspense, comedy, piano and strings) and renders it with FluidSynth. `mix.py` synthesises the SFX, ducks the music under the voice and normalises to −14 LUFS |

## Render
```bash
python3 -m http.server 8123 &
node tools/render.mjs out/frames 0.6667 0 3690          # or split the range across several workers
python3 audio/music.py && python3 audio/mix.py
ffmpeg -framerate 30 -i out/frames/f_%05d.jpg -i audio/mix.wav -vf scale=1080:1920:flags=lanczos -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest out.mp4
```
`assets/` is not committed because of its size. It needs:
- Rocketbox avatars and animations from github.com/microsoft/Microsoft-Rocketbox, with textures converted to JPG/PNG under `assets/rb/<Avatar>/`;
- `ferrari.glb` from the three.js examples;
- the Kokoro ONNX model and voices in `assets/tts/`.

Credits: Microsoft Rocketbox (MIT), three.js (MIT), Kokoro TTS (Apache-2.0), FluidR3_GM soundfont (MIT).
