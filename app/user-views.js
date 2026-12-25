/* SPDX-License-Identifier: Apache-2.0 */
/**
 * user-views.js — the sections, details and saved views a person asks for (state.userViews, sheet-state.js). No DOM.
 *
 *   drawUserViews(sheet, ctx)   step 1 of the finish (sheet-context.js): draws ctx.recs.userViews.get(sheet.id) on this sheet and the cut lines and
 *       circles of ctx.recs.userCuts.get(sheet.id). It only adds items. Each view is in S.inView('uv:<id>') with S.view and S.track.frame of that name, so
 *       dimensions, notes, moves and clouds work in it as in any other. One that has lost its hold goes to sheet.orphans, undrawn: why = resolveAnchor's,
 *       or 'on' the sheet it was put on is gone · 'sheet' the sheet, assembly, level or grid it was cut on is gone · 'cut' the view it was cut in is not on the sheet now (the section is still drawn)
 *       · 'empty' nothing is in it · 'room' it fits nowhere on the sheet
 *   extraSheets(ctx) → [sheet]   the sheets of their own, 'views:<n>', numbered D-01 on: only the empty sheet, finishing it draws its views. The number is
 *       in the record (on: 'views:2'), so it stays when others come and go. A record on no sheet is drawn on D-01
 *   newSection(sheet, viewId, [p, q], dir, o, ctx), newDetail(sheet, viewId, c, r, o, ctx), newSaved(sheet | null, look, o, ctx) → the record for paper
 *       points on a finished sheet (r: paper mm, or [dx, dy] as it was dragged; look: { R, U, N }); o = { name, depth, scale, on, onOwn, shape, near }. null: there is nothing to cut there
 *   resolveView(rec, ctx) → { ok, why?, rec, o, R, U, N, win: [x0, x1, y0, y1], near, far, parts, … } what it looks at in the model as it is now
 *   cutOn(rec, ctx, views) → where its mark goes on the sheet it was cut on: { v, a, b, look, c, rx, ry }, paper mm; or null
 *   placeFor(rec, ctx, items, views) → { at, n } a free place on the sheet (inside kit.withSheet of its paper), or null · findSheet(rec, ctx, o, own) → 'views:<n>' with room for it
 *   homeless(rec, ctx) → is the sheet it was put on gone
 *   cutItems(rec, q, sheetId, ctx, among) → that mark as display items · nextName(kind, state, sheet) · sheetNumber(id, ctx) · viewSheet(n)
 *
 * What a record holds: `frame` is how the view it was cut in looks at the model, in that view's own space (sheet-anchor.js: the world, or the main part's
 * x, u, v), so it turns with the piece. `line` are the ends of a cut in that view's millimeters; `c` what it follows: a part, a grid line, or nothing (a cut
 * across many parts of a plan holds on to the nearest grid line). When c moves, the cut moves by as much. With `r` (half of the piece's size across the
 * cut, when the cut crosses all of it) its ends go out as the piece grows. A detail's `c` is its middle and `r` its reach;
 * with a middle beside the steel `c` is on the nearest piece and `off` how far the middle is from there (view mm). `auto` is the scale of a detail made without one.
 * A section shows what its line crosses, no wider than the line, and as high as what is there; it reads (u, v) from the axis of an assembly, or the place in the building.
 *
 * Up to CLOSE parts are drawn as solids with hidden lines removed (solidview.js); more, as the general arrangement draws them.
 */
import { add, sub, mul, dot, cross, norm, toWorld } from './geom.js';
import { straight, rolledPoint } from './curve.js';
import { holeSeat } from './curve-part.js';   // a hole on a rolled member
import { worldCorners } from './plate.js';
import { holeSpot } from './profiles.js';
import { slotDir, slotRing } from './slot.js';
import { partSolid, boltSolids, viewOf } from './solidview.js';
import { freeRoom } from './freeroom.js';
import { elevDepthOf } from './elevdepth.js';
import { crc32 } from './zip.js';
import { textWidth } from './pdf.js';
import { lenText } from './dim-style.js';
import { letterOf } from './node-sections.js';
import { optionsFor } from './sheet-context.js';
import { sheetOf, onOf, resolveAnchor, partAnchor, toModel, toPaper } from './sheet-anchor.js';
import { applyEdits } from './dim-adjust.js';
import { elevationOf, furtherIn, cutTo } from './elevations.js';
import { gridFor } from './site-places.js';
import { gridLocal } from './grids.js';
import { cellParts, cellBoxes } from './part-sheets.js';
import { sheetNoOf } from './stair-sheet.js';
import { t } from './i18n.js';
import { worldMesh } from './shell-mesh.js';   // a plate rolled, conical or twisted
import { topOf } from './foot-rec.js';

export const CLOSE = 300;
const LONE = 3000;   // mm a cut on a plan or elevation may be longer than the piece it holds on to is wide and still be about it
const FAR = 1e7, HALF = Math.SQRT1_2;
const lost = (why, rec) => ({ ok: false, why, rec });
export const viewSheet = (n) => 'views:' + n;
const pageOf = (id) => { const q = /^views:(\d{1,4})$/.exec(id || ''); return q ? Number(q[1]) : 0; };
const pageNumber = (n) => 'D-' + String(n).padStart(2, '0');
const viewId = (rec) => 'uv:' + rec.id;

/** What is worked out once for a set of sheets. */
const memos = new WeakMap();
const memo = (ctx) => { let m = memos.get(ctx); if (!m) memos.set(ctx, m = { base: new Map(), view: new Map(), solid: new Map(), box: new Map() }); return m; };
const once = (map, key, fn) => { if (!map.has(key)) map.set(key, fn()); return map.get(key); };

// ---- where a sheet stands in the model ----

/** The space a sheet's views are measured in: { o, ax: [x, u, v], up, space, parts, face?, part?, off? } (up: its vertical), or null when what it shows is gone. */
function baseOf(sheetId, ctx, view = '') {
  const cell = sheetId.startsWith('parts:') ? /^(?:part|leg|sect):(.+)$/.exec(view)?.[1] || '' : null;   // on a sheet with several parts each view is one part's
  return once(memo(ctx).base, sheetId + (cell ? '|' + cell : ''), () => {
    const id = sheetId.replace(/^approval:/, ''), { state, built, kit } = ctx, marks = ctx.marks.all || ctx.marks, [kind] = id.split(':'), name = id.slice(kind.length + 1);
    const world = { o: [0, 0, 0], ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], up: [0, 0, 1], space: 'world', parts: built.parts };
    if (kind === 'assembly') {
      const row = marks.assemblies.find((a) => a.mark === name), main = row && built.byId.get(row.ids[0]);
      if (!main) return null;
      const G = kit.assemblyGeometry(built, marks, main.id), a = kit.asmLook(G, [1, 0, 0], [0, 1, 0]), v = kit.asmLook(G, [1, 0, 0], [0, 0, 1]).U;
      return { o: a.o, ax: [a.R, a.U, v], up: v, space: 'asm', face: a.face, part: a.part, off: a.off, ids: new Set(a.ids), main: main.id, parts: [G.main, ...G.subs] };
    }
    if (kind === 'shop' || kind === 'parts') {
      const row = kind === 'shop' && marks.parts.find((r) => r.mark === name), on = kind === 'parts' ? cellParts(name, ctx) : null, p = on ? (cell ? on.find((c) => c.id === cell) : on[0])?.part : row && built.byId.get(row.ids[0]);
      if (!p) return null;
      const s = straight(p), f = s.frame;
      return { o: toWorld(f, 0, 0, 0, s.voff), ax: [f.x, f.u, f.v], up: f.v, space: 'part', part: (q) => (q === s.id ? s : null), ids: new Set([s.id]), main: s.id, parts: [s] };
    }
    if (kind === 'plan') {   // the band the plan shows (drawings.js planSheet)
      const lv = [...state.levels].sort((a, b) => a.z - b.z), k = lv.findIndex((l) => l.name === name);
      if (k < 0) return null;
      return { ...world, band: [lv[k].z - (k > 0 ? Math.min(1000, (lv[k].z - lv[k - 1].z) / 2) : 1000), lv[k].z + (k < lv.length - 1 ? Math.min(1000, (lv[k + 1].z - lv[k].z) / 2) : 1000)], title: t('sheet.plan.title', { level: name }) };
    }
    if (kind === 'elevation') {
      const E = /^[ap]\d/.test(name) ? elevationOf(state, name) : null; if (E) return { ...world, band: [E.at - E.depth, E.at + E.depth], title: t(E.kind === 'plane' ? 'sheet.elev.title-plane' : 'sheet.elev.title', { grid: E.label }) };
      const axis = name[0], g = state.grids[axis]?.find((q) => q.label === name.slice(2)), d = g && elevDepthOf(state, g);
      if (!g) return null;
      return { ...world, band: axis === 'y' ? [-g.at - d, -g.at + d] : [g.at - d, g.at + d], title: t('sheet.elev.title', { grid: g.label }) };   // along N, toward the eye
    }
    if (kind === 'stair' && !['f1stringerL', 'f1stringerC'].some((k) => built.byId.has(name.split(':')[0] + '.' + k))) return null;
    if (kind === 'anchor') return { ...world, title: t('dwg.anchor.title') };
    if (kind === 'field') return { ...world, title: t('sheet.field.title') };
    return world;
  });
}
/** Another record this one was cut in, or null. */
const parentOf = (rec, state) => (rec.src?.view.startsWith('uv:') ? (state.userViews || []).find((v) => v.id === rec.src.view.slice(3)) || null : null);
/** The space a record is in: its own sheet's, or that of the view it was cut in. */
function spaceOf(rec, ctx, seen = new Set()) {
  if (seen.has(rec.id)) return null;
  const up = parentOf(rec, ctx.state);
  return up ? spaceOf(up, ctx, seen.add(rec.id)) : rec.src?.view.startsWith('uv:') ? null : baseOf(rec.src ? sheetOf(rec.src, ctx.marks) : 'world', ctx, rec.src?.view);
}
const local = (B, d) => B.ax.map((a) => dot(d, a));
const global = (B, k) => B.ax.reduce((s, a, i) => add(s, mul(a, k[i])), [0, 0, 0]);
const frameIn = (B, look, more) => ({ o: local(B, sub(look.o, B.o)), R: local(B, look.R), U: local(B, look.U), N: local(B, cross(look.R, look.U)), win: [0, 0, 0, 0], ...more });
const lookFrom = (B, f) => ({ o: add(B.o, global(B, f.o)), R: norm(global(B, f.R)), U: norm(global(B, f.U)), N: norm(global(B, f.N)) });

/** A view of sheet.views as resolveAnchor takes it, whose paper is the view's own millimeters. */
const model1 = (B, look, id) => ({ id, ax: 0, bx: 1, ay: 0, by: 1, o: look.o, R: look.R, U: look.U, space: B.space, face: B.face, ids: B.ids || null, part: B.part, off: B.off });

/** Is the sheet it is to be drawn on gone with its piece, level or grid line? No sheet can say so then: the tool lists them (user-views-ui.js). */
export function homeless(rec, ctx) {
  if (!rec.on || pageOf(rec.on)) return false;
  const on = sheetOf(onOf(rec), ctx.marks);
  return !on || !baseOf(on, ctx);
}

// ---- what a part takes of a view ----

