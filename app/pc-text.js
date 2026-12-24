/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-text.js — points written as text, one on each line (XYZ, TXT, CSV, PTS): what each column is, the separator, the decimal sign and the lines to skip are the user's to say; a first guess is
 * made from the first lines. No DOM. Read in slices, byte by byte, so a file of any size goes through.
 *
 *   how = { sep: 'space' | 'comma' | 'semi' | 'tab', dec: '.' | ',', skip: lines, cols: ['x','y','z','r','g','b','i','', …] }        cleanHow(raw) → how | null
 *   textHead(src) → { lines: [the first ones], how (guessed), ptx }        cutLine(line, how) → [text]        rowOf(line, how) → [numbers]
 *   readText(src, how, sink, tell)         eachLine(src, from, { sep, dec, most, skip }, each(values, count, blank) → go on?, tell)
 * A line that has no number in one of its x, y, z is left out and counted.
 */
import { PcError, LIMITS } from './pc-flat.js';

export const SEPS = Object.freeze(['space', 'comma', 'semi', 'tab']), COLS = Object.freeze(['', 'x', 'y', 'z', 'r', 'g', 'b', 'i']), MOST_COLS = 40;
const BYTE = { comma: 44, semi: 59, tab: 9, space: 32 }, SPLIT = { comma: ',', semi: ';', tab: '\t' };
export function cleanHow(r) {
  if (!r || typeof r !== 'object' || !SEPS.includes(r.sep) || !Array.isArray(r.cols) || r.cols.length > MOST_COLS) return null; const cols = r.cols.map((c) => (COLS.includes(c) ? c : '')); if (cols.some((c, i) => c && cols.indexOf(c) !== i) || !['x', 'y', 'z'].every((c) => cols.includes(c))) return null;
  const dec = r.dec === ',' && r.sep !== 'comma' ? ',' : '.'; return { sep: r.sep, dec, skip: Number.isInteger(r.skip) && r.skip >= 0 && r.skip <= 1000 ? r.skip : 0, cols };
}
export const cutLine = (line, how) => (how.sep === 'space' ? line.trim().split(/[ \t]+/) : line.split(SPLIT[how.sep])).slice(0, MOST_COLS).map((s) => s.trim().replace(/^"(.*)"$/, '$1'));
export const numberOf = (s, dec) => { const q = dec === ',' ? s.replace(',', '.') : s; return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(q) ? Number(q) : NaN; };
export const rowOf = (line, how) => cutLine(line, how).map((s) => numberOf(s, how.dec));

