/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hole-names.js — over each group of holes or plates along a girder or a column, what is fixed there on site: its mark, its profile and, on a beam, how far its top is from the top of this one
 * (the word 'names' of sheet-says.js). No DOM. mm. From the joints of the program: the steel of each (its holes and plates on this piece) says where, its members say what; and from the bolts of no joint, by hand or of a frame maker, that go through this piece and another.
 *
 *   namesOf(X, row, holeGeom, plain) → null | { list: [{ x, lo, hi, word, sure }], off, slope, unknown, free }     X: { state, built, marks }; null: nothing is fixed along it. x: the middle of that steel along the main part of the first piece, from its start, lo, hi: its ends; word: all of what is there;
 *                                     sure: it is so for every piece of the mark, each laid on the first one; else the word says the two or three things it can be, or that there are more. holeGeom: drawings.js
 *                                     plain: profiles only (for approval). off: some have a figure for their level; slope: this piece slopes, so no level is given; unknown: how many pieces are not as the sheet shows;
 *                                     free: where there are holes that nothing in the model is bolted to
 *   putNames(S, kit, q, { X, y, x0, x1, y1 }) → [those without a clear place]     over the view: y the top of the steel on the paper, x0, x1, y1 how far they may go
 *   nameNotes(q, lost, from) → [text]     what the names are, and those of `lost` with their distance from the left end
 */
import { dot, sub, toWorld } from './geom.js';
import { worldCorners } from './plate.js';
import { onFace } from './sheet-anchor.js';
import { endAt, membersOf } from './conn-kinds.js';
import { laysOn } from './lies-on.js';
import { boltedHoles } from './bolt-limits.js';
import { asDrawn, isColumn } from './marked-end.js';
import { isBeam, stepOf, round, signed, topsOf } from './plan-says.js';
import { inkOf, through, hit } from './one-flange.js';
import { textWidth } from './pdf.js';
import { lenText } from './dim-style.js';
import { t } from './i18n.js';

