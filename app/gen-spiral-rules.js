/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-spiral-rules.js — the limits a spiral stair is held against (gen-spiral.js). No DOM. Millimeters. Handrail, guard and opening are those of the
 * present stair (steelstair/steelstair.js RULES); what is only for spiral stairs is here, each with where it is from and that it was not read in the text here.
 */
import { RULES } from './steelstair/steelstair.js';
const INCH = 25.4, not = 'not read in the code text for this program; confirm before relying on it';
// i18n-ignore-start: citations, as written
export const SPIRAL_RULES = Object.freeze({
  'us-ibc-2021': { name: RULES['us-ibc-2021'].name, width: 26 * INCH, going: 6.75 * INCH, at: 12 * INCH, riser: 9.5 * INCH, head: 78 * INCH, rail: RULES['us-ibc-2021'].handrail, guard: RULES['us-ibc-2021'].guard, opening: RULES['us-ibc-2021'].opening,
    cite: { ref: 'IBC 2021 section 1011.10', says: 'spiral stairways: clear width 26 in; tread depth 6-3/4 in at 12 in from the narrower edge; riser 9-1/2 in maximum; headroom 78 in', checked: 'unverified', note: not } },
  'us-osha-1910': { name: RULES['us-osha-1910'].name, width: 26 * INCH, going: 7.5 * INCH, at: 12 * INCH, riser: 9.5 * INCH, head: 78 * INCH, rail: RULES['us-osha-1910'].handrail, guard: RULES['us-osha-1910'].guard, opening: RULES['us-osha-1910'].opening,
    cite: { ref: '29 CFR 1910.25(d)', says: 'spiral stairs: clear width 26 in; riser 9-1/2 in maximum; headroom 6 ft 6 in; tread depth 7-1/2 in at 12 in from the narrower edge', checked: 'unverified', note: not } },
});
// i18n-ignore-end
