/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes and codes only; cover-words.js words them */
/**
 * cover/trim-build.js — the trims of the surfaces as made: how long each is, its strip, its pieces, screws, closures and weight. Worked out again every time, as the sheets are. No DOM. Millimetres, kg.
 *
 *   trimsMade(out, state) → out      the last step of coversMade (cover-build.js). out: Map id → made, of ALL the surfaces: of a part of the job, take `trims` of what was made of the whole
 *     made.trims   [{ …run (edges.js), key, rec, trim, name, legs, flat, hem, rib, cover, t, label, finish, colour, stock, lap, more, cut, n, metres, metre, weight, screws, close }]      those that this surface holds; absent when no surface of the job has any
 *       key        't.ridge.1': edge and number of the run        name    of an own one        rib, cover    a cap with the ribs of the sheet: one piece for each sheet, so it has no legs, strip, lap or weight
 *       seat, bend 'over' | 'under' the sheets, and before which leg it bends at the edge        more       how many times it goes on into another surface with the same trim: there they lap too        cut    what has to be covered, with those laps        metres    bought        metre    kg of one, null: not given, and then weight is too
 *       back       its painted side is the lower one (trims.js)
 *       screws     { every, rows, n, screw } | null: not counted, because nobody said how far apart        close    { kind: 'in' | 'out', metres } | null
 *     made.problems gets { why, vars, key }: 'trim-gone' its edge is not there · 'trim-twice' vars.other has it · 'trim-shape' its own trim is not there · 'trim-legs' at this angle its legs cross · 'trim-reach' the sheets end vars.gap from the edge, and its leg is vars.is · 'trim-many' too many to be worked out
 *                         'trim-valley-open' the sheets meet over a valley trim: they should end vars.to from the line, so that the water sees daylight
 *       hang       of a valley trim: how far it goes on at its lower end, into the gutter of an eave (cover-rec.js `drains`); it is in `len` already
 *   edgesNow(covers) → what edgesOf says, with { by: Map('l1/ridge' → record) }; kept while the surfaces are the same
 *   proposeTrims(covers, ids) → Map id → trims, with what these surfaces have already      a trim for each edge of these that no record speaks of, on neither side        proposedAlone(run) → that of one edge | null        fallsEnough(run) → does the line of a valley run down by more than 1 in 200. One that does not would hold water: it needs a gutter, and no trim is proposed
 *   overhangs(covers, ids) → Map id → { over }      the overhang with which the sheets of these surfaces come to the line where the trims that do not reach them bend, in whole mm and never past it; a side on which another edge is nearer goes only so far
 *
 * EACH RUN IS COUNTED ALONE: what is left of a piece is not used for another, because in which order they are cut nobody said. So the count is never too low.
 */
import { edgesOf, REACH } from './edges.js';
import { TRIM, TRIMS, legsOf, ownTrim, piecesOf, proposalFor, seatOf, backOf, trimMetre } from './trims.js';
import { RANGE } from './cover-rec.js';

export const OPEN = 50, HANG = 20, FALL = 1 / 200;   // mm, mm, and the least fall of a valley with a trim: proposals, for no two papers that anybody can read agree
const MOST_PIECES = 100000;   // of all the trims of a project, as MOST_SHEETS in cover-build.js
const hasIn = (covers) => { const by = new Map(); for (const m of covers.values()) for (const q of m.w.trims || []) by.set(m.id + '/' + q.edge, q); return { by, has: (id, edge) => { const q = by.get(id + '/' + edge); return !q ? null : q.trim === 'none' ? 'none' : 'trim'; } }; };
const ribbed = (m) => m?.shape?.depth > 0 && m.shape.form !== 'seam', r1 = (v) => Math.round(v * 10) / 10 + 0;

