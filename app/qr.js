/* SPDX-License-Identifier: Apache-2.0 */
/**
 * qr.js — a QR code (ISO/IEC 18004) of a short text, written from the standard: byte mode, versions 1 to 10, error level M (15 % of it can be lost). No DOM, no library.
 *   qrCode(text) → { size, at(x, y) → dark?, version, mask }     throws when the text is over 213 bytes
 *   qrPaths(code, x, y, mm) → items for a sheet: the dark squares of each row joined, the quiet border left to the caller (4 squares)
 * tests/bin/test-detailcraft-prod-qr.mjs reads the codes back with a decoder of its own.
 */
// error level M: [check bytes in a block, blocks of the first length, data bytes in each, blocks one byte longer]
const BLOCKS = [null, [10, 1, 16, 0], [16, 1, 28, 0], [26, 1, 44, 0], [18, 2, 32, 0], [24, 2, 43, 0], [16, 4, 27, 0], [18, 4, 31, 0], [22, 2, 38, 2], [22, 3, 36, 2], [26, 4, 43, 1]];
const MIDS = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const EXP = new Uint8Array(512), LOG = new Uint8Array(256); { let v = 1; for (let i = 0; i < 255; i++) { EXP[i] = v; LOG[v] = i; v <<= 1; if (v & 256) v ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; }
const times = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
/** The check bytes of a block (Reed-Solomon). */
function checks(data, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const next = new Array(g.length + 1).fill(0); g.forEach((c, k) => { next[k] ^= c; next[k + 1] ^= times(c, EXP[i]); }); g = next; }
  const rest = [...data, ...new Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = rest[i]; if (f) for (let k = 0; k < g.length; k++) rest[i + k] ^= times(g[k], f); } return rest.slice(data.length);
}
const tail = (value, poly, bits) => { let v = value << bits; const top = 32 - Math.clz32(poly); for (let len = 32 - Math.clz32(v); v && len >= top; len = 32 - Math.clz32(v)) v ^= poly << (len - top); return (value << bits) | v; };   // the BCH check of the format and version bits
const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0];

export function qrCode(text) {
  const bytes = new TextEncoder().encode(String(text)), room = (v) => { const [, a, d, b] = BLOCKS[v]; return a * d + b * (d + 1); }; let v = 1;
  while (v <= 10 && room(v) * 8 < 4 + (v < 10 ? 8 : 16) + bytes.length * 8) v++; if (v > 10) throw new Error('qr: text too long');   // i18n-ignore (the labels cut their text first)
  const bits = [], put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1); }; put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8)); const all = room(v) * 8; put(0, Math.min(4, all - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((s, b) => s * 2 + b, 0)); for (let k = 0; data.length < room(v); k++) data.push(k % 2 ? 0x11 : 0xec);
  const [ec, a, d, b] = BLOCKS[v], blocks = []; let at = 0; for (let i = 0; i < a + b; i++) { const n = d + (i >= a ? 1 : 0); blocks.push(data.slice(at, at + n)); at += n; } const check = blocks.map((q) => checks(q, ec)), stream = [];
  for (let i = 0; i <= d; i++) for (const q of blocks) if (i < q.length) stream.push(q[i]); for (let i = 0; i < ec; i++) for (const q of check) stream.push(q[i]);
  const size = 17 + 4 * v, base = Array.from({ length: size }, () => new Uint8Array(size)), fixed = Array.from({ length: size }, () => new Uint8Array(size)), set = (x, y, dark) => { if (x >= 0 && y >= 0 && x < size && y < size) { base[y][x] = dark ? 1 : 0; fixed[y][x] = 1; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const r = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, r !== 2 && r !== 4); }
  const m = MIDS[v], last = m.length - 1; m.forEach((cy, i) => m.forEach((cx, j) => { if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
  const format = (mask, to) => { const f = tail(mask, 0x537, 10) ^ 0x5412, bit = (i) => (f >> i) & 1; for (let i = 0; i <= 5; i++) to(8, i, bit(i)); to(8, 7, bit(6)); to(8, 8, bit(7)); to(7, 8, bit(8)); for (let i = 9; i < 15; i++) to(14 - i, 8, bit(i)); for (let i = 0; i < 8; i++) to(size - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) to(8, size - 15 + i, bit(i)); to(8, size - 8, 1); };   // level M is 00
  format(0, set); if (v >= 7) { const q = tail(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const x = size - 11 + i % 3, y = Math.floor(i / 3); set(x, y, (q >> i) & 1); set(y, x, (q >> i) & 1); } }
  let k = 0; for (let right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let i = 0; i < size; i++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - i : i; if (!fixed[y][x]) { base[y][x] = k < stream.length * 8 ? (stream[k >> 3] >> (7 - (k & 7))) & 1 : 0; k++; } } }
  let best = null; MASKS.forEach((f, mask) => { const g = base.map((r, y) => r.map((c, x) => (fixed[y][x] ? c : c ^ (f(x, y) ? 1 : 0)))); format(mask, (x, y, dark) => { g[y][x] = dark; }); const bad = penalty(g, size); if (!best || bad < best.bad) best = { bad, g, mask }; });
  return { size, version: v, mask: best.mask, at: (x, y) => !!best.g[y]?.[x] };
}
function penalty(g, n) {
  let s = 0, dark = 0; const look = [1, 0, 1, 1, 1, 0, 1];
  for (const get of [(a, b) => g[a][b], (a, b) => g[b][a]]) for (let a = 0; a < n; a++) {
    let run = 1; for (let b = 1; b <= n; b++) { if (b < n && get(a, b) === get(a, b - 1)) run++; else { if (run >= 5) s += run - 2; run = 1; } }
    for (let b = 0; b + 7 <= n; b++) if (look.every((q, i) => get(a, b + i) === q)) { const clear = (from) => [0, 1, 2, 3].every((i) => from + i < 0 || from + i >= n || get(a, from + i) === 0); if (clear(b - 4) || clear(b + 7)) s += 40; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += g[y][x]; if (x && y && g[y][x] === g[y][x - 1] && g[y][x] === g[y - 1][x] && g[y][x] === g[y - 1][x - 1]) s += 3; }
  return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
}
export function qrPaths(code, x, y, mm) {
  const q = mm / code.size, out = []; for (let r = 0; r < code.size; r++) for (let c = 0; c < code.size; c++) if (code.at(c, r)) { const from = c; while (code.at(c + 1, r)) c++; const x0 = x + from * q, x1 = x + (c + 1) * q, y1 = y + mm - r * q, y0 = y1 - q * 1.02; out.push({ k: 'path', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], w: 0, dash: null, closed: true, fill: true }); } return out;
}
