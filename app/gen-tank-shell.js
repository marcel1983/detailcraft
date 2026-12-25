/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-shell.js — the shell of a tank (gen-tank.js) by courses, each with its own height and thickness, all centered on one cylinder. No DOM. Millimeters.
 *
 * A course's height is measured from the middle of one level seam to the middle of the next: the gap between plates comes off the plates. Every course has the same number of plates; the plates of a course are
 * one and the same piece, put in turned. The seams of every second course are moved half a plate or the distance typed, along the middle of the plate.
 *
 *   buildTankShell(K, rec, { D, ts, by, stats })      pieces C<course>.<plate>, welds S<course>.<plate> (upright) and J<joint>.<upper>.<lower> (level)
 */
import { mm } from './gen-kit.js';
import { shellOf } from './shell.js';
import { MAX_SHELLS, sayShell } from './shell-part.js';
import { plateName } from './profiles.js';
import { bevelOf, coursePlate, fitsSheet } from './gen-shell.js';

const MOST = 24, STEP = 3, SHORT = 20;   // plates round a course; a step between edges that is told; a length of level seam under which none has to be found
/** A weld through the whole thickness between two edges, with the bevels each of them really has. */
export const groove = (j, bevels) => { const n = bevels.filter(Boolean).length; return { type: 'cjp', groove: { ...(n === 2 ? { angle: 2 * j.bev, vee: true } : n ? { angle: j.bev } : {}), ...(j.gap ? { root: j.gap } : {}) } }; };

