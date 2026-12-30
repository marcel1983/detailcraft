/* SPDX-License-Identifier: Apache-2.0 */
/**
 * material-first.js: which tool a button for the same thing in two materials shows. No DOM.
 *   faceOf(ids, last, prefer)   ids: the tools of the button, the one of steel first · last: { first id: the one used last } · prefer: 'both' | 'steel' | 'concrete' (Settings)
 *   settled(ids, prefer)        whether the setting decides it, so that use does not change it
 */
const CONCRETE = new Set(['place.rccolumn', 'place.rcbeam']);
const of = (ids, prefer) => (prefer === 'steel' || prefer === 'concrete' ? ids.filter((id) => CONCRETE.has(id) === (prefer === 'concrete')) : []);
export const settled = (ids, prefer) => of(ids, prefer).length === 1 && ids.length > 1;
export const faceOf = (ids, last = {}, prefer = 'both') => (settled(ids, prefer) ? of(ids, prefer)[0] : ids.includes(last[ids[0]]) ? last[ids[0]] : ids[0]);
