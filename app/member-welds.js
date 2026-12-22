/* SPDX-License-Identifier: Apache-2.0 */
/**
 * member-welds.js — the welds of a part, for the symbols on its own drawing. No DOM.
 *
 *   shopWelds(part, { weldsOf, byId, marks, ways, state }) → [{ w, other, mark }]: each weld, the part it joins to and that one's mark. weldsOf: Map part id → its
 *       welds; ways: how the pieces of this mark are welded (shop.js weldWays). A plate's always. A member's (a beam, a column, a brace) only when the
 *       project says so (state.sheetSetup.memberWelds): then each has its `spot` (weldSpotOn) and the list has `member` = { asms: the assembly marks its
 *       pieces go in, apart: how many welds are not the same on every piece }. Those are left out: this sheet stands for all the pieces. A weld made on site is on none.
 *   drawMemberWelds(S, part, { ex, ey, fy, info }) → how many are not drawn, for the note of a plate. Called for every part that is not a plate, once its views
 *       are drawn: ex(x), ey(v) the elevation, fy(u) the flange's plan (null when the sheet has none), info.welds what shopWelds gave. Draws where each part
 *       is welded on (its trace, dashed, with its mark: N/S near side, F/S far side, B/S both), the weld symbols, those alike once as TYP., and
 *       at the top of the sheet the note that they are made at the assembly. Always 0 here: its own note says what is left out
 *   weldSpotOn(part, other, w) → { on: 'web' | 'top' | 'bottom' | 'end', end: -1 | 0 | 1, side: 'N' | 'F' | '', pts, plan?, c, tip }: where `other` meets a member, in the member's
 *       own x, u, v (a rolled one as cut, before rolling). pts: its trace in the elevation, [x, v]; plan: on a flange, [x, u]; c: the trace's middle, [x, u, v]
 */
import { toLocal, endX, dot } from './geom.js';
import { straight } from './curve.js';
import { partSolid } from './solidview.js';
import { worldLoops } from './plate.js';
import { weldForm, turnsOnto } from './marks.js';
import { textWidth } from './pdf.js';
import { DEFAULT_PAPER } from './paper.js';
import { itemBox } from './sheet-moves.js';
import { t } from './i18n.js';

export const memberWeldsOn = (state) => state?.sheetSetup?.memberWelds === true;