/** Points that reach as far as the part does (world mm), from its start to its end when it is straight. */
function reachOf(p, ctx) {
  return once(memo(ctx).box, p, () => {
    if (p.curve && !p.rolled || p.bends) return { pts: solidOf(p, ctx).ends.flatMap((f) => f.loops[0]) };
    if (p.shell) return { pts: worldMesh(p).P };
    if (p.outline) return { pts: worldCorners(p) };
    const w = p.profile.width / 2, d = p.profile.depth / 2, at = (x) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => toWorld(p.frame, x, u, v, p.voff));
    return { a: at(0), b: at(p.length) };
  });
}
const solidOf = (p, ctx) => once(memo(ctx).solid, p, () => partSolid(p));
/** The part of a view box each part stays within, or null outside win (its two first or last may be null: no limit) and the depth: [x0, x1, y0, y1, z0, z1]. */
function boxIn(p, ctx, { o, R, U, N }, win, near, far) {
  const P = (q) => { const d = sub(q, o); return [dot(d, R), dot(d, U), dot(d, N)]; }, r = reachOf(p, ctx), lim = [[win[0], win[1]], [win[2], win[3]], [far, near]];
  let pts;
  if (r.pts) pts = r.pts.map(P);
  else {   // straight: cut each edge at the limits, so a long member counts only with what is inside
    const a = r.a.map(P), b = r.b.map(P);
    let s = 0, e = 1;
    for (let k = 0; k < 3; k++) {
      const [lo, hi] = lim[k], d = b[0][k] - a[0][k], qa = a.map((q) => q[k]), w0 = Math.min(...qa), w1 = Math.max(...qa);
      if (Math.abs(d) < 1e-9) { if (w1 < lo || w0 > hi) return null; continue; }
      const p0 = (lo - (d > 0 ? w1 : w0)) / d, p1 = (hi - (d > 0 ? w0 : w1)) / d;
      s = Math.max(s, Math.min(p0, p1)); e = Math.min(e, Math.max(p0, p1));
    }
    if (e < s) return null;
    pts = a.flatMap((q, i) => [s, e].map((k) => q.map((v, j) => v + (b[i][j] - v) * k)));
  }
  const out = [0, 1, 2].flatMap((k) => { const v = pts.map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; });
  return [0, 1, 2].every((k) => out[2 * k + 1] >= lim[k][0] && out[2 * k] <= lim[k][1]) ? out : null;
}
/** Half of a part's size along the direction d (world) at x along it. */
const halfAcross = (p, d) => (p.outline || p.bends || p.curve && !p.rolled ? 0 : Math.abs(dot(p.frame.u, d)) * p.profile.width / 2 + Math.abs(dot(p.frame.v, d)) * p.profile.depth / 2);

// ---- from a record to a view of the model ----

/** The view a record was cut in: { B, look, near, far, view (model1) } or a lost one. */
function sourceOf(rec, ctx, seen) {
  const B = spaceOf(rec, ctx);
  if (!B) return lost(rec.src?.view.startsWith('uv:') ? 'view' : 'sheet', rec);
  const up = parentOf(rec, ctx.state);
  if (up) {
    const p = resolveView(up, ctx, seen);
    return p.ok ? { ok: true, B, look: p, near: p.near, far: p.far, view: model1(B, p, rec.src.view), frame: rec.frame || frameIn(B, p) } : lost('view', rec);
  }
  if (!rec.frame) return lost('view', rec);
  const look = lookFrom(B, rec.frame), z = dot(look.o, look.N);
  return { ok: true, B, look, near: B.band ? B.band[1] - z : rec.frame.near ?? Infinity, far: B.band ? B.band[0] - z : rec.frame.far ?? -Infinity, fixed: !!B.band, view: model1(B, look, rec.src.view), frame: rec.frame };
}
/** How far what the record holds on to has gone since: { d: [x, y] in the view, z: along its N, part? } */
function movedBy(rec, src, ctx) {
  if (!rec.c || rec.c.t === 'view' || rec.c.t === 'paper') return { ok: true, d: [0, 0], z: 0 };
  const now = resolveAnchor(rec.c, src.view.id, [src.view], ctx);
  if (!now.ok) return now;
  if (rec.c.t === 'grid') return { ok: true, d: now.at, z: 0, grid: true };   // the line is measured from it
  const k = sub(rec.c.asm, src.frame.o), deep = resolveAnchor(rec.c, src.view.id, [{ ...src.view, R: src.look.N }], ctx).at[0];
  return { ok: true, d: [now.at[0] - dot(k, src.frame.R), now.at[1] - dot(k, src.frame.U)], z: deep - dot(k, src.frame.N), part: now.part, at: now.at };
}
/** Which way is up in a section of a view: the building's or the member's vertical where the cut shows it; else as in the view it was cut in. */
function turnOf(look, up, N) {
  const lean = (d) => sub(d, mul(N, dot(d, N))), top = Math.abs(dot(look.N, up)) > 0.9 ? up : look.U;
  if (Math.abs(dot(top, N)) < 0.95) { const U = norm(lean(top)); return { U, R: cross(U, N) }; }
  const R = norm(lean(look.R));
  return { R, U: cross(N, R) };
}

export function resolveView(rec, ctx, seen = new Set()) {
  const m = memo(ctx).view;
  if (m.has(rec)) return m.get(rec);
  if (seen.has(rec.id)) return lost('view', rec);   // cut in itself: a file changed by hand
  const r = resolved(rec, ctx, new Set(seen).add(rec.id));
  m.set(rec, r);
  return r;
}
function resolved(rec, ctx, seen) {
  if (rec.kind === 'saved') {
    const B = spaceOf(rec, ctx);
    if (!B) return lost('sheet', rec);
    const w = rec.frame.win, all = w[0] === w[1] || w[2] === w[3];
    return fill({ rec, B, ...lookFrom(B, rec.frame), near: rec.frame.near ?? Infinity, far: rec.frame.far ?? -Infinity, win: all ? [-FAR, FAR, -FAR, FAR] : w }, ctx, all ? [true, true] : [false, false]);
  }
  const src = sourceOf(rec, ctx, seen);
  if (!src.ok) return src;
  const { B, look } = src, by = movedBy(rec, src, ctx);
  if (!by.ok) return lost(by.why, rec);
  if (rec.kind === 'detail') {
    const c0 = rec.c.t === 'view' ? rec.c.m : by.at || by.d, c = rec.off ? [c0[0] + rec.off[0], c0[1] + rec.off[1]] : c0, z = src.fixed || rec.src.view.startsWith('uv:') ? 0 : by.z;
    return fill({ rec, B, src, o: look.o, R: look.R, U: look.U, N: look.N, near: src.near + z, far: src.far + z, win: [c[0] - rec.r, c[0] + rec.r, c[1] - rec.r, c[1] + rec.r], c }, ctx, [false, false]);
  }
  const ends = rec.line.map((a) => (a.t === 'view' ? { ok: true, at: a.m } : resolveAnchor(a, src.view.id, [src.view], ctx))), gone = ends.find((e) => !e.ok);
  if (gone) return lost(gone.why, rec);
  let [a, b] = ends.map((e) => add([...e.at, 0], [...by.d, 0]).slice(0, 2));
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 1) return lost('empty', rec);
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], along = add(mul(look.R, d[0]), mul(look.U, d[1])), part = rec.r && by.part && (B.part?.(by.part) || ctx.built.byId.get(by.part));
  const g = part ? halfAcross(part, along) - rec.r : 0;   // the piece has another size now
  if (g) { a = [a[0] - d[0] * g, a[1] - d[1] * g]; b = [b[0] + d[0] * g, b[1] + d[1] * g]; }
  const way = [-d[1] * (rec.dir || 1), d[0] * (rec.dir || 1)], N = mul(add(mul(look.R, way[0]), mul(look.U, way[1])), -1), { R, U } = turnOf(look, B.up, N);
  const on = (m) => add(look.o, add(mul(look.R, m[0]), mul(look.U, m[1]))), o = add(B.o, mul(N, dot(sub(on(a), B.o), N)));   // under the space's own zero, so a point reads the same wherever the cut goes
  // a short cut on a plan or elevation is about what it crosses: no more of the building than that sheet shows, or the frames behind it come in too. A line across the building shows all of it
  const flat = Math.abs(dot(along, R)) > HALF, lone = src.fixed && L <= 2 * (rec.r || 0) + LONE;
  const open = lone ? [src.near, src.far].map((z) => dot(sub(add(look.o, mul(look.N, z)), o), flat ? U : R)).sort((x, y) => x - y) : [-FAR, FAR];
  const span = [a, b].map((q) => dot(sub(on(q), o), flat ? R : U)).sort((x, y) => x - y);
  return fill({ rec, B, src, o, R, U, N, near: 0, far: rec.depth ? -rec.depth : -Infinity, win: flat ? [...span, ...open] : [...open, ...span], a, b, way }, ctx, flat ? [false, true] : [true, false]);
}
/** The parts it shows, and its window drawn in to them where it is open: grow = [across, up]. */
function fill(v, ctx, grow) {
  const parts = [], b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  for (const p0 of v.B.parts) {
    const d = v.B.off?.(p0.id), p = d ? once(memo(ctx).solid, 'moved:' + p0.id, () => ({ ...p0, frame: { ...p0.frame, o: add(p0.frame.o, d) } })) : p0, q = boxIn(p, ctx, v, v.win, v.near, v.far);
    if (!q) continue;
    parts.push(p);
    for (let k = 0; k < 6; k += 2) { b[k] = Math.min(b[k], q[k]); b[k + 1] = Math.max(b[k + 1], q[k + 1]); }
  }
  if (!parts.length) return lost('empty', v.rec);
  if (v.B.space === 'world' && (grow[0] || grow[1])) for (const { f } of ctx.built.footings) {
    const c = Math.cos((f.rotation || 0) * Math.PI / 180), e = Math.sin((f.rotation || 0) * Math.PI / 180), q = [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [f.top - f.H, topOf(f)].map((z) => { const w = sub([f.x + c * i * f.L / 2 - e * j * f.B / 2, f.y + e * i * f.L / 2 + c * j * f.B / 2, z], v.o); return [dot(w, v.R), dot(w, v.U), dot(w, v.N)]; }))), at = [0, 1, 2].flatMap((k) => { const a = q.map((p) => p[k]); return [Math.min(...a), Math.max(...a)]; });
    if (at[1] < v.win[0] || at[0] > v.win[1] || at[3] < v.win[2] || at[2] > v.win[3] || at[5] < v.far || at[4] > v.near) continue;
    for (let k = 0; k < 6; k += 2) { b[k] = Math.min(b[k], at[k]); b[k + 1] = Math.max(b[k + 1], at[k + 1]); }
  }
  const win = [...v.win];
  if (grow[0]) { win[0] = Math.max(win[0], b[0] - 1); win[1] = Math.min(win[1], b[1] + 1); }
  if (grow[1]) { win[2] = Math.max(win[2], b[2] - 1); win[3] = Math.min(win[3], b[3] + 1); }
  if (v.rec.kind === 'section') for (const k of [0, 2]) { win[k] = Math.max(win[k], b[k] - 1); win[k + 1] = Math.min(win[k + 1], b[k + 1] + 1); }   // no empty paper where the line goes past the steel
  return { ...v, ok: true, parts, win, deep: [Math.max(v.far, b[4]) - 1, Math.min(v.near, b[5]) + 1] };
}

// ---- drawing one ----

