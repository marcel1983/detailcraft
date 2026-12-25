/* SPDX-License-Identifier: Apache-2.0 */
/**
 * turned-over.js — a piece that is drawn on its sheet the other way up than it goes in the building (a tee as the bottom chord of a truss, a channel or a beam turned half round): the sheet
 * keeps its view, says so in words and has TOP at that side. No DOM. Paper mm on the sheet, the model's mm else.
 *
 *   turnedOver({ built, marks }, ids, { face, alone }) → null, or { n, of, ids } n of the pieces with these main parts have their upper side where the first one's front view has its lower
 *                                 one. face: that view looks at the main part's face (drawings.js assemblyGeometry); alone: the part by itself, without what is welded to it (its part drawing).
 *                                 Null too for what stands upright, and for a piece that is the same either way up
 *   turnedNotes(q, main, places) → the sentences for the notes; places(ids) → where those go, asked for only when they are some of them
 *   waysOnto({ built, marks }, id, first) → the turns that lay a piece on an equal one; turned([x, u, v], way, L) → a place on it after one (bolt-where.js)
 *   topMark(S, q, { x0, x1, y }) → TOP under the view's lower edge
 *   topBeside(S, q, { x0, x1, y }, boxes) → the same where what is drawn is given as boxes: along the edge, outside or inside the steel, where it is free
 *   secondNote(q) → what the title of the view from above says besides
 *   topOnCamber({ P, T }, x, y, q) → the same beside the sketch of the camber
 */
import { t } from './i18n.js';
import { textWidth } from './pdf.js';
import { toLocal, dot } from './geom.js';
import { turnsOnto } from './marks.js';

const OVER = { u: ['rv', 'rx'], v: ['ru', 'rx'] }, FLIP = { id: [1, 1, 1], rv: [-1, -1, 1], ru: [-1, 1, -1], rx: [1, -1, -1] };   // the turns of marks.js, and what each does to x, u and v

/** What is welded to a main part, each as its mark and its middle in the main part's own coordinates. */
function around(built, marks, id) {
  const p = built.byId.get(id), out = [];
  for (const q of built.parts) if (q.id !== id && marks.asmOf.get(q.id) === id) { const a = q.start && q.end ? [0, 1, 2].map((i) => (q.start[i] + q.end[i]) / 2) : q.frame.o, c = toLocal(p.frame, a, p.voff || 0); out.push([marks.partMark.get(q.id), c.x, c.u, c.v]); }
  return out;
}
const fits = (a, b, turn, L) => {
  const f = FLIP[turn], left = [...b];
  return a.every(([m, x, u, v]) => { const q = [f[0] < 0 ? L - x : x, f[1] * u, f[2] * v], i = left.findIndex((w) => w[0] === m && Math.hypot(w[1] - q[0], w[2] - q[1], w[3] - q[2]) < 5); if (i < 0) return false; left.splice(i, 1); return true; });
};

/** The ways a piece lies on an equal one, what is welded to it too. */
export function waysOnto({ built, marks }, id, first) {
  const p = built.byId.get(id), q = built.byId.get(first), ways = turnsOnto(p, q), a = around(built, marks, id), b = around(built, marks, first), good = ways.filter((w) => fits(a, b, w, p.length));
  return good.length ? good : ways.length ? ways.slice(0, 1) : ['id'];
}
/** A place [x, u, v] of a part of length L after one of those turns. */
export const turned = (c, way, L) => { const f = FLIP[way]; return [f[0] < 0 ? L - c[0] : c[0], f[1] * c[1], f[2] * c[2]]; };

export function turnedOver({ built, marks }, ids, { face = false, alone = false } = {}) {
  const first = built.byId.get(ids[0]), k = face ? 'u' : 'v', up = (p) => (Math.abs(p.frame.x[2]) > 0.98 ? 0 : p.frame[k][2]);
  if (!first || first.outline || first.bends || first.shell || !ids.some((id) => Math.abs(up(built.byId.get(id))) > 0.05)) return null;
  const mine = alone ? [] : around(built, marks, ids[0]), out = [];
  const same = turnsOnto(first, first).filter((w) => OVER[k].includes(w));
  if (!first.camber && same.some((w) => fits(mine, mine, w, first.length))) return null;   // turned over it is the same piece
  for (const id of ids) {
    const p = built.byId.get(id), z = up(p); if (Math.abs(z) <= 0.05) continue;
    const ways = id === ids[0] ? ['id'] : turnsOnto(p, first), subs = alone || id === ids[0] ? [] : around(built, marks, id), way = ways.find((w) => fits(subs, mine, w, p.length)) || ways[0] || 'id';
    if ((OVER[k].includes(way) ? -z : z) < 0) out.push(id);
  }
  return out.length ? { n: out.length, of: ids.length, ids: out } : null;
}

export function turnedNotes(q, main, places = null) {
  if (!q) return [];
  return [q.n === q.of ? t('turned.note') : t('turned.note.some', { n: q.n, of: q.of, places: places ? places(q.ids) : '' }), ...(main.camber?.axis === 'v' && main.camber.s < 0 ? [t('turned.camber')] : [])];
}
/** After the title of the view from above: in the building that side goes down. */
export const secondNote = (q) => (!q ? '' : '  (' + (q.n === q.of ? t('turned.second') : t('turned.second.some', { n: q.n, of: q.of })) + ')');
const word = (q) => (q.n === q.of ? t('turned.top') : t('turned.top.some', { n: q.n, of: q.of }));
const arrow = (P, x, y) => P([[x, y], [x - 0.8, y + 1.6], [x + 0.8, y + 1.6]], { w: 0.18, closed: true, fill: true });
export function topMark(S, q, { x0, x1, y }) {
  const s = word(q), at = [[x0 - 2, y + 0.4, { align: 'right', bold: true }], ...[0.5, 0.35, 0.65, 0.2, 0.8, 0.94, 0.06].flatMap((k) => [[x0 + (x1 - x0) * k, y - 3.4, { align: 'center', bold: true }]])], from = S.items.length;
  S.labelFree(s, at, 2.6, [x0 + 1, y]);
  S.says('turned', s, from);
}
export function topBeside(S, q, { x0, x1, y }, boxes) {
  const s = word(q), h = 2.6, w = textWidth(s, h, true), at = [[x0 - 2 - w, y + 0.4], ...[y - 3.4, y + 1].flatMap((v) => [0.03, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85].map((k) => [x0 + (x1 - x0) * k, v])), [x1 + 3, y - 3.4]];
  const [x, v] = at.find(([a, b]) => a > 12 && !boxes.some((c) => c.x0 < a + w + 0.5 && c.x1 > a - 0.5 && c.y0 < b + h + 0.3 && c.y1 > b - 0.5)) || at[1], from = S.items.length;
  S.T(s, x, v, h, { bold: true }); S.says('turned', s, from);
}
export function topOnCamber({ P, T }, x, y, q) { arrow(P, x - 3, y - 4.5); T(word(q), x - 1.4, y - 4.6, 2.2, { bold: true }); }
