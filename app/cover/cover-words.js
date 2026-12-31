/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/cover-words.js — the words for the surfaces of sheets (cover-rec.js) and for the shapes somebody typed (shapes.js). No DOM.
 *
 *   coverName(w, list) → its own name, or what it is and its number: "Roof sheets 2"      shapeName(key, own) → "R-101"
 *   coverWhy(r) → the sentence for what checkCover or patchCover refused                  shapeWhy(r) → … for what checkShape refused
 */
import { t } from '../i18n.js';
import { numberOf } from './cover-rec.js';
import { shapeOf } from './shapes.js';

export const coverName = (w, list = []) => w.name || t('cover.name.' + w.kind, { n: numberOf(w, list) });
export const shapeName = (key, own) => shapeOf(key, own)?.name || t('cover.shape.gone');
export const coverWhy = (r) => t('cover.err.' + r.why, r.why === 'range' ? { ...r.vars, field: t('cover.f.' + r.vars.field) } : r.vars);
export const shapeWhy = (r) => t('cover.shape.err.' + r.why, r.vars);