/** What a view takes on the paper at 1:n: the box round its lines, and the room for its grid bubbles, levels and title. */
function cellOf(v, n) {
  const w = (v.win[1] - v.win[0]) / n, h = (v.win[3] - v.win[2]) / n, A = axesOf(v), [head, sub1] = titles(v, v.at || {}, n);
  const wide = Math.max(textWidth(head, 3, true) + (v.rec.kind === 'detail' ? 10 : 0), textWidth(sub1, 2)), l = A.rows.length ? 14 : 3, r = A.levels.length ? 24 : 3, top = A.grids.length ? 13 : 3, foot = 13.5;
  const W = Math.max(w + l + r, wide + 4), H = h + top + foot;
  return { W, H, w, h, l: l + (W - w - l - r) / 2, foot };
}
/** The grid lines and levels a view shows as lines: { grids: [{ label, x }] upright ones, rows: [{ label, y }] level ones, levels: [{ name, z, y }] }. */
function axesOf(v) {
  const out = { grids: [], rows: [], levels: [], slant: [] };
  if (v.B.space !== 'world' || !v.state) return out;
  const inside = (q, a, b) => q >= a - 1 && q <= b + 1;
  for (const [axis, k] of [['x', 0], ['y', 1]]) if (Math.abs(v.R[k]) > 0.999) for (const g of v.state.grids[axis]) { const x = (g.at - v.o[k]) * v.R[k]; if (inside(x, v.win[0], v.win[1])) out.grids.push({ label: g.label, x }); }
  if (Math.abs(v.N[2]) > 0.999) for (const [axis, k] of [['x', 0], ['y', 1]]) if (Math.abs(v.U[k]) > 0.999) for (const g of v.state.grids[axis]) { const y = (g.at - v.o[k]) * v.U[k]; if (inside(y, v.win[2], v.win[3])) out.rows.push({ label: g.label, y }); }
  if (v.state.moreGrids) for (const l of furtherIn(v.state, v)) {   // the lines of further grids: upright ones, level ones, and on a plan at any slant (elevations.js)
    if (l.x !== undefined) { if (inside(l.x, v.win[0], v.win[1])) out.grids.push(l); } else if (l.y !== undefined) { if (inside(l.y, v.win[2], v.win[3])) out.rows.push(l); } else out.slant.push(l);
  }
  if (v.U[2] > 0.999) for (const l of v.state.levels) { const y = l.z - v.o[2]; if (inside(y, v.win[2], v.win[3])) out.levels.push({ name: l.name, z: l.z, y }); }
  return out;
}
/** The two lines under a view. */
function titles(v, { ctx, id }, n) {
  const { rec } = v, from = rec.src?.sheet && ctx ? sheetOf(rec.src, ctx.marks) : '', where = !from || from === id ? '' : sheetNumber(from, ctx) || baseOf(from, ctx)?.title || '';
  const head = t('uview.title.' + rec.kind, { name: rec.name }) + '   1:' + n, more = [];
  if (where) more.push(t('uview.sub.from', { sheet: where }));
  if (rec.kind === 'section') more.push(rec.depth ? t('uview.sub.depth', { d: lenText(rec.depth) }) : t('uview.sub.all'));
  if (rec.kind === 'saved' && Number.isFinite(v.near)) more.push(t('uview.sub.cut') + (Number.isFinite(v.far) ? ' ' + t('uview.sub.depth', { d: lenText(v.near - v.far) }) : ''));
  return [head, more.join('. ')];
}

/** Holes that face the eye, for circles: { p: its middle on the near side (world), h, part, r } */
function facing(parts, N) {
  const out = [];
  for (const p of parts) for (const h of p.holes || []) {
    if (p.bends) continue;
    const s = holeSpot(p.profile, h), S = p.curve && !p.rolled ? holeSeat(p, h) : null, axis = S ? S.way : s.axis === 'u' ? p.frame.u : p.frame.v, k = dot(axis, N);
    if (Math.abs(k) < 0.999) continue;
    out.push({ p: add(S ? S.at : toWorld(p.frame, h.x, s.u, s.v, p.voff), mul(axis, Math.sign(k) * (s.t / 2 + 0.2))), h, part: p, run: h.slot ? S ? add(mul(S.x, slotDir(h)[0]), mul(S.y, slotDir(h)[1])) : add(mul(p.frame.x, slotDir(h)[0]), mul(h.face === 'web' ? p.frame.v : p.frame.u, slotDir(h)[1])) : null });
  }
  return out;
}
/** Holes whose axis lies across the view: { p: the place before the part from which one looks at it, c: its middle, ax, t: along its axis, rad: half its width as seen }. */
function edgewise(parts, v, ctx) {
  const out = [];
  for (const p of parts) for (const h of p.holes || []) {
    if (p.bends) continue;
    const s = holeSpot(p.profile, h), S = p.curve && !p.rolled ? holeSeat(p, h) : null, ax = S ? S.way : s.axis === 'u' ? p.frame.u : p.frame.v;
    if (Math.abs(dot(ax, v.N)) > 0.01) continue;
    const c = S ? S.at : toWorld(p.frame, h.x, s.u, s.v, p.voff), z = dot(sub(c, v.o), v.N), top = boxIn(p, ctx, v, [-FAR, FAR, -FAR, FAR], FAR, -FAR)[5], over = cross(v.N, ax);
    if (z > v.near || z < v.far) continue;
    const run = h.slot ? S ? add(mul(S.x, slotDir(h)[0]), mul(S.y, slotDir(h)[1])) : add(mul(p.frame.x, slotDir(h)[0]), mul(h.face === 'web' ? p.frame.v : p.frame.u, slotDir(h)[1])) : null;
    out.push({ p: add(c, mul(v.N, Math.min(top + 0.6, v.near - 0.1) - z)), c, ax, t: s.t, rad: h.d / 2 + (run ? h.slot.run / 2 * Math.abs(dot(run, over)) : 0) });
  }
  return out;
}
/** Hatching at 45° inside cut lines (each solid's own segments, so an even count of them is outside): [[a, b]]. */
export function hatchCut(segs, gap, side = 1) {
  const s = segs.map((q) => q.map(([x, y]) => [x * side, y])), all = s.flat().map(([x, y]) => y - x), out = [], top = Math.max(...all);
  if (!segs.length || (top - Math.min(...all)) / gap > 4000) return out;
  for (let k = Math.ceil(Math.min(...all) / gap) * gap + gap / 3; k < top; k += gap) {
    const at = [];
    for (const [p, q] of s) { const a = p[1] - p[0] - k, b = q[1] - q[0] - k; if ((a < 0) !== (b < 0)) at.push(p[0] + (q[0] - p[0]) * a / (a - b)); }
    at.sort((a, b) => a - b);
    for (let i = 0; i + 1 < at.length; i += 2) if (at[i + 1] - at[i] > 1e-6) out.push([[at[i] * side, at[i] + k], [at[i + 1] * side, at[i + 1] + k]]);
  }
  return out;
}
/** What the plane z = near of a view cuts of a solid: segments in the view, or [] . */
export function cutOf(solid, { o, R, U, N, near = 0 }) {
  const P = (q) => { const d = sub(q, o); return [dot(d, R), dot(d, U), dot(d, N) - near]; }, out = [];
  for (const f of solid.faces) {
    const n = [dot(f.n, R), dot(f.n, U)], X = [];
    if (Math.hypot(...n) < 1e-6) continue;
    for (const l of f.loops) { const q = l.map(P); q.forEach((a, i) => { const b = q[(i + 1) % q.length]; if ((a[2] > 0) !== (b[2] > 0)) { const k = a[2] / (a[2] - b[2]); X.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } }); }
    X.sort((p, q) => (q[0] - p[0]) * n[1] + (p[1] - q[1]) * n[0]);
    for (let i = 0; i + 1 < X.length; i += 2) out.push([X[i], X[i + 1]]);
  }
  return out;
}

/** The piece of p → q in the box, or in the circle, or null. */
function clipTo(shape, p, q) {
  let s = 0, e = 1;
  const d = [q[0] - p[0], q[1] - p[1]];
  if (shape.r) {
    const f = [p[0] - shape.c[0], p[1] - shape.c[1]], A = d[0] * d[0] + d[1] * d[1], B = f[0] * d[0] + f[1] * d[1], D = B * B - A * (f[0] * f[0] + f[1] * f[1] - shape.r * shape.r);
    if (A < 1e-12 || D <= 0) return null;
    s = Math.max(0, (-B - Math.sqrt(D)) / A); e = Math.min(1, (-B + Math.sqrt(D)) / A);
  } else for (const [k, lo, hi] of [[0, shape.x0, shape.x1], [1, shape.y0, shape.y1]]) {
    if (Math.abs(d[k]) < 1e-9) { if (p[k] < lo || p[k] > hi) return null; continue; }
    const a = (lo - p[k]) / d[k], b = (hi - p[k]) / d[k];
    s = Math.max(s, Math.min(a, b)); e = Math.min(e, Math.max(a, b));
  }
  return e - s > 1e-9 ? [[p[0] + d[0] * s, p[1] + d[1] * s], [p[0] + d[0] * e, p[1] + d[1] * e], s < 1e-9 && e > 1 - 1e-9] : null;
}
/** P of a sheet that draws only what is inside the shape. */
const clipped = (S, shape) => (pts, o = {}) => {
  const n = pts.length, runs = [];
  let whole = true;
  for (let i = 0; i < (o.closed ? n : n - 1); i++) {
    const q = clipTo(shape, pts[i], pts[(i + 1) % n]);
    if (!q || !q[2]) whole = false;
    if (!q) continue;
    const last = runs[runs.length - 1], z = last?.[last.length - 1];
    if (z && Math.hypot(z[0] - q[0][0], z[1] - q[0][1]) < 1e-9) last.push(q[1]); else runs.push([q[0], q[1]]);
  }
  if (whole) S.P(pts, o); else for (const r of runs) S.P(r, { ...o, closed: false, fill: false });
};
const isIn = (shape, p, m = 0) => (shape.r ? Math.hypot(p[0] - shape.c[0], p[1] - shape.c[1]) < shape.r - m : p[0] > shape.x0 + m && p[0] < shape.x1 - m && p[1] > shape.y0 + m && p[1] < shape.y1 - m);

