/* SPDX-License-Identifier: Apache-2.0 */
/**
 * made-lines.mjs — what is made otherwise on a reserved piece (touch.mjs), in few facts with their sizes before and after, for the words of its owner (app/asks-words.js). No words here.
 *
 *   lines(on) → [line]      on: { gone: [item], come: [item], unsure?, bolts? } as touch.mjs gives it. What went and came at one place is one line with both. a, b: how many before and after
 *     { k: 'hole', face, d, a, b, at: [x ..], to: [x ..] }          x: mm from the start of the piece
 *     { k: 'plate', a, b, size, mat, holes: [[n, d] ..] }           plates that come or go; or one that changes: { …, set: true, size: [a, b], mat?: [a, b], holes?: [a, b], moved?: mm, shape? }
 *     { k: 'weld', a, b, where, kind, size, len }                   the same: with `set`, size, len and kind are [a, b], and only what differs is there
 *     { k: 'cut', a, b, size: [length, depth] }                     the same
 *     { k: 'form', prof?: [a, b], mat?: [a, b], from?, to?, place?, shape? } or { fresh } or { gone }
 *     { k: 'bolt', was: [[n, d, grade] ..], now: [..] }             through the piece
 *     { k: 'unsure' } · { k: 'more', n }                            n: lines that are not here
 */
const MOST = 24, AT = 8, text = (v) => JSON.stringify(v ?? null), differ = (a, b) => text(a) !== text(b);
/** Those that are at the same place before and after go together: [[before, after]], and what has no other half. */
function pairs(gone, come, key) {
  const left = [...come], both = [], out = []; for (const g of gone) { const i = left.findIndex((c) => key(c) === key(g)); if (i >= 0) both.push([g, left.splice(i, 1)[0]]); else out.push(g); } return { both, gone: out, come: left };
}
/** Equal lines as one, with how many. */
const count = (l, a, b) => { const m = new Map(); for (const x of l) { const k = text(x), e = m.get(k) || m.set(k, { ...x, a: 0, b: 0 }).get(k); e.a += a; e.b += b; } return [...m.values()]; };
const other = (o, name, a, b) => { if (differ(a, b)) o[name] = [a ?? null, b ?? null]; return o; };

export function lines(x) {
  if (x.unsure) return [{ k: 'unsure' }]; const out = [], of = (l, k) => l.filter((q) => q.k === k), sort = (k, key) => pairs(of(x.gone, k), of(x.come, k), key);
  const f = [of(x.gone, 'form')[0], of(x.come, 'form')[0]]; if (f[0] && f[1]) { const [a, b] = f, o = { k: 'form' }; other(o, 'prof', a.prof, b.prof); other(o, 'mat', a.mat, b.mat); if (a.len && b.len && a.len !== b.len) Object.assign(o, { from: a.len, to: b.len }); else if (differ(a.place, b.place)) o.place = true; if (differ(a.shape, b.shape) || Object.keys(o).length === 1) o.shape = true; out.push(o); } else if (f[0] || f[1]) out.push({ k: 'form', ...(f[1] ? { fresh: true } : { gone: true }) });
  const holes = new Map(); for (const [i, l] of [x.gone, x.come].entries()) for (const h of of(l, 'hole')) { const k = h.face + '|' + h.d, e = holes.get(k) || holes.set(k, { k: 'hole', face: h.face, d: h.d, a: 0, b: 0, at: [], to: [] }).get(k); e[i ? 'b' : 'a']++; if (Number.isFinite(h.x)) e[i ? 'to' : 'at'].push(Math.round(h.x)); }
  for (const h of holes.values()) { for (const k of ['at', 'to']) { h[k] = [...new Set(h[k])].sort((a, b) => a - b); if (h[k].length > AT) h[k] = []; } out.push(h); }
  { const P = sort('plate', (p) => p.id); out.push(...count(P.both.map(([a, b]) => { const o = { k: 'plate', set: true, size: [a.size, b.size] }; other(o, 'mat', a.mat, b.mat); other(o, 'holes', a.holes, b.holes); const far = a.at && b.at ? Math.round(Math.hypot(...a.at.map((v, i) => v - b.at[i]))) : 0; if (far && a.size === b.size) o.moved = far; if (a.size === b.size && Object.keys(o).length === 3) o.shape = true; return o; }), 1, 1)); const it = ({ size, mat, holes }) => ({ k: 'plate', size, mat, holes }); out.push(...count(P.gone.map(it), 1, 0), ...count(P.come.map(it), 0, 1)); }
  { const W = sort('weld', (w) => w.conn + '|' + w.where), it = ({ where, kind, size, len }) => ({ k: 'weld', where, kind, size, len }); out.push(...count(W.both.map(([a, b]) => other(other(other({ k: 'weld', set: true, where: a.where }, 'size', a.size, b.size), 'len', a.len, b.len), 'kind', a.kind, b.kind)), 1, 1), ...count(W.gone.map(it), 1, 0), ...count(W.come.map(it), 0, 1)); }
  { const C = sort('cut', (c) => c.where), it = ({ size }) => ({ k: 'cut', size }); out.push(...count(C.both.map(([a, b]) => other({ k: 'cut', set: true }, 'size', a.size, b.size)), 1, 1), ...count(C.gone.map(it), 1, 0), ...count(C.come.map(it), 0, 1)); }
  if (x.bolts) out.push({ k: 'bolt', was: x.bolts[0], now: x.bolts[1] });
  return out.length > MOST ? [...out.slice(0, MOST - 1), { k: 'more', n: out.length - MOST + 1 }] : out;
}
