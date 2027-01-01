/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/edge-draw.js — what the plan of a steel deck (deck-sheet.js) says of its edges and its studs: [n] at each beam, the pour stops around the slab with their marks, a section through each kind of edge, and the two lists. No DOM.
 *
 *   edgePlan(kit, state, built, list) → E | null: nothing of it on this floor, and then the plan is as it always was       list: the decks of the plan (deck-sheet.js areaOf1)
 *     E.draw(P, areas) → { studs, stops }     on a plan, with the tools of view(): P = { M, n, put, lead, draw, crossed(box) }. What found no room there: names of beams, and true when a stop has none
 *     E.said(areas)     what makes the sheet another one        E.marks(areas)   of their pour stops
 *     E.sections(areas, say) → [{ draw(S, x, y, w, h) }]       one for each kind of edge, FOUR at the most        E.stud(area) → { spec, text, draw } | null: the stud that most of its beams have, for the section through the slab
 *     E.kinds(areas) → [line]    when the beams do not all have the same studs: what A, B … after the number of a beam stand for
 *     E.beams(areas)    the beams with studs that are counted        E.studs(areas)   are there any
 *     E.stopsList(areas)  E.studsList(ids) → a block of the sheet or null
 *
 * A floor whose studs were all set out by distance, and that has no stop, was drawn before without a word of them and still is. Once one beam has its studs in the ribs all of them are said, or a beam without a number would look like one without studs.
 */
import { t } from '../i18n.js';
import { textWidth } from '../pdf.js';
import { dot, sub } from '../geom.js';
import { lenText, tenthText, metersText, headText } from '../dim-style.js';
import { STUD_RIBS, STUD_HEADS, studGroup, studRows } from '../studs.js';
import { sheetScale } from '../sheet-context.js';
import { within, foldsOf } from './body.js';
import { shapeProfile } from './shapes.js';
import { coverMarks, pieceId } from './marks.js';
import { deckOver, floorOf } from './stud-ribs.js';
import { STOP } from './stop-rec.js';
import { stopSection } from './stop-body.js';
import { countStops, stopNotes, edgeText, overText, gaugeText } from './stop-list.js';

const FOUR = 4, THIN = { w: 0.13 }, FINE = { w: 0.18 }, BESIDE = 0.8, H = 2.2, byWord = new Intl.Collator('en', { numeric: true }).compare, readable = (a) => { let v = a % Math.PI; if (v > Math.PI / 2 + 1e-6) v -= Math.PI; if (v <= -Math.PI / 2 + 1e-6) v += Math.PI; return Math.abs(v) < 1e-9 ? 0 : v; };
const r0 = Math.round, FR = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.12, 0.88];

