/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the app words them */
/**
 * cover/stop-rec.js — the record of the pour stops of a steel deck under a slab, `deck.stops`. What is made of it is in stops.js. Pure: no DOM. Millimetres.
 *
 *   stops = [{ edge | x, y, side?, kind?, over?, gauge?, lip?, leg?, stock?, weld?, finish?, ids? }]      absent when there is none. File version 74
 *     edge     'all' every outer edge · 'c<n>' the n-th line of the slab, as deck.js slabFace gives it · 'holes' every opening. The names of cover-rec.js `edges` are kept, and mean nothing here
 *     x, y     an opening: the one that holds this place, in the slab's own axes, as `treats`        side   0 … 3 of it: its low y, high x, high y, low x. Absent: all four
 *     kind     'sheet' (absent: this) · 'plate' a bent plate of the shop · 'none'
 *     gauge    '20' … '10'; absent: from the table (stop-table.js). One that was typed is never changed        over   the overhang for the table, where no beam is found
 *     leg      on the flange        lip   0: none, and no more than goes into a slab        stock   how long a piece is        weld   { size?, len?, every? }, no longer than its spacing        finish        each absent: as STOP says, and the size of the weld by the engineer
 *     ids      the members of a plate edge (stop-plate.js); only of one line or one side, and of a plate
 *
 *   cleanStop(raw, { edgeOk, num, one, text }) → record | null      the checks are those of cover-rec.js
 *   stopFor(stops, { edge } | { open, side }) → the record that counts there, or null      the most exact one; of two alike the later
 *   withStop(stops, at, patch) → stops      at: { edge } or { x, y, side? }. null takes a field away
 *   seatStops(stops, { swap, at, way }) → stops      of a slab that was moved: swap(edge), at([x, y]), way([dx, dy]) in its own axes        SIDES   which way each side looks
 *   refitStops(stops, before, after) → stops      before, after: the ring of the slab in one set of axes. A line that is still there, or a part of it, keeps its stop
 *   livingIds(w, plates, seen) → w      without the plates that are gone or that an earlier deck has        usesStops(state)
 */
export const STOP = Object.freeze({ leg: 50.8, lip: 19.05, stock: 3048, weldLen: 25.4, weldEvery: 304.8, legMin: 50 });   // leg 2 in at least, and a weld of 1 in every 12: two public papers each. lip 3/4 in: one prints it, two print 1/2 at least. stock 10 ft is a proposal
export const STOP_KINDS = Object.freeze(['sheet', 'plate', 'none']);
export const SIDES = Object.freeze([[0, -1], [1, 0], [0, 1], [-1, 0]]);
const MOST_IDS = 400, FAR = 1e7, isNum = (v) => typeof v === 'number' && Number.isFinite(v), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const isLine = (e) => /^c\d/.test(e || ''), single = (q) => isLine(q.edge) || q.side !== undefined;

export function cleanStop(q, { edgeOk, num, one, text, wrong }) {
  if (!isObj(q)) return null; const spot = q.edge === undefined && isNum(q.x) && isNum(q.y) && Math.abs(q.x) <= FAR && Math.abs(q.y) <= FAR; if (!spot && !edgeOk(q.edge)) return null;
  const at = spot ? { x: r3(q.x), y: r3(q.y), ...one(q, 'side', [0, 1, 2, 3]) } : { edge: q.edge }, w = isObj(q.weld) ? { ...num(q.weld, 'size', 'weldSize', 'weldSize'), ...num(q.weld, 'len', 'weldLen', 'weldLen'), ...num(q.weld, 'every', 'weldEvery', 'weldEvery') } : {};
  if ((w.len ?? STOP.weldLen) > (w.every ?? STOP.weldEvery) + 1e-6) w.len === undefined ? wrong('weldEvery', w.len ?? STOP.weldLen, 5000) : wrong('weldLen', 5, w.every ?? STOP.weldEvery);
  const ids = q.kind === 'plate' && single(at) && Array.isArray(q.ids) ? [...new Set(q.ids.slice(0, MOST_IDS).filter((id) => typeof id === 'string' && /^m\d{1,16}$/.test(id)))] : [];
  return { ...at, ...one(q, 'kind', STOP_KINDS), ...num(q, 'over', 'stop'), ...text(q, 'gauge', 12), ...num(q, 'lip'), ...num(q, 'leg', 'leg'), ...num(q, 'stock', 'stopStock', 'stopStock'), ...(Object.keys(w).length ? { weld: w } : {}), ...text(q, 'finish', 40), ...(ids.length ? { ids } : {}) };
}
export const usesStops = (s) => !!s?.covers?.some((w) => w.kind === 'deck' && w.on?.slab && w.deck?.stops?.length);

