/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — layout only; every word comes through `w(key, vars)` from the app's language file (rc.sheet.*) */
/**
 * sheets.js — reinforcement shop drawings as display lists (cc-rc, 0.9 RC.1): for each element an elevation (or a plan for a
 * slab) with every bar, its mark, the stirrup / tie zones and the laps dimensioned, and a section; then bar-bending sheets over the
 * whole structure (mark, size, shape sketch with its dimensions, number, cut length, weight). Nothing is stored: the app makes them
 * again from the model on every change (the title block carries the model ref). No DOM.
 *
 *   elementSheet(item, o) → sheet         item = { el, res, marks: [{ group, mark }] } (elements.js + schedule.js)
 *   bendingSheets(rows, o) → [sheet]      rows = the schedule's rows (rebar.js footing rows and schedule.js rows alike)
 *   o = { paper: { w, h, key, k }, textWidth(s, h, bold), w(key, vars) → text, model, ref, date, label(row) → text, bar(name) → bar,
 *         barLabel(name) → text, shapeCode(shape) → text, scheduleDims(shape, dims) → { A, B, C }, codeName, codesName, first, total,
 *         listNotes: [text] (what the bender has to know, on every bending sheet),
 *         names(row, most) → text, no more than `most` of its elements (a project with the newer lists of bars: element and steel on the bending sheets),
 *         apart: true (rc.settings.sheet 2, bar-settings.js: on a column's sheet the name of the elevation stands over the bars that go up into the lap, a figure with no room between its ticks
 *                stands past them, and elevation and section are side by side in the middle of the sheet),
 *         clear: true (rc.settings.sheet 3: the same for beams, beam-sheet.js, and the notes of every element broken clear of the title block); at: { scale, section }: one of its trials, not for others,
 *         letters: true (the letters of the dimensions on the sketches; a shape without a name is not drawn) }
 *   sheet = { w, h, paper, items: [{ k: 'path', pts, w, dash, closed } | { k: 'text', s, x, y, h, align, rot, bold } | { k: 'circle', c, r, w }],
 *             title, kind: 'rc-element' | 'rc-bending', scale, labels: [mark…], dims: [{ value, label }] }
 * Same item vocabulary as drawings.js / shop.js, so pdf.js, dwgout.js and the preview canvas draw them.
 * Where something would stand on the title block, the frame or other words, sheet-clear.js moves it (st.as says what a text is) or has the
 * view drawn again at the scale and place it finds: o.room = { scale, x0, y0, from: the scale it had }.
 */
import { tessellate, closedTie, attachHooks } from './bars.js';
import { besidePiece, pointAt, acrossAt, planeNormal } from './barlaps.js';   // MW.1514
import { SCALES, about, pens, drawDetail, clearSheet } from './sheet-clear.js';
import { safeWidth, wrapText } from '../sideblock.js';
import { lapMarks } from './laps.js';
import { beamFrame, columnFrame, panelFrame } from './elements.js';
import { topAt, ringSpans, shaped } from './outline.js';
import { beamSheet, overBeam, noteLines, wrapped } from './beam-sheet.js';
import { dressed, gapped } from './shape-sheet.js';
import { leftPlan, drawLeft, ownSize, withHeight } from './column-sheet.js';
import { arcSheet } from './arc-sheet.js';   // a wall on an arc
import { isArc } from './wall-arc.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const fmt = (v) => String(Math.round(v));

export function sheetKit(o) {
  const S = o.paper, items = [], dims = [], { P, T, C } = pens(items);
  const thin = { w: 0.18 }, under = o.at ? UNDER : 0;
  /** low(x, width): how far under the line a figure without room goes, where many stand side by side. */
  const dimH = (x1, x2, y, from, value, label = fmt(value), low = null) => {
    P([[x1, from], [x1, y - 1.5]], thin); P([[x2, from], [x2, y - 1.5]], thin); P([[x1, y], [x2, y]], thin);
    for (const x of [x1, x2]) P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35 });
    const tw = o.textWidth(label, 2.2);
    T(label, (x1 + x2) / 2, y + (Math.abs(x2 - x1) >= tw + (o.at ? 2 : 1) ? 0.8 : low ? low((x1 + x2) / 2, tw) : -3.2 - under), 2.2, { align: 'center', as: { is: 'dim', dir: 'h', a: x1, b: x2, at: y } });
    dims.push({ dir: 'h', value: Math.round(value), label });
  };
  /** past: 1 or -1: a figure without room between the ticks stands over the upper one, or under the lower one; 'up' or 'down': beside them, from the lower tick up or from the upper one down; 0: beside them. Absent: between them always. */
  const dimV = (y1, y2, x, from, value, label = fmt(value), past = null) => {
    P([[from, y1], [x + 1.5, y1]], thin); P([[from, y2], [x + 1.5, y2]], thin); P([[x, y1], [x, y2]], thin);
    for (const y of [y1, y2]) P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35 });
    const tw = o.textWidth(label, 2.2), tight = past !== null && Math.abs(y2 - y1) < tw + 2.4, lo = Math.min(y1, y2), hi = Math.max(y1, y2), mid = (y1 + y2) / 2;
    const y = !tight || past === 0 ? mid : { 1: hi + 1.6 + tw / 2, [-1]: lo - 1.6 - tw / 2, up: lo + tw / 2, down: hi - tw / 2 }[past];
    T(label, tight && past !== 1 && past !== -1 ? x - 2.6 : x - 0.8, y, 2.2, { align: 'center', rot: Math.PI / 2, as: { is: 'dim', dir: 'v', a: y1, b: y2, at: x } });
    dims.push({ dir: 'v', value: Math.round(value), label });
  };
  const frameAndTitle = (title, sub2, n, total) => {
    P([[10, 10], [S.w - 10, 10], [S.w - 10, S.h - 10], [10, S.h - 10]], { w: 0.5, closed: true, as: { is: 'frame' } });   // next in the list: the title block
    const tb = [S.w - 190, 10, S.w - 10, 46];
    P([[tb[0], tb[1]], [tb[2], tb[1]], [tb[2], tb[3]], [tb[0], tb[3]]], { w: 0.5, closed: true });
    P([[tb[0], tb[1] + 18], [tb[2], tb[1] + 18]], thin); P([[tb[0] + 90, tb[1] + 6], [tb[0] + 90, tb[3]]], thin); P([[tb[0], tb[1] + 6], [tb[2], tb[1] + 6]], thin);
    T(o.w('rc.sheet.tb.drawing'), tb[0] + 2, tb[3] - 4, 1.9); T(title, tb[0] + 2, tb[3] - 9.5, 3, { bold: true });
    T(o.w('rc.sheet.tb.model'), tb[0] + 92, tb[3] - 4, 1.9); T(o.model || '', tb[0] + 92, tb[3] - 9.5, 2.6);
    T(o.w('rc.sheet.tb.ref'), tb[0] + 2, tb[1] + 14, 1.9); T(o.ref || '', tb[0] + 2, tb[1] + 9, 2.6);
    T(o.w('rc.sheet.tb.date'), tb[0] + 92, tb[1] + 14, 1.9); T((o.date || '') + '   ' + o.w('rc.sheet.tb.sheet', { n, total }), tb[0] + 92, tb[1] + 9, 2.6);
    T(o.w('rc.sheet.tb.check'), tb[0] + 2, tb[1] + 2, 1.9);
    T(S.key, tb[2] - 2, tb[1] + 2, 1.9, { align: 'right' });
    T(title, 30, S.h - 22, 5, { bold: true, as: { is: 'title' } });
    if (sub2) T(sub2, 30, S.h - 29, 3, { as: { is: 'title' } });
  };
  return { S, items, dims, P, T, C, thin, dimH, dimV, frameAndTitle };
}

/** Labels placed without overlapping each other: returns the y used. */
function placer() {
  const used = [];
  return (x, y, wdt, h = 3) => {
    let yy = y;
    for (let k = 0; k < 40; k++) {
      if (!used.some((u) => Math.abs(u.x - x) < (u.w + wdt) / 2 + 1 && Math.abs(u.y - yy) < h)) break;
      yy += h;
    }
    used.push({ x, y: yy, w: wdt });
    return yy;
  };
}

/** Where a figure without room between its ticks goes: under the line, in the first row where it is clear of its neighbors by the width of a letter; as many rows as that takes. */
const UNDER = 0.8;   // where the sheet is laid out clear of everything: the lines of a dimension go down to 1.5 under it, and a figure under them stands off as far as from any other line
const fewRows = (all, under) => (x, w) => { const rows = all(), a = x - w / 2 - 0.75, b = x + w / 2 + 0.75; let n = rows.findIndex((l) => l.every(([p, q]) => a >= q || b <= p)); if (n < 0) n = rows.push([]) - 1; rows[n].push([a, b]); return -3.2 - under - 2.8 * n; };

