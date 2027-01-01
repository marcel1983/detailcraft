/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-portal-ends.js — the end walls of a building of portal frames (gen-portal.js): wind posts under the first and the last frame, girts outside them, doors and windows. No DOM. Millimeters.
 *
 * Seen as gen-portal.js sets out: F is the wall at the first frame, B that at the last. Bays of both are counted from the left column line. The outer faces of
 * the posts lie on the plane of the flange tips of that frame's columns, so one line of girts goes past them all.
 *   A post stands on its base plate, its web along the building. Its top is bolted to a plate under the rafter, in upright slots: the rafter goes down under its load without leaning on it.
 *   Under a truss it stands outside and goes on up to the top chord: a plate on that chord's side comes down behind its flange, and the girts are that much farther out.
 *   The girts are rows of gen-portal-roof.js in axes turned a quarter: along x there is along the wall here. Rows go on over the eave by their last spacing, where both ends of a bay reach them.
 * No size is worked out here: they are the user's or the engineer's.
 *
 *   ENDS, END_DEFAULTS, cleanEnds(raw, f) → its fields, or {} when there are no end walls         splitDoors(text) → { sides, ends }
 *   endWalls(B, edges, girt) → { posts, girts, doors, xs: where the posts are, heights: of the girts, line: columns and posts }       B: what gen-portal.js knows of its frames
 */
import { realPlate, r3, mm, spacings, places, txt, num, pick } from './gen-kit.js';
import { roofAndWalls } from './gen-portal-roof.js';
import { frame } from './geom.js';

export const ENDS = ['none', 'both', 'front', 'back'];
export const END_DEFAULTS = Object.freeze({ ends: 'none', epos: '6000', post: 'W8x21', pbt: 16 });
const NAMES = { R: 'F', L: 'B' }, TO = { F: 'R', B: 'L' }, NEAR = 600, OFF_RIDGE = 200, GAP = 25, ceil5 = (v) => Math.ceil(v / 5 - 1e-9) * 5;

export function cleanEnds(raw) {
  const ends = pick(raw.ends, ENDS, 'none'); if (ends === 'none') return {};
  return { ends, epos: txt(raw.epos, END_DEFAULTS.epos, 200), post: txt(raw.post, END_DEFAULTS.post), pbt: num(raw.pbt, 6, 120, END_DEFAULTS.pbt) };
}
/** The doors and windows of the side walls and those of the end walls. */
export function splitDoors(text) {
  const all = String(text || '').split(/[;\n]+/).map((q) => q.trim()).filter(Boolean), end = (q) => /^[FB]/i.test(q);
  return { sides: all.filter((q) => !end(q)).join('; '), ends: all.filter(end).join('; ') };
}

/** Where the posts stand between the columns: { xs, moved } or null when the text is no list. One number: no two farther apart than that. */
function postPlaces(text, cols, ridges) {
  const one = /^\s*\d+(\.\d+)?\s*$/.test(text) ? Number(text) : 0, inside = []; let moved = 0;
  if (one) { if (one < 1000) return null; cols.slice(1).forEach((b, i) => { const a = cols[i], n = Math.ceil((b - a) / one - 1e-6); for (let k = 1; k < n; k++) inside.push(a + (b - a) * k / n); }); }
  else { const l = spacings(text, 100); if (!l) return null; inside.push(...places(l).slice(1).map((x) => cols[0] + x).filter((x) => x < cols[cols.length - 1] - 1 && !cols.some((c) => Math.abs(c - x) < 1))); }
  const xs = inside.map((x) => { const r = ridges.find((q) => Math.abs(q - x) < OFF_RIDGE - 0.5); if (r === undefined) return r3(x); moved++; return r3(r + OFF_RIDGE); });   // clear of the plates where the rafters meet
  return { xs, moved };
}