export function edgePlan(kit, state, built, list) {
  const slabs = new Set(list.map((a) => a.slab?.id).filter(Boolean)), edged = list.some((a) => a.made.stops?.length), beams = new Map(); let ribs = false;
  if (built.studs?.size && slabs.size && state.members.some((m) => m.studs?.mode === STUD_RIBS)) { const floor = floorOf(state, built.covers); for (const [id, q] of built.studs) { const part = q.member && built.byId.get(id), C = part && q.at.length ? deckOver(state, part, { floor }) : null, on = C?.slabs.filter((e) => slabs.has(e.id)).map((e) => e.id) || []; if (!on.length) continue; const m = state.members.find((x) => x.id === q.member); ribs ||= m.studs?.mode === STUD_RIBS; beams.set(id, { id, part, q, m, slabs: on, C }); } } if (!ribs) beams.clear();
  if (!edged && !beams.size) return null; const { of } = coverMarks(state, built), markOf = (a, q) => of.get(pieceId(a.made, { key: q.key + '.1' })) || '', has = (a) => [...beams.values()].filter((b) => b.slabs.includes(a.slab?.id));

  /** What is welded, and where in the rib: the field has only this sheet. Two beams are alike when all of it is. The side is that of the plan, for nobody on site knows where a beam starts. */
  function sortOf({ q: { spec: s }, m, part, C }) {
    const base = [s.d, s.length, s.rows > 1 ? s.gage : 0], one = { d: s.d, l: s.length, gage: base[2] }; if (m.studs?.mode !== STUD_RIBS) return { k: [...base, 'far'].join('|'), ...one, far: true };
    const way = s.toward === 'start' ? -1 : 1, [x, y] = part.frame.x.map((v) => v * way), off = C.low ? Math.min(s.off, Math.max(0, (C.low - s.d) / 2)) : s.off, side = s.toward === 'ends' ? 'ends' : Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down', aside = Math.max(0, ...s.at.map((p) => Math.abs(p.u || 0)));
    return { k: [...base, r0(off), off > 0.5 ? side : '', r0(aside)].join('|'), ...one, off, side, aside };
  }
  const sorts = new Map(); for (const b of beams.values()) { b.sort = sortOf(b); const q = sorts.get(b.sort.k) || { ...b.sort, n: 0 }; q.n++; sorts.set(b.sort.k, q); } const inOrder = [...sorts.values()].sort((a, b) => b.n - a.n || byWord(a.k, b.k)); inOrder.forEach((q, i) => { q.letter = inOrder.length < 2 ? '' : i < 26 ? String.fromCharCode(65 + i) : 'Z' + (i - 25); });
  const sortText = (q) => (q.letter ? '[n] ' + q.letter + ': ' : '') + [t('deck.plan.stud', { d: lenText(q.d), l: lenText(q.l) }), q.far ? t('deck.plan.stud.far') : q.off > 0.5 ? t('deck.plan.stud.' + q.side, { d: lenText(q.off) }) : t('deck.plan.stud.mid'), ...(q.gage ? [t('deck.plan.stud.gage', { d: lenText(q.gage) })] : []), ...(q.aside ? [t('deck.plan.stud.aside', { d: lenText(q.aside) })] : [])].join(', ');
  const sortsSaid = (ids) => (sorts.size < 2 ? [] : inOrder.filter((q) => ids.some((id) => beams.get(id)?.sort.k === q.k)).map(sortText));

  /** "[40]", "[40] B" when not all beams have the same studs, and "[40] 11x2, 18x1" when the ribs do not all have as many. What stands there is counted, in both: a stud that was left out is in neither. */
  function countOf({ q, sort }) { const { letter } = sorts.get(sort.k), all = `[${q.at.length}]` + (letter && ' ' + letter); if (!q.ribs) return [all]; const by = new Map(); for (const k of q.ribs) if (k) by.set(k, (by.get(k) || 0) + 1); return by.size > 1 ? [all + ' ' + [...by].sort((a, b) => b[0] - a[0]).map(([k, n]) => n + 'x' + k).join(', '), all] : [all]; }
  const gaugeSays = (q) => (q.kind === 'plate' ? t('stop.kind.plate') : q.gauge ? gaugeText(q.gauge) : t('stop.engineer')), stopSays = (a, q) => [markOf(a, q), gaugeSays(q), ...(q.over && q.over[1] > 0.5 ? [overText(q.over)] : [])].filter(Boolean).join('  '), weldSays = (q) => t('stop.weld', { len: lenText(q.weld.len), every: lenText(q.weld.every) });

  function draw({ M, n, put, lead, draw: line, crossed }, areas) {
    const out = { studs: [], stops: false }, seen = new Set(), clear = (q) => !crossed(q), size = (L) => [Math.max(...L.map((l) => textWidth(l.s, l.h, l.bold))) + 1.2, L.reduce((v, l) => v + l.h * 1.45, 0) + 0.3];
    for (const a of areas) for (const b of has(a)) {
      if (seen.has(b.id)) continue; seen.add(b.id); const f = b.part.frame, x = b.q.at.map((p) => p.x), at = (v) => M([0, 1].map((k) => f.o[k] + f.x[k] * v)), [p, e] = [at(Math.min(...x)), at(Math.max(...x))], l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1, d = l > 1 ? [(e[0] - p[0]) / l, (e[1] - p[1]) / l] : f.x, turn = readable(Math.atan2(d[1], d[0])), on = (g) => [p[0] + (e[0] - p[0]) * g, p[1] + (e[1] - p[1]) * g];
      const ok = countOf(b).some((s) => { const L = [{ s, h: H, bold: true }], w = size(L), off = w[1] / 2 + 0.5; return w[0] < l && put(L, FR.filter((g) => Math.abs(g - 0.5) * l + w[0] / 2 <= l / 2).flatMap((g) => [1, -1].map((k) => { const c = on(g); return [[c[0] - d[1] * off * k, c[1] + d[0] * off * k], turn]; })), clear); }); if (!ok && !lead([{ s: countOf(b).at(-1), h: H, bold: true }], FR.slice(0, 5).map(on), 30, clear)) out.studs.push(b.id);
    }
    for (const a of areas) { const holes = new Map(); for (const q of a.made.stops || []) {
      const [p, e] = [q.a, q.b].map((v) => M(v)), i = q.in, l = Math.hypot(e[0] - p[0], e[1] - p[1]), by = (v, k) => [v[0] - i[0] * k, v[1] - i[1] * k]; line([by(p, BESIDE), by(e, BESIDE)], FINE); const s = stopSays(a, q), L = [{ s, h: H, bold: true }, ...(q.weld?.n ? [{ s: weldSays(q), h: 2 }] : [])], tip = FR.slice(0, 5).map((g) => by([p[0] + (e[0] - p[0]) * g, p[1] + (e[1] - p[1]) * g], BESIDE));
      if (q.hole) { const k = a.id + '|' + q.hole.n + '|' + s, h = holes.get(k); if (h) h.tip.push(...tip); else holes.set(k, { L, tip }); continue; }   // its sides are short: what is alike is said once for each opening
      const turn = readable(Math.atan2(e[1] - p[1], e[0] - p[0])), spots = (w) => [1, -1].flatMap((k) => FR.map((g) => { const c = [p[0] + (e[0] - p[0]) * g, p[1] + (e[1] - p[1]) * g], off = k > 0 ? BESIDE + 0.3 + w[1] / 2 : -(0.6 + w[1] / 2); return [by(c, off), turn]; }));
      if (![L, L.slice(0, 1)].some((l1) => { const w = size(l1); return w[0] < l && put(l1, spots(w), clear); }) && !lead(L.slice(0, 1), tip, 45, clear)) out.stops = true;
    } for (const { L, tip } of holes.values()) if (!lead(L.slice(0, 1), tip, 45, clear)) out.stops = true; }
    return out;
  }
  const said = (areas) => areas.map((a) => [(a.made.stops || []).map((q) => [q.key, markOf(a, q), stopSays(a, q), q.weld?.n ? weldSays(q) : '', r0(q.len), q.leg, q.lip, r0(q.high)]), has(a).map((b) => [b.id, ...countOf(b).slice(0, 1), b.sort.k])]), marks = (areas) => [...new Set(areas.flatMap((a) => (a.made.stops || []).filter((q) => q.kind !== 'plate').map((q) => markOf(a, q))))].filter(Boolean).sort(byWord);

  // ---------------------------------------------------------------- the sections
  /** What stands under an edge, out from the steel: how far its deck stays back, whether its ribs run into it, and the beam there. rib: where the folds of the deck are in that cut: in the deck's u the edge is at u0, and 1 mm into the concrete is c. low: how far in its first low rib is, for two edges with the ribs elsewhere are two kinds. */
  function under(a, q) {
    const m = q.a.map((v, i) => (v + q.b[i]) / 2), P = a.made.plane, flat = (v) => [dot(sub(v, P.o), P.u), dot(sub(v, P.o), P.s)]; const into = Math.abs(dot(q.in, P.s)) > 0.7, u0 = flat(m)[0], c = dot(q.in, P.u), sh = a.made.shape, by = (Math.abs(Math.round(sh.cover / sh.pitch) * sh.pitch - sh.cover) <= 1 ? sh.pitch : sh.cover) / Math.abs(c), rib = into ? null : { u0, c, low: (((a.start - u0) / c) % by + by) % by, by }; let back = null; for (let x = 0; x <= 600 && back === null; x += 2) if (within(a.E, ...flat(m.map((v, i) => v + (q.in[i] || 0) * x + (i < 2 ? 0.01 : 0) * (i ? 1 : -1))))) back = x;
    const b = (q.beams || []).map((id) => built.byId.get(id)).find(Boolean), f = b?.profile, own = b && beams.get(b.id), st = own ? { ...own.q.spec, us: acrossOf(own).map((v) => v * (dot(b.frame.u, q.in) < 0 ? -1 : 1)) } : null; return { back, into, rib, beam: f ? { w: f.width, tf: f.tf || f.t || 12, tw: f.tw || f.t || 8, open: f.kind === 'C' } : null, stud: st || null };
  }
  /** Where the studs of its fullest rib stand across the flange. */
  function acrossOf({ q: { spec: s }, m }) { if (m.studs?.mode !== STUD_RIBS) return studRows(s); const p = [...s.at].sort((a, b) => (b.n || s.rows) - (a.n || s.rows))[0]; return studGroup(s, { ...p, k: 0 }).map((g) => g.u); }
  function kinds(areas) { const K = new Map(); for (const a of areas) for (const q of a.made.stops || []) { const u = under(a, q), k = JSON.stringify([q.kind, q.gauge, q.over && q.over.map(r0), r0(q.high || 0), q.leg, q.lip, u.beam, u.into, u.back === null ? null : r0(u.back / 5), ...(u.rib && u.back !== null ? [r0(u.rib.low / 5) % r0(u.rib.by / 5)] : []), ...(u.stud ? [u.stud.d, u.stud.length, u.stud.us.map((v) => r0(Math.abs(v)))] : [])]); if (K.has(k)) K.get(k).marks.add(markOf(a, q)); else K.set(k, { a, q, u, marks: new Set([markOf(a, q)]) }); } return [...K.values()]; }
  /** The folds of the deck from u = p to q, whichever sheets they are of. */
  function foldsAt(a, p, q) { const s = a.made.shape, W = s.cover, out = []; for (let k = Math.floor((p - a.start) / W); a.start + k * W < q - 0.01; k++) { const from = a.start + k * W, lo = Math.max(p, from), hi = Math.min(q, from + W); if (hi - lo > 0.01) for (const [x, v, x2, v2] of foldsOf(s, lo - from, hi - lo)) out.push([lo + x, v, lo + x2, v2]); } return out; }
  function sections(areas, say) { const K = kinds(areas); return K.slice(0, FOUR).map((k, i) => section(k, say, i === FOUR - 1 || i === K.length - 1 ? K.length - Math.min(FOUR, K.length) : 0)); }
  function section({ a, q, u, marks: names }, say, more) {
    return { draw(Q, x, y, w, h) {
      const T = a.slab.t, s = a.made.shape, D = s.depth, over = q.over ? q.over[1] : null, out = over === null ? 0 : Math.max(0, over), W = u.beam?.w || 0, leg = out + (q.leg ?? STOP.leg), in1 = Math.max(150, leg + 40, (over ?? 0) + W + 60), name = [...names].filter(Boolean).sort(byWord).join(', ');
      const text = [[name, gaugeSays(q), ...(q.kind === 'plate' || !q.gauge ? [] : [t(q.typed ? 'stop.typed' : 'stop.table')])].filter(Boolean).join(', '), ...(q.kind === 'plate' ? [] : [q.weld.n ? weldSays(q) + ', ' + t('stop.weld.size') : t('deck.plan.edge.loose')]), [...(over > 0.5 ? [t('deck.plan.edge.over', { d: overText(q.over) })] : []), ...(u.stud ? [t('deck.plan.stud', { d: lenText(u.stud.d), l: lenText(u.stud.length) })] : [])].join('. '), ...(u.back !== null && shapeProfile(s).rough ? [t('cdwg.rough')] : []), ...(more ? [t('deck.plan.edge.more', { n: more })] : [])].filter(Boolean).flatMap((v) => kit.wrapped(v, w, 2.1));
      const high = h - 13 - text.length * 3, low = 40, k = sheetScale('details', Math.max(kit.pickScale(in1 + 10, w - 20), kit.pickScale(T + low, high))), x1 = x + 17 + (w - 19 + in1 / k) / 2, yb = y - 11 - high / 2 - (T - low) / k / 2, X = (v) => x1 - v / k, Y = (v) => yb + v / k, view = 'deck:edge'; Q.toView(view, k); const L = (pts, o) => Q.P(pts.map(([p, v]) => [X(p), Y(v)]), o);
      // the concrete, and the deck in it
      L([[in1, 0], [in1, T]], THIN); L([[in1, T], [0, T]], { w: 0.35 }); L([[0, T], [0, 0]], THIN); const b = Math.min(u.back ?? in1, in1);
      if (b < in1) { if (u.into) { L([[b, 0], [in1, 0]], { w: 0.4 }); L([[b, D], [in1, D]], THIN); L([[b, 0], [b, D]], THIN); } else { const { u0, c } = u.rib, [p, e] = [b, in1].map((v) => u0 + v * c).sort((v, z) => v - z); for (const [x, v, x2, v2] of foldsAt(a, p, e)) L([[(x - u0) / c, v], [(x2 - u0) / c, v2]], { w: 0.4 }); } }
      if (u.beam) { const e = over, { tf, tw, open } = u.beam, c = open ? e + tw / 2 : e + W / 2; Q.P([[e, 0], [e + W, 0], [e + W, -tf], [e, -tf]].map(([p, v]) => [X(p), Y(v) - 0.3]), { w: 0.25, closed: true }); for (const d of [-tw / 2, tw / 2]) L([[c + d, -tf], [c + d, -low]], { w: 0.25 }); for (const v of u.stud?.us || []) stud(Q, X, Y, e + W / 2 + v, u.stud); }
      // what closes it
      const P = q.kind === 'plate' ? [[leg, 0], [0, 0], [0, T]] : stopSection(q).map(([p, v]) => [p, v]); if (P.length) { Q.P(P.map(([p, v]) => [X(p) + (p < 1 ? 0.15 : 0), Y(v) - (v < 1 ? 0.05 : 0)]), { w: 0.6 }); const [p] = P[0]; if (u.beam && p > over) Q.P([[X(p), Y(0) - 0.05], [X(p) - 1.1, Y(0) - 0.05], [X(p), Y(0) + 1.05]], { w: 0.1, closed: true, fill: true }); }
      if (out / k >= textWidth(lenText(out), 2.5) + 3) Q.chainH([-out, 0], (v) => X(-v), Y(T) + 4, Y(T) + 1, 5, view); else if (out > 0.5) { for (const v of [out, 0]) Q.P([[X(v), Y(T) + 1], [X(v), Y(T) + 4.5]], THIN); Q.P([[X(out) - 1.2, Y(T) + 3.5], [X(0) + 1.2, Y(T) + 3.5]], THIN); Q.T(lenText(out), X(0) + 1.8, Y(T) + 2.7, H); } Q.chainV([0, T], Y, X(in1) - 4, X(in1) - 1, -5, view); say(Q, x, y, w, h, t('deck.plan.d.edge'), k, text);
    } };
  }
  /** A headed stud from the steel up, its middle at v. */
  function stud(Q, X, Y, v, { d, length }) { const { D: hd, T: ht } = STUD_HEADS[d] || { D: d * 1.6, T: d / 2 }, q = [[-d / 2, 0], [-d / 2, length - ht], [-hd / 2, length - ht], [-hd / 2, length], [hd / 2, length], [hd / 2, length - ht], [d / 2, length - ht], [d / 2, 0]]; Q.P(q.map(([a, b]) => [X(v + a), Y(b)]), { w: 0.25, closed: true }); }
  /** The one that most beams of this deck have, as far beside the middle of the rib as it stands: to the right here, whichever way it is on a beam, and the words say that. */
  function studOf(a) { const l = has(a).filter((b) => b.m.studs?.mode === STUD_RIBS), b = inOrder.map((q) => l.find((x) => x.sort.k === q.k)).find(Boolean); return b ? { spec: b.q.spec, text: sortText(sorts.get(b.sort.k)), draw: (Q, X, Y, v) => stud(Q, X, Y, v + b.sort.off, b.q.spec) } : null; }

  // ---------------------------------------------------------------- the lists
  const words = (s, bold = false, h = bold ? 2.6 : H) => ({ high: (w) => kit.wrapped(s, w, h * (bold ? 1.06 : 1)).length * h * 1.5 + (bold ? 0.6 : 0.4), draw(S, x, y, w) { for (const l of kit.wrapped(s, w, h * (bold ? 1.06 : 1))) { y -= h * 1.2; S.T(l, x, y, h, { bold }); y -= h * 0.3; } } });
  function stopsList(areas) {
    const C = countStops({ state, built }, areas.map((a) => a.made)); if (!C) return null; const at = [0, 0.16, 0.62, 0.84, 1], wide = [0.15, 0.25, 0.2, 0.2, 0.15], align = ['left', 'left', 'right', 'right', 'right'];
    const cells = (L, bold, tail = '') => ({ high: (w) => Math.max(...L.map((s, k) => kit.wrapped(s, w * wide[k], 2.3).length)) * 3.3 + (tail ? kit.wrapped(tail, w - 6, 2).length * 3 : 0) + 0.5, draw(S, x, y, w) { const n = Math.max(...L.map((s, k) => { const q = kit.wrapped(s, w * wide[k], 2.3); q.forEach((l, j) => S.T(l.trim(), x + at[k] * w, y - 2.6 - j * 3.3, H, { align: align[k], bold })); return q.length; })); if (tail) kit.wrapped(tail, w - 6, 2).forEach((l, j) => S.T(l, x + 4, y - n * 3.3 - 2.2 - j * 3, 2)); if (bold) S.P([[x, y - n * 3.3 - 0.3], [x + w, y - n * 3.3 - 0.3]], THIN); } });
    return { head: [words(t('clist.stops'), true), ...(C.rows.length ? [cells(['mark', 'gauge', 'overhang', 'need', 'n'].map((k) => headText(t('clist.c.' + k))), true)] : [])], rows: [...C.rows.map((r) => cells([r.k.mark, r.k.gauge || t('cover.none'), overText(r.over), metersText(r.need, 1), String(r.n)], false, [r.why ? t('stop.engineer') : r.typed ? t('stop.typed') : t('stop.table'), r.edges.map(edgeText).join(', ')].join('; '))), ...stopNotes(C).map((s) => words(s, false, 2))] };
  }
  function studsList(ids) { const L = [...new Set(ids)].map((id) => beams.get(id)).filter(Boolean); if (!L.length) return null; const by = new Map(); for (const b of L) { const k = (b.m.name || b.part.profile.name) + '  ' + countOf(b)[0]; by.set(k, (by.get(k) || 0) + 1); } return { head: [words(t('deck.plan.studs'), true)], rows: [...[...by].sort((a, b) => byWord(a[0], b[0])).map(([s, n]) => words(n > 1 ? s + '  (' + n + ')' : s)), words(t('deck.plan.studs.how'), false, 2), ...sortsSaid(L.map((b) => b.id)).map((s) => words(s, false, 2))] }; }
  return { draw, said, marks, sections, kinds: (areas) => sortsSaid(areas.flatMap((a) => has(a).map((b) => b.id))), stud: studOf, stopsList, studsList, beams: (areas) => areas.flatMap((a) => has(a).map((b) => b.id)), studs: (areas) => areas.some((a) => has(a).length) };
}
