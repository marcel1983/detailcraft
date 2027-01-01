/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/trim-sheet.js — the trims on the drawing of a surface of sheets (cover-sheet.js): which of its edges have one, each marked where it is, the section of each mark with its legs and angles, and the trim in the details of the surface. No DOM.
 *
 *   trimsOn(made, built, of) → [{ q, mark, edge, mine, by, segs: [[[u, s], [u, s]]], cut(k, v) → [[u, s, h]] }]      the trims on the edges of this surface, those that another surface holds too; [] without any, and then the drawing is what it was
 *     q      one of made.trims (trim-build.js)        edge   what it is called on this surface        mine   it is counted on this one        by   the surface that holds it
 *     segs   the sides of the sheets it lies on, for it bends where two planes meet and the sheets may end short of that        cut    its section in the axes of this surface, where u (k 0) or s (k 1) is v: h is out of the surface
 *   edgeMarks(kit, S, list, { X, Y, E, shut, inner, boxes }) → those without a mark      the mark of each edge beside it, on the sheets, where nothing is written yet, and that of an opening in it when the sheets have no room; what it takes goes to `boxes`, for the lines that are drawn later
 *     shut   the openings, [x0, x1, y0, y1] on paper        inner   of each of them { lines: [[a, b]], texts: [box] }, what will be drawn in it        heavyEdges(S, list, X, Y)   the heavy line on each edge
 *   sectionAt2(q, room, scaleOf) → { k, lines, labels: [{ s, x, y, c }], lost }      the section in a room [w, h] of paper around 0, 0. lost: a size had no room, so all of them are said in words
 *   trimBox(kit, Q, d, x, y, w, h, no)       one mark in a room w × h: d = { mark, list }        no(w) → the number of the drawing of another surface
 *
 * A size is written once and clear of every line, or in words below. The painted side is a broken line beside the sheet.
 */
import { t } from '../i18n.js';
import { textWidth } from '../pdf.js';
import { dot, sub, cross } from '../geom.js';
import { lenText, tenthText } from '../dim-style.js';
import { sheetScale } from '../sheet-context.js';
import { edgeOf, within } from './body.js';
import { pointsOf } from './legs.js';
import { EDGE_KEYS } from './trims.js';
import { sectionAt, OFF, WING } from './trim-body.js';
import { tiltOf, angleSays } from './trim-draw.js';
import { pieceId } from './marks.js';
import { edgeName, trimName } from './cover-words.js';

const HEAVY = { w: 0.9 }, THIN = { w: 0.13 }, RAD = Math.PI / 180, IN = ['head', 'jamb', 'sill'], FAR = 700, TXT = 2.1;   // FAR: REACH of edges.js, and the overhang

/** The sides of the sheets along a line, as far as it goes: the nearest of them. */
function sidesAt(E, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) return []; const v = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], out = [];
  E.forEach((p, i) => {
    const q = E[(i + 1) % E.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1) return; const w = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], c = w[0] * v[0] + w[1] * v[1]; if (Math.abs(w[0] * v[1] - w[1] * v[0]) > 0.03) return;
    const far = Math.abs((p[0] - a[0]) * v[1] - (p[1] - a[1]) * v[0]), at = (z) => (z[0] - a[0]) * v[0] + (z[1] - a[1]) * v[1], lo = Math.max(0, Math.min(at(p), at(q))), hi = Math.min(L, Math.max(at(p), at(q))), on = (x) => { const d = (x - at(p)) / c; return [p[0] + w[0] * d, p[1] + w[1] * d]; }; if (far <= FAR && hi - lo >= 50) out.push({ far, seg: [on(lo), on(hi)] });
  });
  const near = Math.min(...out.map((q) => q.far)); return out.filter((q) => q.far <= near + 50).map((q) => q.seg);
}