/** One element's shop drawing. */
export function elementSheet(item, o) {
  if (isArc(item.el)) return arcSheet(item, o, { sheetKit, drawn, finished });
  if (shaped(item.el)) {   // a sloped wall, a slab by points: both views as large as they can be with all that is written round them, whatever the settings of the sheets
    const F = panelFrame(item.el), its = item.res.info?.slope?.slopes > 1 ? { ...item, notes: [...(item.notes || []), o.w('rc.sheet.peak')] } : item, slab = item.el.kind === 'slab', q = { ...o, clear: true, round: new Map(), least: !!item.res.info?.mesh?.some((L) => L.cells) };   // round: what is written round the view at each scale, once for all the scales of the section that are tried with it. least: a section too long for every scale is drawn at the smallest
    const sheetOf = (q, notes = []) => beamSheet({ ...q, size: [F.U, F.V], section: slab ? [F.U, F.t] : [F.t, F.V] }, { notes, draw: (at) => drawn(its, { ...q, at }) }); let r = sheetOf(q, its.notes);
    if (r.outside?.tags) {   // the marks of small pieces of mesh outside the slab take the room of the slab itself: without them, and said so, where it does not fit or is less than half as large
      const note = (n) => o.w('rc.sheet.mesh.unmarked', { n }), q2 = { ...q, round: new Map(), short: true }, s = sheetOf(q2, [...(its.notes || []), note(999)]); if (!r.fits || r.scaleE > s.scaleE * 2) { r = s; if (s.outside.left) return finished({ ...its, notes: [note(s.outside.left), ...(its.notes || [])] }, q, r); }
    }
    return finished(its, q, r);
  }
  if (o.clear && item.el.kind === 'beam' && !o.at && !item.details?.length) return finished(item, o, beamSheet({ ...o, size: [beamFrame(item.el).L, item.el.h], section: [item.el.w, item.el.h] }, { notes: item.notes || [], draw: (at) => drawn(item, { ...o, at }) }));
  return clearSheet(drawElement, item, o);
}
const drawElement = (item, o) => finished(item, o, drawn(item, o));
/** The views of an element. { K, cut: how many of K.items are of the elevation, scaleE, labels, meshNotes } */
function drawn(item, o) {
  const K = sheetKit(o), { S, P, T, C, dimH, dimV } = K;
  const { el, res } = item, k = S.k || 1;
  const markOf = new Map((item.marks || []).map((m) => [m.group, m.mark]));
  const kindWord = o.w('rc.kind.' + el.kind);
  // views: [projection axes, origin, size u × v]
  let A, Bx, O, U, V, secA, secB, secO, secU, secV, secAt, secN, secLabel, ring = null, strips = null, outside = null;   // ring, strips: only of a sloped wall or a slab by points: its outline, and the stretches of concrete that the section passes
  if (el.kind === 'beam') {
    const F = beamFrame(el);
    A = F.ex; Bx = F.ez; O = sub(el.a, [F.ez[0] * el.h, F.ez[1] * el.h, F.ez[2] * el.h]); U = F.L; V = el.h;
    secA = F.ey; secB = F.ez; secAt = res.info?.joints?.length ? (res.info.spans[0].from + res.info.spans[0].to) / 2 : F.L / 2;   // through stirrups, not through a joint
    secN = F.ex; secU = el.w; secV = el.h;
    secO = [el.a[0] + F.ex[0] * secAt - F.ey[0] * el.w / 2 - F.ez[0] * el.h, el.a[1] + F.ex[1] * secAt - F.ey[1] * el.w / 2 - F.ez[1] * el.h, el.a[2] + F.ex[2] * secAt - F.ey[2] * el.w / 2 - F.ez[2] * el.h];
  } else if (el.kind === 'column') {
    const F = columnFrame(el);
    A = F.ex; Bx = F.ez; O = [F.o[0] - F.ex[0] * el.w / 2, F.o[1] - F.ex[1] * el.w / 2, F.o[2]]; U = el.w; V = F.H;
    secA = F.ex; secB = F.ey; secAt = F.H / 2; secN = F.ez; secU = el.w; secV = el.d;
    secO = [F.o[0] - F.ex[0] * el.w / 2 - F.ey[0] * el.d / 2, F.o[1] - F.ex[1] * el.w / 2 - F.ey[1] * el.d / 2, F.o[2] + secAt];
  } else {
    const F = panelFrame(el);
    A = F.eu; Bx = F.ev; O = F.O; U = F.U; V = F.V;
    secA = el.kind === 'slab' ? F.eu : F.en; secB = el.kind === 'slab' ? F.en : F.ev; secN = el.kind === 'slab' ? F.ev : F.eu;
    secAt = (el.kind === 'slab' ? F.V : F.U) / 2; secU = el.kind === 'slab' ? F.U : F.t; secV = el.kind === 'slab' ? F.t : F.V;
    secO = el.kind === 'slab' ? [F.O[0] + F.ev[0] * secAt, F.O[1] + F.ev[1] * secAt, F.O[2]] : [F.O[0] + F.eu[0] * secAt, F.O[1] + F.eu[1] * secAt, F.O[2]];
    if (F.ring) {
      ring = F.ring; const k = el.kind === 'slab' ? 0 : 1;   // the way the section goes in the panel: along a slab, up a wall
      strips = F.openings.reduce((l, q) => (q[1 - k] < secAt && q[3 - k] > secAt ? l.flatMap(([a, b]) => [[a, Math.min(b, q[k])], [Math.max(a, q[k + 2]), b]].filter(([c, d]) => d > c)) : l), ringSpans(ring, k ? 'v' : 'u', secAt));
      if (k) secV = topAt(el, secAt);
    }
  }
  const long = el.kind === 'column' || el.kind === 'wall';   // tall views: the elevation is drawn upright
  // room: the elevation on the left two thirds, the section on the right
  const roomW = S.w - 60 - 110 * Math.max(k, 1), roomH = S.h - 110 * k;
  const det = item.details || [];   // MW.1506: the dapped end's or corbel's own drawing, with its check summary: beside a column, over a beam
  const apart = o.apart && el.kind === 'column' && !det.length, rise = apart ? Math.max(0, ...res.groups.flatMap((g) => g.polys.flatMap((q) => q.map((p) => dot(sub(p, O), Bx)))).map((v) => v - V)) : 0;   // how far the bars go up over the column
  const foot = apart ? Math.max(70 * k, 55) : 70 * k, joined = el.kind === 'beam' && !!res.info?.joints?.length, tall = apart ? Math.min(roomH, S.h - 45 - foot) : det.length && !long ? roomH * 0.3 : joined ? roomH - 14 : roomH;   // over the title block, under the title of the sheet
  // written the older way a column stands 30 mm from the edge: further in where the rows of dimensions at its left would lie on the frame of the sheet or past it
  const inset = (n) => { const w = apart || el.kind !== 'column' ? 0 : leftPlan({ el, info: res.info, V, sE: 1 / n }, o)?.width || 0; return Math.max(det.length && long ? 45 : 30, w > 18 ? w + 13 : 0); };
  const scaleE = o.at?.scale || o.room?.scale || SCALES.find((n) => U / n <= (det.length && long ? roomW * 0.35 : roomW + 30 - inset(n)) && (V + rise) / n <= tall) || SCALES[SCALES.length - 1];
  const sE = 1 / scaleE, side = apart && !o.room ? sideBySide(o, { el, res, item, S, k, U, V, sE, secU, secV }) : null, X0 = o.at ? 0 : o.room ? o.room.x0 : side ? side.x0 : inset(scaleE), Y0 = o.at ? 0 : o.room?.y0 ?? foot + (long ? 0 : Math.max(joined ? 14 : 0, det.length ? 0 : (roomH - V * sE) / 2));
  const ex = (p) => X0 + dot(sub(p, O), A) * sE, ey = (p) => Y0 + dot(sub(p, O), Bx) * sE;
  if (!o.at) T(o.w(el.kind === 'slab' ? 'rc.sheet.view.plan' : 'rc.sheet.view.elevation', { scale: '1:' + scaleE }), X0, Y0 + (V + rise) * sE + (rise ? 4 : 8), 3, { bold: true, as: { is: 'head' } });
  // outline (+ openings); MW.1506: a dapped beam's notched profile, and the corbels on a column as they stand in this view
  if (res.body?.profile) P(res.body.profile.map(([x, z]) => [X0 + x * sE, Y0 + (el.h + z) * sE]), { w: 0.5, closed: true });
  else P((ring || [[0, 0], [U, 0], [U, V], [0, V]]).map(([u, v]) => [X0 + u * sE, Y0 + v * sE]), { w: 0.5, closed: true });
  if (el.kind === 'column') for (const q of res.body?.solids || []) for (const side of [-q.width / 2, q.width / 2]) {
    P(q.pts.map(([x, z]) => { const p = [0, 1, 2].map((i) => q.o[i] + q.u[i] * x + q.v[i] * z + q.w[i] * side); return [ex(p), ey(p)]; }), { w: 0.4, closed: true });
  }
  if (res.body.openings) for (const [u0, v0, u1, v1] of res.body.openings) {
    P([[X0 + u0 * sE, Y0 + v0 * sE], [X0 + u1 * sE, Y0 + v0 * sE], [X0 + u1 * sE, Y0 + v1 * sE], [X0 + u0 * sE, Y0 + v1 * sE]], { w: 0.5, closed: true });
    P([[X0 + u0 * sE, Y0 + v0 * sE], [X0 + u1 * sE, Y0 + v1 * sE]], { w: 0.18 }); P([[X0 + u1 * sE, Y0 + v0 * sE], [X0 + u0 * sE, Y0 + v1 * sE]], { w: 0.18 });
  }
  // bars: every bar projected; a slab's top mat dashed in the plan
  const place = placer();
  const labels = [], aside = res.info?.cross?.length || apart ? [] : null;   // with crossties there is no free place between the bars: what they are stands beside the column
  const T_ = (s, x, y, as) => T(s, x, y, 2.4, { align: 'center', bold: true, as: { is: 'mark', ...as } });
  for (const g of res.groups) {
    const dashed = el.kind === 'slab' && /^top-/.test(g.role);
    for (const pts of g.polys) P(tessellate(pts, g.rc, 3).map((p) => [ex(p), ey(p)]), { w: isTie(g.shape) ? 0.18 : 0.35, dash: dashed ? [2, 1] : null });
    const mark = markOf.get(g) || '';
    if (!mark) continue;
    if (o.at) { labels.push(mark); continue; }   // overBeam or dressed, further down
    const pts = g.polys[Math.floor(g.polys.length / 2)];
    const mid = [(pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2, (pts[0][2] + pts[pts.length - 1][2]) / 2];
    const s = g.count + ' ' + o.barLabel(g.bar) + ' ' + mark;
    if (aside) { aside.push({ g, s: ownSize(g, el, res.info) ? withHeight(s, g, el, o) : s }); labels.push(mark); continue; }
    const x = Math.min(Math.max(ex(mid), X0 + 2), X0 + U * sE - 2), y0 = ey(mid);
    const y = place(x, y0 + 1.2, o.textWidth(s, 2.2));
    if (Math.abs(y - y0) > 2) P([[x, y0], [x, y - 0.6]], { w: 0.13 });
    T(s, x, y, 2.2, { align: 'center', as: { is: 'mark', bar: y0 } });
    labels.push(mark);
  }
  // welded mesh (MW.407): each sheet's outline, a diagonal and its mark, the lap dimensioned once each way, the cover in the notes
  const meshNotes = [];
  for (const L of res.info?.mesh || []) {
    const T = L.type, pcs = L.cells ? [] : L.pieces; for (const p of L.cells ? L.pieces : []) if (!labels.includes(p.mark)) labels.push(p.mark);   // that of a slab by points: shape-sheet.js draws it
    const rx = (u) => X0 + u * sE, ry = (v) => Y0 + v * sE;
    for (const p of pcs) {
      const [u0, v0, u1, v1] = p.rect;
      P([[rx(u0), ry(v0)], [rx(u1), ry(v0)], [rx(u1), ry(v1)], [rx(u0), ry(v1)]], { w: 0.3, closed: true, dash: L.face === 1 ? [2, 1] : null });
      for (const [a0, b0, a1, b1] of p.cuts || []) P([[rx(a0), ry(b0)], [rx(a1), ry(b0)], [rx(a1), ry(b1)], [rx(a0), ry(b1)]], { w: 0.3, closed: true, dash: L.face === 1 ? [2, 1] : null });
      P([[rx(u0), ry(v0)], [rx(u1), ry(v1)]], { w: 0.13, dash: L.face === 1 ? [2, 1] : null });
      const cx = rx((u0 + u1) / 2), cy = ry((v0 + v1) / 2), tw = o.textWidth(p.mark, 2.4);
      const holds = (f) => tw < (u1 - u0) * f && 2.4 < (v1 - v0) * f;   // drawn again smaller, a view keeps every mark it had
      if (holds(1 / (o.room?.from || scaleE))) T_(p.mark, cx, cy - 0.8, { bar: cy, rect: holds(sE) ? [rx(u0), ry(v0), rx(u1), ry(v1)] : null });
      if (p.mark && !labels.includes(p.mark)) labels.push(p.mark);
    }
    const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
    let doneH = false, doneV = false;
    for (let i = 0; i < pcs.length && !(doneH && doneV); i++) for (let j = i + 1; j < pcs.length && !(doneH && doneV); j++) {
      const a = pcs[i].rect, b = pcs[j].rect, du = ov(a[0], a[2], b[0], b[2]), dv = ov(a[1], a[3], b[1], b[3]);
      if (!doneH && du > 1 && dv > Math.min(a[3] - a[1], b[3] - b[1]) * 0.9) { dimH(rx(Math.max(a[0], b[0])), rx(Math.min(a[2], b[2])), Y0 + V * sE + 14, Y0 + V * sE + 1, du, o.w('rc.sheet.mesh.lap', { len: fmt(du) })); doneH = true; }
      else if (!doneV && dv > 1 && du > Math.min(a[2] - a[0], b[2] - b[0]) * 0.9) { dimV(ry(Math.max(a[1], b[1])), ry(Math.min(a[3], b[3])), X0 - 5, X0 - 1, dv, o.w('rc.sheet.mesh.lap', { len: fmt(dv) })); doneV = true; }
    }
    const fine = L.cells ? (v, k = 100) => String(Math.round(v * k) / k) : (v) => fmt(v);   // a wire of 6.35 is not one of 6; a slab by size says it as it always did
    meshNotes.push(o.w('rc.sheet.mesh.layer', { layer: o.w('rc.mesh.layer.' + L.key), dl: fine(T.dL), pl: fmt(T.pL), dc: fine(T.dC), pc: fmt(T.pC), len: fmt(T.length), wid: fmt(T.width), end: fmt(L.lapEnd), side: fmt(L.lapSide), cover: fmt(L.cover) }));
    meshNotes.push(o.w('rc.sheet.mesh.heights', { outer: fine(L.heights.outer, 10), inner: fine(L.heights.inner, 10) }));
  }
  if (new Set((res.info?.mesh || []).filter((L) => L.cells).map((L) => L.face)).size > 1) meshNotes.push(o.w('rc.sheet.mesh.top.note', { word: o.w('rc.sheet.mesh.top', { what: '' }).trim() }));   // as shape-sheet.js writes them
  // dimensions: overall, zones of stirrups / ties, laps
  if (el.kind !== 'column' && !joined && !o.at) dimH(X0, X0 + U * sE, Y0 - 16, Y0 - 1, U);
  const runs = el.kind === 'column' && !!res.info?.runs; if (long && !runs && !ring) dimV(Y0, Y0 + V * sE, X0 - 12, X0 - 1, V);
  const beside = el.kind === 'column' ? leftPlan({ el, info: res.info, V, sE }, o) : null, bent = res.info?.crank?.shift ? res.info.crank : null; if (beside) drawLeft({ ...K, wide: (s) => o.textWidth(s, 2.2) }, beside, { X0, Y0, U, V, sE });   // clear heights and joints; where its bars bend into the lap above
  if (el.kind === 'slab' && !ring) dimV(Y0, Y0 + V * sE, X0 + U * sE + 10, X0 + U * sE + 1, V);
  const zl = el.kind === 'beam' ? el.stir : el.kind === 'column' ? el.ties : null;
  const zones = (st, from, to, low = null) => {   // the stirrups of one length, from a face to the next
    const a = st[0], b = st[st.length - 1];
    const zoneEnd = Math.min(zl.ends.len, (b - a) / 2);
    const chain = [from, a, a + zoneEnd, b - zoneEnd, b, to].filter((v, i, arr) => i === 0 || v > arr[i - 1] + 0.5);
    for (let i = 1; i < chain.length; i++) {
      const v0 = chain[i - 1], v1 = chain[i];
      const isEnd = (v0 >= a - 0.5 && v1 <= a + zoneEnd + 0.5) || (v0 >= b - zoneEnd - 0.5 && v1 <= b + 0.5);
      const isMid = v0 >= a + zoneEnd - 0.5 && v1 <= b - zoneEnd + 0.5;
      // the spacing the bars really have where a rule sets them out ('≤' when it varies), the one asked for otherwise
      const at = (typed, rule) => {
        const g = rule ? st.slice(1).map((x, k) => [x - st[k], (x + st[k]) / 2]).filter(([, m]) => m > v0 && m < v1).map(([d]) => d) : [];
        return g.length ? (Math.max(...g) - Math.min(...g) > 1 ? '≤ ' : '') + fmt(Math.max(...g)) : fmt(typed);
      };
      const lab = isEnd ? o.w('rc.sheet.zone', { s: at(zl.ends.s, zl.ends.rule), len: fmt(v1 - v0) }) : isMid ? o.w('rc.sheet.zone', { s: at(zl.s, zl.rule), len: fmt(v1 - v0) }) : fmt(v1 - v0);
      if (!long) dimH(X0 + v0 * sE, X0 + v1 * sE, Y0 - 8, Y0 - 1, v1 - v0, lab, low); else dimV(Y0 + v0 * sE, Y0 + v1 * sE, X0 - 5, X0 - 1, v1 - v0, lab, !apart ? null : i === 1 ? -1 : i === chain.length - 1 ? 1 : chain.length === 5 ? (i === 2 ? 'down' : 'up') : i === 2 ? 'up' : i === chain.length - 2 ? 'down' : 0);   // two zones without a middle: apart from each other
    }
  };
  let rows = []; const off = o.at ? UNDER : 0, low = fewRows(() => rows, off), deep = () => (rows.length ? 0.4 + off + 2.8 * rows.length : 0);   // how far the rows of figures reach under their line
  if (joined) {   // a beam over columns: the stirrups of each span, under them the columns and the clear spans
    for (const q of res.info.spans) if (q.stations.length) zones(q.stations, q.from, q.to, low);
    const y1 = Y0 - 8 - Math.max(14, deep() + 4.8), at = [0, ...res.info.spans.flatMap((q) => [q.from, q.to]), U].filter((v, i, l) => i === 0 || v > l[i - 1] + 0.5); rows = [];
    at.slice(1).forEach((v, i) => dimH(X0 + at[i] * sE, X0 + v * sE, y1, y1 + 3, v - at[i], fmt(v - at[i]), low));
    dimH(X0, X0 + U * sE, y1 - Math.max(8, deep() + 4.4), y1 - (o.at ? Math.max(3, deep() + 0.6) : 3), U);
    for (const v of at.slice(1, -1)) P([[X0 + v * sE, Y0 - 1], [X0 + v * sE, Y0 + V * sE + 1]], { w: 0.25, dash: [2, 1] });
  } else if (zl && !runs && res.info.stations?.length) zones(res.info.stations, 0, el.kind === 'beam' ? U : V, o.at ? low : null);
  if (o.at && !joined && !ring) dimH(X0, X0 + U * sE, Y0 - Math.max(16, deep() + 12.4), Y0 - Math.max(9.5, deep() + 8.6), U);
  for (const m of res.marks || []) P([[ex(m.pts[0]), ey(m.pts[0])], [ex(m.pts[1]), ey(m.pts[1])]], { w: 0.3 });   // MW.501: a tick at each end of a lap, or a lap mark
  if (ring) { let r = o.round.get(scaleE); if (!r) { const from = [K.items.length, K.dims.length]; const made = dressed(K, o, { el, res, markOf, ring, ex, ey, U, V, sE }); r = { ...made, items: K.items.slice(from[0]), dims: K.dims.slice(from[1]) }; o.round.set(scaleE, r); } else { K.items.push(...r.items); K.dims.push(...r.dims); } if (r.holes.length) K.items.splice(0, Infinity, ...gapped(K.items, r.holes)); outside = r; }
  else if (o.at) T(o.w('rc.sheet.view.elevation', { scale: '1:' + scaleE }), X0, overBeam(K, o, { el, res, markOf, ex, ey, X0, U, sE, V, Y0 }) + 2.4, 3, { bold: true });
  if (!o.at) res.laps.forEach((l, i) => {
    const s = o.w('rc.sheet.lap', { len: fmt(l.provided), bar: o.barLabel(l.bar) });
    if (!long) T(s, X0 + l.at * sE, Y0 + V * sE + 2 + (i % 3) * 2.8, 2, { align: 'center', as: { is: 'lap' } });
    else T(s, X0 + U * sE + 3, Y0 + Math.min(l.at, V) * sE + (i % 3) * 2.8, 2, { as: { is: 'lap' } });
  });
  if (aside) {   // from the middle of the height up, clear of the laps' texts; a line from each to its bar, the nearest to the right side
    const R = X0 + U * sE, taken = res.laps.map((l, i) => Y0 + Math.min(l.at, V) * sE + (i % 3) * 2.8); let y = Y0 + V * sE / 2 - aside.length * 1.8;
    // the ties on the way in to a narrower column have a mark each: beside their own height, not at the end of a long line
    const own = bent ? aside.filter(({ g }) => g.role === 'tie' && ownSize(g, el, res.info)).sort((p, q) => ey(p.g.polys[0][0]) - ey(q.g.polys[0][0])) : [];
    let last = -Infinity; for (const { g, s } of own) {
      const v = ey(g.polys[0][0]); let yy = Math.max(v, last + 3); while (taken.some((q) => Math.abs(q - yy) < 3)) yy += 0.5; last = yy;
      const p = [Math.max(...g.polys[0].map(ex)), v]; P([p, [R + 1.5, yy], [R + 2.5, yy]], { w: 0.13 }); C(p, 0.35, { fill: true, w: 0.13 }); T(s, R + 3, yy - 0.8, 2.2);
    }
    if (own.length) taken.push(...own.map(({ g }) => ey(g.polys[0][0])));
    for (const { g, s } of aside.filter((q) => !own.includes(q))) {
      while (taken.some((v) => Math.abs(v - y) < 3)) y += 1;
      const at = (pts) => pts.slice(1).map((b, i) => { const a = pts[i], f = Math.abs(b[1] - a[1]) < 1e-6 ? (b[0] > a[0] ? 1 : 0) : Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1]))); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; });
      const p = g.polys.flatMap((q) => at(q.map((v) => [ex(v), ey(v)]))).reduce((a, b) => { const d = Math.abs(a[1] - y) - Math.abs(b[1] - y); return d > 0.05 || (d > -0.05 && b[0] > a[0]) ? b : a; });
      P([p, [R + 1.5, y], [R + 2.5, y]], { w: 0.13 }); C(p, 0.35, { fill: true, w: 0.13 }); T(s, R + 3, y - 0.8, 2.2); y += 3.6;
    }
  }
  const cut = K.items.length;
  about.set(K.items, { view: [X0, Y0, X0 + U * sE, Y0 + V * sE], section: K.items.length });
  // section at the middle
  {
    const ns = o.at?.section || SCALES.find((n) => secU / n <= 80 * k && secV / n <= 80 * k) || 500, ss = 1 / ns;
    const CX = side ? side.cx : S.w - 70 * Math.max(k, 1), CY = S.h / 2 + 10 * k;
    const sx = (p) => CX + (dot(sub(p, secO), secA) - secU / 2) * ss, sy = (p) => CY + (dot(sub(p, secO), secB) - secV / 2) * ss;
    const [cut0, cut1] = strips?.length && !long ? [strips[0][0], strips.at(-1)[1]].map((u) => CX + (u - secU / 2) * ss) : [CX - secU * ss / 2, CX + secU * ss / 2];   // the concrete it passes: of a slab by points not always all of its length
    T(o.w(joined ? 'rc.sheet.view.section-span' : 'rc.sheet.view.section', { scale: '1:' + ns }), ring ? (cut0 + cut1) / 2 : CX, CY + secV * ss / 2 + 8, 3, { bold: true, align: 'center', as: { is: 'head' } });
    const part = (u0, v0, u1, v1) => { const [x0, x1] = [u0, u1].map((u) => CX + (u - secU / 2) * ss), [y0, y1] = [v0, v1].map((v) => CY + (v - secV / 2) * ss); P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { w: 0.5, closed: true }); };
    if (strips) for (const [a, b] of strips) part(...(long ? [0, a, secU, b] : [a, 0, b, secV]));
    else P([[CX - secU * ss / 2, CY - secV * ss / 2], [CX + secU * ss / 2, CY - secV * ss / 2], [CX + secU * ss / 2, CY + secV * ss / 2], [CX - secU * ss / 2, CY + secV * ss / 2]], { w: 0.5, closed: true });
    /** The crossties and further closed ties of the tie nearest the cut, in their places (inner-ties.js), and one line to a bar of each mark: what stands on the right side, and over the top. */
    const crossSection = () => {
      const st = res.info.stations, by = (k) => Math.abs(st[k] - secAt), level = [...new Set(res.info.cross.map((q) => q.level))].reduce((a, b) => (by(b) < by(a) ? b : a)), set = res.info.cross.filter((q) => q.level === level);
      for (const q of set) P(tessellate(q.pts, q.group.rc, 4).map((p) => [sx(p), sy(p)]), { w: 0.3 });
      const R = CX + secU * ss / 2, top = CY + secV * ss / 2, said = new Set(), sides = [], tops = [], say = (g) => { const m = markOf.get(g); if (!m || said.has(m)) return ''; said.add(m); return o.barLabel(g.bar) + ' ' + m; };
      const right = (g, x, y) => { const s = say(g); if (s) sides.push({ s, x, y }); }, over = (g, x, y) => { const s = say(g); if (s) tops.push({ s, x, y }); };
      if (nearTie) right(nearTie.g, sx(nearTie.pts[3]), CY - secV * ss * 0.3);
      for (const q of set) { const a = q.pts[q.ring ? 3 : 1]; if (q.side === 'd') right(q.group, R - (el.cover + 3 * o.bar(q.group.bar).db) * ss, sy(a)); }
      for (const q of set) { const a = q.pts[q.ring ? 3 : 1]; if (q.side === 'w') over(q.group, sx(a), top - (el.cover + 3 * o.bar(q.group.bar).db) * ss); }
      const long = res.groups.find((g) => g.role === 'long'); if (long) { const half = [el.w, el.d].map((v) => v / 2 - el.cover - o.bar(el.ties.bar).db - o.bar(el.long.bar).db / 2); right(long, CX + half[0] * ss, CY + half[1] * ss); }
      sides.sort((a, b) => a.y - b.y).forEach((q, i, l) => { q.at = i ? Math.max(q.y, l[i - 1].at + 3) : q.y; P([[q.x, q.y], [R + 1.5, q.at], [R + 2.5, q.at]], { w: 0.13 }); T(q.s, R + 3, q.at - 0.8, 2.2); });
      for (const q of tops) { P([[q.x, q.y], [q.x, top + 2]], { w: 0.13 }); T(q.s, q.x, top + 2.6, 2.2, { align: 'center' }); }
    };
    const cutAt = dot(secO, secN) + 0;   // the plane through secO, normal secN
    let nearTie = null, nearD = Infinity;
    for (const g of res.groups) {
      const b = o.bar(g.bar);
      for (const pts of g.polys) {
        if (g.role === 'cross' || g.role === 'hoop') continue;   // those of that tie, further down
        if (isTie(g.shape) && g.role !== 'edge-tie') {   // the tie nearest the cut, drawn whole; those at the edges of a wall or slab only where they are cut, as its other bars
          const d = Math.abs(dot(pts[1], secN) - cutAt);
          if (d < nearD) { nearD = d; nearTie = { pts, g }; }
          continue;
        }
        const tp = tessellate(pts, g.rc, 3);
        for (let i = 1; i < tp.length; i++) {
          const d0 = dot(tp[i - 1], secN) - cutAt, d1 = dot(tp[i], secN) - cutAt;
          if ((d0 < 0) === (d1 < 0) || Math.abs(d1 - d0) < 1e-9) continue;
          const f = d0 / (d0 - d1), q = [tp[i - 1][0] + (tp[i][0] - tp[i - 1][0]) * f, tp[i - 1][1] + (tp[i][1] - tp[i - 1][1]) * f, tp[i - 1][2] + (tp[i][2] - tp[i - 1][2]) * f];
          C([sx(q), sy(q)], Math.max(0.5, b.db / 2 * ss), { fill: true });
        }
      }
    }
    if (nearTie) P(tessellate(nearTie.pts, nearTie.g.rc, 4).map((p) => [sx(p), sy(p)]), { w: 0.3 });
    if (res.info.cross?.length) crossSection();
    const lines = [], beneath = fewRows(() => lines, 0);
    if (strips && !long) for (const [a, b] of strips) dimH(CX + (a - secU / 2) * ss, CX + (b - secU / 2) * ss, CY - secV * ss / 2 - 8, CY - secV * ss / 2 - 1, b - a, fmt(b - a), beneath);   // each stretch of a slab by points
    else dimH(CX - secU * ss / 2, CX + secU * ss / 2, CY - secV * ss / 2 - 8, CY - secV * ss / 2 - 1, secU);
    dimV(CY - secV * ss / 2, CY + secV * ss / 2, cut0 - 6, cut0 - 1, secV, fmt(secV), ring && el.kind === 'slab' ? 0 : null);
  }
  if (det.length) {
    const bx0 = long ? X0 + U * sE + 45 : X0, bx1 = S.w - 135 * Math.max(k, 1);
    const by0 = long ? 70 * k : Y0 + V * sE + 16, by1 = S.h - 36;
    const bw = (bx1 - bx0) / det.length;
    det.forEach((d, i) => {
      const dr = d.drawing, x0 = bx0 + i * bw, lines = d.lines || [], textH = lines.length * 3.4 + 7;
      const f = Math.max(Math.min((bw - 6) / dr.w, (by1 - by0 - textH) / dr.h), 0.005);
      T(d.title, x0, by1 - 2, 3, { bold: true });
      lines.forEach((s, n) => T(s, x0, by1 - 7 - n * 3.4, 2.2));
      drawDetail(K, dr, x0, by1 - textH, f);
    });
  }
  return { K, cut, scaleE, labels, meshNotes, outside };
}
/** The notes (cover, materials, the check list's state), the frame and the title block. */
function finished(item, o, { K, scaleE, labels, meshNotes }) {
  const { S, T } = K, k = S.k || 1, kindWord = o.w('rc.kind.' + item.el.kind), title = (item.el.name || kindWord) + ' — ' + o.w('rc.sheet.title'), notes = [...(item.notes || []), ...meshNotes];
  if (o.clear) { const N = noteLines(notes, o), top = Math.max(N.top - N.h, 13 + (N.lines.length - 1) * N.step); N.lines.forEach((s, i) => T(s, 30, top - i * N.step, N.h, { as: { is: 'note' } })); }
  else notes.slice(0, 12).forEach((s, i) => T(s, 30, 58 * k - i * 3.6, 2.3, { as: { is: 'note' } }));
  K.frameAndTitle(title, o.w('rc.sheet.sub', { kind: kindWord, code: o.codeName }), item.n || 1, item.total || 1);
  return { w: S.w, h: S.h, paper: S.key, items: K.items, dims: K.dims, title, kind: 'rc-element', scale: scaleE, labels };
}

