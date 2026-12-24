/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-text.js — a bolt's length as lists, drawings and panels write it, in the units in use. No DOM.
 *
 *   boltLen(b) → '57.2 (2 1/4")' in millimeters, '2 1/4"' in feet and inches, for an inch bolt whose length is its standard's (b.std, bolt-rule.js); of any other, as always
 *   rowLen({ d, l, g }) → the same of a row of a list that only has the figures
 */
import { inchLength } from './bolt-size.js';
import { dimStyle, sizeText } from './dim-style.js';

const both = (L, q) => (dimStyle().units === 'ftin' ? q : String(Math.round(L * 10) / 10) + ' (' + q + ')');
export function boltLen(b) { const q = b.std && b.kind !== 'ANCHORBOLT' ? inchLength(b) : null; return q ? both(b.length, q) : sizeText(b.length); }
const quarter = (l) => l % 5 !== 0 && Math.abs(Math.round(l / 6.35) * 6.35 - l) < 0.01;
export function rowLen({ d, l, g }) { const q = l && quarter(l) ? inchLength({ d, grade: g, length: l, std: 1 }) : null; return q ? both(l, q) : sizeText(l); }