export function trimsOn(made, built, of) {
  const out = [], { plane } = made, n3 = cross(plane.u, plane.s), E = edgeOf(made), flat = (p) => { const r = sub(p, plane.o); return [dot(r, plane.u), dot(r, plane.s), dot(r, n3)]; };
  for (const m of built.covers?.values() || []) for (const q of m.trims || []) {
    const key = q.seats.find((k) => k.startsWith(made.id + '/')), mark = key && of.get(pieceId(m, { key: q.key + '.1' })); if (!mark) continue; const edge = key.slice(made.id.length + 1), a = flat(q.a), b = flat(q.b), segs = IN.includes(edge) ? [[a.slice(0, 2), b.slice(0, 2)]] : sidesAt(E, a, b); if (!segs.length) continue;
    const way = flat(q.out.map((v, i) => v + plane.o[i])), up = flat(q.normal.map((v, i) => v + plane.o[i])), S = sectionAt(q, m.shape?.depth || 0, built.covers.get(q.mate?.id)?.shape?.depth ?? null);
    out.push({ q, mark, edge, mine: m === made, by: m.w, segs, sheet: IN.includes(edge) ? [-way[0], -way[1]] : null, cut: (k, v) => { const d = b[k] - a[k], f = Math.abs(d) < 1 ? 0.5 : Math.max(0, Math.min(1, (v - a[k]) / d)); return S.map(([x, y]) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * f + way[i] * x + up[i] * (y - OFF))); } });
  }
  return out;
}

export function edgeMarks(kit, S, list, { X, Y, E, shut, inner = [], boxes }) {
  const marked = new Set(), nameOf = (q) => q.mark + '/' + q.edge;
  const P = E.map(([u, s]) => [X(u), Y(s)]), drawn = S.items.filter((i) => i.k === 'path' && i.pts.length < 5 && (i.vw === 'cover' || i.rl === 'grid')).flatMap((i) => i.pts.slice(1).map((p, k) => [i.pts[k], p]));   // the grid, and the arrows of equal sheets
  for (const q of list) for (const seg of q.segs) {
    const [a, b] = seg.map(([u, s]) => [X(u), Y(s)]), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue; const v = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let n = [-v[1], v[0]]; if (q.sheet ? n[0] * q.sheet[0] + n[1] * q.sheet[1] < 0 : !within(P, m[0] + n[0] * 0.3, m[1] + n[1] * 0.3)) n = n.map((c) => -c);
    let rot = Math.atan2(v[1], v[0]); while (rot > Math.PI / 2 + 1e-6) rot -= Math.PI; while (rot <= -Math.PI / 2 + 1e-6) rot += Math.PI; const up = [-Math.sin(rot), Math.cos(rot)], h = 2, spotsOn = (n) => { const spots = []; for (const d of [1.1, 3.8, 6.5, 10, 14, 19]) for (const f of [0.5, 0.42, 0.58, 0.34, 0.66, 0.25, 0.75, 0.16, 0.84]) { const e = [a[0] + v[0] * L * f, a[1] + v[1] * L * f], c = [e[0] + n[0] * (d + h / 2), e[1] + n[1] * (d + h / 2)], p = [c[0] - up[0] * h * 0.36, c[1] - up[1] * h * 0.36]; spots.push({ d, e, c, p, box: kit.textBox(q.mark, p[0], p[1], h, { align: 'center', rot, bold: true }) }); } return spots; };
    const inside = (z) => [[z.x0, z.y0], [z.x1, z.y0], [z.x1, z.y1], [z.x0, z.y1]].every((c) => within(P, c[0], c[1])), over = (z, r) => z.x0 < r[1] && z.x1 > r[0] && z.y0 < r[3] && z.y1 > r[2], clear = (z) => S.open(z) && !shut.some((r) => over(z, r)) && inside(z), off = (z) => !drawn.some(([c, d]) => hits(c, d, z));
    const within1 = (z, r) => z.x0 > r[0] + 0.3 && z.x1 < r[1] - 0.3 && z.y0 > r[2] + 0.3 && z.y1 < r[3] - 0.3, room = (z) => S.open(z) && shut.some((r, i) => within1(z, r) && inner[i] && !inner[i].lines.some(([c, d]) => hits(c, d, z)) && !inner[i].texts.some((b) => over(z, b)));   // in the opening: between its diagonals, and clear of its name and size
    const free = spotsOn(n).filter((z) => clear(z.box)); let at = free.find((z) => off(z.box)) || free[0]; if (!at && q.sheet) { n = n.map((c) => -c); const l = spotsOn(n).filter((z) => room(z.box)); at = l.find((z) => off(z.box)) || l[0]; } if (!at) continue; marked.add(nameOf(q));
    S.label(q.mark, at.p[0], at.p[1], h, { align: 'center', rot, bold: true }); boxes.push([at.box.x0, at.box.x1, at.box.y0, at.box.y1]); if (at.d > 2) { const z = [at.e[0] + n[0] * (at.d - 0.4), at.e[1] + n[1] * (at.d - 0.4)]; S.P([at.e, z], THIN); }
  }
  return list.filter((q) => !marked.has(nameOf(q)));
}
export const heavyEdges = (S, list, X, Y) => { for (const q of list) for (const seg of q.segs) S.P(seg.map(([u, s]) => [X(u), Y(s)]), HEAVY); };