/** A valley trim that ends over the gutter of an eave hangs into it. */
function hangs(q, covers, seats) {
  if (q.use !== 'valley' || q.rib || !fallsEnough(q)) return q; const low = q.a[2] < q.b[2] ? 'a' : 'b', p = q[low], far = (r) => { const v = r.b.map((c, i) => c - r.a[i]), f = Math.max(0, Math.min(1, v.reduce((n, c, i) => n + c * (p[i] - r.a[i]), 0) / (r.len * r.len || 1))); return Math.hypot(...v.map((c, i) => r.a[i] + c * f - p[i])); };
  const gutter = q.seats.map((k) => k.split('/')[0]).some((id) => covers.get(id)?.w.drains?.some((g) => g.edge === 'eave' && g.form !== 'none') && (seats.get(id + '/eave') || []).some((r) => far(r) <= REACH)); if (!gutter) return q;
  const o = q[low === 'a' ? 'b' : 'a']; return { ...q, [low]: p.map((c, i) => c + (c - o[i]) / q.len * HANG), len: q.len + HANG, hang: HANG };
}
/** One run with its record, as it is made and bought. null: its own trim is not there. */
function makeTrim(run, rec, made, covers, own) {
  const rib = !!(Object.hasOwn(TRIMS, rec.trim) && TRIMS[rec.trim].rib), mine = ownTrim(rec.trim, own), L = legsOf(rec, run.turn, made.shape?.depth || 0, own); if (!L && !rib) return null;
  // a gauge is a name and not a thickness: one that is not the one of the sheets says nothing of how thick it is
  const w = made.w, t = rec.t ?? (rec.label && rec.label !== w.label ? null : made.t ?? null), label = rec.label || (rec.t === undefined || rec.t === made.t ? w.label || '' : ''), stock = rib ? null : rec.stock ?? TRIM.stock, lap = rib ? null : rec.lap ?? TRIM.lap;
  const every = rec.every ?? (run.use === 'rake' ? TRIM.rake : null), rows = rec.rows ?? (run.mate ? 2 : 1), kind = rec.close || (rib ? 'none' : run.use === 'eave' ? 'in' : run.use === 'ridge' || run.use === 'high' ? 'out' : 'none'), on = [...new Set(run.seats.map((k) => k.split('/')[0]))].filter((id) => ribbed(covers.get(id))).length;
  return { ...run, key: `t.${run.edge}.${run.n}`, run: run.n, rec, trim: rec.trim, name: mine?.name || '', legs: L?.legs || null, flat: L?.flat ?? null, hem: L?.hem || [0, 0], seat: seatOf(rec.trim, own), back: backOf(rec.trim, own), bend: (mine ? mine.follow : TRIMS[rec.trim]?.follow) || 2, ...(L?.why ? { why: L.why } : {}), rib, cover: rib ? made.shape?.cover || null : null, t, label, finish: rec.finish || w.finish || '', colour: rec.colour || w.colour || '', stock, lap, more: 0, metre: trimMetre(L?.flat, t),
    screws: every === null ? null : { every, rows, n: rows * (Math.ceil(run.len / every - 1e-6) + 1), screw: rec.screw || '' }, close: kind === 'none' || !on ? null : { kind, metres: run.len * on / 1000 } };
}
/** How many pieces, once it is known where it goes on. */
function count(q) {
  q.cut = q.len + (q.rib ? 0 : q.more * q.lap); q.n = q.rib ? (q.cover ? Math.max(1, Math.ceil(q.len / q.cover - 1e-6)) : 0) : piecesOf(q.cut, q); q.metres = q.rib ? null : q.n * q.stock / 1000; q.weight = q.metre === null || q.metres === null ? null : q.metres * q.metre; return q;
}
/** On which side, 0 or 1, its leg ends before the sheets do; undefined: on none. */
const shortOf = (q) => (q.legs ? [0, 1].find((k) => q.legs[k] && q.gap[k] !== null && q.gap[k] > q.legs[k][0] + 0.5) : undefined);
const alike = (q) => JSON.stringify([q.trim, q.legs, q.hem, q.t, q.label, q.finish, q.colour, q.stock, q.lap]);
/** Two runs of one line that touch and have the same trim lap where they meet: one of the two is longer by it. */
function goesOn(list) {
  const ends = new Map(), at = (p) => p.map((v) => Math.round(v / 50)), near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1, way = (q) => q.b.map((v, i) => (v - q.a[i]) / q.len);
  for (const q of list) { if (q.rib || q.len < 1) continue; const d = way(q); for (const p of [q.a, q.b]) {
    const c = at(p); let met = null; for (let i = 0; i < 27 && !met; i++) met = (ends.get([c[0] + i % 3 - 1, c[1] + Math.floor(i / 3) % 3 - 1, c[2] + Math.floor(i / 9) - 1].join()) || []).find((x) => !x.met && x.q !== q && near(x.p, p) && Math.abs(Math.abs(x.d[0] * d[0] + x.d[1] * d[1] + x.d[2] * d[2]) - 1) < 1e-4 && alike(x.q) === alike(q)) || null;
    if (met) { met.met = true; met.q.more++; } else { const k = c.join(); (ends.get(k) || ends.set(k, []).get(k)).push({ p, d, q, met: false }); }
  } }
}