/** A column's elevation and its section as one group in the middle of the sheet: { x0: the left side of the column, cx: the middle of the section }. What is written to the right of the column counts. */
function sideBySide(o, { el, res, item, S, k, U, sE, secU, secV }) {
  const wide = (s, h, bold) => o.textWidth(s, h, bold), ns = SCALES.find((n) => secU / n <= 80 * k && secV / n <= 80 * k) || 500, half = secU / ns / 2;
  const marks = (item.marks || []).map(({ group: g, mark }) => { const s = g.count + ' ' + o.barLabel(g.bar) + ' ' + mark; return wide(ownSize(g, el, res.info) ? withHeight(s, g, el, o) : s, 2.2); }), beside = Math.max(0, ...marks);
  const right = 3 + Math.max(0, ...res.laps.map((l) => wide(o.w('rc.sheet.lap', { len: fmt(l.provided), bar: o.barLabel(l.bar) }), 2)), beside);
  const left = Math.max(16, leftPlan({ el, info: res.info, V: el.z1 - el.z0, sE }, o)?.width || 0), head = wide(o.w('rc.sheet.view.elevation', { scale: '1:' + Math.round(1 / sE) }), 3, true), name = wide(o.w('rc.sheet.view.section', { scale: '1:' + ns }), 3, true) / 2;
  const mine = left + Math.max(U * sE + right, head), gap = 14, a = Math.max(half + 9, name), b = Math.max(half + (res.info?.cross?.length ? 5 + beside : 2), name), all = mine + gap + a + b, x = Math.max(20, (S.w - all) / 2);
  return { x0: x + left, cx: x + mine + gap + a };
}