/** One view on the sheet at 1:n, its cell's middle at `at`. */
function drawView(S, v, n, at, id, ctx) {
  const { kit, marks, built } = ctx, { rec, win, near, far, parts } = v, { STYLE } = kit, q = cellOf({ ...v, at: { ctx, id } }, n), i0 = S.items.length;
  const x0 = at[0] - q.W / 2 + q.l, y0 = at[1] - q.H / 2 + q.foot, X = (x) => x0 + (x - win[0]) / n, Y = (y) => y0 + (y - win[2]) / n, M = (p) => [X(p[0]), Y(p[1])], loc = (p) => { const d = sub(p, v.o); return [dot(d, v.R), dot(d, v.U)]; };
  const box = { x0, y0, x1: x0 + q.w, y1: y0 + q.h }, round = rec.kind === 'detail' && rec.shape !== 'rect', shape = round ? { c: [x0 + q.w / 2, y0 + q.h / 2], r: q.w / 2 } : box;
  const cell = { x0: at[0] - q.W / 2, x1: at[0] + q.W / 2, y0: at[1] - q.H / 2, y1: at[1] + q.H / 2 }, vw = viewId(rec), P = clipped(S, shape);
  S.track.frame(vw, X, Y, [box.x0, box.y0, box.x1, box.y1]);
  S.view(vw, X, Y, [box.x0, box.y0, box.x1, box.y1], { o: v.o, R: v.R, U: v.U, space: v.B.space, face: v.B.face, part: v.B.part, off: v.B.off, ids: parts.map((p) => p.id)});
  { const reg = S.views[S.views.length - 1]; reg.mid = [at[0] - reg.box.x0, at[1] - reg.box.y0]; }   // from the corner of its box to what `at` is
  S.inView(vw, () => kit.withSheet({ area: { x0: Math.max(12, cell.x0 - 6), x1: Math.min(kit.SHEET.w - 12, cell.x1 + 6), y0: Math.max(12, y0 - 4), y1: cell.y1 + 4 } }, () => {
    const A = axesOf(v);
    const apart = (list, at, gap) => { let last = -Infinity; return [...list].sort((a, b) => at(a) - at(b)).filter((q) => { if (at(q) - last < gap) return false; last = at(q); return true; }); };   // no bubble on another where they are close at this scale
    for (const g of apart(A.grids, (g) => X(g.x), 8.5)) { S.P([[X(g.x), box.y0 - 2], [X(g.x), box.y1 + 4]], STYLE.grid); kit.gridBubble(S, [X(g.x), box.y1 + 8], g.label); }
    for (const g of apart(A.rows, (g) => Y(g.y), 8.5)) { S.P([[box.x0 - 4, Y(g.y)], [box.x1 + 2, Y(g.y)]], STYLE.grid); kit.gridBubble(S, [box.x0 - 8, Y(g.y)], g.label); }
    for (const l of A.slant) for (const run of cutTo(l.pts, win)) { const pts = run.map(M), q = pts[pts.length - 1]; P(pts, STYLE.grid); S.labelFree(l.label, [[q[0] - 1, q[1] - 3, { align: 'right' }], [q[0] + 1, q[1] + 1, {}], [q[0] - 1, q[1] + 1, { align: 'right' }], [q[0] + 1, q[1] - 3, {}]], 2.5); }
    for (const l of apart(A.levels, (l) => Y(l.y), 6)) {
      const y = Y(l.y), x = box.x1;
      S.P([[box.x0 - 2, y], [x + 4, y]], STYLE.level); S.P([[x + 4, y], [x + 6, y + 2], [x + 2, y + 2]], { w: 0.25, closed: true });
      S.mark('level', l.name, [x + 4, y], () => { S.label(l.name, x + 7.5, y + 0.6, 2.2, { bold: true }); S.label((l.z >= 0 ? '+' : '') + lenText(l.z), x + 7.5, y - 2.4, 1.9); });
    }
    const crosses = (p) => { const b = boxIn(p, ctx, v, win, near, far); return b && b[5] >= near - 1e-6 && Number.isFinite(near); }, tight = (sg) => { const p = sg.flat(), w = (k) => Math.max(...p.map((c) => c[k])) - Math.min(...p.map((c) => c[k])); return Math.max(w(0), w(1)) / n < 2; };
    /** What the cut goes through: heavy, and hatched one way or the other from part to part. */
    const cuts = (list) => list.forEach((p, i) => {
      const sg = crosses(p) ? cutOf(solidOf(p, ctx), v) : [];
      if (!sg.length) return;
      if (!tight(sg)) for (const l of hatchCut(sg, 2 * n, i % 2 ? -1 : 1)) P(l.map(M), STYLE.thin);
      for (const l of sg) P(l.map(M), STYLE.thick);
    });
    const feet = built.footings.length && v.B.space === 'world' ? { kind: 'section', R: v.R, U: v.U, N: v.N, A: v.N, lo: dot(v.o, v.N) + v.deep[0], hi: dot(v.o, v.N) + v.deep[1], scaleHint: n } : null;
    const shift = ([x, y]) => [x - dot(v.o, v.R), y - dot(v.o, v.U)], move = (pr) => ({ ...pr, pts: pr.pts.map(shift), ...(pr.along ? { along: pr.along.map(shift) } : {}), ...(pr.arc ? { arc: pr.arc.map(shift) } : {}) });
    const upright = feet && Math.abs(v.N[2]) > 0.9, footings = feet ? built.footings.filter((f) => !upright || (topOf(f.f) >= Math.min(feet.lo, feet.hi) && f.f.top - f.f.H <= Math.max(feet.lo, feet.hi))) : [];
    if (footings.length && parts.length <= CLOSE) for (const pr of kit.gaContent(ctx.state, { ...built, parts: [], footings }, marks, feet).prims.map(move)) P(pr.pts.map(M), { ...pr.style, closed: true });
    if (parts.length <= CLOSE) close(parts); else {
      // many parts: drawn as the plans and elevations are
      const view = feet || { kind: 'section', R: v.R, U: v.U, N: v.N, A: v.N, lo: dot(v.o, v.N) + v.deep[0], hi: dot(v.o, v.N) + v.deep[1], scaleHint: n };
      const prims = kit.gaContent(ctx.state, { ...built, parts, footings }, marks, view).prims.map(move).map((pr) => trim(pr, win)).filter(Boolean);
      many(prims);
      cuts(parts);
    }

    function close(list) {
      const holes = facing(list.filter((p) => !crosses(p) || Math.abs(near) === Infinity), v.N), bare = new Set(holes.map((h) => h.part)), bolts = v.B.space === 'world' && n <= 25 ? built.bolts.filter((b) => b.d && inWin(b)) : [];
      const solids = [...list.map((p) => (bare.has(p) && p.profile.kind === 'PL' ? partSolid({ ...p, holes: p.holes.filter((h) => !holes.some((q) => q.h === h)) }) : solidOf(p, ctx))), ...bolts.flatMap(boltSolids)];
      // the holes seen from the side, where nothing stands before them; and in a detail of one assembly or part its hidden edges, a tube's bore too, as in the view it enlarges
      const side = v.B.space !== 'world' || list.length <= 20 ? edgewise(list.filter((p) => !crosses(p)), v, ctx) : [], under = rec.kind === 'detail' && v.B.space !== 'world' && list.length <= 20 ? list.map((p) => p.id) : null;
      const r = viewOf(under ? solids.map((q) => (q.plate ? q : { ...q, edges: q.edges.map((e) => ({ ...e, hole: false })) })) : solids, { ...(under ? { behind: under } : {}), o: v.o, R: v.R, U: v.U, N: v.N, win, near, far, step: Math.max(5, n), spots: [...holes, ...side] });
      for (const l of r.hidden) P(l.map(M), STYLE.hidden);
      for (const l of r.lines) P(l.map(M), n > 60 ? STYLE.thin : STYLE.outline);
      for (const h of r.seen) if (h.ax) {
        const c = loc(h.c), e = [dot(h.ax, v.R), dot(h.ax, v.U)], at = (d, w) => M([c[0] + e[0] * d - e[1] * w, c[1] + e[1] * d + e[0] * w]);
        for (const w of [-h.rad, h.rad]) P([at(-h.t / 2, w), at(h.t / 2, w)], STYLE.hidden);
        P([at(-h.t / 2 - n, 0), at(h.t / 2 + n, 0)], STYLE.center);
      } else {
        const c = M(loc(h.p)), rad = h.h.d / 2 / n;
        if (!isIn(shape, c, rad)) continue;
        const e = h.run && [dot(h.run, v.R), dot(h.run, v.U)], hole = { d: h.h.d, ...(e ? { run: h.h.slot.run, e } : {}) }; if (e) S.P(slotRing(c, rad, h.h.slot.run / 2 / n, e), { w: 0.3, closed: true, hole }); else S.C(c, rad, { w: 0.3, hole });
        if (rad > 0.6) { S.P([[c[0] - rad - 1, c[1]], [c[0] + rad + 1, c[1]]], STYLE.center); S.P([[c[0], c[1] - rad - 1], [c[0], c[1] + rad + 1]], STYLE.center); }
      }
      cuts(list);
      if (rec.kind === 'section') for (const [a, b] of r.breaks.map((l) => l.map(M))) {   // where the ends of the cut leave a member off
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], p = (d, k) => [a[0] + e[0] * d - e[1] * k, a[1] + e[1] * d + e[0] * k];
        S.P([p(-1.5, 0), p(L / 2 - 1, 0), p(L / 2 - 0.4, 1.4), p(L / 2 + 0.4, -1.4), p(L / 2 + 1, 0), p(L + 1.5, 0)], STYLE.thin);
      }
      labels(r.tips.filter((q) => q.part), r.top);
    }
    /** As drawings.js drawPrims draws a plan, for thousands of pieces: what is nearer hides what is behind it, and marks go only where there is room. */
    function many(prims) {
      const { lines, tips } = hidden(prims.map((pr) => ({ ...pr, pts: pr.pts.map(M) })));
      for (const { pts, pr } of lines) P(pts, pr.style);
      const H = 2.2;
      let left = 0;
      for (const { pr, seg: [a, b], len } of tips.sort((x, y) => (y.pr.depth[1] - x.pr.depth[1]) || (y.len - x.len))) {
        const text = pr.tag + ' ' + pr.part.profileName, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        if (ang > Math.PI / 2 + 1e-6) ang -= Math.PI; else if (ang <= -Math.PI / 2 + 1e-6) ang += Math.PI;
        if (pr.section) ang = 0;
        if (!pr.section && len < textWidth(text, H) || !isIn(shape, mid)) { left++; continue; }
        const nx = -Math.sin(ang), ny = Math.cos(ang), e = [Math.cos(ang), Math.sin(ang)], cands = [0, 0.25, -0.25].flatMap((k) => [1.2, -1.2 - 0.75 * H].map((d) => [mid[0] + e[0] * k * len + nx * d, mid[1] + e[1] * k * len + ny * d, { align: 'center', rot: ang }]));
        const spot = cands.find(([x, y, o]) => S.open(kit.textBox(text, x, y, H, o)));
        if (!spot) { left++; continue; }
        S.mark('mark', pr.part.id, mid, () => S.label(text, spot[0], spot[1], H, spot[2]));
      }
      v.unsaid = left;
    }
    function inWin(b) { const c = loc(b.head), z = dot(sub(b.head, v.o), v.N); return c[0] > win[0] && c[0] < win[1] && c[1] > win[2] && c[1] < win[3] && z < near + b.length && z > far - b.length; }
    /** Its mark on each part one can see, or beside it with a line to it: the assembly's with the section in the building, the part's own on a drawing of one assembly. */
    function labels(tips, top) {
      const l0 = S.labels.length, said = new Set(), world = v.B.space === 'world', H = 2.2, at = ([x, y]) => top(win[0] + (x - x0) * n, win[2] + (y - y0) * n), segs = [], rings = [];
      for (const it of S.items.slice(i0)) if (it.k === 'circle') rings.push(it); else if (it.k === 'path') it.pts.forEach((p, i) => { if (i || it.closed) segs.push([it.pts[(i || it.pts.length) - 1], p]); });
      const within = (b) => [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].every((p) => isIn(shape, p, 0.5));
      /** The lines under some words. */
      const under = (b) => segs.reduce((k, [p, q]) => k + (Math.max(p[0], q[0]) > b.x0 && Math.min(p[0], q[0]) < b.x1 && Math.max(p[1], q[1]) > b.y0 && Math.min(p[1], q[1]) < b.y1 && clipTo(b, p, q) ? 1 : 0), 0)
        + rings.filter((o) => Math.hypot(Math.max(b.x0 - o.c[0], 0, o.c[0] - b.x1), Math.max(b.y0 - o.c[1], 0, o.c[1] - b.y1)) < o.r && Math.hypot(Math.max(o.c[0] - b.x0, b.x1 - o.c[0]), Math.max(o.c[1] - b.y0, b.y1 - o.c[1])) > o.r).length;
      const side2 = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), crosses2 = (a, b, p, q) => side2(a, b, p) * side2(a, b, q) < 0 && side2(p, q, a) * side2(p, q, b) < 0;
      const letters = (text, x, y, o) => { const w = textWidth(text, H), a = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x; return { x0: a - 0.3, x1: a + w + 0.3, y0: y - 0.3, y1: y + 0.72 * H + 0.3 }; };
      const spots = (b) => { const k = Math.max(2, Math.ceil((b.x1 - b.x0) / 1.5)); return Array.from({ length: k + 1 }, (_, i) => b.x0 + (b.x1 - b.x0) * i / k).flatMap((x) => [b.y0, (b.y0 + b.y1) / 2, b.y1].map((y) => [x, y])); };
      // one that fills the window has no edge in it: a place where one sees it, nearest the middle
      const named = new Set(tips.map((q) => q.part.id)), rest = parts.filter((p) => !named.has(p.id));
      if (rest.length) {
        const mid = [(win[0] + win[1]) / 2, (win[2] + win[3]) / 2], half = [(win[1] - win[0]) / 2, (win[3] - win[2]) / 2], steps = [0, 0.12, -0.12, 0.25, -0.25, 0.4, -0.4, 0.55, -0.55, 0.7, -0.7];
        const seen = steps.flatMap((i) => steps.map((j) => [i, j])).sort((p, q) => Math.hypot(...p) - Math.hypot(...q)).map(([i, j]) => [mid[0] + half[0] * i, mid[1] + half[1] * j]).map((p) => [p, top(...p)]);
        for (const part of rest) { const q = seen.find((c) => c[1] === part.id); if (q) tips = [...tips, { part, p: q[0] }]; }
      }
      let left = 0;
      for (const { part, p } of tips) {
        const main = marks.asmOf.get(part.id) === part.id;
        if (world && !main && n > 20) continue;
        const text = world && main ? (marks.byRule?.posOf(part.id) || marks.asmMark.get(part.id) || '') + ' ' + part.profileName : marks.partMark.get(part.id) || '', c0 = M(p);
        if (!text.trim() || !isIn(shape, c0)) continue;
        if (!(world && main) && said.has(text)) continue;
        if (S.labels.length - l0 >= 60) { left++; continue; }
        // where one sees it, a little in from its edge if it is that wide
        const own = (q) => isIn(shape, q) && at(q) === part.id, round8 = (q, r) => Array.from({ length: 8 }, (_, i) => [q[0] + r * Math.cos(i * Math.PI / 4), q[1] + r * Math.sin(i * Math.PI / 4)]), near8 = [c0, ...[0.05, 0.12, 0.3, 0.8, 1.5, 3].flatMap((r) => round8(c0, r))];
        const c = near8.find((q) => own(q) && round8(q, 0.6).every(own)) || near8.find(own);
        if (!c) continue;   // only the edge it has in common with what is before it
        // its words on itself; else beside it or, where there is nothing else, over another, always with a line to it
        let best = null;
        for (let r = 0; r <= 21 && !best; r += 1.5) for (const [dx, dy] of r ? [[0, r / 1.5], [0, -r / 1.5], [r, 0], [-r, 0], [r, 2], [-r, 2], [r, -2], [-r, -2], [r, r / 2], [-r, r / 2], [r, -r / 2], [-r, -r / 2]] : [[0, 0]]) {
          const x = c[0] + dx, y = c[1] + dy - 0.36 * H, o = { align: 'center' }, b = letters(text, x, y, o);
          if (at([x, y]) !== part.id || !within(b) || !S.open(kit.textBox(text, x, y, H, o)) || under({ x0: b.x0 - 1, x1: b.x1 + 1, y0: b.y0 - 1, y1: b.y1 + 1 }) || !spots(b).every((q) => at(q) === part.id)) continue;
          best = { x, y, o }; break;
        }
        if (!best) for (let r = 4; r <= 34 && !(best && best.cost < r * 0.4); r += 1.5) for (let i = 0; i < 24; i++) {
          const a = (i + 0.5) * Math.PI / 12, end = [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)], right = end[0] >= c[0], x = end[0] + (right ? 0.6 : -0.6), y = end[1] - 0.36 * H, o = right ? {} : { align: 'right' }, b = letters(text, x, y, o), f = kit.textBox(text, x, y, H, o);
          if (b.x0 < cell.x0 || b.x1 > cell.x1 || f.y0 < y0 - 2 || b.y1 > cell.y1 || !S.open(f) || S.taken.some((q) => clipTo(q, c, end) && !clipTo(q, [c[0] - 0.01, c[1]], [c[0] + 0.01, c[1]]))) continue;
          const out = within(b) ? 0 : isIn(shape, [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]) ? 6 : 3, cost = r * 0.4 + under({ x0: b.x0 - 0.4, x1: b.x1 + 0.4, y0: b.y0 - 0.4, y1: b.y1 + 0.4 }) * 5 + segs.filter(([p, q]) => crosses2(c, end, p, q)).length * 1.2 + out + (spots(b).some((q) => { const k = isIn(shape, q) ? at(q) : null; return k !== null && k !== part.id; }) ? 5 : 0);
          if (!best || cost < best.cost) best = { x, y, o, end, cost };
        }
        if (!best) { left++; continue; }   // no room anywhere near: counted under the view, not printed over another
        S.mark('mark', part.id, c, () => {
          if (best.end) {
            S.C(c, 0.4, { w: 0.18, fill: true }); S.P([c, best.end], { w: 0.18 });
            const k = Math.ceil(Math.hypot(best.end[0] - c[0], best.end[1] - c[1]) / 3), on = (i) => [0, 1].map((j) => c[j] + (best.end[j] - c[j]) * i / k);
            for (let i = 0; i < k; i++) { const [a, b] = [on(i), on(i + 1)]; S.taken.push({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) }); }   // the next ones keep off the line
          }
          S.label(text, best.x, best.y, H, best.o);
        });
        said.add(text);
      }
      v.unsaid = left;
    }
    if (rec.kind === 'detail') { if (round) S.C(shape.c, shape.r, { w: 0.18 }); else S.rect(box.x0, box.y0, box.x1, box.y1, STYLE.thin); }
    const drawn = S.items.slice(i0);   // without the words round it, which are in the language of whoever prints it
    if (v.unsaid) S.T(t('uview.sub.unsaid', { n: v.unsaid }), cell.x0 + 2, cell.y0 + 0.6, 1.8);
    const [head, sub1] = titles(v, { ctx, id }, n), tx = cell.x0 + 2, ty = cell.y0 + 7;
    if (rec.kind === 'detail') S.as('cut', () => { S.C([tx + 3, ty + 1], 3, { w: 0.35 }); S.T(rec.name, tx + 3, ty, fitted(rec.name, 5, 2.6), { bold: true, align: 'center' }); });
    const hx = tx + (rec.kind === 'detail' ? 8 : 0);
    S.T(head, hx, ty, 3, { bold: true });
    if (sub1) S.T(sub1, hx, ty - 3.8, 2);
    // one cloud round a new or changed view, wherever it is put
    S.region('note:' + vw, [[cell.x0, cell.y0], [cell.x1, cell.y1]]);
    S.prints.set('note:' + vw, printOf(drawn, box, [rec.kind, rec.name, n, rec.depth || 0, sheetOf(rec.src || { sheet: '' }, ctx.marks) || '']));
  }));
  S.taken.push(cell);
  return cell;
}
/**
 * The lines of a general view that can be seen: { lines: [{ pts, pr }], tips: [{ pr, seg, len }] the longest one of each marked piece }. prims as drawings.js
 * gaContent gives them, on the paper: a piece is hidden where the outline of another, nearer by 1 mm or more, lies over it.
 */
