/* SPDX-License-Identifier: Apache-2.0 */
/**
 * codes/codes.js — the codes of a project: what there is to choose from, which one is chosen, and what it is called. No DOM. It stores nothing of its own: steel is in
 * state.analysis.design.code, concrete in state.rc.settings.code, masonry in state.codes.masonry. Imported by rc/elements.js, so nothing of rc/ or of the analysis may be imported here; what changes a code, and
 * what a change would do, is in codes/codes-change.js.
 *
 *   CODES      [{ id, material: 'steel' | 'concrete' | 'masonry', name: word key, what: word key }]     codesOf(material) → those of one
 *   codeFor(state, material) → { id, known, used }        used: the code that the work is done with. A concrete code that is not known here stays in the file, and 'aci' is used.
 *                                Masonry: id null and chosen: false while nobody chose one; a confined wall is worked out with 'ntcm-2023' also then
 *   codeText(id, material) → its name; of one that is not known: '{code}, worked out with ACI 318-19'
 *   cleanCode(v) → the code as text, or null: 1 to 40 signs, without controls and marks of direction
 *   cleanCodes(x) → { masonry } or null, from a file
 *   usesUnknownCode(state) → must the file say so (model.js)
 */
import { t } from '../i18n.js';

export const CODES = Object.freeze([
  { id: 'none', material: 'steel', name: 'frame.des.code-none', what: 'codes.what.steel' },
  { id: 'asce-aisc', material: 'steel', name: 'frame.des.code-asce-aisc', what: 'codes.what.steel' },
  { id: 'en', material: 'steel', name: 'frame.des.code-en', what: 'codes.what.steel' },
  { id: 'aci', material: 'concrete', name: 'rc.code.aci', what: 'codes.what.concrete' },
  { id: 'ec2', material: 'concrete', name: 'rc.code.ec2', what: 'codes.what.concrete' },
  { id: 'ntcm-2023', material: 'masonry', name: 'codes.ntcm-2023', what: 'codes.what.masonry' },
].map((c) => Object.freeze(c)));
export const CODE_MOST = 40;
const FIRST = { steel: 'none', concrete: 'aci', masonry: 'ntcm-2023' };

export const codesOf = (material) => CODES.filter((c) => c.material === material);
const find = (id, material) => CODES.find((c) => c.id === id && c.material === material);

export function cleanCode(v) {
  if (typeof v !== 'string') return null;
  return [...v.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim()].slice(0, CODE_MOST).join('').trim() || null;
}
export function cleanCodes(x) { const masonry = x && typeof x === 'object' ? cleanCode(x.masonry) : null; return masonry ? { masonry } : null; }
export function codeFor(state, material) {
  if (material === 'masonry') { const id = state?.codes?.masonry || null, known = !id || !!find(id, material); return { id, known, used: FIRST.masonry, chosen: !!id }; }
  const id = (material === 'steel' ? state?.analysis?.design?.code : state?.rc?.settings?.code) || FIRST[material], known = !!find(id, material);
  return { id, known, used: known ? id : FIRST[material] };
}
export function codeText(id, material = 'concrete') {
  const c = find(id, material); return c ? t(c.name) : t('codes.unknown', { code: id, used: t(find(FIRST[material], material).name) });
}
export const usesUnknownCode = (state) => !codeFor(state, 'concrete').known;
