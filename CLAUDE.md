# Project rules (English After Dark — Alto)

These are the owner's standing style decisions. Keep them in every future change and render.

## Characters
- **No white glow on faces/heads.** The toy heads are a soft off-white (`HEAD_COL` in `src/stylize.js`), matte-ish,
  with no sheen. Bloom only picks up real hot spots (`uThr` in `src/post.js` ≥ 1.7). Never brighten the heads,
  add sheen/rim light to them, or lower the bloom threshold so that faces halo again. Check close-ups for a halo
  before every release render.
- Alto: green hoodie with the hood up, black spiky hair, black jeans, sneakers. Businessman: navy suit,
  burgundy tie, grey swept-back hair and moustache. Both are 3D stickmen with big round heads and drawn faces.

## Text
- Every English line has Georgian under it, almost the same size as the English.
- "come on, man" → Georgian "კაი რა, ძმაო".