export function endWalls(B, girt) {
  const { rec, K, Y, cols, pieces, hosts, tapered } = B, none = { posts: 0, girts: 0, doors: [], xs: [] }, want = { F: rec.ends !== 'back', B: rec.ends !== 'front' };
  const S = K.sec(rec.post); if (!S) return none; if (S.kind !== 'I') { K.say('post-i', { name: S.name }, true); return none; }
  const mid = cols.map((C, i) => hosts[0].col[i].x), ridges = pieces.filter((q) => q.ends[1] === 'ridge').map((q) => q.x1), at = postPlaces(rec.epos, mid, ridges); if (!at) { K.say('posts', {}, true); return none; }
  const deep = (C) => (C.tapered ? rec.cd0 : C.p.d), wide = (C) => (C.tapered ? rec.bf : C.p.bf), truss = B.truss, side = truss ? B.top.width / 2 : 0, lug = truss ? realPlate(Math.max(10, truss.half + 5 - side)) : 0, half = truss ? Math.max(side + lug + S.d, ...cols.map((C) => wide(C) / 2)) : Math.max(B.bf, ...cols.map(wide)) / 2;
  if (lug > 25) { K.say('post-truss', { name: B.top.name }, true); return none; }
  if (truss && (rec.over || 0) < half - 1 && (rec.girt || rec.purlin)) K.say('truss-over', { by: mm(ceil5(half)) });
  const pieceAt = (x) => pieces.findIndex((q) => x > q.x0 && x < q.x1), under = (x) => { const q = pieces[pieceAt(x)], k = (x - q.x0) / (q.x1 - q.x0); return B.Z(x) - (q.depth[0] + (q.depth[1] - q.depth[0]) * k) / q.d[0]; };
  for (const x of at.xs) {
    const c = mid.reduce((p, q) => (Math.abs(q - x) < Math.abs(p - x) ? q : p)), i = mid.indexOf(c), room = deep(cols[i]) / 2 + (rec.haunchD > 0 ? rec.haunchL + rec.tp : 0) + S.bf / 2;
    if (pieceAt(x) < 0 || Math.abs(x - c) < Math.max(NEAR, room)) { K.say(rec.haunchD > 0 ? 'post-haunch' : 'post-near', { x: mm(x - mid[0]) }, true); return none; }
  }
  if (at.xs.some((x, i) => i && x - at.xs[i - 1] < NEAR)) { K.say('posts', {}, true); return none; }
  if (truss && truss.webHalf > side + 0.5 && at.xs.some((x) => truss.webTops.some((t) => Math.abs(t - x) < S.bf / 2 + 150))) { K.say('post-truss', { name: B.top.name }, true); return none; }   // the plate on the chord's side would be in the way of a web
  if (at.moved) K.say('post-ridge', { by: mm(OFF_RIDGE) });

  // ---- the posts ----
  const tops = at.xs.map((x) => r3(truss ? Math.min(B.Z(x - S.bf / 2), B.Z(x + S.bf / 2)) - 20 : Math.min(under(x - S.bf / 2), under(x + S.bf / 2)) - GAP)), out = { ...none, xs: at.xs };
  const d = rec.boltD, e = ceil5(1.75 * d), run = 25, pitch = ceil5(3 * d + run), tf = 10, h0 = rec.base ? rec.pbt : 0;
  if (tops.some((z) => z < h0 + 1000)) { K.say('low-eave', { h: mm(rec.h) }, true); return none; }
  for (const w of ['F', 'B']) if (want[w]) at.xs.forEach((x, i) => {
    const f = w === 'F' ? 0 : Y.length - 1, s = w === 'F' ? -1 : 1, key = 'P' + w + (i + 1), y0 = Y[f] + s * half, yc = y0 - s * S.d / 2, top = tops[i], R = B.joist ? B.hostAt(f, 0, x) : hosts[f].raf[pieceAt(x)];
    K.bar(key, { type: 'column', profile: rec.post, material: rec.material, a: [x, yc, 0], b: [x, yc, top], v: [0, 1, 0], name: 'gen.name.windpost' });
    if (rec.base) {   // four rods past the flanges
      const sx = ceil5(S.d + 2 * (rec.weld + 1.75 * rec.rod)), sy = Math.max(ceil5(4 * rec.rod), Math.round(S.bf * 0.12) * 5);
      K.conn(key + '.base', { type: 'baseplate', column: '#' + key, params: { tp: rec.pbt, length: ceil5(sx + 4 * rec.rod), width: ceil5(Math.max(S.bf + 40, sy + 4 * rec.rod)), rodD: rec.rod, hole: rec.rod + 13, sx, sy, embed: rec.embed, weld: rec.weld } });
    }
    if (truss) {   // the plate on the side of the top chord, behind the post's flange
      const g = Math.min(S.bf - 2 * e, Math.max(3 * d, Math.ceil(S.tw + 2 * (S.ri ?? S.r ?? 10) + 2 * d))), yp = Y[f] + s * (side + lug / 2), z1 = Math.min(under(x - S.bf / 2), under(x + S.bf / 2)) - ceil5(d + run / 2 + 5), low = z1 - run / 2 - e, zt = Math.min(B.Z(x - S.bf / 2), B.Z(x + S.bf / 2)) - 3, fin = key + '.t', c = B.hostAt(f, pieceAt(x), x);
      if (g < S.tw + 2 * (S.ri ?? S.r ?? 10) + 1.5 * d) { K.say('post-flange', { name: S.name, d: mm(d) }, true); return; }
      K.plate(fin, { loop: [[x - S.bf / 2, yp, low], [x + S.bf / 2, yp, low], [x + S.bf / 2, yp, zt], [x - S.bf / 2, yp, zt]], n: [0, 1, 0], t: lug, material: 'A36', name: 'gen.name.lug', attach: c.main, holes: [-1, 1].map((j) => ({ at: [x + j * g / 2, yp, z1], d: d + 2, slot: { run, a: 0 } })) });
      const m = K.by.get(fin); if (!m) return; const v = frame(m.start, m.end, m.rotation); if (Math.abs(v.x[2]) < 0.7) for (const o of m.holes) o.slot = { run, a: 90 };
      K.weld(fin + 'w', fin, c.key, { size: Math.min(rec.weld, B.top.tf < 6 ? Math.max(3, Math.floor(B.top.tf * 2) / 2) : 6), most: 3 });   // no thicker than the wall it runs along (AISC 360-22 J2.2b)
      [-1, 1].forEach((j, n) => K.through(key + '.tb' + (n + 1), { at: [x + j * g / 2, yp + s * (lug / 2 + S.tf), z1], axis: [0, -s, 0], grip: lug + S.tf, d, hole: d + 2, on: [key] }));
      out.posts++; return;
    }
    // the plate under the rafter, beside the post's web
    const web = S.d / 2 - S.tf - (S.ri ?? S.r ?? 10) - 5, flange = B.bf / 2 - 5, a = Math.max(yc - web, Y[f] - flange), b = Math.min(yc + web, Y[f] + flange); if (b - a < 2 * e) { K.say('post-top', { name: S.name }, true); return; }
    const xf = x + S.tw / 2 + tf / 2, zt = Math.min(under(xf - tf / 2), under(xf + tf / 2)), z1 = top - e, low = z1 - pitch - e - run / 2, rows = [z1, z1 - pitch], fin = key + '.t';
    K.plate(fin, { loop: [[xf, a, low], [xf, b, low], [xf, b, zt], [xf, a, zt]], n: [1, 0, 0], t: tf, material: 'A36', name: 'gen.name.fin', attach: R.main, holes: rows.map((z) => ({ at: [xf, (a + b) / 2, z], d: d + 2, slot: { run, a: 0 } })) });
    const m = K.by.get(fin); if (!m) return; const g = frame(m.start, m.end, m.rotation); if (Math.abs(g.x[2]) < 0.7) for (const o of m.holes) o.slot = { run, a: 90 };   // upright, however the plate lies in its own axes
    K.weld(fin + 'w', fin, R.bottom, { size: Math.min(rec.weld, 6), most: 2 });
    rows.forEach((z, j) => K.through(key + '.tb' + (j + 1), { at: [x + S.tw / 2 + tf, (a + b) / 2, z], axis: [-1, 0, 0], grip: tf + S.tw, d, hole: d + 2, on: [key] }));
    out.posts++;
  });
  if (out.posts) K.say(truss ? 'post-slots-truss' : 'post-slots', {});
  if (rec.check) K.say('post-unchecked', {});

  // ---- the girts and doors, in axes turned a quarter: [along the wall → y, out of F → x] ----
  const doors = splitDoors(rec.doors).ends; if (!girt) { if (doors) K.say(doors.split(';').every((q) => q.includes('+')) ? 'win-wall' : 'door-wall', {}, true); return out; }
  const line = [...cols.map((C, i) => ({ x: mid[i], C, i, top: B.joist ? B.joist.low(C) : Math.min(B.Z(mid[i] - deep(C) / 2 + 1), B.Z(mid[i] + deep(C) / 2 - 1)) })), ...at.xs.map((x, i) => ({ x, i, top: tops[i] }))].sort((p, q) => p.x - q.x), highest = Math.max(...line.map((q) => q.top));
  K.oneWall ||= new Set(); const to = (p) => [p[1], -p[0], p[2]], T = Object.create(K, { D: { value: (p) => K.D(to(p)) }, W: { value: (p) => K.W(to(p)) }, drill: { value: (k, p, axis, dia) => K.drill(k, to(p), to(axis), dia) } });
  const colAt = (f, w) => {
    const q = line[f], n = NAMES[w], F = n === 'F' ? 0 : Y.length - 1; if (!q.C) return { key: 'P' + n + (q.i + 1), main: 'P' + n + (q.i + 1), t: S.tf, bf: S.bf };
    const H = hosts[F].col[q.i], thick = q.C.tapered ? rec.tf : q.C.p.tf; return { key: H.web, main: H.main, near: q.C.stiffAt, deep: half - H.tw / 2, room: deep(q.C) / 2 - thick - 5 };   // between its flanges, to the web
  };
  if (!truss && !B.joist && rec.stiff) for (const C of cols) { const q = B.pieces.find((r) => r.ends.includes(C)), e = q.ends[0] === C ? 0 : 1; C.stiffAt = [B.Z(C.tapered ? (C.side > 0 ? B.xL : B.xR) : C.x) - q.depth[e] / q.d[0] - (rec.haunchD || 0)]; }   // where the plates level with the rafter's lower flange are
  const list = spacings(rec.girts, 40), step = list ? list[list.length - 1] : 0, rowsUp = []; if (list) for (let z = places(list)[list.length] + step; step >= 300 && z < highest - girt.width && rowsUp.length < 60; z += step) rowsUp.push(r3(z));
  const p = { d: 0, bf: Math.max(S.bf, ...cols.map(deep)) }, wallsOn = want.F && want.B ? 'both' : want.F ? 'right' : 'left';
  const made = roofAndWalls({ rec: { ...rec, walls: wallsOn, doors: doors.replace(/(^|;\s*)([FB])/gi, (_, a, w) => a + TO[w.toUpperCase()]), run: 'gap', over: Math.max(deep(cols[0]), deep(cols[cols.length - 1])) / 2, sag: 0, sagDiag: false, sagRidge: false, fly: '', strut: '', rb: '', wb: '', rs: 0, wm: '', can: 0 },
    K: T, P: { purlin: null, girt }, cols: [{ c: 0, p }, { c: 1, p }], pieces: [], Y: line.map((q) => q.x), xL: -Y[Y.length - 1] - half, xR: half - Y[0], Z: () => highest, tapered: false, hosts: line.map(() => ({ raf: [], col: [] })), profiles: B.profiles, rod: B.rod, colAt,
    names: NAMES, rowsUp, lid: (b) => Math.min(line[b].top, line[b + 1].top), reach: (b, z) => z + girt.width / 2 + 40 <= Math.min(line[b].top, line[b + 1].top) });
  return { ...out, girts: made.girts, heights: made.layout.girts[want.F ? 'R' : 'L'], line: line.map((q) => q.x), doors: made.layout.doors.map((q) => ({ ...q, wall: NAMES[q.wall] })) };
}