export async function textHead(src) {
  const b = await src.read(0, Math.min(src.size, LIMITS.line)); if (b.includes(0)) throw new PcError('kind'); const all = new TextDecoder().decode(b).split(/\r\n|\n|\r/); if (src.size > b.length) all.pop(); const lines = all.slice(0, 200); if (lines.length && lines.at(-1) === '') lines.pop(); if (!lines.length) throw new PcError('none');
  // the way of cutting that gives numbers on the most lines
  let best = null; for (const sep of ['tab', 'semi', 'comma', 'space']) for (const dec of sep === 'comma' ? ['.'] : ['.', ',']) { let good = 0; const wide = []; for (const l of lines) { const v = rowOf(l, { sep, dec }).filter(Number.isFinite); if (v.length >= 3) { good++; wide.push(v.length); } } const w = wide.sort((a, b) => a - b)[wide.length >> 1] || 0, score = good * 100 + Math.min(w, 12) + (dec === '.' ? 0.5 : 0) + (sep === 'space' ? 0.2 : 0); if (good && (!best || score > best.score)) best = { score, sep, dec }; }
  if (!best) throw new PcError('text'); const how = { sep: best.sep, dec: best.dec }, rows = lines.map((l) => rowOf(l, how)), first = rows.findIndex((r) => r.slice(0, 3).length === 3 && r.slice(0, 3).every(Number.isFinite)), from = first < 0 ? rows.findIndex((r) => r.filter(Number.isFinite).length >= 3) : first;
  // a title line names the columns
  const n = Math.max(...rows.slice(from, from + 50).map((r) => r.length)), cols = new Array(Math.min(n, MOST_COLS)).fill(''), words = from > 0 ? cutLine(lines[from - 1].replace(/^[#/]+\s*/, ''), how).map((s) => s.toLowerCase().replace(/[^a-z]/g, '')) : [], NAMES = { x: ['x', 'east', 'easting', 'xm', 'este', 'e', 'coordx'], y: ['y', 'north', 'northing', 'ym', 'norte', 'n', 'coordy'], z: ['z', 'elev', 'elevation', 'height', 'zm', 'cota', 'altura', 'elevacion', 'elevacin', 'coordz', 'h'], r: ['r', 'red', 'rojo'], g: ['g', 'green', 'verde'], b: ['b', 'blue', 'azul'], i: ['i', 'intensity', 'reflectance', 'scalarintensity', 'intensidad'] }; let named = false;
  if (words.length >= 3) { const got = {}; for (const [k, l] of Object.entries(NAMES)) { const i = words.findIndex((w) => l.includes(w)); if (i >= 0 && i < cols.length) got[k] = i; } if (got.x !== undefined && got.y !== undefined && got.z !== undefined) { named = true; for (const [k, i] of Object.entries(got)) cols[i] = k; } }
  if (!named) {
    const data = rows.slice(from, from + 50).filter((r) => r.length === n), whole = (i) => data.length && data.every((r) => Number.isInteger(r[i]) && r[i] >= 0 && r[i] <= 255), count = data.length > 3 && n > 3 && data.every((r, i) => Number.isInteger(r[0]) && r[0] === data[0][0] + i), at = first < 0 ? rows[from].findIndex(Number.isFinite) : count ? 1 : 0;   // the first column only counts the points
    ['x', 'y', 'z'].forEach((c, k) => { if (at + k < cols.length) cols[at + k] = c; });
    const three = (i) => i + 2 < n && whole(i) && whole(i + 1) && whole(i + 2); if (three(at + 3)) { cols[at + 3] = 'r'; cols[at + 4] = 'g'; cols[at + 5] = 'b'; if (n > at + 6) cols[at + 6] = 'i'; } else if (n > at + 3) { cols[at + 3] = 'i'; if (three(at + 4)) { cols[at + 4] = 'r'; cols[at + 5] = 'g'; cols[at + 6] = 'b'; } }
  }
  // PTX: the columns and rows of the scan on two lines, then where it stood and a matrix of four lines
  const lone = (i, k) => rows[i]?.length === k && rows[i].every(Number.isFinite), ptx = lone(0, 1) && lone(1, 1) && [2, 3, 4, 5].every((i) => lone(i, 3)) && [6, 7, 8, 9].every((i) => lone(i, 4));
  return { lines, ptx, how: { ...how, skip: Math.max(0, from), cols } };
}

/** Goes over the lines from a byte on. The numbers of a line are in one array, always the same one; what is not a number is NaN. */
export async function eachLine(src, from, { sep = 'space', dec = '.', most = MOST_COLS, skip = 0 }, each, tell = () => {}) {
  const val = new Float64Array(MOST_COLS), S = BYTE[sep], D = dec === ',' ? 44 : 46, space = sep === 'space', P10 = Array.from({ length: 23 }, (_, i) => 10 ** i), cell = new Uint8Array(80), max = Math.min(most, MOST_COLS); let c = 0, k = 0, any = false, cr = false, left = skip, len = 0, go = true;
  const close = () => {   // the cell as a number: plain ones by hand (up to 15 figures: exact), the rest by the language
    let e = k; k = 0; if (c >= max) { c++; return; } while (e && (cell[e - 1] === 32 || cell[e - 1] === 9)) e--; let i = 0, m = 0, sig = 0, dig = 0, frac = -1; const neg = cell[0] === 45; if (e && (neg || cell[0] === 43)) i = 1; const from = i;
    for (; i < e; i++) { const x = cell[i]; if (x >= 48 && x <= 57) { dig++; m = m * 10 + x - 48; if (m) sig++; if (frac >= 0) frac++; } else if (x === D && frac < 0) frac = 0; else break; }
    if (i === e && e > from && dig && sig <= 15 && frac < 23) val[c++] = (neg ? -m : m) / (frac > 0 ? P10[frac] : 1); else if (!e || e >= cell.length) val[c++] = NaN; else { let w = ''; for (let j = 0; j < e; j++) w += String.fromCharCode(cell[j]); val[c++] = numberOf(w.replace(/^"(.*)"$/, '$1'), dec); }
  };
  const end = () => { if (left > 0) left--; else if (any) { if (!space || k) close(); go = each(val, Math.min(c, MOST_COLS)) !== false; } c = 0; k = 0; any = false; len = 0; };
  for (let o = from; o < src.size && go;) {
    const b = await src.read(o, Math.min(4e6, src.size - o)); if (!b.length) break;
    for (let i = 0; i < b.length; i++) {
      const x = b[i]; if (x === 10 && cr) { cr = false; continue; } cr = x === 13; if (x === 10 || cr) { end(); if (!go) break; continue; }
      if (++len > LIMITS.line || x === 0) throw new PcError('text'); const gap = x === 32 || x === 9;
      if (space ? gap : x === S) { if (!space) { any = true; close(); } else if (k) close(); continue; } if (gap && !k) continue; any = true; if (k < cell.length) cell[k++] = x;
    }
    o += b.length; tell((o - from) / (src.size - from));
  }
  if (go && len) end();
}
export async function readText(src, how, sink, tell) {
  const h = cleanHow(how); if (!h) throw new PcError('columns'); const at = Object.fromEntries(COLS.slice(1).map((c) => [c, h.cols.indexOf(c)])), colors = at.r >= 0 && at.g >= 0 && at.b >= 0, inten = at.i >= 0, need = Math.max(at.x, at.y, at.z), o = { sep: h.sep, dec: h.dec, skip: h.skip, most: h.cols.length }; let bad = 0, small = 1;
  if (colors) { const b = await src.read(0, Math.min(src.size, LIMITS.line)); let top = 0, part = false; await eachLine({ size: b.length, read: async (p, l) => b.subarray(p, p + l) }, 0, o, (v, c) => { for (const i of [at.r, at.g, at.b]) if (i < c && v[i] >= 0) { top = Math.max(top, v[i]); part ||= v[i] % 1 !== 0; } }); if (part && top <= 1) small = 255; }   // colors from 0 to 1
  await eachLine(src, 0, o, (v, c) => {
    if (c <= need || !Number.isFinite(v[at.x] + v[at.y] + v[at.z])) { bad++; return true; } const col = (i) => (i < c && v[i] >= 0 ? v[i] * small : 0);
    if (colors) sink.add(v[at.x], v[at.y], v[at.z], col(at.r), col(at.g), col(at.b), inten && at.i < c && v[at.i] === v[at.i] ? v[at.i] : 0); else sink.add(v[at.x], v[at.y], v[at.z], 0, 0, 0, inten && at.i < c && v[at.i] === v[at.i] ? v[at.i] : 0); return true;
  }, tell);
  return { colors, inten, notes: bad ? [{ key: 'lines', n: bad }] : [], unitMm: null, unitName: '', version: '' };
}