export function buildTankShell(K, rec, { D, ts, by, stats }) {
  const nc = rec.courses.length, r = D / 2, sheet = { l: rec.stock.l, w: rec.stock.w, tl: 2 * rec.stock.trimL, tw: 2 * rec.stock.trimW }, ring = ts.map((t) => bevelOf(rec.hj, t)), seam = ts.map((t) => bevelOf(rec.vj, t)); let z = 0;
  const rows = rec.courses.map((c, i) => { const z0 = z + (i ? rec.hj.gap / 2 : 0); z += c.h; return { z0, z1: z - (i < nc - 1 ? rec.hj.gap / 2 : 0), t: ts[i] }; });
  const plate = (i, n) => coursePlate({ s0: { r }, s1: { r }, off: [0, 0], from: 0, to: 360 / n, gap: rec.vj.gap, k: 0.5, v: seam[i], lo: i ? ring[i] : null, hi: i < nc - 1 ? ring[i] : null });
  const flat = (i, n) => shellOf(plate(i, n), rows[i].z1 - rows[i].z0, ts[i]);
  // the fewest plates that go in the sheet, trying every number: the same in every course
  let n = 0, fail = null; const lies = sheet.l >= sheet.w, long = lies ? sheet.l - sheet.tl : sheet.w - sheet.tw, short = lies ? sheet.w - sheet.tw : sheet.l - sheet.tl, wide = lies ? sheet.w : sheet.l; for (let q = rec.plates || 1; q <= (rec.plates || MOST) && !n; q++) {
    const V = rows.map((_, i) => flat(i, q)), k = V.findIndex((v) => v.bad || !fitsSheet(v, sheet)); if (k < 0) n = q; else fail = { k, V: V[k], q };
  }
  // a course higher than the sheet is wide: its plates go in only standing along the sheet, and since every course has the same number, one such course can triple the plates of the whole tank. That is made when it
  // takes no more plates, or when the number was typed; otherwise it is said and refused
  const tallAt = (q) => rows.map((_, i) => ({ i, V: flat(i, q) })).filter(({ V }) => !V.bad && V.w > short + 1e-6);
  let few = 0; for (let q = 1; q <= MOST && !few; q++) if (rows.every((_, i) => { const V = flat(i, q); return !V.bad && V.L <= long + 1e-6; })) few = q;   // the fewest, were the sheet wide enough
  if (n) {
    const tall = tallAt(n); if (tall.length) {
      const more = few && n > few, f = { list: tall.map(({ i, V }) => `${i + 1} (${mm(V.w)} mm)`).join(', '), w: mm(wide), aw: mm(short), need: String(Math.ceil(Math.max(...tall.map(({ V }) => V.w)) + wide - short - 1e-6)), p: n, q: few };
      if (more && !rec.plates) { K.say('tank-tall', f, true); return; } K.say(more ? 'tank-upright-more' : 'tank-upright', f);
    }
  } else if (!rec.plates && few && tallAt(few).length) { const [{ i, V }] = tallAt(few); fail = { k: i, V, q: few }; }   // what it lacks is told of the plates one would expect
  if (!n) { const { k, V, q } = fail; if (V.bad) K.say('shape', { why: sayShell(V.bad) }, true); else K.say('tank-stock', { n: k + 1, p: q, l: mm(V.L), w: mm(V.w), sl: mm(sheet.l), sw: mm(sheet.w), al: mm(sheet.l - sheet.tl), aw: mm(sheet.w - sheet.tw) }, true); return; }
  if (n * nc > MAX_SHELLS) { K.say('tank-many', { n: n * nc, max: MAX_SHELLS }, true); return; }
  const step = 360 / n, pitch = Math.PI * D / n, move = rec.stag === 'half' ? step / 2 : rec.stag / r * 180 / Math.PI, turn = (i) => rec.seam + (i % 2 ? move : 0), rest = ((move % step) + step) % step, off = Math.min(rest, step - rest) / step * pitch;
  Object.assign(stats, { n, step, turn, pitch, stag: nc > 1 ? off : null, plates: n * nc });
  if (nc > 1 && rec.code !== 'awwa-d100-21') { const need = 5 * Math.max(...ts); if (off < need - 0.05) K.say('tank-stag', { d: mm(off), min: mm(need), clause: rec.code === 'api650-10' ? '3.1.5.2' : '5.1.5.2' }); }
  const key = (i, j) => `C${i + 1}.${j + 1}`, out = (j) => (j.side === 'out' ? '+' : '-');
  rows.forEach((row, i) => {
    const V = flat(i, n), shell = plate(i, n), profile = plateName(ts[i], V.w); stats.courses.push({ t: ts[i], by: by[i], L: V.L, w: V.w, kg: n * V.area * K.profileOf(profile).t * 7.85e-6 });   // weighed as the piece is: 3/16 in. is a PL4.76
    if (V.roll?.eps > 0.05) K.say('strain', { e: String(Math.round(V.roll.eps * 1000) / 10), r: mm(V.roll.R) });
    for (let j = 0; j < n; j++) {
      const a = (turn(i) + step * j) * Math.PI / 180, hold = i === 0 && j === 0 ? null : rec.ship === 'one' ? key(0, 0) : rec.ship === 'courses' && j ? key(i, 0) : null;
      K.bar(key(i, j), { type: 'plate', profile, material: rec.courses[i].mat, a: [0, 0, row.z0], b: [0, 0, row.z1], u: [Math.cos(a), Math.sin(a), 0], shell: structuredClone(shell), name: 'gen.name.shell', ...(hold ? { attach: hold } : {}) });
    }
  });
  // the seams
  const tol = (j) => Math.min(5, j.gap + 1.5);
  rows.forEach((_, i) => {
    for (let j = 0; j < n; j++) K.weld(`S${i + 1}.${j + 1}`, key(i, j), key(i, (j + 1) % n), { ...groove(rec.vj, [seam[i], seam[i]]), edge: '1' + out(rec.vj), tol: tol(rec.vj), most: 1, ...(rec.ship === 'plates' ? { field: true } : {}) });
    if (!i) return;
    if (Math.abs(ts[i] - ts[i - 1]) > STEP + 0.01) K.say('tank-step', { a: i, b: i + 1, d: mm(Math.abs(ts[i] - ts[i - 1])) });
    // the line of a level seam is the thinner plate's edge; only plates that are over one another meet
    const up = ts[i] <= ts[i - 1], g = { ...groove(rec.hj, [ring[i], ring[i - 1]]), edge: (up ? 'A' : 'B') + out(rec.hj), tol: tol(rec.hj), most: 3, ...(rec.ship !== 'one' ? { field: true } : {}) }, diff = turn(i) - turn(i - 1);
    for (let j = 0; j < n; j++) for (let q = 0; q < n; q++) {
      const d = ((diff + step * (j - q)) % 360 + 360) % 360, over = n === 1 ? step : Math.max(step - d, d - (360 - step), 0), len = over * Math.PI / 180 * r; if (len < 1) continue;
      const [A, B] = up ? [key(i, j), key(i - 1, q)] : [key(i - 1, q), key(i, j)]; K.weld(`J${i}.${j + 1}.${q + 1}`, A, B, { ...g, ...(len < SHORT ? { maybe: true } : {}) });
    }
  });
  for (const j of [rec.vj, rec.hj]) if (!j.bev && Math.max(...ts) > 6) K.say('square', { t: mm(Math.max(...ts)) });
}
