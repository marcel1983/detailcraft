#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-bracing.mjs — braces on one gusset (kind 'bracing'): every shape of brace and every layout at several angles, turned in plan and mirrored:
 * no solid in another, a hole in every ply of every bolt on one line, the plies as thick as the grip, every weld between parts that touch, and refusals.
 * Run: node bin/test-detailcraft-bracing.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
await load('conn-all.js');
const [M, B, G, K, Br, Cl, Sv] = await Promise.all(['model.js', 'build.js', 'geom.js', 'conn-kinds.js', 'conn-bracing.js', 'clash.js', 'solidview.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; if (fail < 60) console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
export const tally = () => ({ pass, fail });   // what sound() counted, for the file that borrows it

/** Where a line enters and leaves a solid. */
function runs(solid, p, z) {
  const t = [];
  for (const f of solid.faces) {
    const c = G.dot(f.n, z); if (Math.abs(c) < 1e-6) continue;
    const s = (f.d - G.dot(f.n, p)) / c, q = G.add(p, G.mul(z, s)), [i, j] = [0, 1, 2].sort((a, b) => Math.abs(f.n[a]) - Math.abs(f.n[b]));
    let on = false;
    for (const l of f.loops) for (let a = 0, b = l.length - 1; a < l.length; b = a++) if ((l[a][j] > q[j]) !== (l[b][j] > q[j]) && q[i] < (l[b][i] - l[a][i]) * (q[j] - l[a][j]) / (l[b][j] - l[a][j]) + l[a][i]) on = !on;
    if (on) t.push(s);
  }
  return t.sort((a, b) => a - b);
}
const drilled = (p, head, z) => p.holes.some((h) => {
  const c = G.toWorld(p.frame, h.x, h.face === 'web' ? 0 : h.y, h.face === 'web' ? h.y : h.face === 'top' ? p.profile.depth / 2 : h.face === 'bottom' ? -p.profile.depth / 2 : 0, p.voff || 0), n = h.face === 'web' ? p.frame.u : p.frame.v;
  const q = G.sub(c, head); return Math.abs(G.dot(n, z)) > 0.999 && Math.hypot(...G.sub(q, G.mul(z, G.dot(q, z)))) < 0.3;
});
const moved = (s, d) => ({ ...s, frame: { ...s.frame, o: G.add(s.frame.o, d) }, box: { ...s.box, c: G.add(s.box.c, d) }, ...(s.slot ? { slot: { ...s.slot, frame: { ...s.slot.frame, o: G.add(s.slot.frame.o, d) } } } : {}) });
/** Everything that has to hold for a finished joint. */
export function sound(m, b, id, at) {
  const c = m.state.connections.find((x) => x.id === id), mine = new Set([...K.membersOf(c), ...b.parts.filter((p) => p.conn === id || p.member && K.membersOf(c).includes(p.member)).map((p) => p.id)]), parts = b.parts.filter((p) => mine.has(p.id) || p.conn), S = Cl.solids(m.state, b).filter((s) => parts.some((p) => p.id === s.id)), by = new Map(S.map((s) => [s.id, s]));
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    if (!mine.has(S[i].id) && !mine.has(S[j].id) || [c.column, c.beam].includes(S[i].id) && [c.column, c.beam].includes(S[j].id)) continue;   // the beam's end is its own joint's
    const o = Cl.overlapOf(S[i], S[j], 0.6);
    if (o) ok(false, at + ': ' + S[i].id + ' is in ' + S[j].id, o.depth.toFixed(1) + ' at ' + o.at.map(Math.round));
  }
  pass++;
  const whole = new Map(parts.map((p) => [p.id, Sv.partSolid({ ...p, holes: [] })])), bolts = b.bolts.filter((x) => x.conn === id);
  let bad = 0;
  for (const x of bolts) {
    const z = G.norm(x.axis), hit = parts.map((p) => ({ p, r: runs(whole.get(p.id), x.head, z) })).filter((q) => q.r.some((v, i) => i % 2 === 0 && v < x.length - 0.5 && q.r[i + 1] > 0.5)), through = hit.flatMap((q) => q.r.map((v, i) => (i % 2 ? null : [v, q.r[i + 1]])).filter((v) => v && v[0] < x.length - 0.5 && v[1] > 0.5)).sort((a, c2) => a[0] - c2[0]);
    const tight = through.length > 1 && Math.abs(through[0][0]) < 0.3 && through.every((v, i) => !i || Math.abs(v[0] - through[i - 1][1]) < 0.3) && Math.abs(through.at(-1)[1] - x.grip) < 0.3;
    if (!tight || hit.some((q) => !drilled(q.p, x.head, z))) { if (!bad++) ok(false, at + ': a bolt through its plies', JSON.stringify({ grip: x.grip, through, open: hit.filter((q) => !drilled(q.p, x.head, z)).map((q) => q.p.id) })); }
  }
  const holes = b.parts.filter((p) => mine.has(p.id)).reduce((n, p) => n + p.holes.filter((h) => h.conn === id || p.conn === id).length, 0);
  ok(!bad && (!bolts.length || holes >= 2 * bolts.length), at + ': holes for its bolts', holes + ' for ' + bolts.length);
  for (const w of b.welds.filter((x) => x.conn === id)) {
    const [P, Q] = w.between.map((k) => by.get(k)), dirs = P && Q ? [P, Q].flatMap((s) => [s.frame.x, s.frame.u, s.frame.v].flatMap((v) => [v, G.mul(v, -1)])) : [];
    ok(w.length > 40 && dirs.some((d) => Cl.overlapOf(moved(P, G.mul(d, w.whereKey === 'conn.weld.knife' ? 4.5 : 1.5)), Q, 0.7)), at + ': a weld between parts that touch', w.whereKey + ' ' + w.between + ' ' + w.length);
  }
}

const R = Math.PI / 180;
/** A made-up frame: layout, the braces' angle from the vertical, `yaw` in plan, `hand` -1 mirrored, `down` below the beam. rot: the braces' own turn. */
export function node(layout, profile, { theta = 45, yaw = 0, hand = 1, down = false, rot = [0, 0], col = 'W12x65', colRot = 90, beam = 'W16x40', params = {}, two = true, position = 'middle', gap = 0, conn = true } = {}) {
  const m = new M.Model(M.starterState('Bracing')), c = Math.cos(yaw * R), s = Math.sin(yaw * R), at = (x, z) => [500 + hand * x * c, 300 + hand * x * s, z], L = 4500, th = theta * R, out = (x, z, sx, sz) => [at(x, z), at(x + sx * L * Math.sin(th), z + sz * L * Math.cos(th))];
  const ids = m.change('make', (tx) => {
    const column = layout === 'mid' ? null : tx.addMember({ type: 'column', profile: col, start: at(0, 0), end: at(0, 9000), rotation: colRot + yaw });
    const b = ['corner', 'mid'].includes(layout) ? tx.addMember({ type: 'beam', profile: beam, start: at(layout === 'mid' ? -6000 : 0, 4600), end: at(6000, 4600), position: 'middle' }) : null;
    if (layout === 'base') tx.addConnection({ type: 'baseplate', column, params: { width: 700, length: 700 } });
    if (layout === 'corner' && conn) tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column });
    const sz = down || layout === 'mid' ? -1 : 1, set = layout === 'mid' && two ? [out(0, 4600, -1, sz), out(0, 4600, 1, sz)] : layout === 'column' && two ? [out(0, 4600, 1, 1), out(0, 4600, 1, -1)] : [out(0, layout === 'base' ? 0 : 4600, 1, layout === 'base' ? 1 : sz)];
    const braces = set.map(([a, e], i) => tx.addMember({ type: 'brace', profile, start: i ? e : a, end: i ? a : e, rotation: rot[i], position }));
    return { column, beam: b, braces };
  });
  const row = Br.findBraceNodes(m.state)[0];
  const id = row && m.change('join', (tx) => tx.addConnection(K.newOne(tx.s, { ...row, params: { ...params } })));
  const b = B.build(m.state);
  return { m, b, id, row, ids, plate: b.byId.get(id + '.gusset'), info: b.infos.get(id), say: b.problems.filter((p) => p.ref === id).map((p) => p.text) };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
