/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-frame-sheet.js — the setting-out sheet of portal frames: across, the frame with the heights of its eaves and ridges, its girts and its purlins; from above,
 * the frames by their grid lines, the purlins, sag rods, crossed bays, doors (filled) and windows; and in words what each distance is measured from. No DOM.
 *   frameSheet(kit, S, r, g, { state }) → the scale(s) it drew at      r: what buildGen gave, its stats.layout from gen-portal-roof.js
 */
import { t } from './i18n.js';
import { lenText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { gridNames } from './gen-grid.js';
import { gridsOf } from './grids.js';
import { placeName, gridFor } from './site-places.js';
import { gridLocal } from './grids.js';
import { getProfile } from './profiles.js';
import { portalState } from './portal-check.js';
import { purlinsState } from './purlins-check.js';
import { buildOpts } from './gen-opts.js';
import { table, wrap, steps, warnings } from './gen-sheet-more.js';

const LINE = { w: 0.35 }, THIN = { w: 0.18 }, AXIS = { w: 0.13, dash: [4, 1, 0.6, 1] };
const holeLook = (d) => ({ w: 0.35, closed: true, ...(d.sill === undefined ? { fill: true } : {}) });   // a door is filled, a window is not
/** Where the rows of bridging are, by their kind: once where they are the same everywhere, else slope by slope (or span by span), else bay by bay, with the slope where a bay has more than one way. */
export function bridgeWords(lay, bay) {
  const list = (lay.bridged || []).filter((q) => q.rows.length), of = (q) => [['level', 'level', false], ['level-bolt', 'level', true], ['cross', 'cross', true], ['cross-weld', 'cross', false], ['up', 'up']].flatMap(([k, kind, bolted]) => { const l = q.rows.filter((r) => r.kind === kind && (bolted === undefined || !!r.bolted === bolted)); return l.length ? [t('sheet.gen.portal.bridging.' + k, { list: l.map((r) => lenText(r.s)).join('; ') })] : []; }), same = (l) => new Set(l.map((q) => q.w.join('|'))).size === 1, by = (l, k) => [...new Set(l.map((q) => q[k]))].map((v) => l.filter((q) => q[k] === v)), slope = (q) => t('sheet.gen.portal.bridging.' + (q.b === undefined ? 'span' : 'slope'), { n: q.q + 1 });
  if (!list.length) return []; const all = list.map((q) => ({ b: q.b, q: q.q, w: of(q) })), say = (at, q) => at + ' ' + q.w.join('. '), slopes = by(all, 'q');
  const lines = same(all) ? all[0].w : slopes.every(same) ? slopes.map(([q]) => say(slope(q), q)) : by(all, 'b').flatMap((l) => { const at = t('sheet.gen.portal.bridging.bay', { at: bay(l[0].b) }); return same(l) ? [say(at, l[0])] : l.map((q) => say(at + ' ' + slope(q), q)); });
  return [t('sheet.gen.portal.bridging.from'), ...lines];
}
export function frameSheet({ SHEET, ratio, pickScale }, S, r, g, { state }) {
  const rec = g.rec, l = r.lines, lay = r.stats.layout, frames = r.stats.work.frame, X0 = l.x[0], X1 = l.x[l.x.length - 1], W = SHEET.w, H = SHEET.h, len = l.y[l.y.length - 1], names = gridNames(state, rec, l), up = (z) => (z > 0 ? '+' : '') + lenText(Math.round(z * 10) / 10);
  const named = !!names?.frames.every(Boolean), frameName = (i) => (named ? names.frames[i] : String(i + 1) + (names?.frames[i] ? ' (' + names.frames[i] + ')' : ''));
  const G = gridFor(state, rec.origin, rec.origin), at0 = G && gridsOf(state).length ? placeName([...gridLocal(G, rec.origin), 0], [...gridLocal(G, rec.origin), 0], { x: G.x, y: G.y }) : '';
  S.T(t(rec.kind === 'purlins' ? 'sheet.gen.portal.sub.rows' : 'sheet.gen.portal.sub', { n: l.y.length, len: lenText(len), at: at0, z: up(rec.origin[2]) }), 22, H - 24, 2.6);
  // ---- across ----
  const top = Math.max(...frames.flat().map((p) => p[1])), outer = [Math.min(X0, ...r.stats.work.cols), Math.max(X1, ...r.stats.work.cols)], half = (H - 60) / 2, wide = W * 0.62, n = sheetScale('views', Math.max(pickScale(outer[1] - outer[0], wide - 62), pickScale(top, half - 30))), ox = 46, oy = H - 44 - top / n, X = (v) => ox + (v - outer[0]) / n, Z = (v) => oy + v / n;
  S.T(t('sheet.gen.portal.across', { s: ratio(n) }), 22, H - 34, 2.8, { bold: true });
  S.toView('across', n);
  for (const s of frames) S.P(s.map((p) => [X(p[0]), Z(p[1])]), LINE);
  for (const s of r.stats.work.truss || []) S.P(s.map((p) => [X(p[0]), Z(p[1])]), THIN);
  r.stats.work.cols.forEach((x, i, a) => { const z = Math.max(...frames.flat().filter((p) => Math.abs(p[0] - x) < 1).map((p) => p[1]), 0); S.P([[X(x), Z(0)], [X(x), Z(z)]], LINE); if (i === 0 || i === a.length - 1) return; });
  l.x.forEach((x) => S.P([[X(x), Z(0) - 4], [X(x), Z(0) + 6]], AXIS));
  for (const q of lay.rows) S.C([X(q.x), Z(q.z)], 0.8, { w: 0.25 });
  const said = new Set(); for (const p of frames.flat()) { const k = Math.round(p[0]) + '|' + Math.round(p[1]); if (said.has(k)) continue; said.add(k); const left = p[0] < outer[0] + 1; S.T(up(p[1]), X(p[0]) + (left ? 3 : 0), Z(p[1]) + 3.4, 2.2, { align: left ? 'left' : p[0] > outer[1] - 1 ? 'right' : 'center' }); }
  for (const [w, x, s] of [['L', outer[0], -1], ['R', outer[1], 1]]) for (const z of lay.girts[w]) S.P([[X(x), Z(z)], [X(x) + s * 2, Z(z)]], LINE);
  const wall = lay.girts.L.length ? 'L' : 'R', eave = (w) => frames.flat().filter((p) => Math.abs(p[0] - (w === 'L' ? outer[0] : outer[1])) < 1).map((p) => p[1])[0] ?? top;
  S.chainV([0, ...lay.girts[wall], eave(wall)], Z, X(wall === 'L' ? outer[0] : outer[1]) + (wall === 'L' ? -10 : 10), X(wall === 'L' ? outer[0] : outer[1]), wall === 'L' ? -7 : 7, 'across');
  S.chainH(l.x, X, Z(0) - 10, Z(0), -7, 'across');
  S.toView(null);
  // ---- from above: the building runs to the right, its left wall is at the top ----
  const m = sheetScale('details', Math.max(pickScale(len, wide - 50), pickScale(outer[1] - outer[0], half - 34))), px = 40, py = 30 + 14 + (outer[1] - outer[0]) / m, U = (y) => px + y / m, V = (x) => py - (x - outer[0]) / m;
  S.T(t('sheet.gen.portal.above', { s: ratio(m) }), 22, V(outer[0]) + 12, 2.8, { bold: true });
  S.toView('above', m);
  l.y.forEach((y, i) => { S.P([[U(y), V(outer[0])], [U(y), V(outer[1])]], LINE); S.P([[U(y), V(outer[0])], [U(y), V(outer[0]) + 3]], AXIS); S.T(frameName(i), U(y), V(outer[0]) + 4, 2.4, { align: 'center', bold: true }); });
  for (const [k, x] of [[0, outer[0]], [1, outer[1]]]) { S.P([[U(0), V(x)], [U(len), V(x)]], AXIS); S.T('LR'[k] + (names?.sides[k] ? ' (' + names.sides[k] + ')' : ''), U(len) + 2, V(x) - 0.8, 2.2); }
  for (const q of lay.rows) S.P([[U(0), V(q.x)], [U(len), V(q.x)]], THIN);
  for (const y of lay.joists || []) S.P([[U(y), V(outer[0])], [U(y), V(outer[1])]], THIN); if (lay.joists) for (const x of l.x) S.P([[U(0), V(x)], [U(len), V(x)]], LINE);
  for (const q of lay.sag) if (!q.wall) S.P([[U(q.y), V(q.x0)], [U(q.y1 ?? q.y), V(q.x1)]], THIN);
  for (const b of lay.braced) for (const s of frames) { const c = Math.max(1, b.n); for (let i = 0; i < c; i++) { if (b.only && !b.only.includes(s[0][1] <= s[1][1] + 1e-6 ? i : c - 1 - i)) continue; const xa = s[0][0] + (s[1][0] - s[0][0]) * i / c, xb = s[0][0] + (s[1][0] - s[0][0]) * (i + 1) / c; S.P([[U(l.y[b.bay]), V(xa)], [U(l.y[b.bay + 1]), V(xb)]], { w: 0.25, dash: [2, 1] }); S.P([[U(l.y[b.bay]), V(xb)], [U(l.y[b.bay + 1]), V(xa)]], { w: 0.25, dash: [2, 1] }); } }
  for (const d of lay.doors) { const x = d.wall === 'L' ? outer[0] : outer[1], k = d.wall === 'L' ? 1.2 : -1.2; S.P([[U(d.a), V(x)], [U(d.b), V(x)], [U(d.b), V(x) + k], [U(d.a), V(x) + k]], holeLook(d)); }
  const E = r.stats.ends; if (E) for (const [w, y, s] of [['F', 0, -1], ['B', len, 1]]) if (rec.ends === 'both' || (rec.ends === 'front') === (w === 'F')) {
    for (const x of E.xs) S.P([[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]].map(([a, b]) => [U(y) + a, V(x) + b]), { w: 0.25, closed: true, fill: true });
    for (const d of E.doors) if (d.wall === w) S.P([[U(y), V(d.a)], [U(y), V(d.b)], [U(y) + s * 1.2, V(d.b)], [U(y) + s * 1.2, V(d.a)]], holeLook(d));
    S.T(w + ': ' + t('gen.wall.' + w), U(y) + s * 2.4, (V(outer[0]) + V(outer[1])) / 2 - 0.8, 2.2, { align: s < 0 ? 'right' : 'left' });
  }
  S.chainH(l.y, U, V(outer[1]) - 8, V(outer[1]), -7, 'above');
  S.toView(null);
  // ---- in words ----
  const nx = W * 0.68, most = Math.floor((W - 16 - nx) / 1.35), from = S.items.length; let y = H - 24;
  const part = (head, list) => { if (!list.length) return; S.T(head, nx, y, 2.6, { bold: true }); y -= 4.4; for (const q of list) { for (const v of wrap(q, most)) { S.T(v, nx, y, 2.1); y -= 3.5; } } y -= 2.4; };
  const slopes = [...new Set(lay.rows.map((q) => q.q))], purl = slopes.map((q) => lay.rows.filter((v) => v.q === q)), say = [t(rec.kind === 'purlins' ? 'sheet.gen.portal.heights.rows' : rec.build === 'joist' ? 'sheet.gen.portal.heights.joist' : 'sheet.gen.portal.heights')], own = rec.kind === 'purlins', st = own ? purlinsState(rec, buildOpts(state, rec)) : portalState(rec, (n) => getProfile(n, state.profiles)), kind = st?.status || 'model', strength = t('sheet.gen.portal.strength.' + (own && (kind === 'ok' || kind === 'model') ? kind + '.rows' : kind));
  const joists = rec.build === 'joist'; if (lay.joists) part(t('sheet.gen.portal.joists'), [t('sheet.gen.portal.joists.along'), steps(lay.joists)]);
  part(t(joists ? 'sheet.gen.portal.joists' : 'sheet.gen.portal.purlins'), slopes.length ? [t(joists ? 'sheet.gen.portal.joists.from' : 'sheet.gen.portal.purlins.from'), ...(purl.every((a) => steps(a.map((v) => v.s)) === steps(purl[0].map((v) => v.s))) ? [t('sheet.gen.portal.slope.each', { list: steps(purl[0].map((v) => v.s)) })] : purl.map((a, i) => t('sheet.gen.portal.slope', { n: i + 1, list: steps(a.map((v) => v.s)) })))] : []);
  part(t('sheet.gen.portal.bridging'), bridgeWords(lay, (b) => frameName(b) + '\u2013' + frameName(b + 1)));
  part(t('sheet.gen.portal.girts'), ['L', 'R'].filter((w) => lay.girts[w].length).map((w) => t('sheet.gen.portal.wall', { wall: w, list: steps(lay.girts[w]) })));
  if (E) part(t('sheet.gen.portal.ends'), [t('sheet.gen.portal.ends.posts', { list: E.xs.map((x) => lenText(x - l.x[0])).join('; ') }), ...(E.heights?.length ? [t('sheet.gen.portal.ends.girts', { list: steps(E.heights) })] : []), t('sheet.gen.portal.ends.note')]);
  if (lay.sag.length) part(t('sheet.gen.portal.sag'), [...(lay.sag.some((q) => !q.wall && !q.diag) ? [t('sheet.gen.portal.sag.roof', { n: rec.sag + 1 })] : []), ...(lay.sag.some((q) => q.wall) ? [t('sheet.gen.portal.sag.walls', { n: rec.sagW + 1 })] : []), ...(lay.sag.some((q) => q.diag) ? [t('sheet.gen.portal.sag.diag', { n: lay.sag.filter((q) => q.diag).length })] : []), t('sheet.gen.portal.sag.side')]);
  const doors = [...lay.doors, ...(E?.doors || [])]; if (doors.length) { const win = doors.some((d) => d.sill !== undefined), size = (d) => [lenText(d.b - d.a) + ' x ' + lenText(Math.round((d.h - (d.sill || 0)) * 1000) / 1000), ...(win ? [d.sill === undefined ? '–' : lenText(d.sill)] : [])]; S.T(t('sheet.gen.portal.' + (win ? 'openings' : 'doors')), nx, y, 2.6, { bold: true }); y = table(S, nx, y - 4.6, [t('sheet.gen.portal.door.wall'), t('sheet.gen.portal.door.from'), t('sheet.gen.portal.door.at'), t('sheet.gen.portal.door.size'), ...(win ? [t('sheet.gen.portal.door.sill')] : [])], doors.map((d) => 'FB'.includes(d.wall) ? [d.wall, d.wall + (d.bay + 1), lenText(Math.round((d.a - E.line[d.bay]) * 10) / 10), ...size(d)] : [d.wall, named ? frameName(d.bay) + '–' + frameName(d.bay + 1) : (d.bay + 1) + '–' + (d.bay + 2), lenText(d.a - l.y[d.bay]), ...size(d)]), win ? [0, 26, 47, 82, 96] : [0, 34, 58, 96]) - 2; }
  part(t('sheet.notes'), [strength, ...say, ...(named ? [] : [t('sheet.gen.portal.unnamed')]), ...warnings(r)]);
  S.says('notes', [lay, rec.origin], from);
  return ratio(n) + (m !== n ? ' / ' + ratio(m) : '');
}