const isTie = (shape) => shape === 'T' || shape === 'T90';

const besideTitle = (paper) => paper.w - 190 - 14 - 21;   // mm free left of the title block (sheetKit)
/** What the bender has to know (o.listNotes: ties too short in old lists): left of the title block, or on a narrow sheet over it, in smaller letters if need be. */
function listNotes(K, o, x, under) {
  if (!o.listNotes?.length) return;
  const beside = besideTitle(K.S), wide = beside >= 60, max = wide ? beside : K.S.w - 20 - x, top = wide ? 45 : under, room = top - (wide ? 13 : 47.5);
  let h = 2.2, lines;
  for (; ; h -= 0.1) { lines = wrapped(o.listNotes, max, h, o.textWidth); if (h < 1.45 || (lines.length - 1) * h * 1.35 <= room) break; }
  lines.forEach((s, i) => K.T(s, x, top - i * h * 1.35, h, { bold: true }));
}

/**
 * A shape's sketch in a box (x, y bottom-left, w × h). letters: { A: 'A', … } the letter that stands in the list for each of the shape's own dimensions: written on the side they measure.
 * false: a shape this does not know; with letters nothing is drawn for it, as any figure would be a wrong one.
 */
export function sketch(K, shape, x, y, wdt, h, letters = null) {
  const { P } = K, m = 1.2;
  if (letters) {
    if (!/^(S|L|U|X|X135|T|T90|Z)$/.test(shape)) return false;
    const th = 1.9, say = (k, tx, ty, align = 'center') => letters[k] && K.T(letters[k], tx, ty, th, { align }), l = x + m, r = x + wdt - m, b = y + m, mid = (l + r) / 2, tie = shape[0] === 'T';
    if (shape === 'Z') { say('A', l + wdt * 0.2, b + 0.6); say('B', mid - 1.2, y + h / 2 + 0.2, 'right'); say('C', r - wdt * 0.2, y + h - m - 2.5); say('D', r - 0.4, y + h / 2 - 1.6, 'right'); }
    else say('A', mid, shape === 'S' ? y + h / 2 + 0.7 : b + 0.6);   // inside the shape, over the long side
    if (shape === 'L') say('B', r - 0.7, b + 1.3, 'right');
    else if (tie) { say('B', r - 0.7, b + 1.3, 'right'); say('C', l + (shape === 'T90' ? 4.9 : 4.2), b + 1.9, 'left'); }
    else if (shape !== 'S' && shape !== 'Z') { say('B', l + (shape === 'U' ? 0.7 : 3), b + 1.3, 'left'); say('C', r - (shape === 'X135' ? 3 : 0.7), b + 1.3, 'right'); }
  }
  const L = x + m, R = x + wdt - m, B = y + m, T2 = y + h - m;
  if (shape === 'S') P([[L, (B + T2) / 2], [R, (B + T2) / 2]], { w: 0.35 });
  else if (shape === 'L') P([[L, B], [R, B], [R, T2]], { w: 0.35 });
  else if (shape === 'U') P([[L, T2], [L, B], [R, B], [R, T2]], { w: 0.35 });
  else if (shape === 'Z') { P([[L, B], [L + (R - L) * 0.38, B], [L + (R - L) * 0.62, T2], [R, T2]], { w: 0.35 }); P([[R - 0.2, B], [R - 0.2, T2]], { w: 0.13 }); P([[L + (R - L) * 0.38 + 1, B], [R + 0.3, B]], { w: 0.13, dash: [1, 0.7] }); }   // a bar bent to one side and back: D from one end's line to the other's
  else if (shape === 'X') P([[L + 2.2, B + 2.2], [L + 0.6, B + 0.6], [L + 1.2, B], [R, B], [R, B + 2.6]], { w: 0.35 });   // a crosstie: 135° and 90°
  else if (shape === 'X135') P([[L + 2.2, B + 2.2], [L + 0.6, B + 0.6], [L + 1.2, B], [R - 1.2, B], [R - 0.6, B + 0.6], [R - 2.2, B + 2.2]], { w: 0.35 });
  else if (shape === 'T90') P([[L + 4, T2], [L, T2], [L, B], [R, B], [R, T2 - 1], [L + 0.8, T2 - 1], [L + 0.8, T2 - 5]], { w: 0.35 });
  else if (shape === 'T') {   // the tie as it is bent: both hooks round the top left corner
    const r = 0.8, pts = closedTie([(L + R) / 2, (B + T2) / 2, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0], R - L, T2 - B, 3 + r * Math.tan(67.5 * Math.PI / 180), 0, 135, r);
    P(tessellate(pts, r, 5).map((p) => [p[0], p[1]]), { w: 0.35 });
  }
  else P([[L, B], [(L + R) / 2, T2], [R, B]], { w: 0.35 });
  return true;
}
/** The letter the list gives to each of a shape's own dimensions: with some codes the columns A and B of a U are the other way about. */
const lettersOf = (o, shape) => Object.fromEntries(Object.entries(o.scheduleDims(shape, { A: 'A', B: 'B', C: 'C', ...(shape === 'Z' ? { D: 'D' } : {}) })).map(([column, own]) => [own, column]));
/** A text in at most `n` lines of `max` mm; what does not fit ends in …: the list on the screen and its file have it whole. */
function held(text, max, h, n, textWidth) {
  const l = wrapped([text], max, h, textWidth).slice(0, n + 1), over = l.length > n, out = l.slice(0, n);
  return out.map((s, i) => { let q = s; const cut = over && i === n - 1; while (q.length > 1 && textWidth(q + (cut || q !== s ? '…' : ''), h, true) > max) q = q.slice(0, -1); return q + (cut || q !== s ? '…' : ''); });
}
/** As many of a row's elements as fit in `n` lines of `max` mm, the rest by their number. */
function namesIn(o, r, max, h, n) {
  for (let most = 12; most > 1; most--) { const s = o.names(r, most); if (wrapped([s], max, h, o.textWidth).length <= n) return held(s, max, h, n, o.textWidth); }
  return held(o.names(r, 1), max, h, n, o.textWidth);
}