function hidden(prims) {
  const boxOf = (q) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; };
  const occ = [], CELL = 6, cells = new Map(), key = (i, j) => i * 65536 + j, at = (q) => Math.floor(q / CELL) + 4096;
  for (const pr of prims) {
    if (pr.kind !== 'loop' || !pr.part || !pr.depth) continue;
    const b = boxOf(pr.pts), n = pr.pts.length;
    if (b[2] - b[0] < 0.05 || b[3] - b[1] < 0.05) continue;
    let turn = 0, flat = true;
    for (let i = 0; i < n; i++) { const [p, q, w] = [pr.pts[i], pr.pts[(i + 1) % n], pr.pts[(i + 2) % n]], c = (q[0] - p[0]) * (w[1] - q[1]) - (q[1] - p[1]) * (w[0] - q[0]); if (Math.abs(c) < 1e-9) continue; if (!turn) turn = Math.sign(c); else if (Math.sign(c) !== turn) { flat = false; break; } }
    occ.push({ id: pr.part.id, near: pr.depth[0], pts: pr.pts, b, turn, convex: flat && turn !== 0 });
  }
  occ.sort((p, q) => q.near - p.near);
  occ.forEach((o, i) => { for (let x = at(o.b[0]); x <= at(o.b[2]); x++) for (let y = at(o.b[1]); y <= at(o.b[3]); y++) { const k = key(x, y); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(i); } });
  /** Where an outline covers a → b: [t0, t1] pieces. */
  const cover = (o, a, b) => {
    const d = [b[0] - a[0], b[1] - a[1]], n = o.pts.length;
    if (o.convex) {
      let s = 0, e = 1;
      for (let i = 0; i < n; i++) {
        const p = o.pts[i], q = o.pts[(i + 1) % n], ex = (q[0] - p[0]) * o.turn, ey = (q[1] - p[1]) * o.turn, m = Math.hypot(ex, ey);
        if (m < 1e-9) continue;
        const f = (ex * (a[1] - p[1]) - ey * (a[0] - p[0])) / m - 0.02, g = (ex * d[1] - ey * d[0]) / m;   // how far inside this edge, along the line
        if (Math.abs(g) < 1e-9) { if (f <= 0) return []; continue; }
        const k = -f / g;
        if (g > 0) s = Math.max(s, k); else e = Math.min(e, k);
        if (e <= s) return [];
      }
      return [[s, e]];
    }
    const X = [0, 1], inside = (x, y) => { let r = false; for (let i = 0, j = n - 1; i < n; j = i++) { const p = o.pts[i], q = o.pts[j]; if ((p[1] > y) !== (q[1] > y) && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) r = !r; } return r; };
    for (let i = 0; i < n; i++) { const p = o.pts[i], q = o.pts[(i + 1) % n], ex = q[0] - p[0], ey = q[1] - p[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-12) continue; const k = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / den, u = ((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]) / den; if (u >= 0 && u <= 1 && k > 0 && k < 1) X.push(k); }
    X.sort((p, q) => p - q);
    const out = [];
    for (let i = 0; i + 1 < X.length; i++) { const m = (X[i] + X[i + 1]) / 2; if (X[i + 1] - X[i] > 1e-9 && inside(a[0] + d[0] * m, a[1] + d[1] * m)) out.push([X[i], X[i + 1]]); }
    return out;
  };
  const lines = [], best = new Map(), seenBy = new Int32Array(occ.length).fill(-1);
  let stamp = 0;
  for (const pr of prims) {
    const n = pr.pts.length, own = pr.part ? pr.part.id : pr.owner, runs = [];
    for (let i = 0; i < (pr.kind === 'loop' ? n : n - 1); i++) {
      const a = pr.pts[i], b = pr.pts[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-6) continue;
      let gone = [];
      stamp++;
      const steps = Math.max(1, Math.ceil(len / CELL * 2)), x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
      if (pr.depth && !pr.footing) walk: for (let s = 0; s <= steps; s++) for (const k of cells.get(key(at(a[0] + (b[0] - a[0]) * s / steps), at(a[1] + (b[1] - a[1]) * s / steps))) || []) {
        const o = occ[k];
        if (o.near < pr.depth[1] + 1) break;   // nearest first: none of the rest is in front
        if (seenBy[k] === stamp || o.id === own) continue;
        seenBy[k] = stamp;
        if (o.b[0] > x1 || o.b[2] < x0 || o.b[1] > y1 || o.b[3] < y0) continue;
        for (const q of cover(o, a, b)) { if (q[0] <= 1e-9 && q[1] >= 1 - 1e-9) { gone = null; break walk; } gone.push(q); }
      }
      if (!gone) continue;
      let from = 0;
      for (const [s, e] of [...gone.sort((p, q) => p[0] - q[0]), [1, 1]]) { if (s - from > 1e-6) { const p = [from, s].map((k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]), last = runs[runs.length - 1], z = last?.[last.length - 1]; if (z && Math.hypot(z[0] - p[0][0], z[1] - p[0][1]) < 1e-9) last.push(p[1]); else runs.push(p); } from = Math.max(from, e); }
    }
    const min = pr.section ? 0 : 0.15;   // paper mm: specks between two pieces
    for (const pts of runs) {
      let long = null, L = 0;
      for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (l > L) { L = l; long = [pts[i - 1], pts[i]]; } }
      if (L < min) continue;
      lines.push({ pts, pr });
      if (pr.tag && pr.part && (best.get(pr.part.id)?.len || 0) < L) best.set(pr.part.id, { pr, seg: long, len: L });
    }
  }
  return { lines, tips: [...best.values()] };
}
const fitted = (s, w, h) => Math.min(h, h * w / Math.max(0.1, textWidth(s, h, true)));
/** What a list of items looks like, from a corner of it. */
export function printOf(items, { x0, y0 }, more = []) {
  const r = (v) => Math.round(Math.round(v * 1e6) / 1e5) / 10 + 0, p = ([x, y]) => [r(x - x0), r(y - y0)];   // a hair more or less is the same place
  // of the marks their words only: where there was room for them is not what a reader compares, and nothing hangs on which piece came first
  const say = [...items.map((it) => (it.mk ? (it.k === 'text' ? [it.s] : null) : it.k === 'text' ? [it.s, p([it.x, it.y])] : it.k === 'circle' ? [p(it.c), r(it.r)] : [it.pts.map(p), it.dash])).filter(Boolean).map((q) => JSON.stringify(q)).sort()];
  return crc32(new TextEncoder().encode(JSON.stringify([more, ...say]))).toString(16).toUpperCase().padStart(8, '0');
}
/** A drawn piece of a plan or elevation kept to the window: its mark goes along what shows of it. Null when nothing does. */
function trim(pr, win) {
  const xs = pr.pts.map((p) => p[0]), ys = pr.pts.map((p) => p[1]);
  if (Math.max(...xs) < win[0] || Math.min(...xs) > win[1] || Math.max(...ys) < win[2] || Math.min(...ys) > win[3]) return null;
  if (!pr.along || pr.arc) return pr;
  const q = clipTo({ x0: win[0], x1: win[1], y0: win[2], y1: win[3] }, ...pr.along);
  return { ...pr, ...(q ? { along: [q[0], q[1]] } : { tag: '' }) };
}

