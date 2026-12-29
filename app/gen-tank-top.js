/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-top.js — the angle at the top of a tank and its stiffening rings (gen-tank.js), rolled angles of one section in equal pieces. No DOM. Millimeters.
 *
 * The top angle stands beside the shell, heel up, one leg down against it and the other one out or in; it rises over the edge of the shell by its weld, so that there is room for it. A stiffening ring lies outside with
 * its longer leg level, toe to the shell, and the other leg hanging from its outer edge, so that no water stays on it. The pieces of a ring are butt-welded to each other, away from the upright seams of the shell.
 *
 *   buildTankTop(K, rec, { D, ts, stats, set })      pieces T<n>; welds TA<shell plate>.<n> (over the edge), TB... (along the toe), TS<n> (between pieces)
 *   buildTankRings(...)      pieces G<ring>.<n>; welds GA<ring>.<shell plate>.<n> (over it), GB... (under it), GS<ring>.<n>
 */
import { mm } from './gen-kit.js';
import { groove } from './gen-tank-shell.js';
import { apartTurn, jointsApart, shared, arcPath } from './gen-tank-plan.js';
import { legsOf, ringLegs } from './tank-settle.js';
import { placeAt } from './curve-shape.js';

const D2R = Math.PI / 180, MOST_PIECES = 60, FROM_SEAM = 150, SHORT = 20, FREE = 10;

/**
 * One ring of angle. at: { r: the shell's face, s: 1 the heel is inside and the level leg goes out (-1: the other way), rHeel, z: its upper face, up: the first leg of the section is the upright one, course };
 * lines: [[name, z]] of the welds along the shell. → { n, kg, l, joint, turn (where the first piece begins), step, gap (between pieces, as an angle) } or null
 */
function ringOf(K, rec, stats, P, key, { r, s, rHeel, z, up, course, name, mat, size, lines }) {
  const b = up ? P.width : P.depth, a = up ? P.depth : P.width, rc = rHeel + s * b / 2, gap = rec.vj.gap, n = Math.max(2, Math.ceil(2 * Math.PI * rc / (rec.bar + gap) - 1e-9)); if (n > MOST_PIECES) { K.say('tank-bar', { l: mm(rec.bar), n, most: MOST_PIECES }, true); return null; }
  const m = stats.n, step = 360 / n, turn = stats.turn(course) + apartTurn(n, m), sweep = step - gap / rc / D2R, arc = sweep * D2R * rc, joint = jointsApart(n, m, turn - stats.turn(course)) * D2R * r, id = (j) => `${key}${j + 1}`;
  const hold = (j) => (rec.ship === 'one' ? 'C1.1' : rec.ship === 'courses' ? `C${course + 1}.1` : null), field = rec.ship === 'plates' ? { field: true } : {}, ccw = up ? s : -s;   // the way the piece runs so that its heel is up and on its own side
  for (let j = 0; j < n; j++) {
    const a0 = (turn + j * step + (ccw > 0 ? gap / 2 / rc / D2R : step - gap / 2 / rc / D2R)) * D2R, out = [Math.cos(a0), Math.sin(a0), 0], along = [-ccw * Math.sin(a0), ccw * Math.cos(a0), 0], V = up ? [0, 0, -1] : out.map((v) => v * s);
    const curve = { kind: 'runs', runs: [{ R: Math.round(rc * 1000) / 1000, a: Math.round(sweep * 1e6) / 1e6, axis: up ? 'weak' : 'strong', side: s }] }, at = placeAt(curve, K.W([rc * out[0], rc * out[1], z - a / 2]), K.D(along), K.D(V));
    K.put({ key: id(j), type: 'beam', profile: P.name, material: mat, start: at.start, end: at.end, rotation: at.rotation, position: 'middle', holes: [], cuts: [], curve, name, ...(hold(j) ? { attach: hold(j) } : {}) });
  }
  // between the pieces: along the outside of the section, from toe to toe
  for (let j = 0; j < n; j++) {
    const w = (turn + (j + 1) * step) * D2R - gap / 2 / rc, p = (q, h) => [q * Math.cos(w), q * Math.sin(w), h]; K.weld(`${key[0]}S${key.slice(1)}${j + 1}`, id(j), id((j + 1) % n), { ...groove(rec.vj, rec.vj.bev ? [1, 1] : []), path: [p(rHeel, z - a), p(rHeel, z), p(rHeel + s * b, z)], ...(rec.ship === 'one' || rec.ship === 'courses' ? {} : field) });
    const span = [(turn + j * step) * D2R + gap / 2 / r, (turn + (j + 1) * step) * D2R - gap / 2 / r], g = rec.vj.gap / 2 / r, first = stats.turn(course) * D2R, big = stats.step * D2R;
    for (let i = 0; i < m; i++) shared([first + i * big + g, first + (i + 1) * big - g], span).forEach(([x, y], k) => { const l = (y - x) * r; if (l > 1) for (const [word, h] of lines) K.weld(`${key[0]}${word}${key.slice(1)}${i + 1}.${j + 1}${k ? '-' + k : ''}`, `C${course + 1}.${i + 1}`, id(j), { type: 'fillet', size, path: arcPath(r, x, y, h), ...field, ...(l < SHORT ? { maybe: true } : {}) }); });
  }
  if (joint < FROM_SEAM - 0.05) K.say('tank-ring-seam', { d: mm(joint), min: String(FROM_SEAM) });
  return { n, kg: P.mass * arc * n / 1000, l: arc, joint, turn, step, gap: gap / r };
}
/** The section, when it is an angle. */
function angleOf(K, sec) { const P = K.sec(sec); if (P && P.kind !== 'L') { K.say('tank-angle', { name: sec }, true); return null; } return P ? { ...P, name: sec } : null; }