/** Rows on one bending sheet: one less on a narrow sheet that has notes, which go over the title block there. */
export const bendingRows = (paper, notes) => Math.max(8, Math.floor((paper.h - 110) / 9) - (notes?.length && !(besideTitle(paper) >= 60) ? 1 : 0));

/** MW.1645: the views of a centre line: one (its own plane), or for a bar out of plane two — the plane of its first legs and a view
 *  square to that. → { space, views: [p → [u, v]] } */
export function barViews(pts) {
  const n0 = planeNormal(pts);
  if (n0 && n0[2] === 1 && pts.every((p) => Math.abs(p[2] || 0) <= 1e-6)) return { space: false, views: [(p) => [p[0], p[1]]] };
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const u = unit(sub(pts[1], pts[0]));
  let n = n0;
  for (let i = 2; !n && i < pts.length; i++) { const q = cr(u, sub(pts[i], pts[i - 1])); if (Math.hypot(...q) > 1) n = unit(q); }
  if (!n) n = [0, 0, 1];
  const v = cr(n, u), views = [(p) => [dot(p, u), dot(p, v)]];
  if (!n0) views.push((p) => [dot(p, u), dot(p, n)]);
  return { space: !n0, views };
}
const extent = (list) => { const u = list.map((p) => p[0]), v = list.map((p) => p[1]), u0 = Math.min(...u), v0 = Math.min(...v); return { u0, v0, U: Math.max(1, Math.max(...u) - u0), V: Math.max(1, Math.max(...v) - v0) }; };