// ---- its place on the sheet ----

const inches = (b, m) => ({ x0: b.x0 - m, x1: b.x1 + m, y0: b.y0 - m, y1: b.y1 + m });
/** The scales from the one asked for down. */
const scalesFrom = (n, kit) => [n, ...kit.SCALES.filter((q) => q > n)];
const wanted = (rec, v, kit) => rec.scale || rec.auto || kit.SCALES.find((n) => (v.win[1] - v.win[0]) / n <= kit.SHEET.w * 0.4 && (v.win[3] - v.win[2]) / n <= kit.SHEET.h * 0.35) || kit.SCALES[kit.SCALES.length - 1];
/** The place of a view: { at, n } where it was put, kept on the sheet and made smaller when that is what it takes; else where there is room at its scale. Null: none. */
function settle(v, id, ctx, boxes) {
  const { kit } = ctx, { rec } = v, W = kit.SHEET.w, H = kit.SHEET.h, n0 = wanted(rec, v, kit), size = (n) => cellOf({ ...v, at: { ctx, id } }, n), fits = (c) => c.W <= W - 24 && c.H <= H - 24;
  if (rec.at) {
    const n = scalesFrom(n0, kit).find((k) => fits(size(k)));
    if (!n) return null;
    const c = size(n), keep = (x, half, top) => Math.min(top - 12 - half, Math.max(12 + half, x));
    return { n, at: [keep(rec.at[0], c.W / 2, W), keep(rec.at[1], c.H / 2, H)] };
  }
  // the first scale at which the paper could take it at all; without a scale of its own, a smaller one too when the sheet is that full. A detail keeps the scale it was made with
  for (const n of scalesFrom(n0, kit).filter((k) => fits(size(k))).slice(0, rec.scale || (rec.kind === 'detail' && rec.auto) ? 1 : 4)) {
    const c = size(n);
    if (pageOf(id)) {   // a sheet of views fills up from its top left corner
      const area = kit.area(), taken = boxes();
      for (let y = area.y1; y - c.H >= 13; y -= 4) for (let x = 13; x + c.W <= W - 13; x += 4) { const hit = taken.find((b) => b.x0 < x + c.W && b.x1 > x && b.y0 < y && b.y1 > y - c.H); if (!hit) return { n, at: [x + c.W / 2, y - c.H / 2] }; x = Math.max(x, hit.x1 - 4); }
      continue;
    }
    const r = freeRoom(boxes(), { x0: 13, y0: 13, x1: W - 13, y1: H - 13 }, (w, h) => (w >= c.W && h >= c.H ? 1e6 - Math.min(w * h, 9e5) : 0));
    if (r) return { n, at: [r.x0 + c.W / 2, r.y1 - c.H / 2] };
  }
  return null;
}
/** What is taken on a sheet: all that is drawn, and the whole of each view of its own (a bay of a plan is not free room). */
const takenOn = (items, views, ctx, id = '', kit = ctx.kit) => [...(id.startsWith('parts:') ? cellBoxes(id.slice(6), ctx) : []), ...(/^(shop|parts):/.test(id) && !kit.SHEET.strip ? [{ x0: kit.SHEET.w - 194, x1: kit.SHEET.w, y0: 0, y1: 68 }] : []), ...kit.sheetBoxes({ items }).map((b) => inches(b, 2)), ...views.filter((q) => !q.id.startsWith('uv:')).map((q) => inches(q.box, 4))];
const seen = (rec, ctx) => { const v = resolveView(rec, ctx); return v.ok ? { ...v, state: ctx.state } : v; };

export function placeFor(rec, ctx, items, views, id = '') {
  const v = seen(rec, ctx);
  if (!v.ok) return null;
  // a new one that is cut on this sheet too: its mark takes room before it does
  const fresh = rec.kind !== 'saved' && rec.src && !rec.src.view.startsWith('uv:') && sheetOf(rec.src, ctx.marks) === id && !(ctx.recs.userCuts.get(id) || []).some((r) => r.id === rec.id), q = fresh ? cutOn(rec, ctx, views) : null;
  return settle(v, id, ctx, () => takenOn(q ? [...items, ...cutItems(rec, q, id, ctx, items)] : items, views, ctx, id));
}
const roomOn = (rec, ctx, o, p) => !!ctx.kit.withSheet({ ...o, ...p.opts }, () => { drawUserViews(p, ctx); return placeFor({ ...rec, at: null }, ctx, p.S.items, p.S.views, p.id); });
/**
 * The scale (1:n) of a new detail that no one gave one, for the sheet it goes on: the one that suits it, or the nearest smaller one with room, never smaller than the view it was cut
 * in; null when there is none. here: { items, views } of the sheet `on` when it is a drawing, as it is; a sheet of views is looked up. The kit has the sheet's paper in the first case; o as findSheet's.
 */
export function roomScale(rec, view, on, ctx, here = null, o = {}) {
  const src = 1 / Math.max(Math.abs(view.bx), Math.abs(view.by)), own = 'uv:' + rec.id, page = here ? null : extraSheets(ctx, o).find((p) => p.id === on);
  return [rec.auto, ...ctx.kit.SCALES.filter((n) => n > rec.auto && n <= src + 0.01)].find((n) => {
    const r = { ...rec, auto: n };
    return here ? placeFor(r, ctx, here.items.filter((it) => it.vw !== own), here.views.filter((v) => v.id !== own), on)?.n === n : !page || roomOn(r, ctx, o, extraSheets(ctx, o).find((p) => p.id === on));
  }) || null;
}
/** The first sheet of views with room for the record, D-01 on, else a new one. o: what kit.withSheet takes for the set's paper and title block. */
export function findSheet(rec, ctx, o = {}) {
  const pages = extraSheets(ctx, o), used = new Set(pages.map((p) => pageOf(p.id)));
  for (const p of pages) if (roomOn(rec, ctx, o, p)) return p.id;
  let n = 1;
  while (used.has(n)) n++;
  return viewSheet(n);
}

// ---- its mark where it was cut ----