export function buildTankTop(K, rec, { D, ts, stats }) {
  const T = rec.top; if (!T) return; const P = angleOf(K, T.sec); if (!P) return;
  const c = rec.courses.length - 1, high = stats.high, up = T.leg === 'up', L = legsOf(P, up), s = T.turn === 'out' ? 1 : -1, r = D / 2 + s * ts[c] / 2, z = high + T.weld, toe = z - L.a, seam = high - rec.courses[c].h + (c ? rec.hj.gap / 2 : 0);
  if (c && toe < seam + T.weld + FREE) { K.say('tank-top-seam', { a: mm(L.a), h: mm(rec.courses[c].h) }, true); return; } if (toe > high - 2 * T.weld) { K.say('tank-top-low', { a: mm(L.a), w: mm(T.weld) }, true); return; }
  stats.top = ringOf(K, rec, stats, P, 'T', { r, s, rHeel: r, z, up, course: c, name: 'gen.name.tank-top', mat: T.mat, size: T.weld, lines: [['A', high], ['B', toe]] }); if (stats.top) stats.top.over = T.weld;
}

export function buildTankRings(K, rec, { D, ts, stats }) {
  const G = rec.rings; if (!G) return; const P = angleOf(K, G.sec); if (!P) return; const L = ringLegs(P), up = L.b === P.width, high = stats.high; let from = 0; const seams = [0]; for (const c of rec.courses) seams.push(seams.at(-1) + c.h);
  const topToe = rec.top && rec.top.turn === 'out' ? high + rec.top.weld - (legsOf(K.sec(rec.top.sec), rec.top.leg === 'up')?.a ?? 0) : high; stats.rings = { n: 0, kg: 0, l: 0, joint: Infinity, at: G.at.length }; let under = -Infinity;
  for (const z of G.at) {
    const lo = z - L.t - G.weld, hi = z + G.weld, c = seams.findIndex((q, i) => i && z < q) - 1;
    if (hi > topToe - (rec.top ? FREE : 0) || c < 0) { K.say('tank-ring-high', { z: mm(z), most: mm(topToe - (rec.top ? FREE : 0) - G.weld) }, true); return; }
    if (z - L.a < FREE + (rec.bottom ? 25 : 0)) { K.say('tank-ring-low', { z: mm(z), min: mm(L.a + FREE + (rec.bottom ? 25 : 0)) }, true); return; }
    const near = seams.slice(1, -1).find((q) => q > lo - FREE && q < hi + FREE); if (near !== undefined) { K.say('tank-ring-joint', { z: mm(z), seam: mm(near) }, true); return; }
    if (z - L.a < under + FREE) { K.say('tank-rings-close', { z: mm(z), a: mm(L.a) }, true); return; } under = z; from++;
    const r = D / 2 + ts[c] / 2, one = ringOf(K, rec, stats, P, `G${from}.`, { r, s: -1, rHeel: r + L.b, z, up, course: c, name: 'gen.name.tank-stiffener', mat: G.mat, size: G.weld, lines: [['A', z], ['B', z - L.t]] }); if (!one) return;
    stats.rings.n += one.n; stats.rings.kg += one.kg; stats.rings.l = Math.max(stats.rings.l, one.l); stats.rings.joint = Math.min(stats.rings.joint, one.joint);
  }
}
