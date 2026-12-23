/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-portal-joints.js — the plates of a portal frame that the program's connections do not make: tapered members, haunches, their end plates, column
 * stiffeners and foot plates (gen-portal.js). Set out in the frame's own plane, points [x, z]; F.at puts them at the frame's y. No DOM. Millimeters.
 */
import { realPlate } from './gen-kit.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1], unit = (a) => mul(a, 1 / Math.hypot(...a));
/** Where the line from p along d meets the line through q that n is square to. */
export const meet = (p, d, q, n) => add(p, mul(d, dot(n, sub(q, p)) / dot(n, d)));
const three = (v) => [v[0], 0, v[1]];

/** A flange: a plate `width` across the frame whose one face lies on the line from p along d and whose thickness goes to `out`, between two planes { p, n } (n: to the side that stays). */
function strip(F, key, { p, d, out, t, width, planes, ...more }) {
  const s = planes.map(({ p: q, n }) => [0, t].map((o) => dot(n, sub(q, add(p, mul(out, o)))) / dot(n, d))), a = Math.max(...s[0]), b = Math.min(...s[1]);
  const c = add(add(p, mul(d, (a + b) / 2)), mul(out, t / 2));
  return F.K.rect(key, { c: F.at(c), x: three(d), y: [0, 1, 0], l: b - a, w: width, t, material: F.rec.material, ...more });
}
const web = (F, key, loop, t, more) => F.K.plate(key, { loop: loop.map(F.at), n: [0, 1, 0], t, material: F.rec.material, ...more });

export function taperedColumn(F, C, key) {
  const { K, rec, xL, xR, pieces } = F, s = C.side, X = s > 0 ? xL : xR, z0 = rec.base ? rec.bt : 0, q = pieces.find((r) => r.ends.includes(C)), f = F.face(C, s), d = unit([-f.n[1] * s, f.n[0] * s]), under = mul(q.up, -1);
  const roof = { p: add(q.top, mul(under, rec.tf)), n: under }, floor = { p: [0, z0], n: [0, 1] }, inside = add(f.p, mul(f.n, -rec.tf)), o = X + s * rec.tf;
  web(F, key, [[o, z0], meet(inside, d, floor.p, floor.n), meet(inside, d, roof.p, roof.n), meet([o, 0], [0, 1], roof.p, roof.n)], rec.tw, { name: 'gen.name.column' });
  const at = { width: rec.bf, attach: key };
  strip(F, key + '.o', { p: [o, 0], d: [0, 1], out: [-s, 0], t: rec.tf, planes: [floor, roof], name: 'gen.name.flange', ...at });
  strip(F, key + '.i', { p: inside, d, out: f.n, t: rec.tf, planes: [floor, roof], name: 'gen.name.flange', ...at });
  strip(F, key + '.c', { p: roof.p, d: mul(q.d, s), out: q.up, t: rec.tf, planes: [{ p: [X, 0], n: [s, 0] }, { p: f.p, n: mul(f.n, -1) }], name: 'gen.name.cap', ...at });
  for (const k of ['.o', '.i', '.c']) K.weld(key + k, key, key + k, { size: rec.weld, most: 2 });
  for (const k of ['.o', '.i']) K.weld(key + k + 'c', key + k, key + '.c', { size: rec.weld, most: 2 });
  if (rec.base) footPlate(F, key, [X + s * rec.cd0 / 2, 0], [key, key + '.o', key + '.i']);
  const line = (z) => meet(inside, d, [0, z], [0, 1])[0];
  return { main: key, web: key, out: key + '.o', side: s > 0 ? ['', key + '.i'] : [key + '.i', ''], tw: rec.tw, x: X + s * rec.cd0 / 2, bf: rec.bf, faces: [X, X], inner: (z) => (s > 0 ? [o, line(z)] : [line(z), o]), clip: 0, tapered: true };
}
/** A plate under a foot with four anchor rods. */
export function footPlate(F, key, p, on, { l = F.rec.bl, w = F.rec.bw, t = F.rec.bt, sx = F.rec.sx, sy = F.rec.sy, d = F.rec.rod, embed = F.rec.embed, two = false } = {}) {
  const { K, rec } = F, q = K.rect(key + '.b', { c: F.at([p[0], p[1] + t / 2]), x: [1, 0, 0], y: [0, 1, 0], l, w, t, material: 'A36', name: 'gen.name.base', attach: key }); if (!q) return;
  for (const k of on) K.weld(key + '.b' + k.slice(key.length), k, key + '.b', { size: rec.weld, most: 2 });
  (two ? [[-1, 0], [1, 0]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]]).forEach(([i, j], n) => { const c = F.at([p[0] + i * sx / 2, p[1] + t + 60]); c[1] += j * sy / 2; K.through(key + '.r' + (n + 1), { at: c, axis: [0, 0, -1], grip: t, d, hole: d + 8, on: [key + '.b'], grade: 'F1554 Gr 36', kind: 'ANCHORBOLT', length: Math.round(embed + t + 60) }); });
}

