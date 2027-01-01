/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-plan.js — the bodies of concrete beams, columns, walls and slabs on the general plans, with their names. No DOM. Only where the project says so (sheetSetup.planConcrete, sheet-state.js):
 * in any other project the plans are as they always were. Bars are not drawn here, and elevations and the views a person cuts do not have it.
 *
 *   planConcrete(state, view, z, kit) → null (nothing of it on this plan) | { alone, pts, draw(S, M, s, prims), names(S), note(S) }
 *     view: a plan's (drawings.js gaContent), z its level, kit: drawings.js KIT. alone: it makes a plan by itself: a beam or a slab, or the head or foot of a column or wall; one that only
 *     goes by does not. pts: its corners, view mm. The lines go in before the steel's marks, so that those keep off them; names() goes after them: a name that finds no place clear of every
 *     other word is not written there but in the note under the title, never over a mark
 *   rcPrints(state) → Map('note:rc.<id>' → print) what a plan shows of each element, for the clouds of a revision (drawings.js) and what changed since (cmp-shop.js); the same in any
 *     language: the name a person gave it, else its number among those of its kind
 *   RC_ON           the note that says that a plan has the concrete: a sheet issued without it does not get a cloud round every beam
 *
 * Columns and walls: thick and hatched, whether they stand on the level or hold it from below. Slabs: a line, with a cross in each opening. Beams: a line, dashed where a slab lies over them.
 * What another hides is left out: beams inside columns, walls and one another, and all of it under steel that stands higher. One of which nothing is left is named in the note.
 * A wall with a sloped top hides a beam only where it is higher than the beam's underside all over the place where the two meet: a beam that follows its slope lies on it, and is drawn.
 */
import { t } from './i18n.js';
import { crc32 } from './zip.js';
import { lenText } from './dim-style.js';
import { bodyOf } from './rc/elements.js';
import { isArc } from './rc/wall-arc.js';
import { geoOf, planLoops } from './gwall.js';   // the outline of a wall on an arc
import { topAt, ringPoint } from './rc/outline.js';
import { rcLabels } from './rc-detail.js';
import { bandNote } from './sheet-dir.js';
import { textWidth } from './pdf.js';

const CUT = { w: 0.5 }, EDGE = { w: 0.25 }, BEAM = { w: 0.35 }, UNDER = { w: 0.18, dash: [1.5, 1] }, FINE = { w: 0.13 }, HATCH = 1.6, H = 2.2;
const MISSES = 12;   // a sheet too small for its names: after so many without room, the others are only tried at their own places, not at the end of a leader (each search takes a while)
export const RC_ON = 'note:rc';
const print = (x) => crc32(new TextEncoder().encode(JSON.stringify(x))).toString(16).toUpperCase().padStart(8, '0');
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const r1 = (v) => Math.round(v * 10) / 10 + 0;

/** The size an element is known by on a plan, after its name. */
const sizeOf = (el) => (el.kind === 'beam' ? lenText(el.w) + ' x ' + lenText(el.h) : el.kind === 'column' ? lenText(el.w) + ' x ' + lenText(el.d) : t('bar2.plan.thick', { t: lenText(el.t) }));

export function rcPrints(state) {
  const count = {}, num = (v) => (Array.isArray(v) ? v.map(num) : typeof v === 'number' ? r1(v) : v);
  const shows = (el) => (el.kind === 'beam' ? [el.a, el.b, el.w, el.h] : el.kind === 'column' ? [el.x, el.y, el.z0, el.z1, el.w, el.d, el.rot] : el.kind === 'slab' ? [el.x, el.y, el.z, el.L, el.B, el.t, el.rot, el.open.map((o) => [o.x, o.y, o.w, o.h]), ...(el.outline ? [el.outline] : [])] : [el.a, el.b, el.z0, el.z1, el.t, el.open.map((o) => [o.at, o.sill, o.w, o.h]), ...(el.tops ? [el.tops] : []), ...(isArc(el) ? ['arc', el.rise] : [])]);
  return new Map((state.rc?.elements || []).map((el) => { const n = count[el.kind] = (count[el.kind] || 0) + 1; return [RC_ON + '.' + el.id, print([el.kind, el.name || n, ...num(shows(el))])]; }));
}

const inside = (p, poly) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) on = !on; } return on; };
const boxOf = (pts) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, y0, x1, y1 }; };
const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

