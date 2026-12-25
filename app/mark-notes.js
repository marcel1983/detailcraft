/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mark-notes.js — what the drawings and lists say of a mark beside its number: the finish, how many are of which grade, finish or camber when the project's
 * rules count them as one (mark-rules.js), and where each piece goes. No DOM.
 *
 *   saysOf(marks, part, mark)                → lines on finish and on what is mixed; [] for a plain part
 *   partLines({ marks, built, state }, row, part) → the same for the part's own drawing, where it gets no paint (paint-notes.js), and where it goes on site (rules.loc)
 *   siteRows(state, built, marks)            → the table of every assembly on site, header first (position numbers or places asked for by the rules; else [])
 */
import { t } from './i18n.js';
import { placeRows } from './site-places.js';
import { lenText, plateText, weightText, headText } from './dim-style.js';
import { formLines } from './gen-shop.js';
import { paintLines } from './paint-notes.js';   // areas without paint

const PLACES_SAID = 8;
const listOf = (l, word) => l.map(([v, n]) => t('mrule.sheet.of', { n, what: word(v) })).join(', ');

export function saysOf(marks, part, mark) {
  const m = marks.byRule?.mixed.get('part:' + mark), out = [];
  if (m?.finish) out.push(t('mrule.sheet.finishes', { list: listOf(m.finish, (v) => v || t('mrule.sheet.bare')) })); else if (part.finish) out.push(t('mrule.sheet.finish', { finish: part.finish }));
  if (m?.grade) out.push(t('mrule.sheet.grades', { list: listOf(m.grade, (v) => v) }));
  if (m?.camber) out.push(t('mrule.sheet.cambers', { list: listOf(m.camber, (v) => (v ? lenText(v) : t('mrule.sheet.straight'))) }));
  return out;
}

export function partLines({ marks, built, state }, row, part) {
  const out = [...saysOf(marks, part, row.mark), ...formLines(built, [part]), ...(state ? paintLines({ marks, built, state }, row) : [])];
  if (marks.byRule?.loc && state) {
    const rows = placeRows(state, built, [...new Set(row.ids.map((id) => marks.asmOf.get(id)))], marks), more = rows.length - PLACES_SAID, lv = (z) => (z >= 0 ? '+' : '') + lenText(z);
    out.push(t('mrule.sheet.goes', { list: rows.slice(0, PLACES_SAID).map((r) => (r.pos ? r.pos + ' ' : '') + r.place + ' (' + (r.from === r.to ? lv(r.from) : lv(r.from) + ' / ' + lv(r.to)) + ')' + (r.count > 1 ? ' x' + r.count : '')).join(', ') }) + (more > 0 ? ' ' + t('sheet.field.more', { n: more }) : ''));
  }
  return out;
}

export function siteRows(state, built, marks) {
  const R = marks.byRule; if (!R?.no && !R?.loc) return [];
  const out = [['mark', 'pos', 'place', 'from', 'to', 'phase', 'profile', 'material', 'finish', 'weight'].map((k) => headText(t('mrule.site.' + k)))];
  for (const a of marks.assemblies) for (const id of [...a.ids].sort((x, y) => (R.no ? R.no.get(x) - R.no.get(y) : 0))) {
    const p = built.byId.get(id), [r] = placeRows(state, built, [id]);
    out.push([a.mark, R.no ? R.posOf(id) : '', r.place, lenText(r.from), lenText(r.to), String(p.phase || 1), plateText(p.profileName), p.material, p.finish || '', weightText(a.weight, 1)]);
  }
  return out;
}