/** The under side of a rafter: its line, from the depth at each end. */
const underside = (q) => { const a = sub(q.top, mul(q.up, q.depth[0])), top1 = add(q.top, mul(q.d, (q.x1 - q.x0) / q.d[0])), b = sub(top1, mul(q.up, q.depth[1])), d = unit(sub(b, a)); return { p: a, d, up: [-d[1], d[0]] }; };
export function taperedRafter(F, q, key, planes) {
  const { K, rec } = F, u = underside(q), cut = planes.map((f) => ({ p: f.far, n: f.n })), a = add(q.top, mul(q.up, -rec.tf)), b = add(u.p, mul(u.up, rec.tf)), c = (p, d, i) => meet(p, d, cut[i].p, cut[i].n);
  web(F, key, [c(b, u.d, 0), c(b, u.d, 1), c(a, q.d, 1), c(a, q.d, 0)], rec.tw, { name: 'gen.name.rafter' });
  const at = { width: rec.bf, attach: key, planes: cut, t: rec.tf, name: 'gen.name.flange' };
  strip(F, key + '.t', { p: a, d: q.d, out: q.up, ...at }); strip(F, key + '.u', { p: b, d: u.d, out: mul(u.up, -1), ...at });
  for (const k of ['.t', '.u']) K.weld(key + k, key, key + k, { size: rec.weld, most: 2 });
  return { top: key + '.t', bottom: key + '.u', tapered: true };
}

/** What a haunch is made of: the plates asked for, or those a shop buys, no thinner than the rafter's web and flange. */
export const haunchPlates = ({ rec, tapered, P }) => ({ tw: rec.htw || (tapered ? rec.tw : realPlate(P.raf.tw)), tf: rec.htf || (tapered ? rec.tf : realPlate(P.raf.tf)) });
/** A haunch under a rafter's end: a web and a flange plate, as deep as asked at the end plate and nothing at its length. */
export function haunch(F, q, key, f, i, host) {
  const { K, rec } = F, u = underside(q), way = i ? mul(u.d, -1) : u.d, { tw, tf: t } = haunchPlates(F), end = { p: f.far, n: f.n }, k = i ? '.h2' : '.h1';
  const a = meet(u.p, u.d, end.p, end.n), tip = add(a, mul(way, rec.haunchL)), low = add(a, [0, -rec.haunchD]), d = unit(sub(tip, low)), out = d[0] > 0 ? [d[1], -d[0]] : [-d[1], d[0]], inA = add(low, mul(out, -t)), inner = (p, n) => meet(inA, d, p, n);
  const nose = inner(u.p, u.up), s = add(nose, mul(d, -12)), sUp = meet(s, u.up, u.p, u.up);   // the web ends 12 before it is nothing
  web(F, key + k, [a, inner(end.p, end.n), s, sUp], tw, { name: 'gen.name.haunch', attach: host.main });
  strip(F, key + k + 'f', { p: inA, d, out, t, width: F.bf, planes: [end, { p: nose, n: mul(d, -1) }], name: 'gen.name.flange', attach: host.main });
  K.weld(key + k, key + k, host.bottom, { size: rec.weld, most: 2 }); K.weld(key + k + 'f', key + k, key + k + 'f', { size: rec.weld, most: 2 });
  K.weld(key + k + 'n', key + k + 'f', host.bottom, { size: rec.weld, most: 1, maybe: true });
  return { keys: [key + k, key + k + 'f'], low: meet(low, d, end.p, end.n), t };
}