export function planConcrete(state, view, z, kit) {
  if (view.kind !== 'plan' || state.sheetSetup?.planConcrete !== true || !state.rc?.elements.length) return null;
  const list = [], names = rcLabels(state.rc), P = (p) => [dot(p, view.R), dot(p, view.U)];
  for (const el of state.rc.elements) {
    const B = bodyOf(el), [a, b, c] = B.size, at = (i, j, k) => [0, 1, 2].map((q) => B.o[q] + B.ex[q] * i + B.ey[q] * j + B.ez[q] * k), corners = [0, a].flatMap((i) => [0, b].flatMap((j) => [0, c].map((k) => at(i, j, k)))), hs = corners.map((p) => dot(p, view.N)), z0 = Math.min(...hs), z1 = Math.max(...hs);
    if (z1 < view.lo || z0 > view.hi) continue;
    const q = { el, z0, z1, name: names.get(el.id), up: el.kind === 'column' || el.kind === 'wall', open: [] };
    if (el.kind === 'beam') { q.pts = [at(0, 0, c), at(a, 0, c), at(a, b, c), at(0, b, c)].map(P); q.along = [P(at(0, b / 2, c)), P(at(a, b / 2, c))]; q.under = [at(0, b / 2, 0), at(a, b / 2, 0)].map((p) => [...P(p), dot(p, view.N)]); }
    else if (el.kind === 'column') q.pts = [at(0, 0, 0), at(a, 0, 0), at(a, b, 0), at(0, b, 0)].map(P);
    else if (el.kind === 'slab') { q.pts = (B.ring || [[0, 0], [a, 0], [a, b], [0, b]]).map(([u, v]) => P(at(u, v, 0))); if (B.ring) q.mid = P(at(...ringPoint(B.ring), 0)); q.open = B.openings.map(([u0, v0, u1, v1]) => [at(u0, v0, 0), at(u1, v0, 0), at(u1, v1, 0), at(u0, v1, 0)].map(P)); q.spot = (u, v) => P(at(a * u, b * v, 0)); }
    else if (isArc(el)) {   // the same of one on an arc, with both faces as they run
      const cut = z1 > z + 1 ? Math.min(view.hi, z1 - 1) : null, { solid, gaps } = planLoops(el, cut), G = geoOf(el), flat = (l) => l.map(([x, y]) => P([x, y, z0]));
      q.pts = flat(planLoops(el).solid[0]); q.run = (k) => P([...G.at(G.L * k), z0]); if (gaps.length) { q.open = gaps.map((g) => flat(g.loop)); q.solid = solid.map(flat); }
    } else {   // a wall that goes on over the level is cut as high as the plan looks up; an opening there is a gap in it
      const cut = z1 > z + 1 ? Math.min(view.hi, z1 - 1) - z0 : -1, strip = (u0, u1) => [at(u0, 0, 0), at(u1, 0, 0), at(u1, 0, c), at(u0, 0, c)].map(P);
      q.pts = strip(0, a); q.along = [P(at(0, 0, c / 2)), P(at(a, 0, c / 2))]; const gaps = B.openings.filter(([, v0, , v1]) => v0 < cut && v1 > cut).sort((x, y) => x[0] - y[0]);
      if (gaps.length) { q.open = gaps.map(([u0, , u1]) => strip(u0, u1)); q.solid = []; let u = 0; for (const [u0, , u1] of gaps) { if (u0 > u) q.solid.push(strip(u, u0)); u = Math.max(u, u1); } if (u < a) q.solid.push(strip(u, a)); }
    }
    list.push(q);
  }
  if (!list.length) return null;
  const on = (h) => h >= view.lo && h <= view.hi, prints = rcPrints(state), unwritten = [], hidden = [];
  let map = null, scale = 1;

  function draw(S, M, s, prims) {
    map = M; scale = s;
    for (const q of list) { q.poly = q.pts.map(M); q.box = boxOf(q.poly); q.holes = q.open.map((l) => l.map(M)); q.from = []; }
    const steel = prims.flatMap((p) => { if (p.kind !== 'loop' || !p.part || !p.depth) return []; const poly = p.pts.map(M); return [{ poly, box: boxOf(poly), low: p.depth[0] }]; });
    const ups = list.filter((q) => q.up).sort((a, b) => (a.el.kind === 'wall') - (b.el.kind === 'wall') || area(b.poly) - area(a.poly)), beams = list.filter((q) => q.el.kind === 'beam'), slabs = list.filter((q) => q.el.kind === 'slab');
    const over = (q) => steel.filter((o) => o.low >= q.z1 - 1 && meet(o.box, q.box)).map((o) => o.poly);
    /** A line without what lies in `gone`; of the rest, dashed what lies under a slab and not in its opening. */
    const line = (q, pts, closed, style, gone, under = []) => {
      const put = (l, st) => { q.from.push(S.items.length); S.P(l, st); };
      const runs = gone.length ? kit.runsBehind(pts, closed, gone).filter((r) => !r.hidden).map((r) => r.pts) : null;
      if ((!runs || (runs.length === 1 && whole(runs[0], pts, closed))) && !under.length) { put(pts, { ...style, closed }); return; }
      for (const l of runs || [closed ? [...pts, pts[0]] : pts]) {
        if (!under.length) { put(l, style); continue; }
        for (const r of kit.runsBehind(l, false, under.map((u) => u.poly))) {
          if (!r.hidden) { put(r.pts, style); continue; }
          const holes = under.flatMap((u) => u.holes); if (!holes.length) { put(r.pts, UNDER); continue; }
          for (const h of kit.runsBehind(r.pts, false, holes)) put(h.pts, h.hidden ? style : UNDER);
        }
      }
    };
    S.as('concrete', () => {
      for (const q of slabs) {
        const gone = [...ups.filter((u) => meet(u.box, q.box)).map((u) => u.poly), ...over(q)]; line(q, q.poly, true, EDGE, gone);
        for (const h of q.holes) { line(q, h, true, EDGE, gone); line(q, [h[0], h[2]], false, FINE, gone); line(q, [h[1], h[3]], false, FINE, gone); }
      }
      for (const q of beams) line(q, q.poly, true, BEAM, [...[...ups, ...beams].filter((o) => o !== q && meet(o.box, q.box) && o.z0 < q.z1 - 1 && o.z1 > q.z0 + 1 && (!o.el.tops || higher(o, q))).map((o) => o.poly), ...over(q)], slabs.filter((u) => u.z1 >= q.z1 - 1 && meet(u.box, q.box)));
      ups.forEach((q, i) => {
        const before = ups.slice(0, i).filter((u) => meet(u.box, q.box)), above = over(q), first = before.find((u) => q.el.kind === u.el.kind && same(u.poly, q.poly));
        if (first) { q.from = first.from; q.with = first; return; }   // the column over or under another of its size: drawn once
        const gone = [...(q.el.kind === 'wall' ? before.map((u) => u.poly) : []), ...above], loops = q.solid ? q.solid.map((l) => l.map(M)) : [q.poly];
        for (const l of loops) line(q, l, true, CUT, gone);
        for (const h of q.solid ? q.holes : []) if (q.run) { line(q, h.slice(0, h.length / 2), false, FINE, gone); line(q, h.slice(h.length / 2), false, FINE, gone); } else { line(q, [h[0], h[1]], false, FINE, gone); line(q, [h[3], h[2]], false, FINE, gone); }
        const clear = [...before.map((u) => u.poly), ...steel.filter((o) => meet(o.box, q.box) && o.low >= q.z0).map((o) => o.poly)];
        for (const l of loops) for (const h of kit.hatchLines([l], HATCH)) for (const r of clear.length ? kit.runsBehind(h, false, clear) : [{ pts: h }]) if (!r.hidden) S.P(r.pts, FINE);
      });
    });
    for (const q of list) q.items = [...new Set(q.from)].map((i) => S.items[i]);
    for (const q of list) if (q.items.length) S.saying.push({ key: RC_ON + '.' + q.el.id, print: prints.get(RC_ON + '.' + q.el.id), items: q.items });
  }

  function write(S) {
    const groups = [];
    S.taken.push(...S.items.filter((it) => it.k === 'text' && it.dim).map((it) => kit.textBox(it.s, it.x, it.y, it.h, it)));   // the figures of dimensions, which nothing else has put there
    for (const q of list) { if (!q.items.length) { hidden.push(q); continue; } const g = q.with && groups.find((x) => x[0] === q.with); if (g) g.push(q); else groups.push([q]); }
    const order = { beam: 0, column: 1, wall: 2, slab: 3 };   // beams first: a name along a beam has the fewest places
    for (const g of groups.sort((a, b) => order[a[0].el.kind] - order[b[0].el.kind])) {
      const q = g[0], text = [...new Set(g.map((x) => x.name))].join(', ') + '  ' + sizeOf(q.el), { cands, ats } = spots(q, text), n = S.items.length, k = S.taken.length, l = S.labels.length, m = S.marks.length;
      S.as('concrete', () => S.mark('mark', 'rc:' + q.el.id, ats[0], () => S.labelFree(text, cands, H, unwritten.length < MISSES ? ats.slice(0, 5) : null, false, 40, text)));   // no line through it either, such as a grid's along the beam, while there is another place
      const mine = S.taken.slice(k).filter((b) => !b.leader), word = S.items.slice(n).find((it) => it.k === 'text');
      if (word && !mine.some((b) => S.taken.slice(0, k).some((o) => meet(o, b))) && onSheet(mine)) continue;
      S.items.length = n; S.taken.length = k; S.labels.length = l; S.marks.length = m; unwritten.push(text);   // over another word: not here
    }
  }
  const onSheet = (l) => { const A = kit.area(); return l.every((b) => b.x0 >= 10.4 && b.x1 <= kit.SHEET.w - 10.4 && b.y0 >= 10.4 && b.y1 <= A.y1 + 4); };
  /** Where the name of an element may go, the best first, and the points on it that a leader can go to. */
  function spots(q, text) {
    const b = q.box;
    if (q.run) {   // along the arc, turned as it runs there
      const off = q.el.t / scale / 2 + 1.2, ks = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.12, 0.88], wide = textWidth(text, H) / 2, side = Math.sign(geoOf(q.el).sgn), out = [];
      for (const k of ks) { const [p, a, c] = [k, k - 1e-3, k + 1e-3].map((v) => map(q.run(v))); let w = Math.atan2(c[1] - a[1], c[0] - a[0]); const turned = w > Math.PI / 2 + 1e-6 || w <= -Math.PI / 2 + 1e-6, rot = turned ? w - Math.sign(w) * Math.PI : w, r = geoOf(q.el).R / scale, sag = wide < r ? r - Math.sqrt(r * r - wide * wide) : wide;   // on the hollow side the wall comes nearer at the ends of the word
        for (const d of [off, -(off + 1.6), off + 3, -(off + 4.6)]) { const hollow = (d > 0) === (turned ? side < 0 : side > 0) ? 0 : Math.min(sag, 8), e = d + Math.sign(d) * hollow; out.push([p[0] - Math.sin(rot) * e, p[1] + Math.cos(rot) * e, { align: 'center', rot }]); } }
      return { cands: out, ats: ks.map((k) => map(q.run(k))) };
    }
    if (q.along) {
      const [p0, p1] = q.along.map(map); let ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); if (ang > Math.PI / 2 + 1e-6) ang -= Math.PI; else if (ang <= -Math.PI / 2 + 1e-6) ang += Math.PI;
      const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), half = (q.el.kind === 'beam' ? q.el.w : q.el.t) / scale / 2, off = half + 1.2, at = (k) => [(p0[0] + p1[0]) / 2 + Math.cos(ang) * k * len, (p0[1] + p1[1]) / 2 + Math.sin(ang) * k * len], out = [], ks = [0, 0.15, -0.15, 0.25, -0.25, 0.35, -0.35];
      const add = (k, d) => { const c = at(k); out.push([c[0] - Math.sin(ang) * d, c[1] + Math.cos(ang) * d, { align: 'center', rot: ang }]); };
      for (const k of ks) for (const d of [off, -(off + 1.6), off + 3, -(off + 4.6)]) add(k, d);
      if (q.el.kind === 'beam' && half > 1.3) for (const k of ks) add(k, -0.36 * H);   // between its two lines, where there is room
      return { cands: out, ats: ks.map(at) };
    }
    if (q.el.kind === 'column') return { cands: [[b.x1 + 1, b.y1 + 0.8, {}], [b.x0 - 1, b.y1 + 0.8, { align: 'right' }], [b.x1 + 1, b.y0 - 2.6, {}], [b.x0 - 1, b.y0 - 2.6, { align: 'right' }], [b.x1 + 1, b.y1 + 4, {}], [b.x0 - 1, b.y1 + 4, { align: 'right' }], [b.x1 + 1, b.y0 - 5.8, {}], [b.x0 - 1, b.y0 - 5.8, { align: 'right' }]], ats: [[(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]] };
    const free = [0.5, 0.38, 0.62, 0.27, 0.73, 0.16, 0.84].flatMap((v) => [0.5, 0.35, 0.65, 0.22, 0.78].map((u) => map(q.spot(u, v)))).filter((p) => !q.holes.some((h) => inside(p, h)));
    if (q.mid) {   // by points: only in its concrete, and first where the whole of the name is
      const w = textWidth(text, H) / 2, mid = map(q.mid), on = (x, y) => inside([x, y], q.poly) && !q.holes.some((h) => inside([x, y], h)), own = [mid, ...free].filter(([x, y]) => on(x, y)), fits = ([x, y]) => on(x - w, y) && on(x + w, y), l = own.length ? [...own.filter(fits), ...own.filter((p) => !fits(p))] : [mid];
      return { cands: l.map(([x, y]) => [x, y - 0.36 * H, { align: 'center' }]), ats: l.slice(0, 12) };
    }
    return { cands: free.map(([x, y]) => [x, y - 0.36 * H, { align: 'center' }]), ats: free.length ? free.slice(0, 12) : [map(q.spot(0.5, 0.5))] };
  }
  function note(S) {
    const from = S.items.length, kinds = new Set(list.map((q) => q.el.kind)), under = kinds.has('beam') && kinds.has('slab');
    const unseen = hidden.map((q) => q.name + '  ' + sizeOf(q.el)), some = (key, l, n) => (!l.length ? [] : n ? [t(key + (n < l.length ? '.more' : ''), { list: l.slice(0, n).join('; '), n: l.length - n })] : [t(key + '.all', { n: l.length })]);
    const words = (n, m) => [t(under ? 'bar2.plan.legend' : 'bar2.plan.legend.plain'), ...some('bar2.plan.unwritten', unwritten, n), ...some('bar2.plan.unseen', unseen, m)].join(' ');
    let n = Math.min(unwritten.length, 12), m = Math.min(unseen.length, 12); while ((n || m) && textWidth(words(n, m), 2) > 270) if (n >= m) n--; else m--;   // what the band holds; the rest is counted
    S.as('concrete', () => { bandNote(S, kit, words(n, m)); });
    const items = S.items.slice(from); S.saying.push({ key: RC_ON, print: print('concrete'), items }, ...hidden.map((q) => ({ key: RC_ON + '.' + q.el.id, print: prints.get(RC_ON + '.' + q.el.id), items })));   // of one that is hidden the note is all there is
  }
  return { alone: list.some((q) => !q.up || on(q.z0) || on(q.z1)), pts: list.map((q) => q.pts), draw, names: write, note };
}