/** Does a stretch a–b touch a box. */
function hits(a, b, z) {
  let lo = 0, hi = 1; for (const [p, d, x0, x1] of [[a[0], b[0] - a[0], z.x0, z.x1], [a[1], b[1] - a[1], z.y0, z.y1]]) { if (Math.abs(d) < 1e-9) { if (p < x0 || p > x1) return false; continue; } const u = (x0 - p) / d, v = (x1 - p) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } return lo <= hi;
}

export function sectionAt2(q, [w, h], scaleOf) {
  const legs = q.legs || [[WING, 0], [WING, -q.turn]], tilt = tiltOf(q), P0 = pointsOf(legs.map(([l, a]) => [l, a + tilt])), size = [0, 1].map((i) => Math.max(...P0.map((p) => p[i])) - Math.min(...P0.map((p) => p[i]))), low = [0, 1].map((i) => Math.min(...P0.map((p) => p[i]))), k = scaleOf(size[0], size[1]), P = P0.map((p) => p.map((v, i) => (v - low[i] - size[i] / 2) / k));
  const way = legs.map(([, a]) => [Math.cos((a + tilt) * RAD), Math.sin((a + tilt) * RAD)]), up = way.map(([x, y]) => [-y, x]), side = q.back ? -1 : 1, lines = [{ pts: P, w: 0.5 }];
  way.forEach((v, i) => { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = Math.min(1, l / 4), o = up[i].map((c) => c * 1.1 * side); lines.push({ pts: [[a[0] + v[0] * e + o[0], a[1] + v[1] * e + o[1]], [b[0] - v[0] * e + o[0], b[1] - v[1] * e + o[1]]], w: 0.18, dash: [1.5, 1] }); });
  const fold = (p, d, n, mm) => { const l = Math.max(1.6, mm / k); lines.push({ pts: [p, [p[0] - n[0] * 0.7, p[1] - n[1] * 0.7], [p[0] - n[0] * 0.7 + d[0] * l, p[1] - n[1] * 0.7 + d[1] * l]], w: 0.35 }); }, last = way.length - 1;
  if (q.hem?.[0] > 0) fold(P[0], way[0], up[0].map((c) => c * side), q.hem[0]); if (q.hem?.[1] > 0) fold(P[last + 1], way[last].map((c) => -c), up[last].map((c) => c * side), q.hem[1]);
  const put = [], labels = [], drawn = lines.flatMap((l) => l.pts.slice(1).map((b, i) => [l.pts[i], b])), boxAt = (c, s) => { const tw = textWidth(s, TXT) / 2; return { x0: c[0] - tw - 0.4, x1: c[0] + tw + 0.4, y0: c[1] - TXT / 2 - 0.5, y1: c[1] + TXT / 2 + 0.5 }; };
  const open = (z) => z.x0 > -w / 2 && z.x1 < w / 2 && z.y0 > -h / 2 && z.y1 < h / 2 && !put.some((b) => z.x0 < b.x1 && z.x1 > b.x0 && z.y0 < b.y1 && z.y1 > b.y0) && !drawn.some(([a, b]) => hits(a, b, z));
  /** The first clear place around a point, the nearest first; from farther away with a line to it. */
  const label = (s, at, dirs) => {
    const tw = textWidth(s, TXT) / 2; for (const d of [1, 2.2, 3.6, 5.2, 7, 9, 11.5]) for (const n of dirs) {
      const e = Math.abs(n[0]) * tw + Math.abs(n[1]) * TXT / 2, c = [at[0] + n[0] * (d + e), at[1] + n[1] * (d + e)], z = boxAt(c, s); if (!open(z)) continue; const lead = d > 2.5 ? [[at[0] + n[0] * 0.3, at[1] + n[1] * 0.3], [at[0] + n[0] * (d - 0.5), at[1] + n[1] * (d - 0.5)]] : null; if (lead && put.some((b) => hits(lead[0], lead[1], b))) continue;
      put.push(z); labels.push({ s, x: c[0], y: c[1] - TXT * 0.36, c }); if (lead) { lines.push({ pts: lead, w: 0.13 }); drawn.push(lead); } return true;
    } return false;
  };
  let lost = false; if (q.legs) { if (legs.length > 12) lost = true; else {
    const mid = [0, 1].map((i) => P.reduce((z, p) => z + p[i], 0) / P.length), turned = (n, a) => [n[0] * Math.cos(a) - n[1] * Math.sin(a), n[0] * Math.sin(a) + n[1] * Math.cos(a)];
    legs.forEach(([l], i) => { const a = P[i], b = P[i + 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = (m[0] - mid[0]) * up[i][0] + (m[1] - mid[1]) * up[i][1] >= -0.01 ? 1 : -1, n = up[i].map((c) => c * s); if (!label(tenthText(l), m, [0, 180, 30, -30, 150, -150, 60, -60].map((g) => turned(n, g * RAD)))) lost = true; });
    for (let i = 1; i < legs.length; i++) { const s = angleSays(legs[i - 1][1], legs[i][1]); if (s === '180°') continue; const v = [way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]], l = Math.hypot(...v), n = l < 1e-6 ? up[i] : v.map((c) => c / l); if (!label(s, P[i], [0, 25, -25, 50, -50, 80, -80, 120, -120, 180].map((g) => turned(n, g * RAD)))) lost = true; }
  } }
  return { k, lines, labels, lost };
}

