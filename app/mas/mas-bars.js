/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/mas-bars.js — the plain bar of walls of pieces that is smaller than No. 3. Not in BARS (rebar.js), so no list, selector, cleaner or importer of reinforced concrete meets it.
 * The ties of confined walls are made of it (confined-bars.js); rc-detail.js barOf finds it by its name. In the trade it is a No. 2, so its marks begin with 2.
 *
 *   MASONRY_BARS   Map name → { key, db (mm), area (mm²), kg (1 m), use: 'masonry', and what a bar of BARS has }        area = π · 6.35² / 4; kg = area · 7850 / 10⁶
 */
export const MASONRY_BARS = new Map([['1/4', Object.freeze({ key: '1/4', name: '1/4', num: 2, db: 6.35, area: 31.67, kg: 0.249, mass: 0.249, bendD: 25.4, set: 'masonry', markPre: '2', metric: '1/4', use: 'masonry' })]]);