/** Is a wall with a sloped top higher than the underside of a beam at every place where the two lie over one another. The top has no low point and the underside is straight, so the corners of that place say it. */
function higher(wall, beam) {
  const along = ([a, b], p) => { const x = b[0] - a[0], y = b[1] - a[1]; return ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y); }, [a, b] = beam.under, U = Math.hypot(wall.along[1][0] - wall.along[0][0], wall.along[1][1] - wall.along[0][1]);
  return shared(beam.pts, wall.pts).every((p) => wall.z0 + topAt(wall.el, along(wall.along, p) * U) > a[2] + (b[2] - a[2]) * along([a, b], p) + 1);
}
/** What two outlines without inner corners have in common: its corners. */
function shared(p, by) {
  const way = Math.sign(by.reduce((s, a, i) => { const b = by[(i + 1) % by.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0));
  return by.reduce((l, a, i) => {
    const b = by[(i + 1) % by.length], off = (q) => way * ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]));
    return l.flatMap((q, k) => { const r = l[(k + 1) % l.length], d = off(q), e = off(r), x = d / (d - e); return [...(d >= 0 ? [q] : []), ...((d >= 0) !== (e >= 0) ? [[q[0] + (r[0] - q[0]) * x, q[1] + (r[1] - q[1]) * x]] : [])]; });
  }, p);
}
const area = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const same = (p, q) => p.length === q.length && p.every((a) => q.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05));
const whole = (run, pts, closed) => run.length === pts.length + (closed ? 1 : 0) && run.every((p, i) => Math.hypot(p[0] - pts[i % pts.length][0], p[1] - pts[i % pts.length][1]) < 1e-9);