const NEAR = 80, END = 300, MOST = 3, H = 2.2, JOINTS = new WeakMap();
/** The parts of each assembly, and the joints of each member. Kept with the marks: they are new at each edit. */
function known({ state, built, marks }) {
  let q = JOINTS.get(marks); if (q) return q; JOINTS.set(marks, q = { parts: new Map(), joints: new Map(), made: new Map(state.connections.map((c) => [c.id, c])), bolted: new Map(), full: new Map() });
  const add = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  for (const p of built.parts) add(q.parts, marks.asmOf.get(p.id) ?? p.id, p);
  for (const c of state.connections) for (const m of new Set(membersOf(c).filter(Boolean))) add(q.joints, m, c);
  const through = new Map(); for (const { part, h, at, bolt } of boltedHoles(built, () => true)) { q.full.set(h, [bolt.conn, bolt.also]); if (!q.made.has(bolt.conn)) add(through, bolt, { main: marks.asmOf.get(part.id) ?? part.id, at }); }   // bolts of no joint of the program: put in by hand or by a frame maker
  for (const l of through.values()) for (const e of l) for (const m of new Set(l.map((o) => o.main))) if (m !== e.main) add(q.bolted, e.main, { m, at: e.at });
  return q;
}
const isLevel = (q) => !!q && Math.abs(q.start - q.end) < 0.5;
/** What is fixed along one piece: [{ x, word }], x from its own start. */
function along(X, id, holeGeom, plain, said) {
  const { state, built, marks } = X, { parts, joints, made, bolted, full } = known(X), main = built.byId.get(id), all = parts.get(id) || [main], own = new Set(all.map((p) => p.member ?? p.id)), o = toWorld(main.frame, 0, 0, 0, main.voff || 0), at = (p) => dot(sub(p, o), main.frame.x), out = [];
  const beam = isBeam(X, main), tops = beam ? topsOf(X, main) : null, step = stepOf(); if (beam && !isLevel(tops)) said.slope = true;
  const name = (p) => { const mark = marks.asmMark.get(marks.asmOf.get(p.id) ?? p.id) || ''; return plain || !mark ? p.profileName : p.profile.kind === 'PL' && (isBeam(X, p) || isColumn(p)) ? mark : mark + ' ' + p.profileName; };   // of one made of plates, its web's size says nothing
  const level = (p, e) => {   // how far the top of a beam is from the top of this one, there
    if (!isLevel(tops) || !isBeam(X, p)) return ''; const q = topsOf(X, p), z = !q ? null : e ? q[e] : isLevel(q) ? q.start : null; if (q && z === null) return ' (' + t('sheet.names.slopes') + ')'; if (z === null || z === undefined) return ' (' + t('sheet.tos.unknown') + ')';
    const d = round(z, step) - round(tops.start, step); if (d) said.off = true; return d ? ' (' + signed(d, step) + ')' : '';
  };
  for (const c of new Set([...own].flatMap((m) => (joints.get(m) || []).filter((c) => endAt(state, c, m) === null)))) {
    let others = membersOf(c).filter((m) => m && !own.has(m) && built.byId.has(m)); const ends = others.filter((m) => endAt(state, c, m) !== null); if (ends.length) others = ends; if (!others.length) continue;   // what ends here; of two that both go through, the other
    const holes = all.flatMap((p) => p.holes.filter((h) => (h.conn || p.conn) === c.id || full.get(h)?.includes(c.id)).map((h) => at(holeGeom(p, h).c))), xs = holes.length ? holes : all.filter((p) => p !== main && p.conn === c.id).flatMap((p) => worldCorners(p).map(at)); if (!xs.length) continue;
    for (const m of new Set(others)) {
      const p = built.byId.get(m); out.push({ x: (Math.min(...xs) + Math.max(...xs)) / 2, half: (Math.max(...xs) - Math.min(...xs)) / 2, word: name(p) + level(p, endAt(state, c, m)), m });
    }
  }
  // what bolts of no joint hold: not over the end of this piece where it is this one that ends at the other
  const by = new Map(); for (const { m, at: p } of bolted.get(marks.asmOf.get(id) ?? id) || []) { const x = at(p), l = by.get(m) || by.set(m, []).get(m), g = l.find((e) => x > e[0] - NEAR * 2 && x < e[1] + NEAR * 2); if (g) { g[0] = Math.min(g[0], x); g[1] = Math.max(g[1], x); g[2] = p; } else l.push([x, x, p]); }
  for (const [m, l] of by) for (const [a, b, p3] of l) {
    const p = built.byId.get(m), s = dot(sub(p3, toWorld(p.frame, 0, 0, 0, p.voff || 0)), p.frame.x); if ((a < END || b > main.length - END) && s > END && s < p.length - END) continue;
    if (p.type === 'plate' && !isBeam(X, p)) { out.push({ x: (a + b) / 2, half: (b - a) / 2, word: name(p), m }); continue; }
    out.push({ x: (a + b) / 2, half: (b - a) / 2, word: name(p) + level(p, s <= END ? 'start' : s >= p.length - END ? 'end' : null), m });
  }
  // holes that neither a joint nor a bolt of the model has anything in
  for (const p of all) for (const h of p.holes) if (!full.has(h) && !made.has(h.conn || p.conn)) said.empty.push(at(holeGeom(p, h).c));
  return out;
}
const counted = (l) => { const n = new Map(); for (const w of l) n.set(w, (n.get(w) || 0) + 1); return [...n].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([w, k]) => (k > 1 ? k + ' x ' : '') + w).join(' + '); };