/** MW.1656: the hooks (angle and tail) and cranks (offset / length @ place) of a row, as words. */
export function endWords(row, o) {
  const hooks = (row.ends || []).map((e, i) => (e.kind === 'hook' ? o.w(i ? 'rc.sheet.hook.end' : 'rc.sheet.hook.start', { a: e.angle, tail: e.tail ?? '?' }) : '')).filter(Boolean);
  const cranks = (row.cranks || []).map((c) => o.w('rc.sheet.crank-at', { offset: fmt(c.offset), length: fmt(c.length), at: fmt(c.at) }));
  return [...hooks, ...cranks].join('  ');
}
/** MW.1656: one fitting row in words. */
export function fitWords(f, o) {
  const size = f.kind === 'headed' ? o.w('rc.fit.size.headed', { side: f.side ?? '?', thick: f.thick ?? '?' }) : f.kind === 'coupler' ? o.w('rc.fit.size.coupler', { length: f.length ?? '?', dia: f.dia ?? '?' }) : o.w('rc.fit.size.threaded', { length: f.length ?? '?' });
  return o.w('rc.fit.kind.' + f.kind) + ' ' + size;
}

/** A bar on one curve with its chord level and its middle up. */
function level(l) {
  const a = l[0], b = l.at(-1), c = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / c, (b[1] - a[1]) / c], m = l[l.length >> 1], g = (m[1] - a[1]) * u[0] - (m[0] - a[0]) * u[1] < 0 ? -1 : 1;
  return l.map(([x, y]) => [g * ((x - a[0]) * u[0] + (y - a[1]) * u[1]), g * ((y - a[1]) * u[0] - (x - a[0]) * u[1])]);
}
/** MW.1645: the true shape of a curved or non-planar piece in its cell, each radius written. */
function curveSketch(K, row, o, x, y, wdt, h) {
  const { P, T } = K, { pts, rc } = row.curve, V = barViews(pts), line = tessellate(pts, rc, 4), bw = wdt / V.views.length;
  V.views.forEach((view, i) => {
    const q = (row.shape === 'arc' ? level : (l) => l)(line.map(view)), e = extent(q), sc = Math.min((bw - 3) / e.U, (h - 7) / e.V);
    const x0 = x + i * bw + (bw - e.U * sc) / 2, y0 = y + 6 + (h - 7 - e.V * sc) / 2;
    P(q.map((p) => [x0 + (p[0] - e.u0) * sc, y0 + (p[1] - e.v0) * sc]), { w: 0.35 });
  });
  // MW.1656: the hooks and cranks with their numbers
  const said = endWords(row, o);
  if (said) T(said, x + 0.5, y + 5.4, 1.7);
  const radii = Array.isArray(rc) ? [...new Set(rc.map((r) => Math.round(r)))] : [];
  if (row.radii && radii.length) T(radii.slice(0, 4).map((r) => 'R' + r).join(' '), x + 0.5, y + 3.2, 1.9);
  if (V.space) T(o.w('rc.sheet.space'), x + 0.5, y + 0.6, 1.7);
}

