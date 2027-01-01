/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes and codes only; the app words them */
/**
 * cover/stop-table.js — how thick a pour stop is by the table: whole depth of the slab and overhang, from the edge of the flange to the edge of the slab. Pure: no DOM. Millimetres.
 *
 *   gaugeFor(t, over, { lambda }) → { gauge: '12', mm } | { why: 'thin' | 'thick' | 'empty' | 'light' | 'beam' }
 *        always the deeper row and the longer column, never between two. over: less than 0 counts as 0; null: no beam, so nobody knows it
 *        why: the slab is under the first row, over the last one, the cell is empty, the concrete is lightweight. Each of them: by an engineer
 *   mmOf(gauge) → mm | null        thinner(a, b) → is gauge a thinner than b        STOP_ROWS   [{ t: inches, gauges }]
 *
 * A TABLE VALUE AND NOT A CALCULATION. It stands for normal-weight concrete of 150 pcf, 1/4 in of bending, 20 ksi in the steel and 20 psf of people. The turning of the beam is not in it, and neither is a wall or a rail on the edge. That is said beside every gauge.
 *
 * SOURCES. Three public printings of one table, whose origin is the SDI, compared cell by cell: a deck catalog with the SDI texts (page 33), a roof and floor deck catalog of 2001 (page 64) and an installation manual in Spanish (page 25). Two cells are not alike:
 *   4.75 in with 10 in: the first prints 12, the other two and the SDI's own code of practice of 2006 print 10. Here 10, the heavier
 *   7.00 in with 0 in: all three print 16, the code of practice 18. Here 16, the heavier
 */
const INCH = 25.4, FREE = 0.3 / INCH;   // a slab of 6 1/2 in typed as 165 or an overhang measured as 152.5 is what it was meant to be
/** Row, in inches: gauges at 0, 1, 2 … inches of overhang. */
const ROWS = Object.freeze({
  4: '20 20 20 20 18 18 16 14 12 12 12 10 10', 4.25: '20 20 20 18 18 16 16 14 12 12 12 10 10', 4.5: '20 20 20 18 18 16 16 14 12 12 12 10 10', 4.75: '20 20 18 18 16 16 14 14 12 12 10 10 10',
  5: '20 20 18 18 16 16 14 14 12 12 10 10', 5.25: '20 18 18 16 16 14 14 12 12 12 10 10', 5.5: '20 18 18 16 16 14 14 12 12 12 10 10', 5.75: '20 18 16 16 14 14 12 12 12 12 10 10',
  6: '18 18 16 16 14 14 12 12 12 10 10 10', 6.25: '18 18 16 14 14 12 12 12 12 10 10', 6.5: '18 16 16 14 14 12 12 12 12 10 10', 6.75: '18 16 14 14 14 12 12 12 10 10 10',
  7: '16 16 14 14 12 12 12 12 10 10 10', 7.25: '16 16 14 14 12 12 12 10 10 10', 7.5: '16 14 14 12 12 12 12 10 10 10', 7.75: '16 14 14 12 12 12 10 10 10 10',
  8: '14 14 12 12 12 12 10 10 10', 8.25: '14 14 12 12 12 10 10 10 10', 8.5: '14 12 12 12 12 10 10 10', 8.75: '14 12 12 12 12 10 10 10',
  9: '14 12 12 12 10 10 10', 9.25: '12 12 12 12 10 10 10', 9.5: '12 12 12 10 10 10', 9.75: '12 12 12 10 10 10',
  10: '12 12 10 10 10 10', 10.25: '12 12 10 10 10', 10.5: '12 12 10 10 10', 10.75: '12 10 10 10', 11: '12 10 10 10', 11.25: '12 10 10', 11.5: '10 10 10', 11.75: '10 10', 12: '10 10',
});
export const STOP_ROWS = Object.freeze(Object.keys(ROWS).map(Number).sort((a, b) => a - b).map((t) => Object.freeze({ t, gauges: Object.freeze(ROWS[t].split(' ')) })));
/** Thickness without its coating, in inches: the SDI standard of 2022 and the first catalog named above. */
const THICK = Object.freeze({ 20: 0.0358, 18: 0.0474, 16: 0.0598, 14: 0.0747, 12: 0.1046, 10: 0.1345 });
export const STOP_GAUGES = Object.freeze(['20', '18', '16', '14', '12', '10']);
export const mmOf = (gauge) => (Object.hasOwn(THICK, gauge ?? '') ? Math.round(THICK[gauge] * INCH * 1e5) / 1e5 : null);
export const thinner = (a, b) => { const p = mmOf(a), q = mmOf(b); return p !== null && q !== null && p < q; };

export function gaugeFor(t, over, { lambda = 1 } = {}) {
  if (lambda < 1) return { why: 'light' }; if (over === null || over === undefined) return { why: 'beam' };
  const d = t / INCH - FREE, c = Math.max(0, Math.ceil(over / INCH - FREE)); if (t / INCH < STOP_ROWS[0].t - FREE) return { why: 'thin' };
  const row = STOP_ROWS.find((q) => q.t >= d); if (!row) return { why: 'thick' }; const gauge = row.gauges[c]; return gauge ? { gauge, mm: mmOf(gauge) } : { why: 'empty' };
}