// ---- every shape at every layout ----
const SHAPES = [['L4x4x3/8', [0, 0]], ['L6x4x1/2', [0, 0]], ['L6x4x1/2', [90, 90]], ['2L4x4x3/8x1/2', [0, 0]], ['2L6x4x1/2x1/2SLBB', [0, 0]], ['WT5x15', [90, 90]], ['C8x11.5', [0, 0]], ['W8x31', [0, 0]], ['HSS4x4x1/4', [0, 0]], ['HSS6x4x1/4', [90, 90]], ['HSS5.563x0.258', [0, 0]], ['PL12x120', [90, 90]]];
for (const [profile, rot0] of SHAPES) for (const layout of ['corner', 'mid', 'column', 'base']) for (const theta of [30, 45, 60]) {
  const [yaw, hand, down] = { 30: [0, 1, false], 45: [90, -1, layout === 'corner'], 60: [35, 1, false] }[theta];
  // an open shape on one side of the gusset: the second brace is turned until both want it on the same plane
  let n = null, tries = 0;
  for (const more of [[0, 0], [0, 180], [0, 90], [0, 270]]) { tries++; n = node(layout, profile, { theta, yaw, hand, down, rot: [rot0[0] + more[0], rot0[1] + more[1]] }); if (n.plate || !['mid', 'column'].includes(layout)) break; }
  const at = `${profile} ${layout} ${theta}° yaw ${yaw} hand ${hand}`;
  ok(!!n.plate, at + ' is built', n.say.join(' | ') || 'no node'); if (!n.plate) continue;
  ok(n.row.layout === layout && n.row.braces.length === n.ids.braces.length, at + ': its node is found', JSON.stringify(n.row));
  sound(n.m, n.b, n.id, at);
}
// ---- welded instead of bolted ----
for (const [profile, rot] of [['L4x4x3/8', 0], ['2L4x4x3/8x1/2', 0], ['WT5x15', 90], ['C8x11.5', 0], ['PL12x120', 90]]) { const n = node('corner', profile, { rot: [rot, rot], params: { brJoin: 1 }, theta: 40 }); ok(!!n.plate, profile + ' welded', n.say.join(' | ')); if (n.plate) sound(n.m, n.b, n.id, profile + ' welded'); }
// ---- the ways to the column ----
for (const [col, colRot] of [['W12x65', 90], ['W12x65', 0], ['HSS8x8x3/8', 0], ['HSS8.625x0.322', 0]]) for (const brTo of [0, 1, 2, 3, 4]) for (const down of [false, true]) {
  const at = `column ${col} turned ${colRot}, way ${brTo}${down ? ', below' : ''}`, tube = col.startsWith('HSS'), n = node('corner', 'HSS4x4x1/4', { col, colRot, down, conn: false, yaw: down ? 90 : 20, params: { brTo, brGage: brTo === 2 ? 75 : 130, brTabCols: down ? 2 : 1, brTabSide: down ? 1 : 0 } });
  if (tube && (brTo === 1 || brTo === 3)) { ok(!n.plate && n.say.length === 1, at + ' is refused', n.say.join()); continue; }
  ok(!!n.plate, at, n.say.join(' | ')); if (n.plate) sound(n.m, n.b, n.id, at);
}
console.log(`bracing: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
}
