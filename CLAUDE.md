# Project rules (English After Dark — Alto)

These are the owner's standing style decisions. Keep them in every future change and render.

## Characters
- **No white glow on faces/heads.** The toy heads are a soft off-white (`HEAD_COL` in `src/stylize.js`), matte-ish,
  with no sheen. Bloom only picks up real hot spots (`uThr` in `src/post.js` ≥ 1.7). Never brighten the heads,
  add sheen/rim light to them, or lower the bloom threshold so that faces halo again. Check close-ups for a halo
  before every release render.
- Alto: plain green hoodie with a roomy hood up, the drawn off-white toy face (owner chose it over a skin face),
  messy near-black hair in pointed locks over the forehead to the brows (wind-ready, `src/altoHead.js`),
  white wired earbuds, black jeans, sneakers; his hair always sways in a light breeze. Businessman: navy suit,
  burgundy tie, sculpted vinyl head (`src/bossHead.js`), neat charcoal side-parted hair greying at the temples, grey moustache. Both are 3D stickmen with big round heads and drawn faces.

## Text
- Every English line has Georgian under it, almost the same size as the English.
- "come on, man" → Georgian "კაი რა, ძმაო".
- "man" (as in "Man, I mean...") → "ძმა" / "ძმაო", never "კაცო".