/** The end plate of a rafter on the plane f, its bolts through `to` ({ key, t }, or nothing: the other side puts them in) and its welds. */
export function joint(F, q, key, f, { host, h, g, to }) {
  const { K, rec, bf } = F, u = underside(q), k = Math.abs(f.n[0]) > 0.5 ? unit([-f.n[1] * Math.sign(f.n[0]), Math.abs(f.n[0])]) : [0, 1], s = (p) => dot(sub(p, f.p), k), end = [f.far, f.n], face = [f.p, f.n], tf = F.tapered ? rec.tf : F.P.raf.tf;
  const top = Math.min(...[end, face].map(([p, n]) => s(meet(q.top, q.d, p, n)))), under = s(meet(u.p, u.d, ...end)), low = h ? s(h.low) : under, w = Math.ceil(bf / 5) * 5, s0 = low - 15, s1 = Math.max(...[end, face].map(([p, n]) => s(meet(q.top, q.d, p, n))));
  const mid = add(add(f.p, mul(f.n, rec.tp / 2)), mul(k, (s0 + s1) / 2));
  K.rect(key, { c: F.at(mid), x: three(k), y: [0, 1, 0], l: s1 - s0, w, t: rec.tp, material: 'A36', name: 'gen.name.end', attach: host.main });
  const on = F.tapered ? [host.main, host.top, host.bottom] : [host.main];
  on.forEach((b, i) => K.weld(key + '.' + i, b, key, { size: rec.weld, whole: !F.tapered, most: F.tapered ? 2 : 0 })); (h?.keys || []).forEach((b, i) => K.weld(key + '.h' + i, b, key, { size: rec.weld, most: 2 }));
  // the rows, even between the flanges; one that lands on the rafter's own lower flange, over a haunch, goes under it
  const e = rec.weld + 1.5 * rec.boltD, hi = top - tf - e, lo = low + tf + e, n = rec.rows, clear = tf / 2 + rec.weld + 1.25 * rec.boltD, mf = under + tf / 2, rows = Array.from({ length: n }, (_, i) => (n === 1 ? (hi + lo) / 2 : hi - i * (hi - lo) / (n - 1))).map((z) => (h && Math.abs(z - mf) < clear ? (z >= mf ? mf + clear : mf - clear) : z)).map((z) => Math.round(z));
  if (hi <= lo && n > 1 || rows.some((z, i) => i && rows[i - 1] - z < 2.6 * rec.boltD)) K.say('rows-room', { n, room: mm1(hi - lo) }, true);
  if (g + 2.5 * rec.boltD > w || g < 3 * rec.boltD - 1) K.say('gauge', { g: mm1(g), w: mm1(w) }, true);
  if (to) rows.forEach((z, i) => [-1, 1].forEach((sd) => { const p = F.at(add(add(f.p, mul(f.n, rec.tp)), mul(k, z))); p[1] += sd * g / 2; K.through(key + '.b' + (i + 1) + (sd > 0 ? 'b' : 'a'), { at: p, axis: three(mul(f.n, -1)), grip: rec.tp + to.t, d: rec.boltD, hole: rec.boltD + 2, on: [key, to.key] }); }));
  const lowAt = add(f.p, mul(k, low + tf / 2)); return { low: lowAt[1], top: add(f.p, mul(k, s1))[1] };
}
/** Two plates between a column's flanges, level with the flange that pushes. */
export function stiffeners(F, H, key, z) {
  const { K, rec } = F, [a, b] = H.inner(z), t = F.tapered ? rec.tf : F.P.raf.tf, w = Math.floor((H.bf - H.tw) / 2), c = H.clip;
  const T = Math.max(6, F.tapered ? t : realPlate(t));
  for (const s of [-1, 1]) {
    const y = (v) => F.y + s * (H.tw / 2 + v), P = (x, v) => [x, y(v), z], k = key + (s > 0 ? 'b' : 'a');
    K.plate(k, { loop: c ? [P(a + c, 0), P(b - c, 0), P(b, c), P(b, w), P(a, w), P(a, c)] : [P(a, 0), P(b, 0), P(b, w), P(a, w)], n: [0, 0, 1], t: T, material: 'A36', name: 'gen.name.stiffener', attach: H.main });
    for (const [i, on] of [H.web, ...(H.tapered ? [H.main + '.o', H.main + '.i'] : [])].entries()) K.weld(k + i, k, on, { size: rec.weld, most: H.tapered ? 2 : 6 });
  }
}
const mm1 = (v) => String(Math.round(v * 10) / 10);