export function namesOf(X, row, holeGeom, plain = false) {
  const { built } = X, first = built.byId.get(row.ids[0]); if (!first || first.shell || first.bends || first.curve || !(isColumn(first) || isBeam(X, first))) return null;
  const lay = laysOn(X, first.id), top = onFace(first, row.members.length > 1) ? 1 : 2, said = { off: false, slope: false, empty: [] }, cases = [], empty = []; let unknown = 0;
  for (const id of row.ids) {
    const p = built.byId.get(id), laid = lay(id), ways = laid && asDrawn(p, laid, top), l = along(X, id, holeGeom, plain, said), bare = said.empty.splice(0); if (!ways) { if (l.length) unknown++; continue; }
    for (const s of new Set(ways.map((w) => Math.sign(w.to([1, 0, 0])[0])))) { const own = (x) => (s < 0 ? first.length - x : x); cases.push(l.map((q) => ({ ...q, x: own(q.x) }))); empty.push(...bare.map(own)); }   // in either way round: both
  }
  const places = []; for (const x of cases.flat().map((q) => q.x).sort((a, b) => a - b)) { const g = places[places.length - 1]; if (g && x - g.last <= NEAR) { g.last = x; g.l.push(x); } else places.push({ from: x, last: x, l: [x] }); }
  const free = empty.sort((a, b) => a - b).filter((x, i, l) => !places.some((g) => x > g.from - NEAR && x < g.last + NEAR) && (!i || x - l[i - 1] > 1));
  if (!places.length && !unknown && !free.length) return null;
  const list = places.map((g) => {
    const here = cases.flat().filter((q) => q.x >= g.from && q.x <= g.last);
    const words = [...new Set(cases.map((l) => counted([...new Map(l.filter((q) => q.x >= g.from && q.x <= g.last).map((q) => [q.m, q])).values()].map((q) => q.word)) || t('sheet.names.nothing')))], sure = words.length < 2;
    const half = Math.max(...here.map((q) => q.half));
    return { x: (g.from + g.last) / 2, lo: g.from - half, hi: g.last + half, sure, word: sure ? words[0] : words.length > MOST ? t('sheet.names.various') : t('sheet.names.or', { what: words.join(t('sheet.names.or-join')) }) };
  });
  return { list, off: said.off && list.some((g) => /\([+-]/.test(g.word)), slope: said.slope && list.length > 0, unknown, free };
}

const cross = ([a, b], [c, d]) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
export function putNames(S, kit, q, { X, y, x0, x1, y1 }) {
  const ink = inkOf(S, kit), lost = [], from = S.items.length, y0 = y + 0.6;
  for (const g of q.list) {
    const w = textWidth(g.word, H), { words, lines } = ink(), W = [...words, ...S.taken], feet = [g.x, g.lo, g.hi].map(X); let ok = null;
    for (let k = 0; k < 14 && !ok; k++) for (const x of feet) for (const [d, f] of [[0, 0.5], [0, 0.06], [0, 0.94], [0, 0.28], [0, 0.72], [3, 0], [-3, 1], [6, 0], [-6, 1], [10, 0], [-10, 1]]) {   // over it; then beside, the line going up aslant to the near end of the name
      const a = x + d - w * f, b = y0 + 2.4 + k * 1.6, box = { x0: a - 0.6, x1: a + w + 0.6, y0: b - 0.9, y1: b + 0.72 * H + 0.5 }, stem = [[x, y0], [x + d, b - 0.7]]; if (ok || box.x0 < x0 || box.x1 > x1 || box.y1 > y1 || Math.abs(d) > b - y0 + 3) continue;
      const wide = (r) => ({ x0: r.x0 - 0.35, x1: r.x1 + 0.35, y0: r.y0 - 0.1, y1: r.y1 + 0.1 });
      if (!W.some((r) => hit(r, box) || through(stem, wide(r))) && !lines.some((l) => through(l, box) || cross(l, stem))) ok = { a, b, box, stem };
    }
    if (!ok) { lost.push(g); continue; }
    S.P(ok.stem, { w: 0.18 }); S.P([[ok.a, ok.b - 0.7], [ok.a + w, ok.b - 0.7]], { w: 0.18 }); S.T(g.word, ok.a, ok.b, H); S.taken.push(ok.box);
    for (let i = 0, n = Math.max(1, Math.ceil((ok.b - y0) / 3)); i < n; i++) { const p = [0, 1].map((e) => ok.stem[0].map((v, c) => v + (ok.stem[1][c] - v) * (i + e) / n)); S.taken.push({ x0: Math.min(p[0][0], p[1][0]) - 0.2, x1: Math.max(p[0][0], p[1][0]) + 0.2, y0: p[0][1], y1: p[1][1], leader: true }); }   // later labels keep off its line too
  }
  if (S.items.length > from) S.says('names', q.list.filter((g) => !lost.includes(g)).map((g) => [Math.round(g.x), g.word]), from);
  return lost;
}

export function nameNotes(q, lost, from) {
  const out = []; if (q.list.length > lost.length) out.push(t('sheet.names.note')); if (q.off) out.push(t('sheet.names.level')); if (q.slope) out.push(t('sheet.names.slope'));
  const by = new Map(); for (const g of lost) { const l = by.get(g.word); if (l) l.push(g.x); else by.set(g.word, [g.x]); }
  for (const [what, l] of by) out.push(t('sheet.names.at', { at: l.map((x) => lenText(x - from)).join(', '), what }));
  if (q.free.length) out.push(t('sheet.names.free', { at: q.free.map((x) => lenText(x - from)).join(', ') }));
  if (q.unknown) out.push(t('sheet.names.unknown', { n: q.unknown }));
  return out;
}
