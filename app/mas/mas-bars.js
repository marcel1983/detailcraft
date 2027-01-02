/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/mas-bars.js — the plain bar of walls of pieces that is smaller than No. 3. Not in BARS (rebar.js), so no list, selector, cleaner or importer of reinforced concrete meets it.
 * Nothing reads it yet: a wall of pieces has no bars so far.
 *
 *   MASONRY_BARS   Map name → { key, db (mm), area (mm²), kg (1 m), use: 'masonry' }        area = π · 6.35² / 4; kg = area · 7850 / 10⁶
 */
export const MASONRY_BARS = new Map([['1/4', Object.freeze({ key: '1/4', db: 6.35, area: 31.67, kg: 0.249, use: 'masonry' })]]);
