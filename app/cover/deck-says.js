/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/deck-says.js — what the two drawings of steel deck say alike: the plan of a floor (deck-sheet.js) and the drawing of one on a slope (cover-sheet.js). No DOM.
 *
 *   unfixed(made) → is nothing given of its fastening        fixingSays(made) → its fastening, line by line: the pattern or the places, the fasteners, how many, and what is not counted
 *   everySays(made) → the spacing on the side laps, or that it is not given        treatSays(q) → [what is done at an opening, its note]      q: of made.treats, or null
 */
import { t } from '../i18n.js';
import { lenText } from '../dim-style.js';
import { TREATS } from './deck.js';
import { fastenerText } from './cover-words.js';

const none = (k) => t('clist.use.' + k) + ': ' + t('cover.none'), count = (k, n) => t('deck.plan.count', { what: t('clist.use.' + k), n });
export const unfixed = ({ w }) => !['support', 'pattern', 'places', 'side', 'sideEvery'].some((k) => w.deck?.[k]);
export const everySays = ({ w }) => (w.deck?.sideEvery ? t('deck.plan.every', { d: lenText(w.deck.sideEvery) }) : none('side'));
export function fixingSays(made) {
  if (unfixed(made)) return [t('deck.nofix')]; const d = made.w.deck || {}, f = made.fix || {}, L = [], put = (k, v) => L.push(t('cdwg.fix.' + k, v));
  if (d.pattern || d.places) put('pattern', { p: d.places ? d.places.map(lenText).join(', ') : Array.isArray(d.pattern) ? d.pattern.map(lenText).join(', ') : d.pattern }); if (d.support) put('on', { s: fastenerText(d.support) }); L.push(f.support ? count('support', f.support.n) : none('support')); if (f.support && made.along?.length) L.push(t('deck.plan.along', { n: made.along.length }));
  if (made.laid.columns > 1) { if (d.sideEvery) L.push(everySays(made)); if (d.side) put('by', { s: fastenerText(d.side) }); L.push(f.side ? count('side', f.side.n) : none('side')); } return L;
}
export const treatSays = (q) => [!q?.treat ? t('deck.plan.untreated') : TREATS.includes(q.treat) ? t('deck.treat.' + q.treat) : q.treat, ...(q?.note ? [q.note] : [])];