export function shopWelds(part, { weldsOf, byId, marks, state }) {
  const joins = (p) => (weldsOf.get(p.id) || []).map((w) => { const o = w.between.find((x) => x !== p.id); return { w, other: byId.get(o), mark: marks.partMark.get(o) || '' }; });
  if (part.profile.kind === 'PL') return joins(part);
  if (!memberWeldsOn(state)) return [];
  // made at the assembly: both parts belong to it
  const made = (p) => joins(p).filter((q) => q.other && marks.asmOf.get(q.other.id) === marks.asmOf.get(p.id)).map((q) => ({ ...q, spot: weldSpotOn(p, q.other, q.w) })).filter((q) => q.spot);
  const ids = (marks.parts.find((r) => r.mark === marks.partMark.get(part.id))?.ids || [part.id]).filter((id) => byId.has(id)), own = made(part), same = new Set(own);
  let most = own.length;
  for (const id of ids) {
    if (id === part.id) continue;
    const p = byId.get(id), theirs = made(p), kept = alike(own, theirs, turnsOnto(p, part), straight(part).length);
    most = Math.max(most, theirs.length);
    for (const q of same) if (!kept.has(q)) same.delete(q);
  }
  return Object.assign(own.filter((q) => same.has(q)), { member: { apart: most - same.size, asms: [...new Set(ids.map((id) => marks.asmMark.get(marks.asmOf.get(id)) || '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) } });
}

/** Of a piece's welds, those another piece of the mark has too, laid on the first the way that agrees best. */
function alike(own, theirs, turns, L) {
  let best = new Set();
  const say = (q, zone) => [q.mark, JSON.stringify(weldForm(q.w)), zone].join('|');
  for (const v of turns.length ? turns : ['']) {
    const rev = v === 'rv' || v === 'ru', fu = v === 'rv' || v === 'rx', fv = v === 'ru' || v === 'rx';   // marks.js: end for end, over about the web, over about the flanges
    const at = theirs.map((q) => ({ say: say(q, (q.w.zone || 0) * (fv ? -1 : 1) + 0), c: [rev ? L - q.spot.c[0] : q.spot.c[0], fu ? -q.spot.c[1] : q.spot.c[1], fv ? -q.spot.c[2] : q.spot.c[2]] })), hit = new Set();
    for (const q of own) { const k = say(q, (q.w.zone || 0) + 0), i = at.findIndex((o) => o.say === k && o.c.every((n, j) => Math.abs(n - q.spot.c[j]) <= 2)); if (i >= 0) { hit.add(q); at.splice(i, 1); } }
    if (hit.size > best.size) best = hit;
  }
  return best;
}

/** A point of the rolled part back on the bar it was rolled from: curve.js bendPoint the other way round. */
function unrolled(c, { x, u, v }) {
  const weak = c.axis === 'weak', k = c.rise >= 0 ? 1 : -1, a = x - c.x0, y = (weak ? u : v) * k + c.R - Math.abs(c.rise), off = (Math.hypot(a, y) - c.R) * k, s = c.R * (Math.atan2(a, y) + Math.asin(Math.max(-1, Math.min(1, c.x0 / c.R))));
  return weak ? [s, off, v] : [s, u, off];
}
const hull = (list) => {
  const p = [...list].sort((a, b) => a[0] - b[0] || a[1] - b[1]).filter((q, i, l) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 0.05), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (l) => l.reduce((h, q) => { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop(); h.push(q); return h; }, []);
  return p.length < 3 ? p : [...half(p).slice(0, -1), ...half([...p].reverse()).slice(0, -1)];
};
const range = (l, i) => [Math.min(...l.map((q) => q[i])), Math.max(...l.map((q) => q[i]))];
/** The web, or the walls, the elevation looks at: u of its near and far face. */
function faces(p) {
  const w = p.width / 2;
  return ['I', 'T', 'Z'].includes(p.kind) ? [-p.tw / 2, p.tw / 2] : ['C', 'LC'].includes(p.kind) ? [-w, -w + p.tw] : p.kind === 'L' ? [-w, -w + p.t] : [-w, w];
}
const TOL = 2;   // mm: a gap left for the weld

export function weldSpotOn(part, other, w = {}) {
  const c = part.curve, bar = straight(part), L = bar.length, P = part.profile, h2 = P.depth / 2, w2 = P.width / 2;
  const at = (q) => { const l = toLocal(part.frame, q, part.voff || 0); return c && !part.rolled ? unrolled(c, l) : [l.x, l.u, l.v]; };
  const edges = partSolid(other).edges.map((e) => [at(e.a), at(e.b)]), all = edges.flat();
  if (!all.length) return null;
  const lim = (v, m) => Math.max(-m, Math.min(m, v)), beyond = (end) => all.every(([x, u, v]) => (x - endX(bar, end, lim(u, w2), lim(v, h2))) * (end === 'end' ? 1 : -1) >= -TOL);
  const [U, V] = [range(all, 1), range(all, 2)], end = beyond('start') ? -1 : beyond('end') ? 1 : 0, [near, far] = faces(P);
  /** The other part cut just off the face it stands or lies on: what the fitter marks there. Its own outline when it lies flat; what it covers when there is no such cut. */
  const foot = (i, level, keep, lies) => {
    if (lies && other.outline) return worldLoops(other)[0].map((q) => { const l = at(q); return keep.map((k) => l[k]); });
    const on = level === null ? [] : edges.flatMap(([a, b]) => { const d = [a[i] - level, b[i] - level]; if (Math.abs(d[0]) < 1e-6 && Math.abs(d[1]) < 1e-6) return [a, b]; if (d[0] * d[1] > 0 || d[0] === d[1]) return []; const f = d[0] / (d[0] - d[1]); return [a.map((n, k) => n + (b[k] - n) * f)]; });
    const cut = hull(on.map((q) => keep.map((k) => q[k])));
    return cut.length > 2 ? cut : hull(all.map((q) => keep.map((k) => q[k])));
  };
  const flat = (axis) => other.profile.kind === 'PL' && !other.bends && Math.abs(dot(other.frame.v, part.frame[axis])) > 0.99, mid = (l, i) => { const r = range(l, i); return (r[0] + r[1]) / 2; };
  if (end) {
    const pts = foot(0, null, [0, 2], false), v = w.zone ? w.zone * Math.min(h2, w.zone > 0 ? V[1] : -V[0]) : w.zone === 0 ? 0 : Math.min(V[1], h2);
    return { on: 'end', end, side: '', pts, c: [end < 0 ? 0 : L, (Math.max(U[0], -w2) + Math.min(U[1], w2)) / 2, (Math.max(V[0], -h2) + Math.min(V[1], h2)) / 2], tip: [endX(bar, end < 0 ? 'start' : 'end', 0, v), v] };
  }
  if (V[0] >= h2 - TOL || V[1] <= -h2 + TOL) {
    const s = V[0] >= h2 - TOL ? 1 : -1, plan = foot(2, s * (h2 + TOL), [0, 1], flat('v')), x = range(plan, 0), top = Math.max(...plan.map((q) => q[1]));
    return { on: s > 0 ? 'top' : 'bottom', end: 0, side: s > 0 ? 'N' : 'F', pts: [[x[0], s * h2], [x[1], s * h2]], plan, c: [mid(plan, 0), mid(plan, 1), s * h2], tip: [(x[0] + x[1]) / 2, s * h2], planTip: [mid(plan.filter((q) => q[1] > top - 0.5), 0), top] };
  }
  const side = U[0] >= far - TOL ? 'F' : U[1] <= near + TOL ? 'N' : '', pts = foot(1, side === 'F' ? far + TOL : side === 'N' ? near - TOL : null, [0, 2], flat('u')), top = Math.max(...pts.map((q) => q[1]));
  return { on: 'web', end: 0, side, pts, c: [mid(pts, 0), side === 'F' ? far : side === 'N' ? near : 0, mid(pts, 1)], tip: [mid(pts.filter((q) => q[1] > top - 0.5), 0), Math.min(top, h2)] };
}

// ---- the drawing ----
const SYMBOLS = 8, NEAR = { w: 0.25, dash: [2.4, 0.9] }, FAR = { w: 0.18, dash: [1, 1] };
/** A polygon cut off at a box, side by side. */
function within(pts, [x0, y0, x1, y1]) {
  let l = pts;
  for (const [k, at, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) l = l.flatMap((a, i) => { const b = l[(i + 1) % l.length], ia = (a[k] - at) * s >= -1e-9, ib = (b[k] - at) * s >= -1e-9, f = (at - a[k]) / (b[k] - a[k]); return [...(ia ? [a] : []), ...(ia !== ib ? [[a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]] : [])]; });
  return l;
}
/** A text in lines no wider than w at height h. */
const broken = (text, w, h) => text.split(' ').reduce((l, s) => { const last = l[l.length - 1]; if (last !== undefined && textWidth(last + ' ' + s, h) <= w) l[l.length - 1] = last + ' ' + s; else l.push(s); return l; }, []);

export function drawMemberWelds(S, part, { ex, ey, fy, info }) {
  const welds = info.welds, about = welds?.member, kit = info.ctx?.kit;
  if (!about || !kit || (!welds.length && !about.apart)) return 0;
  const { apart, asms } = about, markOf = (o) => info.ctx.marks.partMark.get(o.id) || '', joins = welds.map((q) => ({ ...q, mark: markOf(q.other) })),   // the mark alone: shop.js adds the assembly's name to a weld that is not the same in all of them, and these are
     L = part.length, h2 = part.profile.depth / 2, w2 = part.profile.width / 2;
  // on this sheet's own paper: the symbols and labels keep inside it, and clear of the figures and words there
  kit.withSheet({ paper: info.paper || DEFAULT_PAPER, block: info.block || 'corner', office: info.office || null }, () => {
    S.taken.push(...S.items.filter((it) => it.k === 'text' || it.dim || it.k === 'circle').map((it) => { const b = itemBox(it), g = it.k === 'text' ? 0.5 : 0.2; return { x0: b.x0 - g, y0: b.y0 - g, x1: b.x1 + g, y1: b.y1 + g }; }));
    const { SHEET } = kit, inPlan = (s) => fy && s.plan, say = (s) => (s.on === 'end' || (s.plan && !fy) ? '' : s.side && ' (' + s.side + '/S)');
    // the traces, each part once; two that lie one behind the other are one, on both sides
    const seen = new Map();
    for (const { other, mark, spot } of joins) {
      if (seen.has(other.id)) continue;
      const reach = 5 / Math.abs(ex(1) - ex(0)), box = inPlan(spot) ? [0, -w2, L, w2] : [-reach, -h2, L + reach, h2], pts = spot.pts.length > 2 || inPlan(spot) ? within(inPlan(spot) ? spot.plan : spot.pts, box) : spot.pts;
      seen.set(other.id, { id: other.id, mark, spot, view: inPlan(spot) ? 'flange' : 'part', pts: pts.map(([x, y]) => [ex(x), inPlan(spot) ? fy(y) : ey(y) + (spot.plan ? Math.sign(y) * 0.8 : 0)]) });
    }
    const traces = [];
    for (const q of [...seen.values()].filter((o) => o.pts.length > 1).sort((a, b) => a.pts[0][0] - b.pts[0][0])) {
      const twin = traces.find((o) => o.view === q.view && o.mark === q.mark && o.spot.side && q.spot.side && o.spot.side !== q.spot.side && o.pts.length === q.pts.length && q.pts.every((p) => o.pts.some((r) => Math.hypot(p[0] - r[0], p[1] - r[1]) < 0.3)));
      if (twin) twin.both = true; else traces.push(q);
    }
    for (const q of traces) S.inView(q.view, () => S.P(q.pts, { ...(q.both || q.spot.side !== 'F' ? NEAR : FAR), closed: q.pts.length > 2 }));
    // the symbols: those alike (one weld, one mark, one kind of place) once, over the leftmost
    const groups = new Map();
    for (const q of [...joins].sort((a, b) => a.spot.tip[0] - b.spot.tip[0] || b.spot.tip[1] - a.spot.tip[1])) { const k = [inPlan(q.spot) ? 1 : 0, q.spot.on === 'end' ? 1 : 0, q.mark, JSON.stringify(weldForm(q.w))].join('|'); (groups.get(k) || groups.set(k, []).get(k)).push(q); }
    const list = [...groups.values()], left = list.slice(SYMBOLS).reduce((n, g) => n + g.length, 0);
    const leader = (from) => { for (const it of S.items.slice(from)) if (it.k === 'path' && !it.closed && !it.dim && it.pts.length > 1) for (let i = 1; i < it.pts.length; i++) { const [p, q] = [it.pts[i - 1], it.pts[i]], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])); for (let j = 0; j < n; j++) { const x = p[0] + (q[0] - p[0]) * j / n, y = p[1] + (q[1] - p[1]) * j / n; S.taken.push({ x0: x - 0.4, x1: x + 0.4, y0: y - 0.4, y1: y + 0.4 }); } } };
    const half = (g) => g[0].spot.tip[0] < L / 2, order = (a, b) => (half(a) !== half(b) ? (half(a) ? -1 : 1) : (a[0].spot.tip[0] - b[0].spot.tip[0]) * (half(a) ? -1 : 1));   // from the middle outwards: one that has to go higher then passes beside those before it, not over them
    let last = null, up = 0;
    for (const g of list.slice(0, SYMBOLS).sort(order)) {
      const { w, mark, spot } = g[0], plan = inPlan(spot), tip = plan ? [ex(spot.planTip[0]), fy(Math.min(spot.planTip[1], w2))] : [ex(spot.tip[0]), ey(spot.tip[1]) + (spot.plan ? Math.sign(spot.tip[1]) * 0.8 : 0)], top = plan ? fy(w2) : ey(h2), from = S.items.length;
      up = last && last.plan === plan && last.half === half(g) && Math.abs(last.x - tip[0]) < 26 ? up + 7 : 0; last = { plan, half: half(g), x: tip[0] };
      S.inView(plan ? 'flange' : 'part', () => S.mark('weld', kit.weldId(w), tip, () => S.weldSymbol(tip, w.size, { ...kit.weldLook(w), tail: g.length > 1 ? t('mweld.typ', { mark, n: g.length }) : mark, dir: spot.tip[0] < L / 2 ? 1 : -1, reach: 6, lift: Math.max(0, top - tip[1] - 2) + up })));
      leader(from);
    }
    // each trace's mark beside it, clear of what is there already
    const strokes = S.items.flatMap((it) => (it.k === 'path' && !it.dim ? it.pts.flatMap((p, i) => { const r = it.pts[i + 1] || (it.closed ? it.pts[0] : null); return r ? [[p, r]] : []; }) : []));
    for (const q of traces) {
      const text = q.mark + (q.both ? ' (B/S)' : say(q.spot)), H = 2, tw = textWidth(text, H), xs = q.pts.map((p) => p[0]), ys = q.pts.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], thin = q.pts.length < 3;
      const sides = (q.spot.end > 0 ? [-1, 1] : [1, -1]), cands = thin ? [[x0, y0 > ey(0) ? y1 + 1 : y0 - 2.6], [x0 - tw - 1.5, y0 > ey(0) ? y1 + 0.6 : y0 - 2.2], [x1 + 1.5, y0 > ey(0) ? y1 + 0.6 : y0 - 2.2]] : [];
      if (!thin) { for (const s of sides) for (const f of [0.18, 0.3, 0.42, 0.62, 0.75, 0.86, 0.06]) cands.push([s > 0 ? x1 + 0.9 : x0 - 0.9 - tw, y0 + (y1 - y0) * f - 0.7]); if (x1 - x0 > tw + 2) for (const f of [0.3, 0.6, 0.8]) cands.unshift([(x0 + x1 - tw) / 2, y0 + (y1 - y0) * f - 0.7]); }
      for (const i of [0, 1, 2, 3, 4]) cands.push([(x0 + x1 - tw) / 2, y0 - 2.4 - 2.6 * i], [(x0 + x1 - tw) / 2, y1 + 1 + 2.6 * i]);   // over or under it, then farther with a line to it
      const box = ([x, y]) => ({ x0: x - 0.3, x1: x + tw + 0.3, y0: y - 0.4, y1: y + 0.8 * H + 0.3 }), free = (b) => !S.taken.some((o) => o.x0 < b.x1 && b.x0 < o.x1 && o.y0 < b.y1 && b.y0 < o.y1) && b.x0 > 11 && b.x1 < SHEET.w - 11;
      const clear = (b) => !strokes.some(([p, r]) => { let a = 0, z = 1; for (const [v, d, lo, hi] of [[p[0], r[0] - p[0], b.x0, b.x1], [p[1], r[1] - p[1], b.y0, b.y1]]) { if (Math.abs(d) < 1e-9) { if (v <= lo || v >= hi) return false; continue; } const m = (lo - v) / d, n = (hi - v) / d; a = Math.max(a, Math.min(m, n)); z = Math.min(z, Math.max(m, n)); } return z > a; });
      const spot = cands.find((p) => free(box(p)) && clear(box(p))) || cands.find((p) => free(box(p))) || cands[0];
      S.inView(q.view, () => S.mark('mark', q.id, [Math.min(Math.max(spot[0] + tw / 2, x0), x1), Math.min(Math.max(spot[1] + 0.7, y0), y1)], () => { S.T(text, spot[0], spot[1], H); const c = [spot[0] + tw / 2, spot[1] < y0 ? spot[1] + 0.8 * H + 0.4 : spot[1] - 0.5], to = spot[1] < y0 ? y0 : y1; if (Math.abs(c[1] - to) > 1.5 && (spot[1] < y0 || spot[1] > y1) && c[0] >= x0 && c[0] <= x1) S.P([c, [c[0], to]], { w: 0.13 }); }));
      S.taken.push(box(spot));
    }
    // the sheet also goes to the saw and the drill: these welds come later
    const names = asms.slice(0, 5).map((m) => 'A-' + m).join(', ') + (asms.length > 5 ? ' …' : ''), notes = [...(welds.length ? [t('mweld.note', { list: names })] : []), ...(left ? [t('mweld.more', { n: left, list: names })] : []), ...(apart ? [t('mweld.apart', { n: apart, list: names })] : [])];
    notes.flatMap((s) => broken(s, Math.min(165, SHEET.w - 175), 2.1)).slice(0, 5).forEach((s, i) => S.T(s, SHEET.w - 13, SHEET.h - 14.5 - 2.9 * i, 2.1, { align: 'right' }));
  });
  return 0;
}