const holds = (q, o) => Math.abs(q.x - o.x) <= o.w / 2 && Math.abs(q.y - o.y) <= o.h / 2;
export function stopFor(stops, { edge, open, side }) {
  const rank = (q) => (open ? (q.x === undefined ? (q.edge === 'holes' ? 1 : 0) : !holds(q, open) ? 0 : q.side === undefined ? 2 : q.side === side ? 3 : 0) : q.edge === edge ? 2 : q.edge === 'all' ? 1 : 0);
  let best = null, most = 1; for (const q of stops || []) { const r = rank(q); if (r >= most) { most = r; best = q; } } return best;
}
export function withStop(stops, at, patch) {
  const same = (q) => (at.edge !== undefined ? q.edge === at.edge : q.edge === undefined && q.side === at.side && Math.abs(q.x - at.x) < 1 && Math.abs(q.y - at.y) < 1), L = [...(stops || [])], i = L.findLastIndex(same), next = { ...(i < 0 ? at : L[i]), ...patch };
  for (const k of Object.keys(next)) if (next[k] === null || next[k] === undefined) delete next[k]; if (i < 0) L.push(next); else L[i] = next; return L;
}

export const seatStops = (stops, { swap, at, way }) => stops.map((q) => {
  if (q.x === undefined) return { ...q, edge: swap(q.edge) }; const [x, y] = at([q.x, q.y]), out = { ...q, x: r3(x), y: r3(y) }; if (q.side === undefined) return out;
  const d = way(SIDES[q.side]), by = SIDES.map((n) => n[0] * d[0] + n[1] * d[1]); out.side = by.indexOf(Math.max(...by)); return out;
});

/** How much of the line p to q lies on the line a to b, the same way round. */
function shared([a, b], [p, q]) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], on = (x) => [(x[0] - a[0]) * d[0] + (x[1] - a[1]) * d[1], Math.abs((x[1] - a[1]) * d[0] - (x[0] - a[0]) * d[1])], s = on(p), e = on(q);
  return s[1] > 1 || e[1] > 1 || e[0] <= s[0] ? 0 : Math.min(l, e[0]) - Math.max(0, s[0]);
}
export function refitStops(stops, before, after) {
  const named = [...new Set(stops.map((q) => q.edge).filter(isLine))]; if (!named.length) return stops; const line = (P, i) => [P[i], P[(i + 1) % P.length]], to = new Map(named.map((e) => [e, []]));
  after.forEach((_, j) => { let best = null, most = 1; before.forEach((_p, i) => { const v = shared(line(before, i), line(after, j)); if (v > most) { most = v; best = 'c' + i; } }); to.get(best)?.push('c' + j); });
  if (before.length === after.length && [...to.values()].some((l) => !l.length)) return stops;   // another size and not another shape: its lines are called what they were
  const out = []; for (const q of stops) { if (!to.has(q.edge)) out.push(q); else for (const edge of to.get(q.edge)) if (!out.some((x) => x.edge === edge)) out.push({ ...q, edge }); } return out;
}

export function livingIds(w, plates, seen) {
  const l = w.deck?.stops; if (!l?.some((q) => q.ids)) return w; let changed = false;
  const stops = l.map((q) => { if (!q.ids) return q; const ids = q.ids.filter((id) => plates().has(id) && !seen.has(id)); ids.forEach((id) => seen.add(id)); if (ids.length === q.ids.length) return q; changed = true; const { ids: _, ...rest } = q; return ids.length ? { ...rest, ids } : rest; });
  return changed ? { ...w, deck: { ...w.deck, stops } } : w;
}