/** MW.1795: a bar's cross-section (mm²): from the table (barOf), or π d²/4 where the name is a bare diameter. */
export function barArea(name, barOf) {
  const a = barOf?.(name)?.area;
  if (a) return a;
  const m = /^Ø?(\d+(?:\.\d+)?)$/.exec(String(name));
  return m ? Math.PI * Number(m[1]) ** 2 / 4 : 0;
}
/** MW.1795: steel volume of one schedule row (all its bars), dm³. */
export const rowVolume = (r, barOf) => barArea(r.bar, barOf) * r.totalLength / 1e6;
/**
 * MW.1795: totals per bar size, smallest first, and the grand total. Lengths (m) are rounded to 0.01, volumes (dm³) to 0.001 and
 * weights (kg) to 0.1, as they are written, and the grand total is the sum of the size lines as written, so a reader can add them up.
 */
export function sizeTotals(rows, barOf) {
  const by = new Map();
  for (const r of rows) {
    let s = by.get(r.bar);
    if (!s) by.set(r.bar, s = { bar: r.bar, count: 0, m: 0, v: 0, kg: 0 });
    s.count += r.count; s.m += r.totalLength / 1000; s.v += rowVolume(r, barOf); s.kg += r.totalWeight;
  }
  const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
  const sizes = [...by.values()].sort((p, q) => barArea(p.bar, barOf) - barArea(q.bar, barOf) || String(p.bar).localeCompare(String(q.bar)));
  for (const s of sizes) { s.m = round(s.m, 2); s.v = round(s.v, 3); s.kg = round(s.kg, 1); }
  const sum = (k) => sizes.reduce((a, s) => a + s[k], 0);
  return { sizes, total: { count: sum('count'), m: round(sum('m'), 2), v: round(sum('v'), 3), kg: round(sum('kg'), 1) } };
}

/** What a row is used for, on as many lines as the last column needs: from 249 mm (255 with a fourth dimension, four) to the end of the table. named: the sheet has the names, and writes it itself (bendingSheets). */
const usedLines = (r, paper, label, four = false, named = false) => (named && !r.fit ? [] : wrapText(r.fit ? r.fit.marks.join(', ') : label ? label(r) : (r.roles || []).join('; '), 2.3, Math.max(20, paper.w - 21 - (four ? 255 : 249)), false, safeWidth));
/** The height of a row in steps of 9 mm: three lines of words stand in one. */
const rowSteps = (r, used) => Math.max(r.curve ? 3 : 1, Math.ceil(used.length / 3));
/** MW.1645: the schedule's rows ({ fit } for a fitting) over as many pages as they need; a curved or non-planar piece takes three lines. */
export function bendingPages(rows, paper, notes = null, bySize = true, label = null, named = false) {
  const four = rows.some((r) => r.shape === 'Z');
  const perPage = bendingRows(paper, notes), over = notes?.length && !(besideTitle(paper) >= 60) ? 14 : 0;   // over: the notes under the totals on a narrow sheet
  const pages = [[]];
  let used = 0;
  for (const r of rows) {
    const n = rowSteps(r, usedLines(r, paper, label, four, named));
    if (used + n > perPage) { pages.push([]); used = 0; }
    pages[pages.length - 1].push(r);
    used += n;
  }
  // MW.1795: the size totals (5 mm a line) stand above the title block, on a page of their own if the last one is full
  const sizes = bySize ? new Set(rows.filter((r) => !r.fit).map((r) => r.bar)).size : 0;
  if (used && 9 * used + 5 * (sizes + 1) + over > paper.h - 96.5) pages.push([]);
  return pages;
}

/** What the sheets say of the shapes whose letters are no legs: Z, and a bar of a curved wall. One that comes straight and is sprung on site has a star at its code. */
export const bendNotes = (rows, w) => [['rc.sheet.bbs.z', (r) => r.shape === 'Z'], ['rc.sheet.bbs.arc', (r) => r.shape === 'arc'], ['rc.sheet.bbs.arc.site', (r) => !!r.site]].filter(([, is]) => rows.some(is)).map(([k]) => w(k));

/** Bar-bending sheets: as many as the rows need. o.bySize false: one total for all, no line for each size (a list of what changed). */
export function bendingSheets(rows, o) {
  const k = o.paper.k || 1;
  const pages = bendingPages([...rows, ...(o.fittings || []).map((f) => ({ fit: f }))], o.paper, o.listNotes, o.bySize, o.label, !!o.names);
  return pages.map((page, pi) => {
    const K = sheetKit(o), { S, P, T } = K;
    // a list with a bar that has a fourth dimension has a column for it; every other list looks as it always did
    const four = rows.some((r) => r.shape === 'Z'), wd = four ? 15 : 18, U = four ? 13 : 12, cols = [['mark', 20], ['size', 16], ['shape', 30], ['code', 12], ['a', wd], ['b', wd], ['c', wd], ...(four ? [['d', wd]] : []), ['count', 14], ['cut', 20], ['total', 22], ['vol', 20], ['kg', 20], ['used', 0]];
    const x0 = 20, yTop = S.h - 42, room = S.w - 40 - (four ? 234 : 228), roomy = o.names && room >= 140;   // room: right of the weights. Where element and steel have no room beside them they go on a second line of the row
    if (roomy) { cols[U][1] = room * 0.36; cols.push(['element', room * 0.37], ['steel', 0]); }
    let x = x0;
    const xs = cols.map(([, wd]) => { const v = x; x += wd || 0; return v; });
    const xEnd = S.w - 20;
    T(o.w('rc.sheet.bbs.title'), x0, yTop + 6, 3.2, { bold: true });
    P([[x0, yTop], [xEnd, yTop]], { w: 0.35 });
    cols.forEach(([key], i) => (o.names && !roomy && key === 'used' ? T(o.w('rc.sheet.bbs.second'), xEnd, yTop - 4.5, 2.1, { bold: true, align: 'right' }) : T(o.w('rc.sheet.bbs.' + key), xs[i] + 1, yTop - 4.5, 2.1, { bold: true })));
    P([[x0, yTop - 6.5], [xEnd, yTop - 6.5]], { w: 0.25 });
    let low = yTop - 6.5;
    page.forEach((r) => {
      const words = usedLines(r, o.paper, o.label, four, !!o.names), n = words.length, top = low, tall = 9 * rowSteps(r, words);
      const mid = n < 2 ? top - 6 : top - (n > 3 ? tall : 9) / 2 - 0.9 + (n - 1) * 1.45;   // one line stands level with the other columns
      const used = () => words.forEach((s, i) => T(s, xs[U] + 1, mid - i * 2.9, 2.3));
      low = top - tall;
      if (r.fit) {   // MW.1656: fittings in rows of their own, under the bars
        const y = top - 9;
        T(o.w('rc.sheet.fit'), xs[0] + 1, y + 3, 2.3, { bold: true });
        T(o.barLabel(r.fit.bar), xs[1] + 1, y + 3, 2.3);
        T(fitWords(r.fit, o), xs[2] + 1, y + 3, 2.3);
        T(String(r.fit.count), xs[U - 5] + 1, y + 3, 2.3);
        used();
        P([[x0, low], [xEnd, low]], { w: 0.13 });
        return;
      }
      const y = top - 9;
      const d = o.scheduleDims(r.shape, r.dims);
      const cells = [r.mark, o.barLabel(r.bar), '', o.shapeCode(r.shape) + (r.site ? ' *' : ''), d.A === undefined ? '' : fmt(d.A), d.B === undefined ? '' : fmt(d.B), d.C === undefined ? '' : fmt(d.C), ...(four ? [r.shape === 'Z' && d.D !== undefined ? fmt(d.D) : ''] : []), String(r.count), fmt(r.length), (r.totalLength / 1000).toFixed(2), rowVolume(r, o.bar).toFixed(3), r.totalWeight.toFixed(1), o.label ? o.label(r) : (r.roles || []).join('; ')];
      if (o.names) {
        const used = cells.pop().replace(/∠/g, o.w('bar2.list.turned') + ' '), steel = r.grade || o.w('bar2.list.no-steel'), two = (l, x) => l.forEach((s, i) => T(s, x, y + (l.length > 1 ? 5.1 - i * 3.3 : 3), 2.1));
        cells.forEach((c, i) => { if (i !== 2) T(c, xs[i] + 1, y + (roomy ? 3 : 5.3), 2.3, { bold: i === 0 }); });
        if (roomy) { two(held(used, cols[U][1] - 2, 2.1, 2, o.textWidth), xs[U] + 1); two(namesIn(o, r, cols[U + 1][1] - 2, 2.1, 2), xs[U + 1] + 1); two(held(steel, xEnd - xs[U + 2] - 2, 2.1, 2, o.textWidth), xs[U + 2] + 1); }
        else { const max = xEnd - xs[3] - 1, rest = ' · ' + steel, a = held(used, max * 0.42, 2.1, 1, o.textWidth)[0] + ' · '; T(a + namesIn(o, r, max - o.textWidth(a + rest, 2.1, true), 2.1, 1)[0] + rest, xs[3] + 1, y + 1.5, 2.1); }
      } else { cells.forEach((c, i) => { if (i !== 2 && i !== U) T(c, xs[i] + 1, y + 3, 2.3, { bold: i === 0 }); }); used(); }
      if (r.curve) curveSketch(K, r, o, xs[2] + 1, low + 0.5, 28, tall - 1);
      else if (!sketch(K, r.shape, xs[2] + 2, y + 0.8, 24, 7, o.letters || r.shape === 'Z' ? lettersOf(o, r.shape) : null)) wrapped([o.w('bar2.list.see')], 26, 2, o.textWidth).slice(0, 2).forEach((s, i, l) => T(s, xs[2] + 1, y + (l.length > 1 ? 5 - i * 2.9 : 3), 2));
      P([[x0, low], [xEnd, low]], { w: 0.13 });
    });
    const { sizes, total } = sizeTotals(rows, o.bar), last = pi === pages.length - 1;
    if (o.bySize === false) sizes.length = 0;
    listNotes(K, o, x0 + 1, low - (last ? 5 * (sizes.length + 1) : 0) - 2.5);
    if (last) {
      const said = (s) => ({ n: s.count, m: s.m.toFixed(2), v: s.v.toFixed(3), kg: s.kg.toFixed(1) });
      sizes.forEach((s, i) => T(o.w('rc.sheet.bbs.size-total', { size: o.barLabel(s.bar), ...said(s) }), x0 + 1, low - 5 * (i + 1), 2.3));
      const y = low - 5 * (sizes.length + 1);
      T(o.w(o.bySize === false ? 'rc.sheet.bbs.totals' : 'rc.sheet.bbs.totals-volume', said(total)), x0 + 1, y, 2.6, { bold: true });
      if (!rows.length) T(o.w('rc.sheet.bbs.none'), x0 + 1, y + 9, 2.6);
    }
    K.frameAndTitle(o.w('rc.sheet.bbs.title'), o.sub || o.w('rc.sheet.bbs.sub', { codes: o.codesName || '' }), (o.first || 0) + pi + 1, o.total || pages.length);
    return { w: S.w, h: S.h, paper: S.key, items: K.items, dims: K.dims, title: o.w('rc.sheet.bbs.title'), kind: 'rc-bending', rows: page.filter((r) => !r.fit).map((r) => r.mark) };
  });
}

