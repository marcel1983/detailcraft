/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/mas-words.js — what a wall of pieces (mas-rec.js) is called, and why one was refused, in words.
 *
 *   masName(w, list) → its own name, or what it is and its number: "Block wall 2"
 *   pieceName(piece) → the name that the list has for it, or '' for a typed one        pieceText(piece) → the name and the sizes, thickness × height × length, in the units in use
 *   sayWhy(r) → [key, vars] for t(): what checkMasonry, patchMasonry or fromGeneric refused. The line, the height and the openings are refused in the words of the generic wall
 *   whyText(r) → the sentence
 */
import { t } from '../i18n.js';
import { tenthText } from '../dim-style.js';
import { numberOf } from '../gwall.js';
import { sayWhy as wallWhy } from '../gwall-edit.js';

const OWN = new Set(['piece', 'joint', 'curved', 'sloped', 'pieces', 'way', 'conf', 'split', 'waste', 'mortar', 'many', 'gone', 'what']);
export const masName = (w, list = []) => w.name || t('mas.name.n', { n: numberOf(w, list) });
export const pieceName = (p) => (p.key ? t('mas.piece.' + p.key) : '');
export const pieceText = (p) => [pieceName(p), [p.t, p.h, p.l].map(tenthText).join(' × ')].filter(Boolean).join(', ');
const partOf = (f) => t('mas.f.conf' + (!f || ['conf', 'k', 'd'].includes(f) ? '' : '.' + f));   // of a confined wall (confined-rec.js): which value
export const sayWhy = (r) => (r.why === 'conf' ? ['mas.err.conf', { field: partOf(r.vars?.field) }] : OWN.has(r.why) ? ['mas.err.' + r.why, r.vars || {}] : wallWhy(r));
export const whyText = (r) => t(...sayWhy(r));