export function trimsMade(out, state) {
  if (![...out.values()].some((m) => m.w.trims?.length)) return out;   // most jobs: no edge is looked at
  const own = state.trimShapes || [], { by, has } = hasIn(out), { runs, seats, over, full } = edgesOf(out, has), list = [], said = new Map(), say = (id, why, edge, n, vars = {}) => (said.get(id) || said.set(id, []).get(id)).push({ why, vars, key: `t.${edge}.${n}` }); let sum = 0;
  for (const r of runs) { const rec = by.get(r.id + '/' + r.edge); if (!r.on) continue; const q = makeTrim(hangs(r, out, seats), rec, out.get(r.id), out, own); if (q) list.push(q); else if (r.n === 1) say(r.id, 'trim-shape', r.edge, 1); }
  goesOn(list); const mine = new Map(), told = new Set();
  for (const q of list) {
    count(q); if ((sum += q.n) > MOST_PIECES) { const k = q.id + '/' + q.edge; if (!told.has(k)) say(q.id, 'trim-many', q.edge, q.run); told.add(k); continue; } (mine.get(q.id) || mine.set(q.id, []).get(q.id)).push(q);
    if (q.why) say(q.id, 'trim-legs', q.edge, q.run);
    const i = shortOf(q); if (i !== undefined) say(q.id, 'trim-reach', q.edge, q.run, { gap: Math.round(q.gap[i]), is: r1(q.legs[i][0]) });
    if (q.use === 'valley' && q.seat === 'under' && q.gap.every((v) => v !== null) && q.gap[0] + q.gap[1] < 10) say(q.id, 'trim-valley-open', q.edge, q.run, { to: OPEN });
  }
  for (const m of out.values()) for (const rec of m.w.trims || []) {
    if (rec.trim === 'none' || m.lost) continue; const k = m.id + '/' + rec.edge, here = seats.get(k); if (full.has(m.id)) { say(m.id, 'trim-many', rec.edge, 1); continue; }
    if (!here) { if (over.has(m.id)) say(m.id, 'trim-twice', rec.edge, 1, { other: over.get(m.id) }); else say(m.id, 'trim-gone', rec.edge, 1); } else { const r = here.find((q) => q.twice.includes(k)); if (r) say(m.id, 'trim-twice', rec.edge, r.n, { other: r.id }); }
  }
  for (const [id, m] of out) out.set(id, { ...m, trims: mine.get(id) || [], ...(said.has(id) ? { problems: [...m.problems, ...said.get(id)] } : {}) });   // another object: what the cache keeps of the sheets stays without them
  return out;
}

const NOW = new WeakMap();
export function edgesNow(covers) { let q = NOW.get(covers); if (!q) { const { by, has } = hasIn(covers); NOW.set(covers, q = { ...edgesOf(covers, has), by }); } return q; }
export const fallsEnough = (run) => { const d = [0, 1, 2].map((i) => run.b[i] - run.a[i]); return Math.abs(d[2]) > Math.hypot(d[0], d[1]) * FALL + 1e-6; };
export const proposedAlone = (run) => { const trim = run.use === 'valley' ? fallsEnough(run) && 'valley' : proposalFor(run.use); return trim && { edge: run.edge, trim }; };
export function overhangs(covers, ids = [...covers.keys()]) {
  const want = new Set(ids), most = new Map(), ask = new Set(), out = new Map(), k = (e) => e.id + '/' + e.side; if (![...covers.values()].some((m) => m.trims?.length)) return out;
  for (const r of edgesNow(covers).runs) for (const e of r.ends || []) most.set(k(e), Math.min(most.get(k(e)) ?? Infinity, e.gap));
  for (const m of covers.values()) for (const q of m.trims || []) if (shortOf(q) !== undefined) q.ends.forEach((e) => { const leg = q.legs[e.id === q.id ? 0 : 1]; if (leg && e.gap > leg[0] + 0.5 && want.has(e.id)) ask.add(k(e)); });
  for (const s of ask) { const [id, side] = s.split('/'), by = Math.floor(most.get(s) + 1e-6), v = (covers.get(id)?.w.over?.[side] || 0) + by; if (by >= 1 && v <= RANGE.over[1]) out.set(id, { over: { ...out.get(id)?.over, [side]: v } }); } return out;
}
export function proposeTrims(covers, ids = [...covers.keys()]) {
  const { by, runs } = edgesNow(covers), want = new Set(ids), next = new Map(), most = new Map();
  for (const r of runs) {
    if (r.seats.some((k) => by.has(k))) continue; const at = r.seats.find((k) => want.has(k.split('/')[0])), rec = at && proposedAlone({ ...r, edge: at.slice(at.indexOf('/') + 1) }); if (!rec) continue;
    const len = most.get(at) || {}; len[rec.trim] = (len[rec.trim] || 0) + r.len; most.set(at, len);   // of an edge that is two things, as the foot of a wall that stands partly on a roof, what most of it is
  }
  for (const [k, len] of most) { const [id, edge] = [k.slice(0, k.indexOf('/')), k.slice(k.indexOf('/') + 1)], trim = Object.keys(len).reduce((a, b) => (len[b] > len[a] ? b : a)); (next.get(id) || next.set(id, [...(covers.get(id).w.trims || [])]).get(id)).push({ edge, trim }); }
  return next;
}
