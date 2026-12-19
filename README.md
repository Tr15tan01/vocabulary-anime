# English After Dark — Alto · Ep. 3: "The Wallet"

A vertical (1080×1920, 30 fps) 3D anime-style short for TikTok, Reels and YouTube Shorts. It is rendered entirely in code with three.js running in headless Chromium.

**Final video:** `release/english-after-dark-alto-ep3-the-wallet.mp4`

> Standing style rules (no white glow on faces, Georgian under every line, etc.) live in `CLAUDE.md`. The slow-motion wallet drop is a render-time insert set in `voice/retime.py` (`INSERTS`).

## How it works
| Part | Where | Notes |
|---|---|---|
| World | `src/world.js`, `src/town.js` | Sunny small-town main street: colourful 3–4 storey buildings with white trims and cornices, storefronts with displays, striped awnings, shop signs, glossy windows, leafy trees, globe lamps, hydrants, hills and clouds. Also the intersection, the plaza, the HQ tower, the reception and the executive office |
| Cars | `src/carsReal.js`, `src/cars.js` | Detailed procedural family sedan, hatchback, SUV and taxi. Each has a lofted body with wheel arches, a glass cabin with pillars, an interior with a stickman driver, a chrome grille, LED headlights, wraparound tail lights, 5-twin-spoke alloys and clear-coat paint. The car that brakes for Alto uses a close-up "hero" detail level (`{ hero: true }`: panel gaps, wipers, chrome window trim, antenna, twin exhausts, honeycomb intake, tyre tread, lug nuts, dashboard screen). Parked cars line both kerbs in a marked parking lane. Plus the three.js Ferrari model. Look-dev page: `src/carlab.html` |
| Characters | `src/character.js`, `src/stylize.js` | "3D toy stickman" style: a big white vinyl head with a drawn, animated face (blinks, lids, brows, lip-sync mouth), hood or hair, and white glove hands. Alto's hood is a parametric fabric shell with a rolled hem, seams, lining, drawstrings and a drape onto the shoulders. It sits on Microsoft Rocketbox bodies (MIT) with layered Biped animation. `tools/stylize_tex.py` recolours the clothes: green hoodie for Alto, navy suit and burgundy tie for the boss |
| Story & cameras | `src/story.js` | About 60 shots. Every camera is a deterministic function of time: orbits, cranes, whip pans, tilt-shift aerials and slow motion |
| Post-processing | `src/post.js` | Depth of field with tilt-shift, bloom, camera motion blur, ACES tone mapping and a warm grade |
| Captions | `src/overlay.js` | Large English lines revealed word by word, highlighted expressions, Georgian translation underneath, phone UI and the end card |
| Voice | `voice/` | ElevenLabs v3 voices (`tts_el.py`). `retime.py` shortens long pauses, re-times `src/timeline.json` and writes a story time-warp so the shots stretch to fit the takes. Viseme analysis is in `visemes.py` |
| Music & SFX | `audio/` | `music.py` writes MIDI for each scene (lo-fi, action, suspense, comedy, piano and strings) and renders it with FluidSynth. `mix.py` synthesises most SFX (the tyre screech is a real recording, `audio/sfx/tire_screech.mp3`), ducks the music under the voice and normalises to −14 LUFS |

## Render
```bash
python3 -m http.server 8123 &
node tools/render.mjs out/frames 0.6667 0 4606          # or split the range across several workers
python3 audio/music.py && python3 audio/mix.py
ffmpeg -framerate 30 -i out/frames/f_%05d.jpg -i audio/mix.wav -vf scale=1080:1920:flags=lanczos -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest out.mp4
```
`assets/` is not committed because of its size. It needs:
- Rocketbox avatars and animations from github.com/microsoft/Microsoft-Rocketbox, with textures converted to JPG/PNG under `assets/rb/<Avatar>/`;
- `ferrari.glb` from the three.js examples;
- run `python3 tools/stylize_tex.py /tmp` once to create the stylised body textures.

Credits: Microsoft Rocketbox (MIT), three.js (MIT), voices by ElevenLabs, FluidR3_GM soundfont (MIT).
