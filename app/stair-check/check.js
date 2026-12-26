/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/check.js — the whole strength check of a steel stair. No DOM. N, mm, MPa.
 *
 *   checkStair(rec, G, { profileOf, set })     G = build2(rec, …), set = rec.check (steelstair/stair-check-rec.js)
 *     → { ok: true, families: [{ key, rows, summary, parts }], summary, assume: [key], confirm: [key], frame, sol, sets, reactions, wind, seis, drift }
 *       or { ok: false, why: { code, … } } when the stair has no frame that stands
 *   A family keeps, of the rows of one limit state in one place, the one with the greatest ratio (family.js). `summary.ok` is true only with every row checked;
 *   `summary.main` when a piece that carries has no check of what it carries, `summary.bare` the families it is of (family.js).
 */
import { summary } from '../aisc/strength.js';
import { materialOf } from '../aisc/materials.js';
import { stairFrame } from './model.js';
import { solveStair } from './solve.js';
import { holdSway } from './sway.js';
import { families, bare } from './family.js';
import { checkMembers } from './members.js';
import { checkPlates } from './plates.js';
import { checkJoints } from './joints.js';
import { checkGuards } from './guard.js';
import { checkWalk } from './walk.js';
import { seismicOf, driftOf, slipOf } from './loads.js';

export const FAMILIES = Object.freeze(['stringers', 'treads', 'treadJoints', 'beams', 'stiffeners', 'decks', 'posts', 'braces', 'hangers', 'brackets', 'joints', 'bases', 'guards', 'walk']);
/** The steel of a part: yield and tensile strength by its own standard, or null (then nothing of it is checked). */
export function steelOf(p, name) {
  if (!p) return null; const product = p.kind === 'PL' ? 'plate' : p.kind === 'RHS' ? 'hss-rect' : p.kind === 'CHS' ? (p.solid || /^ROD/.test(p.name || '') ? 'rod' : /^PIPE/i.test(p.name || '') ? 'pipe' : 'hss-round') : 'shape', thickness = p.tf || p.t;
  for (const q of product === 'rod' ? ['rod', 'bar', 'shape'] : product === 'hss-round' ? ['hss-round', 'pipe'] : product === 'pipe' ? ['pipe', 'hss-round'] : product === 'plate' ? ['plate', 'bar'] : [product]) { const m = materialOf(name, { product: q, thickness, diameter: p.width }); if (m?.ok) return { fy: m.fy, fu: m.fu, name: m.name, source: m.source }; }
  return null;
}
export function checkStair(rec, G, { profileOf, set = rec.check }) {
  const F = stairFrame(rec, G, { profileOf, set }); if (F.why.length) return { ok: false, why: F.why[0] };
  let sol; try { holdSway(F); sol = solveStair(F, set, { central: rec.sides === 1 }); } catch (e) { return { ok: false, why: { code: 'solve', text: String(e?.message || e).slice(0, 200) } }; }
  if (!sol.ok) return { ok: false, why: { code: sol.code === 'unstable' || sol.code === 'mechanism' || sol.code === 'singular' ? 'loose' : 'solve', text: sol.code, node: sol.node, dof: sol.dof }, F };
  const fam = families(set.method), assume = new Set(['ends', 'loads']), confirm = new Set(['engineer', 'loads', 'building', 'breakout']), cx = { rec, G, set, F, sol, fam, profileOf, steelOf, assume, confirm, seen: new Map() };
  for (const h of F.holds) if (h.kind === 'sway') fam.of('hangers').look(h.name, (Q) => Q.open('sway', 'hung', '', 'sway'), { fix: 'hold.kind' });
  checkMembers(cx); checkPlates(cx); checkJoints(cx); checkGuards(cx); checkWalk(cx);
  const free = rec.joints?.free; if (free === 'foot') fam.of('bases').look({ what: 'stair' }, (Q) => Q.open('drift', 'slip', 'A7 13.5.10', 'free-foot'));
  if (set.seis) { const d = driftOf(set.seis), slip = slipOf(rec, set); if (free === 'head') fam.of('bases').look({ what: 'stair' }, (Q) => Q.open('drift', 'slip', 'A7 13.5.10', 'one-way')); fam.of('bases').look({ what: 'stair' }, (Q) => { if (!(d.dpi > 0)) Q.open('drift', 'slip', 'A7 13.5.10', 'no-drift'); else if (!(slip > 0)) Q.open('drift', 'slip', 'A7 13.5.10', 'no-slip'); else Q.limit('drift', 'slip', 'A7 13.5.10', slip, d.slot, { least: true, unit: 'mm', inputs: [['D_pI', d.dpi, 'mm']] }); }); }
  for (const [k, g] of Object.entries(set.anc || {})) { if (!cx.seen.has(k)) continue; confirm.add('anc'); if (!g.un) assume.add('anc-cracked'); if (!g.ex || !g.ey) assume.add('anc-far'); if (!g.cover) assume.add('anc-cover'); if (g.end === 'post') confirm.add('anc-post'); if (g.end === 'hook') assume.add('anc-hook'); if (g.wash) assume.add('anc-wash'); if (set.seis && !g.seis) confirm.add('anc-seis'); if (g.seis) confirm.add('anc-way'); }
  if (cx.seen.size && ![...cx.seen.keys()].some((k) => !set.anc[k]) && !fam.all().some((f) => f.rows.some((r) => r.why === 'breakout'))) confirm.delete('breakout');
  if (!set.wind) assume.add('no-wind'); if (!set.seis) assume.add('no-seis'); else confirm.add('seis');
  if (rec.tread.kind === 'pan' || rec.land.deck === 'pan') confirm.add('fill'); if (rec.tread.kind === 'grating' || rec.land.deck === 'grating') confirm.add('maker'); confirm.add('weld');
  const list = fam.all().sort((a, b) => FAMILIES.indexOf(a.key) - FAMILIES.indexOf(b.key)), rows = list.flatMap((f) => f.rows), open = bare(list); for (const f of list) if (open.includes(f.key) && !f.summary.over) f.summary.main = true;
  return { ok: true, families: list, rows, summary: { ...summary(rows), ...(open.length ? { main: true, bare: open } : {}) }, assume: [...assume], confirm: [...confirm], frame: F, sol, sets: sol.sets, reactions: sol.reactions, amp: sol.amp, wind: F.wind, seis: set.seis ? seismicOf(set.seis) : null, drift: set.seis ? { ...driftOf(set.seis), slip: slipOf(rec, set) } : null, set, ...(cx.seen.size ? { anchors: Object.fromEntries(cx.seen) } : {}) };
}
