/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — numbers only */
/**
 * bend-rule.js — is a bar that follows a curve bent in the shop, or brought straight and sprung to the curve on site. Pure: no DOM, no words. Millimetres.
 * Start values, which the person changes on the wall (`bend`); the documents of the contract come before both tables. Nothing here is a check of strength.
 *
 *   inBendTable(bar)          → has one of the tables this size
 *   shopBent(bar, r, length)  → true | false | null (a size in no table: somebody has to say it)      r: of the bar's centre line, length: of the piece
 *   sprung(el, bar, r, length)→ is it sprung on site: what the wall says, else the table; a size in no table counts as bent until somebody says it
 */

// ASTM bars, by number: [radius, length]. Bent in the shop when the radius OR the length is at or under its value.
// ACI 315-99, 3.7.5, read in two public copies: the standard itself (regbar.com, ACI-315.pdf) and the ACI SP-66 manual (slideshare.net, 50013586). Both come from one committee and the edition is old:
// a proposal, not a rule of the code in force. The text says "equal or less", the heading of its table "less than"; the text is followed.
const ACI = new Map([[3, [1500, 3000]], [4, [3000, 3000]], [5, [4500, 3000]], [6, [12000, 3000]], [7, [12000, 3000]], [8, [18000, 9000]], [9, [27000, 9000]], [10, [33000, 9000]], [11, [33000, 18000]], [14, [54000, 18000]], [18, [90000, 18000]]]);
// BS 4449 bars, by diameter: radius. Bent in the shop at or under it; there is no rule by length.
// BS 8666:2005, clause 10, read in two public sources: CADS, note on shape code 67 (cads.co.uk), and K&B Rebar, shape codes (kbrebar.co.uk/bs8666-shape-codes).
const BS = new Map([[6, 2500], [8, 2750], [10, 3500], [12, 4250], [16, 7500], [20, 14000], [25, 30000], [32, 43000], [40, 58000]]);
const NEAR = 0.01;   // left over from adding up: a radius typed right at the value is at it

const rowOf = (bar) => (bar?.set === 'astm' ? ACI.get(bar.num) : bar?.set === 'bs' ? [BS.get(bar.num), 0] : null);
export const inBendTable = (bar) => !!rowOf(bar)?.[0];
export function shopBent(bar, r, length) {
  const row = rowOf(bar); if (!row?.[0]) return null;
  return r <= row[0] + NEAR || (row[1] > 0 && length <= row[1] + NEAR);
}
export const sprung = (el, bar, r, length) => (el.bend ? el.bend === 'site' : shopBent(bar, r, length) === false);