/** Views with the same look on the usual and on the stacked assembly drawings. */
const SAME = { front: 'stack:F', top: 'stack:T', bottom: 'stack:B', 'stack:F': 'front', 'stack:T': 'top', 'stack:B': 'bottom' };
/** What a reach of r model mm round the paper point c takes on a view: where its two scales differ, no farther than just past the steel, or the ring runs off the sheet. */
export function ringOn(on, c, r) {
  const rx = r * Math.abs(on.bx), ry = r * Math.abs(on.by), lim = (k) => Math.max(c[k] - on.box[k ? 'y0' : 'x0'], on.box[k ? 'y1' : 'x1'] - c[k]) + 4;
  return Math.abs(rx - ry) < 0.01 ? { rx, ry } : { rx: Math.min(rx, lim(0)), ry: Math.min(ry, lim(1)) };
}
export function cutOn(rec, ctx, views) {
  const v = resolveView(rec, ctx);
  if (!v.ok || !v.src) return null;
  const { src } = v, find = (id) => views.find((q) => q.id === id), direct = find(rec.src.view), also = find(SAME[rec.src.view]);
  // the other view may lie the other way up: by way of the model
  const on = direct || (also && Math.abs(dot(cross(also.R, also.U), src.look.N)) > 0.99 ? also : null);
  if (!on) return null;
  const spot = (m) => { const w = sub(add(src.look.o, add(mul(src.look.R, m[0]), mul(src.look.U, m[1]))), on.o); return toPaper(on, [dot(w, on.R), dot(w, on.U)]); };
  if (rec.kind === 'detail') return { v: on, c: spot(v.c), ...ringOn(on, spot(v.c), rec.r) };
  const a = spot(v.a), b = spot(v.b), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], far = spot([v.a[0] + v.way[0] * 100, v.a[1] + v.way[1] * 100]);
  let look = [-d[1], d[0]];
  if (look[0] * (far[0] - a[0]) + look[1] * (far[1] - a[1]) < 0) look = [d[1], -d[0]];
  return { v: on, a, b, d, look };
}
/** The number of a sheet, where it does not hang on its place in the set. */
export function sheetNumber(id, ctx) {
  const [kind] = id.split(':'), name = id.slice(kind.length + 1);
  if (pageOf(id)) return pageNumber(pageOf(id));
  if (kind === 'assembly') return 'A-' + name;
  if (kind === 'shop') return name;
  if (kind === 'stair' && ctx.state.stairs?.find((x) => x.id === name.split(':')[0])?.gen > 1) return sheetNoOf(id, ctx.state);
  if (kind === 'stair') return 'ST-' + (ctx.marks.asmMark.get(name + '.f1stringerL') || ctx.marks.asmMark.get(name + '.f1stringerC') || name);
  if (kind === 'parts') return (ctx.state.partSheets || []).find((y) => y.id === name)?.number || '';
  return '';
}
/** The mark alone, as display items: to show it before it is made. q as cutOn gives it; among: what is on the sheet, for its name or number to keep off. */
export function cutItems(rec, q, here, ctx, among = []) {
  const S = ctx.kit.sheetBuilder(), n = among.length;
  S.items.push(...among);
  drawCut(S, rec, q, here, ctx);
  return S.items.slice(n);
}
function drawCut(S, rec, q, here, ctx) {
  const { kit } = ctx, { STYLE } = kit, on = rec.on ? sheetOf(onOf(rec), ctx.marks) : viewSheet(1), to = on === here ? '' : sheetNumber(on, ctx) || baseOf(on, ctx)?.title || '';
  S.inView(q.v.id, () => {
    let box;
    /** The first place with the least under it: what else is written there counts most, then the lines through it. */
    const near = S.items.slice(), clearest = (list, boxOf) => {
      let best = null, least = Infinity;
      for (const c of list) {
        const b = boxOf(c), shape = { x0: b.x0 - 0.3, x1: b.x1 + 0.3, y0: b.y0 - 0.3, y1: b.y1 + 0.3 };
        let cost = S.open(b) ? 0 : 50;
        for (const it of near) {
          if (it.k === 'text') { const o = kit.textBox(it.s, it.x, it.y, it.h, it); if (o.x0 < b.x1 + 1 && o.x1 > b.x0 - 1 && o.y0 < b.y1 && o.y1 > b.y0) cost += 10; }
          else if (it.k === 'circle') { const dx = Math.max(shape.x0 - it.c[0], 0, it.c[0] - shape.x1), dy = Math.max(shape.y0 - it.c[1], 0, it.c[1] - shape.y1), far = Math.hypot(Math.max(it.c[0] - shape.x0, shape.x1 - it.c[0]), Math.max(it.c[1] - shape.y0, shape.y1 - it.c[1])); if (Math.hypot(dx, dy) < it.r && far > it.r) cost += 5; }
          else if (it.k === 'path') for (let i = 0; i < it.pts.length - (it.closed ? 0 : 1); i++) if (clipTo(shape, it.pts[i], it.pts[(i + 1) % it.pts.length])) { cost++; break; }
        }
        if (cost < least) { best = c; least = cost; if (!cost) break; }
      }
      return best;
    };
    if (rec.kind === 'section') {
      const pts = [], words = near.filter((it) => it.k === 'text').map((it) => kit.textBox(it.s, it.x, it.y, it.h, it)), runs = (p, r) => words.filter((b) => clipTo({ x0: b.x0 - 0.5, x1: b.x1 + 0.5, y0: b.y0 - 0.3, y1: b.y1 + 0.3 }, p, r)).length;
      /** An end whose arrow would run over words (a view's title says its scale) stands farther out, past them; with no such place it stays. */
      const ends = [[q.a, -1], [q.b, 1]].map(([e, s]) => {
        const at = (o, k, m) => [e[0] + q.d[0] * s * (o + k) + q.look[0] * m, e[1] + q.d[1] * s * (o + k) + q.look[1] * m], hits = (o) => runs(at(o, -3, 0), at(o, 3, 0)) + runs(at(o, 3, 0), at(o, 3, 7.5)), inside = (p) => p[0] > 12 && p[1] > 12 && p[0] < kit.SHEET.w - 12 && p[1] < kit.SHEET.h - 12;
        const o = hits(0) ? [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16].find((n) => !hits(n) && inside(at(n, 12, 0)) && inside(at(n, 3, 7.5))) || 0 : 0;
        return [at(o, 0, 0), s, at(0, 0, 0), o];
      });
      S.P([q.a, q.b], STYLE.center);
      for (const [e, s, from, o] of ends) {
        if (o) {   // its line goes on to it, broken at the words between
          const to = [e[0] - q.d[0] * s * 3, e[1] - q.d[1] * s * 3], n = Math.ceil(o * 2), p = (i) => [from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n];
          let run = null;
          for (let i = 0; i <= n; i++) { const free = i < n && !runs(p(i), p(i + 1)); if (free && run === null) run = i; if (!free && run !== null) { S.P([p(run), p(i)], STYLE.thin); run = null; } }
        }
        const at = (k, m) => [e[0] + q.d[0] * s * k + q.look[0] * m, e[1] + q.d[1] * s * k + q.look[1] * m];
        S.P([at(-3, 0), at(3, 0), at(3, 5)], STYLE.thick);
        S.P([at(3, 7.5), at(2.1, 5), at(3.9, 5)], { w: 0.18, closed: true, fill: true });
        const w = Math.max(textWidth(rec.name, 3, true), to ? textWidth(to, 2) : 0), low = to ? 0.3 : -1.1, dy = q.d[1] * s, k0 = 4 + Math.abs(q.d[0]) * w / 2 + Math.max(0, dy) * (to ? 3 : 1.4) + Math.max(0, -dy) * (low + 2.4);   // beyond the arrow, clear of it
        const c = clearest([[0, 0], [7, 0], [-6, 0], [0, 5], [7, 5], [0, 10]].map(([m, k]) => at(k0 + k, 2.6 + m)), (c) => ({ x0: c[0] - w / 2, x1: c[0] + w / 2, y0: c[1] - (to ? 2.7 : 1.1), y1: c[1] + low + 2.2 }))
        S.T(rec.name, c[0], c[1] + low, 3, { bold: true, align: 'center' });
        if (to) S.T(to, c[0], c[1] - 2.6, 2, { align: 'center' });
        S.taken.push({ x0: c[0] - w / 2 - 0.5, x1: c[0] + w / 2 + 0.5, y0: c[1] - 3, y1: c[1] + 3.5 });
        pts.push(at(4, 0), at(4, 8), c);
      }
      box = pts;
    } else {
      const { c, rx, ry } = q;
      if (rec.shape === 'rect') S.rect(c[0] - rx, c[1] - ry, c[0] + rx, c[1] + ry, { w: 0.25, dash: [4, 1, 0.6, 1] });
      else if (Math.abs(rx - ry) < 0.01) S.C(c, rx, { w: 0.25, dash: [4, 1, 0.6, 1] }); else S.P(Array.from({ length: 48 }, (_, i) => [c[0] + rx * Math.cos(i * Math.PI / 24), c[1] + ry * Math.sin(i * Math.PI / 24)]), { w: 0.25, dash: [4, 1, 0.6, 1], closed: true });
      // its number in a bubble, off the corner with room
      const r = Math.max(3, to ? Math.hypot(textWidth(to, 1.8) / 2 + 0.4, 2.3) : 0), k = rec.shape === 'rect' ? 1 : HALF, spots = [4, 8, 13, 19].flatMap((g) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sy]) => { const e = [c[0] + sx * rx * k, c[1] + sy * ry * k], m = [e[0] + sx * (g + r) * HALF, e[1] + sy * (g + r) * HALF]; return { e, m, z: [m[0] - sx * r * HALF, m[1] - sy * r * HALF] }; }));
      const p = clearest(spots, ({ m }) => ({ x0: m[0] - r, x1: m[0] + r, y0: m[1] - r, y1: m[1] + r }));
      S.P([p.e, p.z], STYLE.thin); S.C(p.m, r, { w: 0.35 });
      if (to) S.P([[p.m[0] - r, p.m[1]], [p.m[0] + r, p.m[1]]], STYLE.thin);
      S.T(rec.name, p.m[0], p.m[1] + (to ? 0.7 : -1), fitted(rec.name, r * 1.5, to ? 2.2 : 2.8), { bold: true, align: 'center' });
      if (to) S.T(to, p.m[0], p.m[1] - 2.3, 1.8, { align: 'center' });
      S.taken.push({ x0: p.m[0] - r, x1: p.m[0] + r, y0: p.m[1] - r, y1: p.m[1] + r });
      box = [[c[0] - rx, c[1] - ry], [c[0] + rx, c[1] + ry], [p.m[0] - r, p.m[1] - r], [p.m[0] + r, p.m[1] + r]];
    }
    // what it is, not its words: the name of another sheet is in the language of whoever prints it
    const key = 'note:cut:' + rec.id, r = (l) => l.map((n) => Math.round(n * 10) / 10 + 0);
    S.region(key, box); S.prints.set(key, printOf([], { x0: 0, y0: 0 }, [rec.kind, rec.name, on === here ? '' : on, rec.shape || '', ...(q.a ? [r([q.b[0] - q.a[0], q.b[1] - q.a[1]]), r(q.look)] : r([q.rx, q.ry]))]));
  });
}

// ---- the hooks ----

export function drawUserViews(sheet, ctx) {
  const { recs, kit } = ctx, S = sheet.S, page = pageOf(sheet.id), here = [...(recs.userViews.get(sheet.id) || []), ...(page === 1 ? recs.userViews.get('') || [] : [])], cuts = (recs.userCuts.get(sheet.id) || []).filter((r) => r.kind !== 'saved');
  if (!here.length && !cuts.length) return;
  const say = (rec, why) => { if (!S.orphans.some((o) => o.list === 'userViews' && o.id === rec.id)) S.orphans.push({ list: 'userViews', id: rec.id, why }); };
  const drawn = new Map(), mark = (nested) => { for (const rec of cuts) if (rec.src.view.startsWith('uv:') === nested) {
    if (homeless(rec, ctx)) { say(rec, 'on'); continue; }   // no arrow to a sheet that is not there
    if (ctx.noRoom?.has(rec.id)) { say(rec, 'full'); continue; }   // nor to one that has no room for the view
    const v = resolveView(rec, ctx), q = v.ok ? cutOn(rec, ctx, S.views) : null;
    if (q) { const i0 = S.items.length; S.as('cut', () => drawCut(S, rec, q, sheet.id, ctx)); drawn.set(rec.id, S.items.slice(i0)); } else say(rec, v.ok ? 'cut' : v.why);
  } };
  /** A view that did not fit here takes its cut with it. */
  const erase = (id) => { const gone = new Set(drawn.get(id)), key = 'note:cut:' + id; if (!gone.size) return; for (const list of [S.items, S.regions]) for (let i = list.length; i--;) if (gone.has(list[i]) || list[i].key === key) list.splice(i, 1); S.prints.delete(key); };
  /** The sheet with its dimensions where a person put them. */
  const moved = recs.dimEdits?.get(sheet.id) || [], placed = () => (moved.length ? applyEdits(S, S.track.groups, moved, S.track.frames).items : S.items);
  mark(false);
  const scales = new Set(), shown = [];
  for (const rec of [...here.filter((r) => r.at), ...here.filter((r) => !r.at)]) {   // those put by hand first: the others keep clear of them
    const v = seen(rec, ctx);
    if (!v.ok) { say(rec, v.why); continue; }
    const p = ctx.noRoom?.has(rec.id) ? null : settle(v, sheet.id, ctx, () => takenOn(placed(), S.views, ctx, sheet.id));
    if (!p) { say(rec, 'room'); erase(rec.id); continue; }
    const want = rec.scale || rec.auto;
    if (want && p.n !== want) sheet.opts?.said?.push({ which: rec.kind === 'detail' ? 'details' : 'sections', want, used: p.n });
    drawView(S, v, p.n, p.at, sheet.id, ctx);
    scales.add(p.n); shown.push(...v.parts);
  }
  mark(true);
  if (page && scales.size) sheet.scale = scales.size === 1 ? '1:' + [...scales][0] : t('sheet.field.scales');
  // the marks it shows are kept when it is issued (kept-marks.js reads `field`)
  const asm = [...new Set(shown.map((p) => ctx.marks.asmMark.get(ctx.marks.asmOf.get(p.id))).filter(Boolean))].sort();
  if (asm.length) sheet.field = [...(sheet.field || []), { type: 'uview', count: 0, places: asm.map((m) => ({ a: m, b: m, n: 1 })) }];
}

/**
 * The views that found no room on their sheet and are cut on another one: Set of ids. Their marks cannot be drawn where they are cut, nor the sheet that has them issued without a word
 * (ctx.noRoom). sheets: finished ones. fullPages: the same for a set without the sheets of views (the part drawings), which are made to see; base as findSheet's.
 */
export function fullViews(sheets, ctx) {
  const out = new Set(), full = new Map(sheets.flatMap((s) => (s.orphans || s.S?.orphans || []).filter((o) => o.list === 'userViews' && o.why === 'room').map((o) => [o.id, s.id])));
  if (full.size) for (const [id, l] of ctx.recs.userCuts) for (const r of l) if (r.kind !== 'saved' && full.has(r.id) && full.get(r.id) !== id) out.add(r.id);
  return out;
}
export function fullPages(ctx, base = {}) {
  if (![...(ctx.recs.userCuts || [])].some(([id, l]) => !pageOf(id) && l.some((r) => r.kind !== 'saved' && (!r.on || pageOf(r.on))))) return new Set();
  return fullViews(extraSheets(ctx, base).map((p) => ctx.kit.withSheet({ ...base, ...p.opts }, () => { drawUserViews(p, ctx); return p; })), ctx);
}

