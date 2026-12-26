/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/open-gap-words.js — how far an opening of a tank stands from what is round it (tank-open.js standing()), in the words of the language file (keys 'gen.tank.open.gap.' and '.hit.'). No DOM.
 *   gapText(g, sys, t) → 'to the upright seam: 214 mm (150 mm asked)'      hitText(g, sys, t) → why it cannot be made      fills(g, sys) → what their sentences take      high, long(v, sys) → a height, a distance
 */
import { len, small } from './words.js';

const K = 'gen.tank.open.';
/** A height as its field takes it: the fields of the form are in millimeters, also in a tank in feet. */
export const high = (v, sys) => len(v, sys) + (sys === 'us' ? ` (${Math.round(v)} mm)` : '');   // i18n-ignore: units
export const long = (v, sys) => (Math.abs(v) >= 1000 ? len(v, sys) : small(v, sys)), fills = (g, sys) => ({ v: long(g.v, sys), least: g.least === null ? '' : long(g.least, sys), with: String(g.with ?? ''), most: g.most ? long(g.most, sys) : '' });
export const gapText = (g, sys, t) => t(K + 'gap.' + g.id, fills(g, sys)) + (g.least === null ? '' : ' ' + t(K + 'asked', fills(g, sys)));
export const hitText = (g, sys, t) => t(K + 'hit.' + g.id, { ...fills(g, sys), v: long(Math.abs(g.v), sys), ...(g.id === 'off' ? { v: high(g.v, sys), most: high(g.most, sys) } : {}) });
