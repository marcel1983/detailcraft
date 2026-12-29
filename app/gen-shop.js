/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-shop.js — what the shop has to know of a piece that came from a form (gen-kinds.js) and that its shape does not show: the thread, nuts and washers of a sag
 * rod, that a curved handrail or an outside stringer the model has as straight pieces is made in one, and which setting-out sheet goes with it. No DOM.
 *   sagTail(d) → how far a sag rod of diameter d stands past the middle of a purlin's web, mm      sagThread(d) → the length threaded at each end
 *   formShop(state) → { rods: Map(member id → diameter), of: Map(member id → the form's entry), one: Map(member id → 'H' | 'G1' … | 'O') } for build.js, or null without forms
 *   sheetNo(entry) → 'SP-3', the number of a form's setting-out sheet, or ''
 *   formLines(built, parts) → sentences for the drawing of these parts      asmLine(built, id) → the one that names the setting-out sheet, or ''
 *   looseNuts(built, phase) → [{ item: 'nut' | 'washer', d, count, of? }]   of: 'hang', of a stair's hanger rods;   for the bolt lists: a phase's, or all without one
 */
import { t } from './i18n.js';
import { tagOf } from './gen-kinds.js';
import { lenText, sizeText } from './dim-style.js';

const up = (v, to) => Math.ceil(v / to - 1e-9) * to;
/** A nut is about as thick as the rod, a washer under 5 mm; what is left is to screw it up. */
export const sagTail = (d) => Math.max(40, up(d + 5 + d / 4, 5));
export const sagThread = (d) => 2 * sagTail(d);
/** A rod that leaves the web askew stands further past it: its washer is a wedge. */
export const skewTail = (d) => sagTail(d) + up(d, 5);
const PER_END = 2;   // one nut and one washer on each side of the web

const ON_FRAMES = new Set(['portal', 'purlins']);   // their rods have the same keys: S1.2.1.1 between two purlins, SL1.1.1 in a wall, ST1.1.1 over a ridge, SD0.1.1 askew to a frame
export function formShop(state) {
  if (!state.gens?.length) return null;
  const by = new Map(state.gens.map((g) => [g.id, g])), out = { rods: new Map(), askew: new Set(), of: new Map(), one: new Map() };
  for (const m of state.members) {
    const [id, key] = tagOf(m.gen), g = by.get(id); if (!g) continue;
    out.of.set(m.id, g);
    if (ON_FRAMES.has(g.kind) && /^S(?:(?:\d+\.|[LRT])\d+|D(?:[LR]|\d+))\.\d+\.\d+$/.test(key)) { const d = /^ROD (\d+(?:\.\d+)?)$/.exec(m.profile); if (d) { out.rods.set(m.id, Number(d[1])); if (key[1] === 'D') out.askew.add(m.id); } }
    if (g.kind === 'spiral') { const q = /^(?:(H)\d+|(G[1-9])\d+|(O)\d+)$/.exec(key); if (q) out.one.set(m.id, q[1] || q[2] || q[3]); }
  }
  return out;
}
const PRE = { spiral: 'SP-', truss: 'TR-', portal: 'PF-', purlins: 'PU-' };
export const sheetNo = (g) => (PRE[g?.kind] ? PRE[g.kind] + g.id.slice(1) : '');

export function formLines(built, parts) {
  const hang = [...new Set(hangNuts(built).filter(([id, h]) => parts.some((p) => p.id === id + '.' + h.on)).map(([, h]) => t('sheet.st.thread', { l: lenText(h.thread), d: sizeText(h.d) })))];
  const F = built?.forms, ds = [...new Map(parts.filter((p) => F?.rods.has(p.id)).map((p) => { const d = F.rods.get(p.id), k = F.askew.has(p.id); return [d + '|' + k, [d, k]]; })).values()];
  return [...ds.map(([d, k]) => t(k ? 'sheet.sag-askew' : 'sheet.sag', { l: lenText(k ? 2 * skewTail(d) : sagThread(d)), d: sizeText(d), n: PER_END })), ...hang];
}
export function asmLine(built, id) {
  const g = built?.forms?.of.get(id); return g && PRE[g.kind] && !ON_FRAMES.has(g.kind) ? t('sheet.gen.see', { no: sheetNo(g) }) : '';
}
/** The nuts at the foot of a stair's hanger rods (steelstair/stair-joint.js): [stair's id, nut]. */
export const hangNuts = (built) => [...(built?.stairRooms || [])].flatMap(([id, r]) => (r.hard || []).map((h) => [id, h]));
export function looseNuts(built, phase = null) {
  const n = new Map(), more = new Map(); for (const [id, h] of hangNuts(built)) { const p = built.byId.get(id + '.' + h.on); if (p && (phase === null || phase(p))) more.set(h.d, (more.get(h.d) || 0) + h.n); }
  for (const [id, d] of built?.forms?.rods || []) { const p = built.byId.get(id); if (p && (phase === null || phase(p))) n.set(d, (n.get(d) || 0) + 2 * PER_END); }
  return [...n].sort((a, b) => a[0] - b[0]).flatMap(([d, count]) => [{ item: 'nut', d, count }, { item: 'washer', d, count }]).concat([...more].sort((a, b) => a[0] - b[0]).map(([d, count]) => ({ item: 'nut', of: 'hang', d, count })));
}
