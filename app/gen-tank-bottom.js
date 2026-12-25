/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-bottom.js — the bottom of a tank (gen-tank.js): one round plate, or rows of plates butt-welded to each other; the annular plates under the shell; and the welds, that of the shell to them too. No DOM. Millimeters.
 *
 * z = 0 is the underside of the shell. What the shell stands on has its upper face there: the annular plates, or the bottom when there are none. With annular plates the bottom lies on them (its underside at 0) and
 * is welded round its edge. Each plate has its true shape, arcs as arcs; how they are divided is in gen-tank-plan.js, thicknesses, widths and fillets in tank-settle.js.
 *
 *   buildTankBottom(K, rec, { D, ts, stats, set })      pieces A<n> (annular plates) and B<row>.<plate>; welds R<n> (between annular plates), H<row>.<plate>.<plate> (between rows), E<row>.<plate> (in a row),
 *       L<plate>.<annular plate> (bottom on them), F<shell plate>.<plate> (shell to what it stands on)
 */
import { mm } from './gen-kit.js';
import { groove } from './gen-tank-shell.js';
import { three } from './tank/welds.js';
import { ringPlate, ringBlank, ringCount, apartTurn, jointsApart, inCircle, layRows, onCircle, shared, arcPath } from './gen-tank-plan.js';

const MOST_RING = 48, MOST_PLATES = 300, NARROW = 1800, LEAST = 300, SHORT = 20, D2R = Math.PI / 180, STEEL = 7.85e-6;
const area = (loop) => Math.abs(loop.reduce((s, q, i) => { const r = loop[(i + 1) % loop.length], a = q[2] ? 4 * Math.atan(q[2]) : 0, R = a ? Math.hypot(r[0] - q[0], r[1] - q[1]) / 2 / Math.sin(a / 2) : 0; return s + q[0] * r[1] - r[0] * q[1] + R * R * (a - Math.sin(a)); }, 0)) / 2;
const turned = (loop, a) => { const c = Math.cos(a), s = Math.sin(a); return loop.map(([x, y, b]) => [x * c - y * s, x * s + y * c, ...(b ? [b] : [])]); };

