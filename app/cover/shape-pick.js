/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/shape-pick.js — what the lists of sheet shapes and of gauges offer, for the panel of the sheets (cover-ui.js) and for the form of a building (form-sheets-ui.js). No DOM.
 *   shapesFor(own) → [[key, name with its width and depth]]      roof and wall shapes, those of the project last
 *   decksFor(own, slab) → the same for steel deck, under a slab or not
 *   gaugesOf(shape, had, dims) → [[label, label with its thickness, or its weight when that is all that is given]]      had: one that the table does not have any more        perMetre(kg, dims) → its weight with its unit
 */
import { t as tr, locale } from '../i18n.js';
import { SHAPES, shapeOf } from './shapes.js';
import { unitsOf } from './unit-box.js';

const nf = (v, d = 1) => Number(v).toLocaleString(locale(), { maximumFractionDigits: d }), fits = (s) => s.use.some((u) => u !== 'deck');
export const shapesFor = (own = []) => [...Object.values(SHAPES).filter((s) => s.form !== 'deck' && fits(s)), ...own.filter(fits).map((s) => shapeOf(s.id, own)).filter(Boolean)].map((s) => [s.key, s.cover ? tr('cover.shape.line', { name: s.name, w: nf(s.cover), h: nf(s.depth) }) : tr('cover.shape.nowide', { name: s.name, h: nf(s.depth) })]);
/** Those for a deck: under a slab the ones that hold on to concrete first, on a roof the roof decks first; those of the project last. */
export const decksFor = (own = [], slab = true) => { const L = Object.values(SHAPES).filter((s) => s.use.includes('deck')), roof = (s) => s.use.includes('roof'); return [...L.filter((s) => roof(s) !== slab), ...L.filter((s) => roof(s) === slab), ...own.filter((s) => s.use.includes('deck')).map((s) => shapeOf(s.id, own)).filter(Boolean)].map((s) => [s.key, s.cover ? tr('cover.shape.line', { name: s.name, w: nf(s.cover), h: nf(s.depth) }) : tr('cover.shape.nowide', { name: s.name, h: nf(s.depth) })]); };
export const perMetre = (kg, dims) => { const U = unitsOf(dims); return (U.ft ? U.kg(kg) : nf(kg, 3)) + ' ' + U.unit.kg; };
export const gaugesOf = (s, had, dims) => { const U = unitsOf(dims), L = s.gauges.map((g) => [g.label, tr('cover.gauge.pick', { label: g.label, t: g.t === undefined ? perMetre(g.kg, dims) : U.ft ? U.len(g.t) : tr('cover.mm', { v: nf(g.t, 3) }) })]); return [['', tr('cover.none')], ...L, ...(had && !s.gauges.some((g) => g.label === had) ? [[had, had]] : [])]; };
