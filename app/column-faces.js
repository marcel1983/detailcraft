/* SPDX-License-Identifier: Apache-2.0 */
/**
 * column-faces.js — the four faces of a column by letter, and which way face A looks on site (the word 'face' of sheet-says.js). No DOM.
 * A is the side the sheet's view from above shows; B, C and D follow counterclockwise seen from above, with the end of the sheet that is the foot down. So the front view shows B, or D on the sheet
 * of a column whose first piece was drawn from its head: there the foot is at the right.
 *
 *   columnFaces({ built, marks }, row) → null for what is no column, or has no sheet with a left and a right end, or is a round bar with nothing on it (no side of it is another one); or
 *                       { bent: true } its first piece is rolled to an arc: a side of it looks one way at the foot and another at the head; or
 *                       { left, front, of: Map(id → LOOK) }  left: the foot is the left end of the sheet; front: the letter its front view shows, 'B' | 'D'
 *                       LOOK: { ways: [d, …] } where its face A looks, a direction in the model each: several when it is the same piece turned round · { unknown: true }
 *   faceOf(q, view)     the letter a view shows: 'top', 'front', 'bottom'
 *   faceTitle(q, view)  what the title of that view says besides, '' for none
 *   lookWord(d)         where a direction goes in words: 'to the east', with the degrees where it is over 1° off one of the eight; 'up' or 'down' when it is steeper than 45°
 *   faceNotes(X, row)   → [text] what the sheet says of them: which view shows which, and where A looks, every place by what differs (place-words.js)
 * Each piece's own frame says nothing here: it is the turn that lays it on the first one (lies-on.js) that tells which of its sides is the one the sheet shows from above.
 */
import { laysOn, best, alike } from './lies-on.js';
import { onFace } from './sheet-anchor.js';
import { markedEnds, isColumn } from './marked-end.js';
import { placeWords, wordLines } from './place-words.js';
import { azimuth, wayOf, wayWord } from './sheet-dir.js';
import { shopStuds } from './studs.js';
import { t } from './i18n.js';

const ROWS = new WeakMap(), STEEP = Math.SQRT1_2, E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export function columnFaces(X, row) { let q = ROWS.get(row); if (q === undefined) ROWS.set(row, q = work(X, row)); return q; }
function work(X, row) {
  const { built, marks } = X, first = built.byId.get(row.ids[0]), ends = first && isColumn(first) ? markedEnds(X, row) : null; if (!ends) return null;
  if (first.profile.kind === 'CHS' && row.members.length < 2 && !first.holes.length && !first.cuts.length && !first.endCuts && !first.endBevels) return null;
  if (row.ids.some((id) => built.byId.get(id).curve)) return { bent: true };
  const left = ends.sheet === 'start', A = onFace(first, row.members.length > 1) ? E[1] : E[2], lay = laysOn(X, first.id), bare = row.members.length < 2 && !marks.lies(first.id).bolts.length && !shopStuds(built, first.id);   // up on its view from above: its u or its v
  const one = (id) => {
    const p = built.byId.get(id), all = lay(id); if (!all) return { unknown: true };
    // a direction of the first one's section, in the building, by each way this piece can be laid on it
    const place = (w, d) => { const k = E.map((e) => w.to(e).reduce((s, v, i) => s + v * d[i], 0)); return [0, 1, 2].map((i) => k[0] * p.frame.x[i] + k[1] * p.frame.u[i] + k[2] * p.frame.v[i]); };
    let ways = (bare ? alike(first, best(all)) : best(all)).map((w) => ({ up: place(w, E[0])[2] * (left ? 1 : -1), d: place(w, A) }));
    if (ways.some((w) => w.up > 0) && ways.some((w) => w.up < 0)) {   // it can stand on either end: with the foot of the sheet down, as the letters are read
      if (Math.max(...ways.map((w) => w.up)) < STEEP) return { unknown: true };
      ways = ways.filter((w) => w.up > 0);
    }
    const out = []; for (const { d } of ways) if (!out.some((q) => q[0] * d[0] + q[1] * d[1] + q[2] * d[2] > 0.9999)) out.push(d);
    return { ways: out };
  };
  return { left, front: left ? 'B' : 'D', of: new Map(row.ids.map((id) => [id, one(id)])) };
}
export const faceOf = (q, view) => ({ top: 'A', front: q.front, bottom: 'C' })[view];
export const faceTitle = (q, view) => (q && !q.bent ? '   ' + t('sheet.face.title', { f: faceOf(q, view) }) : '');

export function lookWord(d) {
  if (Math.abs(d[2]) > STEEP + 1e-9) return t(d[2] > 0 ? 'sheet.face.up' : 'sheet.face.down');
  const a = Math.round(azimuth(d) * 10) / 10 % 360, k = wayOf(d), off = Math.abs((a - k * 45 + 540) % 360 - 180);
  return off <= 1 ? t('sheet.end.way', { way: wayWord(k) }) : t('sheet.face.off', { way: wayWord(k), a: String(a) });
}
export function faceNotes(X, row) {
  const q = columnFaces(X, row); if (!q) return []; if (q.bent) return [t('sheet.face.bent')];
  const word = (id) => { const e = q.of.get(id); if (e.unknown) return t('sheet.face.unknown'); const l = [...new Set([...e.ways].sort((a, b) => (azimuth(a) ?? 0) - (azimuth(b) ?? 0)).map(lookWord))]; return l.length < 2 ? l[0] : t('sheet.face.either', { list: l.slice(0, -1).join(', '), last: l.at(-1) }); };
  const what = t(q.left ? 'sheet.face.what-left' : 'sheet.face.what-right'), l = placeWords(X, row, word);
  return l.length < 2 ? [what, t('sheet.face.looks', { where: l[0].word })] : [what + ' ' + t('sheet.face.by-place'), ...wordLines(l)];
}