/** MW.1514: one lapped placed bar (or the first bar of a set) drawn flat in its own plane: every piece, the laps dimensioned, its marks.
 *  item = { name, info (handbars lapInfo), groups, marks: [{ group, mark }], notes: [text] } */
export const placedSheet = (item, o) => clearSheet(drawPlaced, item, o);
function drawPlaced(item, o) {
  const K = sheetKit(o), { S, P, T } = K, k = S.k || 1;
  const r = item.info.bars[0], line = r.line;
  const all = line.pts, V = barViews(all), outline = tessellate(all, line.rc, 6);
  const boxes = V.views.map((view) => extent(outline.map(view)));
  const roomW = S.w - 80, roomH = S.h - 150 * k - 24 * (boxes.length - 1);
  const U = Math.max(...boxes.map((b) => b.U)), H = boxes.reduce((t, b) => t + b.V, 0);
  const scale = o.room?.scale || SCALES.find((n) => U / n <= roomW && H / n <= roomH) || SCALES[SCALES.length - 1], sc = 1 / scale;
  // the views stacked, the first (the bar's plane, or the plane of its first legs) on top
  const base = o.room?.y0 ?? 70 * k + Math.max(0, (roomH - H * sc) / 2);
  about.set(K.items, { view: [40, base, 40 + U * sc, base + H * sc + 24 * (boxes.length - 1)] });
  const places = boxes.map((b, i) => base + boxes.slice(i + 1).reduce((t, q) => t + q.V * sc + 24, 0));
  const onto = (i) => (p) => { const q = V.views[i](p); return [40 + (q[0] - boxes[i].u0) * sc, places[i] + (q[1] - boxes[i].v0) * sc]; };
  const title = item.name + ' — ' + o.w('rc.sheet.title');
  const db = o.bar(item.groups[0].bar).db, draw = r.plan.draw;
  const labels = [], markOf = new Map((item.marks || []).map((m) => [m.group, m.mark]));
  V.views.forEach((_, i) => {
    const at = onto(i);
    T(o.w(V.space ? (i ? 'rc.sheet.view.square' : 'rc.sheet.view.first') : 'rc.sheet.view.elevation', { scale: '1:' + scale }), 40, places[i] + boxes[i].V * sc + 14, 3, { bold: true, as: { is: 'head' } });
    r.pieces.forEach((pc, j) => {
      // side by side: the second bar of each lap is drawn beside the first, at least 0.8 mm apart on paper
      const q = draw === 'side' && j % 2 && !pc.cranked ? besidePiece(pc, line, Math.max(db, 0.8 * scale), 'plane', r.laps[j - 1]?.at, (o.lapArc ?? 20) * db) : pc;
      const h = attachHooks(q.pts, q.rc ?? line.rc, r.def, pc.hooks);   // MW.1656
      P(tessellate(h.pts, h.rc, 3).map(at), { w: 0.35 });
    });
    if (draw !== 'side') for (const lap of r.laps) {
      const a = pointAt(line, lap.at - lap.len / 2), b = pointAt(line, lap.at + lap.len / 2);
      for (const m of lapMarks(draw, a.p, b.p, acrossAt(line, lap.at - lap.len / 2), Math.max(1.5 * db, 1.6 * scale))) P([at(m.pts[0]), at(m.pts[1])], { w: 0.3 });
    }
  });
  if (V.space) T(o.w('rc.sheet.space'), 40, S.h - 36, 3, { bold: true });
  const at = onto(0);
  const place = placer();
  r.laps.forEach((l) => {
    const [x, y] = at(pointAt(line, l.at).p), s = o.w('rc.sheet.lap', { len: fmt(l.len), bar: o.barLabel(item.groups[0].bar) }) + ' @ ' + fmt(l.at);
    T(s, x, place(x, y + 4, o.textWidth(s, 2.2)), 2.2, { align: 'center', as: { is: 'mark' } });
  });
  r.pieces.forEach((pc) => {
    const g = item.groups.find((q) => Math.abs(q.length - pc.length) < 0.5 && q.shape === pc.shape && q.pieceAt === r.pieces.indexOf(pc));
    const mark = (g && markOf.get(g)) || '';
    const [x, y] = at(pointAt(line, (pc.s0 + pc.s1) / 2).p), s = (mark ? mark + '  ' : '') + fmt(pc.length);
    T(s, x, place(x, y - 4, o.textWidth(s, 2.4)), 2.4, { align: 'center', bold: true, as: { is: 'mark' } });
    if (mark) labels.push(mark);
  });
  // MW.1645: the radius at each curved corner, when the bar has its own
  if (Array.isArray(line.rc)) for (const b of line.bends) {
    const [x, y] = at(pointAt(line, (b.s0 + b.s1) / 2).p), s = 'R ' + fmt(b.r);
    T(s, x, place(x, y + 9, o.textWidth(s, 2.2)), 2.2, { align: 'center', as: { is: 'mark' } });
    K.dims.push({ dir: 'r', value: Math.round(b.r), label: s });
  }
  // MW.1656: the hooks and cranks in words, and the fittings' bodies
  const said = endWords({ ends: item.groups.flatMap((g) => g.ends || []).length ? [0, 1].map((i) => item.groups.map((g) => g.ends?.[i]).find((e) => e && e.kind !== 'plain') || { kind: 'plain' }) : [], cranks: item.groups.flatMap((g) => g.cranks || []) }, o);
  if (said) T(said, 40, 66, 2.6);
  for (const g of item.groups) for (const f of g.fits || []) {
    const [x, y] = at(f.p), [x2, y2] = at([f.p[0] + f.d[0], f.p[1] + f.d[1], (f.p[2] || 0) + (f.d[2] || 0)]), l = Math.hypot(x2 - x, y2 - y) || 1;
    const u = [(x2 - x) / l, (y2 - y) / l], lg = (f.kind === 'headed' ? f.thick || db : f.length || 2 * db) * sc, half = (f.kind === 'headed' ? f.side || 3 * db : f.kind === 'coupler' ? f.dia || 1.6 * db : db) * sc / 2;
    const c = (s, t) => [x + u[0] * s - u[1] * t, y + u[1] * s + u[0] * t];
    const s0 = f.kind === 'threaded' ? -lg : f.kind === 'coupler' ? -lg / 2 : 0;
    P([c(s0, -half), c(s0 + lg, -half), c(s0 + lg, half), c(s0, half), c(s0, -half)], { w: 0.25 });
    T(fitWords(f, o), x, y - half - 3, 2.2, { align: 'center', as: { is: 'mark' } });
  }
  (item.notes || []).forEach((n, i) => T(n, 40, 60 - i * 4, 2.6, { as: { is: 'note' } }));
  K.frameAndTitle(title, '', item.n, item.total);
  return { w: S.w, h: S.h, paper: S.key, items: K.items, dims: K.dims, title, kind: 'rc-element', scale, labels };
}