export function extraSheets(ctx, base = {}) {
  const pages = new Set([...ctx.recs.userViews.keys()].map((id) => (id === '' ? 1 : pageOf(id))).filter(Boolean)), { kit } = ctx;
  return [...pages].sort((a, b) => a - b).map((n) => {
    const id = viewSheet(n), opts = { ...optionsFor(ctx, id, { kind: 'views' }), said: [] };
    return kit.withSheet({ ...base, ...opts }, () => {
      const S = kit.sheetBuilder(), title = t('uview.sheet.title'), A = kit.area();
      kit.frameOfSheet(S);
      S.T(title, A.x0 + 2, A.y1 + 8, 3.5, { bold: true });
      return { id, kind: 'views', number: pageNumber(n), title, subtitle: t('uview.sheet.sub'), scale: '', S, opts };
    });
  });
}

// ---- making one ----

/** The next letter or number no other section or detail of the model has, nor a lettered section of the sheet. */
export function nextName(kind, state, sheet = null) {
  const used = new Set((state.userViews || []).filter((v) => v.kind === kind).map((v) => v.name));
  for (const v of sheet?.views || []) if (v.id.startsWith('sec:')) used.add(v.id.slice(4));
  for (let i = 0; ; i++) { const s = kind === 'section' ? letterOf(i) : kind === 'detail' ? String(i + 1) : t('uview.name.saved', { n: i + 1 }); if (!used.has(s)) return s; }
}
const recordOf = (kind, sheet, view, o, B, look, more = {}) => ({ kind, name: o.name, ...(sheet ? { src: { sheet: sheet.id, ...(sheet.own ? { own: sheet.own } : {}), view } } : {}), on: o.on || null, ...(o.onOwn ? { onOwn: o.onOwn } : {}),
  frame: frameIn(B, look, more), ...(o.scale ? { scale: o.scale } : {}), ...(o.at ? { at: o.at } : {}) });
/** The space of a view of a finished sheet, and how it looks; near and far of what it shows, where that is not known from the sheet itself. */
function lookOf(sheet, id, ctx) {
  const view = sheet.views.find((q) => q.id === id), B = view && spaceOf({ id: '', src: { sheet: sheet.id, own: sheet.own, view: id } }, ctx);
  if (!B) return null;
  const look = { o: view.o, R: view.R, U: view.U, N: cross(view.R, view.U) }, more = {};
  if (!B.band && view.ids && !id.startsWith('uv:') && (B.space === 'world' || /^(sec|end):/.test(id))) {
    const z = [];
    for (const p of view.ids) { if (p === B.main && view.ids.size > 1) continue; const part = B.part?.(p) || ctx.built.byId.get(p), q = part && boxIn(part, ctx, look, [-FAR, FAR, -FAR, FAR], FAR, -FAR); if (q) z.push(q[4], q[5]); }
    if (z.length) { more.near = Math.max(...z) + 2; more.far = Math.min(...z) - 2; }
  }
  return { view, B, look, more };
}
/** Where the axis of a part crosses a cut a → b (view mm): { x along the part, k along the cut (0 … 1), m the place }, or null. */
function crossing(p, V, B, a, b) {
  const L = p.length, n = p.curve && !p.rolled ? 24 : 1, d = B.off?.(p.id) || [0, 0, 0], at = (x) => { const w = sub(add(n > 1 ? rolledPoint(p, x, 0, 0) : toWorld(p.frame, x, 0, 0, p.voff), d), V.o); return [dot(w, V.R), dot(w, V.U)]; };
  const e = [b[0] - a[0], b[1] - a[1]], E = Math.hypot(...e);
  for (let i = 0; i < n; i++) {
    const p0 = at(L * i / n), p1 = at(L * (i + 1) / n), f = [p1[0] - p0[0], p1[1] - p0[1]], F = Math.hypot(...f), den = e[0] * f[1] - e[1] * f[0];
    if (F < 1) {   // seen end on: the cut goes by its middle
      const k = ((p0[0] - a[0]) * e[0] + (p0[1] - a[1]) * e[1]) / (E * E), off = Math.hypot(a[0] + e[0] * k - p0[0], a[1] + e[1] * k - p0[1]);
      if (k > 0 && k < 1 && off < Math.max(p.profile.width, p.profile.depth) / 2) return { x: L / 2, k, m: p0 };
      continue;
    }
    if (Math.abs(den) < 1e-6 * E * F) continue;
    const k = ((p0[0] - a[0]) * f[1] - (p0[1] - a[1]) * f[0]) / den, s = ((p0[0] - a[0]) * e[1] - (p0[1] - a[1]) * e[0]) / den;
    if (k >= 0 && k <= 1 && s >= 0 && s <= 1) return { x: L * (i + s) / n, k, m: [p0[0] + f[0] * s, p0[1] + f[1] * s] };
  }
  return null;
}
export function newSection(sheet, id, [p, q], dir, o, ctx) {
  const s = lookOf(sheet, id, ctx), v = s?.view, a = v && toModel(v, p), b = v && toModel(v, q), L = v ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
  if (L < 5) return null;
  const V = model1(s.B, s.look, id), big = s.B.space === 'world' && s.B.band, ids = v.ids ? [...v.ids] : s.B.parts.map((x) => x.id);
  let hit = [];
  for (const x of ids) { const part = s.B.part?.(x) || ctx.built.byId.get(x), c = part && crossing(part, V, s.B, a, b); if (c) hit.push({ x, part, c }); }
  let c = null, r = 0, zero = [0, 0];
  if (s.B.main && hit.some((h) => h.x === s.B.main)) hit = hit.filter((h) => h.x === s.B.main);
  // a cut through one piece, or a short one, is about the piece nearest its middle (the nearest to the eye of two in line); one across a building is about its place in it
  const along = add(mul(s.look.R, (b[0] - a[0]) / L), mul(s.look.U, (b[1] - a[1]) / L)), off = (h) => Math.abs(h.c.k - 0.5) * L, top = (h) => boxIn(h.part, ctx, s.look, [-FAR, FAR, -FAR, FAR], FAR, -FAR)?.[5] ?? -FAR;
  const best = hit.reduce((m, h) => (!m || off(h) < off(m) - 50 || (off(h) < off(m) + 50 && big && top(h) > top(m)) ? h : m), null), half = best ? halfAcross(best.part, along) : 0;
  if (best && (!big || hit.length === 1 || L <= 2 * half + LONE)) {
    c = partAnchor(best.x, V, best.c.m, ctx);
    if (c && half >= 1 && best.c.k * L >= half - 1 && (1 - best.c.k) * L >= half - 1) r = half;
  } else if (big) {
    const mid = add(s.look.o, add(mul(s.look.R, (a[0] + b[0]) / 2), mul(s.look.U, (a[1] + b[1]) / 2))), way = add(mul(s.look.R, -(b[1] - a[1]) / L), mul(s.look.U, (b[0] - a[0]) / L));
    const near = (axis, k) => (Math.abs(way[k]) > 0.02 ? ctx.state.grids[axis].reduce((m, g) => (!m || Math.abs(g.at - mid[k]) < Math.abs(m.at - mid[k]) ? g : m), null)?.label : ''), at = { t: 'grid', x: near('x', 0) || '', y: near('y', 1) || '', z: 0 };
    const G = ctx.state.moreGrids?.length ? gridFor(ctx.state, mid, mid) : null;
    if (G && !G.main) { const [s, w] = gridLocal(G, mid), by = (row, v) => row.reduce((m, g) => (Math.abs(g.at - v) < Math.abs(m.at - v) ? g : m)).label; Object.assign(at, { g: G.id, x: by(G.x, s), y: by(G.y, w) }); }   // a further grid
    const now = at.x || at.y ? resolveAnchor(at, id, [V], ctx) : null;
    if (now?.ok) { c = at; zero = now.at; }
  }
  const m = (w) => ({ t: 'view', view: id, m: [w[0] - zero[0], w[1] - zero[1]] });
  return { ...recordOf('section', sheet, id, o, s.B, s.look, s.more), line: [m(a), m(b)], dir: dir < 0 ? -1 : 1, ...(o.depth ? { depth: o.depth } : {}), ...(c ? { c } : {}), ...(r ? { r } : {}) };
}
/** A drag in model mm: [dx, dy] on the paper, each by its own scale; a number reaches as far on the paper either way. */
export const reachIn = (v, r) => (Array.isArray(r) ? Math.hypot(r[0] / v.bx, r[1] / v.by) : Math.max(r / Math.abs(v.bx), r / Math.abs(v.by)));
export function newDetail(sheet, id, at, r, o, ctx) {
  const s = lookOf(sheet, id, ctx), v = s?.view;
  if (!v) return null;
  const V = model1(s.B, s.look, id), m = toModel(v, at), R = reachIn(v, r), ids = v.ids ? [...v.ids] : s.B.parts.map((x) => x.id);
  let best = null, off = null;
  if (!(R >= 1)) return null;
  const boxes = ids.map((x) => { const part = s.B.part?.(x) || ctx.built.byId.get(x); return [x, part, { ...s.look, o: s.B.off?.(x) ? sub(s.look.o, s.B.off(x)) : s.look.o }]; }).filter((q) => q[1]);
  for (const [x, part, look] of boxes) {   // the smallest piece under the middle: a plate before the beam it is on
    if (!boxIn(part, ctx, look, [m[0] - 0.5, m[0] + 0.5, m[1] - 0.5, m[1] + 0.5], FAR, -FAR)) continue;
    const c = partAnchor(x, V, m, ctx), size = Math.min(part.length, 1e6) * Math.max(part.profile.width, part.profile.depth);
    if (c && (!best || size < best.size)) best = { c, size };
  }
  if (!best) {   // its middle is beside the steel: it holds on to the piece nearest to it that it shows, at the same distance
    const near = boxes.map(([x, part, look]) => { const q = boxIn(part, ctx, look, [m[0] - R, m[0] + R, m[1] - R, m[1] + R], FAR, -FAR); if (!q) return null; const e = [0, 1].map((k) => Math.min(Math.max(m[k], q[2 * k]), q[2 * k + 1])); return { x, q, e, d: Math.hypot(e[0] - m[0], e[1] - m[1]) }; }).filter((q) => q && q.d < R).sort((p, q) => p.d - q.d);
    for (const { x, q, e } of near) {   // its edge is where its box is, or farther in
      const mid = [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2];
      for (let k = 0; k <= 1 && !best; k += 0.125) { const c = partAnchor(x, V, [0, 1].map((i) => e[i] + (mid[i] - e[i]) * k), ctx), now = c && resolveAnchor(c, id, [V], ctx); if (now?.ok) { best = { c }; off = [m[0] - now.at[0], m[1] - now.at[1]]; } }
      if (best) break;
    }
  }
  return { ...recordOf('detail', sheet, id, o, s.B, s.look, s.more), c: best?.c || { t: 'view', view: id, m }, ...(off ? { off } : {}), r: R, shape: o.shape === 'rect' ? 'rect' : 'circle', ...(o.scale ? {} : { auto: scaleFor(R, v, ctx.kit) }) };
}
/** The scale of a detail that no one gave: what suits the sheet, and no smaller than the view it enlarges. It is kept with it, so the detail does not change its size when the sheets do. */
export function scaleFor(R, v, kit) {
  const n = wanted({}, { win: [0, 2 * R, 0, 2 * R] }, kit), src = 1 / Math.max(Math.abs(v.bx), Math.abs(v.by));
  return n <= src + 0.01 ? n : [...kit.SCALES].reverse().find((k) => k <= src + 0.01) || n;
}
/** A view of the whole model, or of one assembly or part when `sheet` is its drawing. look = { R, U, N } in the world; o.near: where it is cut, along N; o.depth from there. */
export function newSaved(sheet, look, o, ctx) {
  const own = sheet && /^(assembly|shop):/.test(sheet.id) ? sheet : null, B = own ? baseOf(own.id, ctx) : baseOf('world', ctx);
  if (!B) return null;
  const cut = Number.isFinite(o.near) ? { near: o.near, ...(o.depth ? { far: o.near - o.depth } : {}) } : {};
  const rec = recordOf('saved', own, '', o, B, { ...look, o: B.o }, cut);
  rec.frame.N = local(B, look.N);
  return rec;
}