export function buildTankBottom(K, rec, { D, ts, stats, set }) {
  const B = rec.bottom; if (!B || !set?.bottom) return;
  const hold = rec.ship === 'one' ? { attach: 'C1.1' } : {}, field = rec.ship === 'one' ? {} : { field: true }, joint = { ...groove(B, B.bev ? [1, 1] : []), ...field }, sheet = [rec.stock.l - 2 * rec.stock.trimL, rec.stock.w - 2 * rec.stock.trimW].sort((a, b) => b - a), [long, short] = sheet;
  const fits = (l, w) => Math.max(l, w) <= long + 1e-6 && Math.min(l, w) <= short + 1e-6, flat = (loop, z) => loop.map(([x, y, b]) => [x, y, z, ...(b ? [b] : [])]), { t, R } = set.bottom, stand = [];   // stand: what the shell stands on, [key, the angles it takes of a circle of radius r]
  // ---- the annular plates ----
  const ring = []; if (set.ring) {
    const { t: tr, Ri, Ro } = set.ring, n = ringCount(Ri, Ro, fits, MOST_RING); if (!n) { K.say('tank-ring-stock', { w: mm(ringBlank(Ri, Ro, MOST_RING).w), d: mm(Ro - Ri), aw: mm(short) }, true); return; }
    const step = 360 / n, turn = rec.seam + apartTurn(n, stats.n), loop = ringPlate(Ri, Ro, turn * D2R, (turn + step) * D2R, B.gap), blank = ringBlank(Ri, Ro, n), off = B.gap / 2;
    for (let j = 0; j < n; j++) {
      K.plate(`A${j + 1}`, { loop: flat(loop, -tr / 2), n: [0, 0, 1], t: tr, material: rec.ring.mat, name: 'gen.name.tank-ring', ...hold, ...(j ? { like: { of: 'A1', turn: j * step * D2R, up: 0 } } : {}) });
      const a = (turn + j * step) * D2R; ring.push([`A${j + 1}`, (r) => [[a + off / r, a + step * D2R - off / r]]]);
      const e = turned([[Ri, 0], [Ro, 0]], a + step * D2R).map(([x, y], i) => { const w = a + step * D2R, r = i ? Ro : Ri, u = Math.sqrt(r * r - off * off); return [u * Math.cos(w) + off * Math.sin(w), u * Math.sin(w) - off * Math.cos(w), 0]; });
      K.weld(`R${j + 1}`, `A${j + 1}`, `A${(j + 1) % n + 1}`, { ...joint, path: e });
    }
    stats.ring = { n, turn, t: tr, kg: n * area(loop) * tr * STEEL, l: blank.l, w: blank.w, inside: D / 2 - ts[0] / 2 - R, outside: Ro - D / 2 - ts[0] / 2, joint: jointsApart(n, stats.n, turn - rec.seam) * D2R * D / 2 }; stand.push(...ring);
    if (!B.bev && tr > 6) K.say('square', { t: mm(tr) });
  }
  // ---- the bottom ----
  const z0 = set.ring ? 0 : -t, zm = z0 + t / 2, pieces = [];
  const make = (key, loop, more = {}) => K.plate(key, { loop: flat(loop, zm), n: [0, 0, 1], t, material: B.mat, name: 'gen.name.tank-bottom', ...hold, ...more });
  if (B.kind === 'disc') {
    if (!fits(2 * R, 2 * R)) { K.say('tank-disc', { d: mm(2 * R), al: mm(long), aw: mm(short) }, true); return; }
    const loop = [[R, 0, 1], [-R, 0, 1]]; make('B1.1', loop); pieces.push(['B1.1', () => [[0, 2 * Math.PI]]]); stats.bottom = { n: 1, rows: 1, t, kg: area(loop) * t * STEEL, l: 2 * R, w: 2 * R, apart: null };
  } else {
    const rule = set.calc ? three(set.calc.v).mm : 300, rim = (set.ring ? R : D / 2 - ts[0] / 2) - rule, Y = layRows({ R, W: short, L: long, gap: B.gap, rim, clear: rule, least: LEAST }), dir = B.dir * D2R; if (Y.error) { K.say('tank-base-sheet', { al: mm(long), aw: mm(short) }, true); return; }
    const nPlates = Y.rows.reduce((a, r) => a + r.plates.length, 0); if (nPlates > MOST_PLATES) { K.say('tank-base-many', { n: nPlates, most: MOST_PLATES }, true); return; }
    let kg = 0, big = [0, 0], thin = Infinity; const M = Y.rows.length, half = Math.floor(M / 2);
    for (const r of Y.rows) r.keys = r.plates.map((_, j) => `B${r.i + 1}.${j + 1}`);
    for (const r of Y.rows) r.plates.forEach(([x0, x1], j) => {
      const loop = inCircle(x0, x1, r.y0, r.y1, R); if (!loop) return; const twin = r.i > half || (M % 2 === 0 && r.i === half) ? Y.rows[M - 1 - r.i].keys[r.plates.length - 1 - j] : null;
      make(r.keys[j], turned(loop, dir), twin ? { like: { of: twin, turn: Math.PI, up: 0 } } : {}); kg += area(loop) * t * STEEL;
      const xs = [Math.max(x0, -Math.sqrt(Math.max(0, R * R - (r.y0 < 0 && r.y1 > 0 ? 0 : Math.min(Math.abs(r.y0), Math.abs(r.y1))) ** 2))), Math.min(x1, Math.sqrt(Math.max(0, R * R - (r.y0 < 0 && r.y1 > 0 ? 0 : Math.min(Math.abs(r.y0), Math.abs(r.y1))) ** 2)))], l = xs[1] - xs[0], w = r.y1 - r.y0; if (l * w > big[0] * big[1]) big = [l, w]; thin = Math.min(thin, l, w);
      pieces.push([r.keys[j], (q) => onCircle([x0, x1, r.y0, r.y1], q).map(([a, b]) => [a + dir, b + dir])]);
    });
    const at = (x, y) => [...turned([[x, y]], dir)[0], z0 + t], half2 = (y) => Math.sqrt(Math.max(0, R * R - y * y));
    for (const r of Y.rows) {
      r.xs.forEach((x, j) => { const h = Math.min(half2(x - B.gap / 2), half2(x + B.gap / 2)), a = Math.max(r.y0, -h), b = Math.min(r.y1, h); if (b - a > 1) K.weld(`E${r.i + 1}.${j + 1}`, r.keys[j], r.keys[j + 1], { ...joint, path: [at(x - B.gap / 2, a), at(x - B.gap / 2, b)], ...(b - a < SHORT ? { maybe: true } : {}) }); });
      const q = Y.rows[r.i + 1]; if (!q) continue; const c = Math.min(half2(r.y1), half2(q.y0));
      r.plates.forEach((p, i) => q.plates.forEach((s, k) => { const a = Math.max(p[0], s[0], -c), b = Math.min(p[1], s[1], c); if (b - a > 1) K.weld(`H${r.i + 1}.${i + 1}.${k + 1}`, r.keys[i], q.keys[k], { ...joint, path: [at(a, r.y1), at(b, r.y1)], ...(b - a < SHORT ? { maybe: true } : {}) }); }));
    }
    stats.bottom = { n: nPlates, rows: M, t, kg, l: big[0], w: big[1], apart: Number.isFinite(Y.apart) ? Y.apart : null };
    if (set.ring) {   // a seam of the bottom that runs out at a joint of the annular plates: four plates in one place
      const ends = Y.rows.flatMap((r) => [...(r.i < M - 1 ? [Math.asin((r.y1 + B.gap / 2) / R), Math.PI - Math.asin((r.y1 + B.gap / 2) / R)] : []), ...r.xs.flatMap((x) => { const h = half2(x), up = Math.acos(x / R); return [...(h <= r.y1 && h > r.y0 ? [up] : []), ...(-h >= r.y0 && -h < r.y1 ? [-up] : [])]; })]), big = 360 / stats.ring.n, off = (d) => Math.min(...ends.map((e) => jointsApart(1, stats.ring.n, e / D2R + d - stats.ring.turn))) * D2R * R;
      if (off(B.dir) < rule) { const best = Array.from({ length: Math.ceil(big) }, (_, i) => i + 1).flatMap((i) => [i, -i]).map((i) => B.dir + i).find((d) => Math.abs(d) <= 360 && off(d) >= rule); K.say(best === undefined ? 'tank-seam-end' : 'tank-seam-turn', { d: mm(off(B.dir)), min: mm(rule), ...(best === undefined ? {} : { a: mm(best) }) }); }
    }
    if (Y.apart < rule - 0.05) K.say('tank-three', { d: mm(Math.max(0, Y.apart)), min: mm(rule) }); if (Y.sliver || thin < LEAST - 0.05) K.say('tank-sliver', { d: mm(thin), min: mm(LEAST) });
    if (rec.code === 'api650-10' && Y.width < NARROW - 0.05) K.say('tank-base-narrow', { w: mm(Y.width), min: String(NARROW) });
    if (!B.bev && t > 6) K.say('square', { t: mm(t) });
  }
  // the bottom round its edge on the annular plates: a fillet as large as the thinner of the two
  if (set.ring) for (const [key, on] of pieces) for (const [k2, on2] of ring) on(R).flatMap((p) => on2(R).flatMap((q) => shared(p, q))).forEach(([a, b], i) => { const l = (b - a) * R; if (l > 1) K.weld(`L${key.slice(1)}.${k2.slice(1)}${i ? '-' + i : ''}`, key, k2, { type: 'fillet', size: Math.min(t, set.ring.t), path: arcPath(R, a, b, 0), ...field, ...(l < SHORT ? { maybe: true } : {}) }); });
  else stand.push(...pieces);
  // the shell on what it stands on, outside and inside
  const r = D / 2 + ts[0] / 2, step = stats.step * D2R, g = rec.vj.gap / 2 / r, first = stats.turn(0) * D2R, w = { type: 'fillet', size: set.foot.out, ...(set.foot.in !== set.foot.out ? { sizeFar: set.foot.in } : {}), sides: 'both', ...field };
  for (let j = 0; j < stats.n; j++) for (const [key, on] of stand) on(r).flatMap((p) => shared([first + j * step + g, first + (j + 1) * step - g], p)).forEach(([a, b], i) => { const l = (b - a) * r; if (l > 1) K.weld(`F${j + 1}.${key.slice(1)}${i ? '-' + i : ''}`, `C1.${j + 1}`, key, { ...w, path: arcPath(r, a, b, 0), ...(l < SHORT ? { maybe: true } : {}) }); });
}
