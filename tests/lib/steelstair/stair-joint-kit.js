// SPDX-License-Identifier: Apache-2.0
/**
 * stair-joint-kit.js: the tools the joints of a stair are made with (stair-joint.js, stair-joint-ends.js, stair-ship.js). Host-free. Points and directions in the model.
 *
 *   jointKit(kit, G, J)  → { flat(key, role, c, x, n, L, w, t, more)      a plate round the point c: L along x, w across, its thickness along n
 *                            angle(key, role, name, heel, across, up, L, more)   an angle with its heel at `heel` (the middle of its length), one leg along `across`, the other along `up`
 *                            drill(key, p, face, d, slot)                  a hole in a part at the point p; slot { run, dir }
 *                            bolt(p, axis, grip), anchor(p, axis, grip, over)     p: under the head; for an anchor on the plate it holds, `over` = a washer plate between
 *                            recut(key, end, by)                           an end cut shorter by that much along the part (its cut moves along)
 *                            seat(part) → { o, x, u, v, L }                a part's own axes
 *                            weld(between, size, length, where, more), put(joint), e, clr, pmin }
 *   rowsIn(lo, hi, bands, { n, pitch, least, ev, r, whole })   → [z …] from below, or null: rows of bolts between two heights, clear of the bands [[z0, z1]] by r (the bolts) or altogether (whole: the plate too)
 */
const R = Math.PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
export const UP = [0, 0, 1];
const near = (v) => Math.round(v * 100) / 100 + 0, ceil5 = (v) => Math.ceil(v / 5 - 1e-9) * 5;
export { ceil5 };
/** A line's own axes before it is turned, as geom.js frame gives them. */
const base = (x) => { const v = Math.abs(x[2]) > 0.999999 ? [1, 0, 0] : unit(sub(UP, mul(x, x[2]))); return { u: cross(v, x), v }; };
/** The turn that brings a part's u to the direction given. */
export const turn = (x, u) => { const b = base(x), a = Math.atan2(dot(u, b.v), dot(u, b.u)) / R; return near(((a % 360) + 360) % 360) % 360; };
export function seat(p) { const x = unit(sub(p.end, p.start)), b = base(x), a = (p.rotation || 0) * R, c = Math.cos(a), s = Math.sin(a); return { o: p.start, x, u: add(mul(b.u, c), mul(b.v, s)), v: add(mul(b.u, -s), mul(b.v, c)), L: Math.hypot(...sub(p.end, p.start)) }; }

export function rowsIn(lo, hi, bands, { n = 2, pitch = 75, least = 45, ev = 25, r = 18, whole = false } = {}) {
  const mid = (lo + hi) / 2, free = (a, b) => !bands.some(([p, q]) => a < q - 1e-6 && b > p + 1e-6);
  for (let k = n; k >= 2; k--) for (let p = pitch; p >= least - 1e-6; p -= 5) {
    const H = (k - 1) * p; let best = null;
    for (let z = Math.ceil(lo + ev - 1e-6); z <= hi - ev - H + 1e-6; z++) {
      if (whole ? !free(z - ev, z + H + ev) : !Array.from({ length: k }, (_, i) => z + i * p).every((q) => free(q - r, q + r))) continue;
      const off = Math.abs(z + H / 2 - mid); if (best === null || off < best.off - 1e-6) best = { z, off };
    }
    if (best) return Array.from({ length: k }, (_, i) => best.z + i * p);
  }
  return null;
}

export function jointKit(kit, G, J) {
  const d = J.bolt, e = ceil5(1.5 * d), clr = ceil5(1.1 * d + 6), pmin = ceil5(2.67 * d), proj = ceil5(1.6 * J.anchor + 5), mat = kit.rec.material;
  const make = (o) => kit.add({ type: 'plate', material: mat, ...o });
  const whole = (v) => Math.floor(v + 0.02);   // plates are cut to whole millimeters
  const flat = (key, role, c, x, n, L, w, t, more = {}) => make({ key, role, profileName: 'PL' + near(t) + 'x' + whole(w), start: sub(c, mul(x, whole(L) / 2)), end: add(c, mul(x, whole(L) / 2)), rotation: turn(x, cross(n, x)), ...more });
  function angle(key, role, name, heel, across, up, L, more = {}) {
    const p = kit.prof(name); if (!p) return null; const h = p.h ?? p.b, tall = h < p.b, [B, H] = tall ? [across, up] : [up, across], x = cross(B, H), c = add(heel, add(mul(B, p.b / 2), mul(H, h / 2)));   // the longer leg lies across
    return make({ key, role, type: 'angle', profileName: name, material: kit.mat(p), start: sub(c, mul(x, L / 2)), end: add(c, mul(x, L / 2)), rotation: turn(x, B), ...more });
  }
  function drill(key, p, face, dia, slot = null, more = {}) {
    const part = kit.part(key), f = seat(part), q = sub(p, f.o); if (/^PL/.test(part.profileName)) face = 'plate'; const y = face === 'web' ? f.v : f.u;
    part.holes.push({ face, x: near(dot(q, f.x)), y: near(dot(q, y)), d: near(dia), ...(slot && slot.run > 0.5 ? { slot: { run: near(slot.run), a: near(((Math.atan2(dot(slot.dir, y), dot(slot.dir, f.x)) / R) % 180 + 180) % 180) % 180 } } : {}), ...more });
  }
  const bolt = (p, axis, grip) => kit.bolt({ d, length: ceil5(grip + 2 * d), grip: near(grip), grade: 'A325', head: p, axis });
  const anchor = (p, axis, grip, over = 0, embed = J.embed) => kit.bolt({ d: J.anchor, length: ceil5(embed + grip + over + proj), grip: near(grip + over), grade: 'F1554 Gr 36', head: sub(p, mul(axis, over + proj)), axis, kind: 'ANCHORBOLT', proj, ...(over ? { plateWasher: true } : {}) });
  function recut(key, end, by) {
    if (Math.abs(by) < 1e-6) return; const p = kit.part(key), f = seat(p), s = end === 'start' ? 1 : -1, mv = mul(f.x, by * s); p[end] = add(p[end], mv);
    if (p.planes?.[end]) p.planes = { ...p.planes, [end]: { n: p.planes[end].n, p: add(p.planes[end].p, mv) } };
    if (end === 'start') for (const h of p.holes) h.x = near(h.x - by);
    p.length = Math.hypot(...sub(p.end, p.start));
  }
  const weld = (between, size, length, where, more = {}) => { if (between.every((k) => k && (k[0] === '@' || kit.part(k)))) G.welds.push({ between, size, length: near(length), where, ...more }); };
  const put = (j) => G.joints.push(j);
  return { flat, angle, drill, bolt, anchor, recut, seat, weld, put, e, clr, pmin, d, proj, r: 0.95 * d + 2 };
}
