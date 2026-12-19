const { _dbg, TYPES } = await import('../src/carsReal.js');
const P = TYPES.hatch, F = _dbg.profile(P), g = _dbg.loftBody(P, F), pos = g.attributes.position;
for (const y of [0.4, 0.45, 0.55, 0.65, 0.72]) {
  let best = -9; for (let i = 0; i < pos.count; i++) { if (Math.abs(pos.getX(i)) < 0.08 && Math.abs(pos.getY(i) - y) < 0.03) best = Math.max(best, pos.getZ(i)); }
  console.log(y, 'mesh', best.toFixed(3), 'frontZ', _dbg.frontZ(F, y, 0).toFixed(3), 'h', F.h, 'yb', F.yb(F.h).toFixed(2), 'yt', F.yt(F.h).toFixed(2));
}