/** What is said of one mark: where it is on this surface and how much of it, its strip and its sheet. */
function saysOf(list, no, lost) {
  const q = list[0].q, mine = list.filter((z) => z.mine), names = (l) => EDGE_KEYS.filter((k) => l.some((z) => z.edge === k)).map(edgeName).join(', '), sum = (l, f) => l.reduce((v, z) => v + f(z.q), 0), out = [], others = new Map(); for (const z of list) if (!z.mine) { const k = no(z.by); (others.get(k) || others.set(k, []).get(k)).push(z); }
  // alike are those of one mark, but their laps may not be: each lap with its own edges
  const lapOf = (z) => (!q.rib && z.q.n > 1 && z.q.lap > 0 ? z.q.lap : 0), laps = [...new Set(mine.map(lapOf))].filter(Boolean), runSays = (l, lap) => t(q.rib ? 'cdwg.t.run.rib' : 'cdwg.t.run', { edge: names(l), len: lenText(sum(l, (z) => z.len)), n: sum(l, (z) => z.n), stock: q.rib ? '' : lenText(q.stock) }) + (lap ? ' ' + t('cdwg.t.lap', { lap: lenText(lap) }) : '');
  if (mine.length) { if (laps.length < 2) out.push(runSays(mine, laps[0])); else for (const lap of [...laps, 0]) { const l = mine.filter((z) => lapOf(z) === lap); if (l.length) out.push(runSays(l, lap)); } }
  for (const [k, l] of others) out.push(t('cdwg.t.with', { edge: names(l), no: k }));
  const hems = q.hem.filter((v) => v > 0).map(tenthText).join(' + '), sheet = [q.t === null ? t('cdwg.no-t') : t('cdwg.thick', { t: q.t }), q.label ? t('clist.c.label') + ' ' + q.label : '', q.finish, q.colour].filter(Boolean).join(', ');
  if (q.rib) out.push(t('cdwg.t.rib')); else { out.push(t(hems ? 'cdwg.t.flat.hem' : 'cdwg.t.flat', { flat: tenthText(q.flat), hems })); if (lost) out.push(t('cdwg.t.legs', { legs: q.legs.map(([l]) => tenthText(l)).join(' + '), angles: q.legs.slice(1).map(([, a], i) => angleSays(q.legs[i][1], a)).join(', ') || '-' })); }
  return [...out, sheet.charAt(0).toUpperCase() + sheet.slice(1) + '.', t('cdwg.t.painted')];
}

