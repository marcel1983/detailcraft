/* SPDX-License-Identifier: Apache-2.0 */
/**
 * zone-text.js — millimeters as a person types them in the form of a zone (zones.js). No DOM. The page writes 12,000 or 12.000 for twelve meters, by its language, so what it shows can be typed back.
 *
 *   readMm(text) → whole mm, or NaN      a comma or a point between one to three digits and exactly three is a thousands mark, whatever the language: no zone is given in thousandths of a millimeter. Otherwise it is the decimal mark
 *   readCorners(text) → [[x, y] …], or null: a line cannot be read      a line for each corner, with a space, a semicolon or a comma between x and y, in parentheses or not
 */
const MM = /^[-+−]?(\d+([.,]\d+)?|[1-9]\d{0,2}([.,])\d{3}(\3\d{3})*((?!\3)[.,]\d+)?)$/, THOUSANDS = /^[-+−]?[1-9]\d{0,2}([.,])\d{3}(\1\d{3})*((?!\1)[.,]\d+)?$/;
export function readMm(text) {
  const v = String(text).trim().replace(/\s/g, '').replace('−', '-'); if (!MM.test(v)) return NaN;
  const mark = THOUSANDS.exec(v)?.[1]; return Math.round(Number((mark ? v.replaceAll(mark, '') : v).replace(',', '.'))) + 0;
}
export function readCorners(text) {
  const out = [];
  for (const l of String(text).split('\n')) {
    const s = l.trim().replace(/^\((.*)\)$/, '$1').trim(); if (!s) continue;
    let p = s.split(/\s*;\s*|\s*,\s+|\s+,\s*|\s+/);
    if (p.length === 1 && !THOUSANDS.test(s) && /^[^,]*,[^,]*$/.test(s)) p = s.split(',');   // 12000,6000: two numbers, as one alone is no corner
    const c = p.map(readMm); if (c.length !== 2 || p.includes('') || c.some(Number.isNaN)) return null; out.push(c);
  }
  return out;
}
