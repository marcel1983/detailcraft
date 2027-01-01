/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-steps.js — a whole building asked step by step: the form of portal frames (gen-form.js) in parts, then the footings of its columns (foot-under.js), then the sheets of its roof and walls (cover/form-sheets.js). No DOM.
 *   STEPS = [{ key, groups: which groups of the form it shows, open: those that are open at once, place?, foot?, sheets?, last? }]      its words are shed.s.<key> and shed.s.<key>.lede
 *   SHED_START      what a new one begins with, where it is not as in the plain form: channels, as doors need a flat face, end walls, and a grid of its own
 *   columnsOf(state, gen id) → the columns of that form
 */
export const STEPS = Object.freeze([
  { key: 'building', groups: ['frame', 'place'], open: ['frame'], place: true },
  { key: 'frames', groups: ['sections', 'truss', 'joist', 'knees', 'base'], open: ['sections', 'truss', 'joist'] },
  { key: 'roof', groups: ['along', 'purlins', 'canopy', 'steady'], open: ['along', 'purlins'] },
  { key: 'walls', groups: ['endwalls', 'doors'], open: ['endwalls', 'doors'] },
  { key: 'feet', groups: [], open: [], foot: true },
  { key: 'sheets', groups: [], open: [], sheets: true },
  { key: 'make', groups: [], open: [], last: true },
]);
export const SHED_START = Object.freeze({ ends: 'both', purlin: '8CS2.5x070', girt: '8CS2.5x070', grid: true });
export const columnsOf = (state, id) => state.members.filter((m) => m.type === 'column' && m.gen?.startsWith(id + ':')).map((m) => m.id);