export function trimBox(kit, Q, d, x, y, w, h, no) {
  const q = d.list[0].q, name = trimName(q.trim, [{ id: q.trim, name: q.name }].filter((z) => z.name)), from = Q.items.length, id = 'cover:trim:' + d.mark; let lost = false, lines, R, room;
  for (let i = 0; i < 2; i++) {
    lines = [name + '.', ...saysOf(d.list, no, lost)].flatMap((s) => kit.wrapped(s, w, TXT)); room = Math.max(8, h - 6 - lines.length * 3 - 1); R = sectionAt2(q, [w, room], (a, b) => sheetScale('details', Math.max(kit.pickScale(a, Math.max(6, w - 26)), kit.pickScale(b, Math.max(4, room - 10))))); if (!R.lost || lost) break; lost = true;
  }
  const cx = x + w / 2, cy = y - 5 - room / 2, on = (p) => [cx + p[0], cy + p[1]]; Q.toView(null); Q.T(d.mark + '   ' + kit.ratio(R.k), x, y - 3, 2.5, { bold: true });
  Q.toView(id, R.k); for (const l of R.lines) Q.P(l.pts.map(on), { w: l.w, ...(l.dash ? { dash: l.dash } : {}) }); for (const l of R.labels) Q.T(l.s, cx + l.x, cy + l.y, TXT, { align: 'center' });
  Q.toView(null); let yy = y - h + lines.length * 3 - 2; for (const s of lines) { Q.T(s, x, yy, TXT); yy -= 3; }
  Q.says('cover.trim.' + d.mark, [q.trim, q.name, q.legs, q.hem, q.flat, q.t, q.label, q.finish, q.colour, q.stock, q.lap, d.list.map((z) => [z.edge, z.mine, Math.round(z.q.len), z.q.n, ...(z.q.lap === q.lap ? [] : [z.q.lap])]), ...(q.back && q.name ? ['back'] : [])], from);
}
/** The trims of a surface by their marks, in the order of the marks: one box for each. */
export function byMark(list) { const M = new Map(); for (const z of list) (M.get(z.mark) || M.set(z.mark, []).get(z.mark)).push(z); return [...M].sort((a, b) => new Intl.Collator('en', { numeric: true }).compare(a[0], b[0])).map(([mark, l]) => ({ key: 'trim', mark, list: [...l].sort((a, b) => b.mine - a.mine) })); }
export const trimLine = (z) => t('cdwg.t.in', { mark: z.mark, name: trimName(z.q.trim, z.q.name ? [{ id: z.q.trim, name: z.q.name }] : []) });
