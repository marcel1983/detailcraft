/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet-bottom.js — the sheet of a tank's bottom, TK-n.3: from above, with its rows level on the sheet, every plate with its mark and what lies over what; each kind of joint cut through, enlarged, with the
 * symbol of its weld; and in words how it is laid. No DOM.
 *   tankSheets(kit, ctx, g, i) → [the sheet], or [] for a tank without a bottom      kit, ctx: as gen-sheet.js genSheet
 *   tankSheetId(g) → 'gen:z1:bottom'      tankSheetNo(g) → 'TK-1.3'      visible(pts, closed, over) → { seen, hidden }: the runs of a line that no outline of `over` covers, and the rest
 * It shows what the form says; a plate changed by hand is on its own sheet as it is. The symbols are those of the welds in the model.
 */
import { t } from './i18n.js';
import { frame, toWorld } from './geom.js';
import { tessellate, arcStep, inPolygon } from './plate.js';
import { lenText, sizeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { buildGen } from './gen-kinds.js';
import { buildOpts } from './gen-truss-ends.js';
import { drawWeld, weldFrom } from './weld-symbol.js';
import { table, wrap } from './gen-sheet-more.js';

const LINE = { w: 0.35 }, THIN = { w: 0.18 }, HID = { w: 0.18, dash: [1.6, 0.9] }, AXIS = { w: 0.13, dash: [4, 1, 0.6, 1] }, D2R = Math.PI / 180, r1 = (v) => Math.round(v * 10) / 10;
export const tankSheetId = (g) => (g?.kind === 'tank' && g.rec.bottom ? `gen:${g.id}:bottom` : '');
export const tankSheetNo = (g) => 'TK-' + g.id.slice(1) + '.3';

const boxOf = (l) => { let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of l) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return b; };
/** The middle of the area inside a line of points. */
const middle = (l) => { let A = 0, X = 0, Y = 0; l.forEach(([x, y], i) => { const [u, v] = l[(i + 1) % l.length], c = x * v - u * y; A += c; X += (x + u) * c; Y += (y + v) * c; }); return [X / (3 * A), Y / (3 * A)]; };
export function visible(pts, closed, over) {
  const out = { seen: [], hidden: [] }, own = boxOf(pts), near = over.filter((q) => q.box[0] < own[2] && q.box[2] > own[0] && q.box[1] < own[3] && q.box[3] > own[1]); if (!near.length) return { seen: [closed ? [...pts, pts[0]] : pts], hidden: [] };
  let run = null; const put = (a, b, under) => { if (run && run.under === under) run.pts.push(b); else { run = { under, pts: [a, b] }; out[under ? 'hidden' : 'seen'].push(run.pts); } };
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], d = [b[0] - a[0], b[1] - a[1]], cuts = [0, 1];
    for (const q of near) q.pts.forEach((p, k) => { const r = q.pts[(k + 1) % q.pts.length], e = [r[0] - p[0], r[1] - p[1]], D = d[0] * e[1] - d[1] * e[0]; if (Math.abs(D) < 1e-9) return; const u = ((p[0] - a[0]) * e[1] - (p[1] - a[1]) * e[0]) / D, v = ((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]) / D; if (u > 1e-6 && u < 1 - 1e-6 && v > -1e-6 && v < 1 + 1e-6) cuts.push(u); });
    cuts.sort((x, y) => x - y); const at = (u) => [a[0] + d[0] * u, a[1] + d[1] * u];
    for (let k = 0; k + 1 < cuts.length; k++) if (cuts[k + 1] - cuts[k] > 1e-7) { const m = at((cuts[k] + cuts[k + 1]) / 2); put(at(cuts[k]), at(cuts[k + 1]), near.some((q) => inPolygon(m, q.pts))); }
  }
  return out;
}

export function tankSheets(kit, ctx, g, i) {
  if (!tankSheetId(g)) return []; const { state, built, marks } = ctx, r = buildGen(g.rec, buildOpts(state, g.rec)); if (r.problems.some((p) => p.hard) || !r.stats.bottom) return [];
  const { SHEET, ratio, pickScale } = kit, S = kit.sheetBuilder(); kit.frameOfSheet(S); const rec = g.rec, B = rec.bottom, st = r.stats, b = st.bottom, ring = st.ring, W = SHEET.w, H = SHEET.h, lapped = B.kind === 'lap', disc = B.kind === 'disc';
  const title = t('sheet.gen.tank.bottom', { id: 'TK-' + g.id.slice(1) }); S.T(title, 22, H - 18, 4.2, { bold: true });
  // the pieces, in the tank's own axes turned so that the rows lie level
  const off = -(rec.angle + (disc ? 0 : B.dir)) * D2R, c = Math.cos(off), s = Math.sin(off), at = (p) => { const x = p[0] - rec.origin[0], y = p[1] - rec.origin[1]; return [x * c - y * s, x * s + y * c]; }, idOf = new Map(state.members.map((m) => [m.gen, m.id])), markOf = (key) => marks.partMark.get(idOf.get(`${g.id}:${key}`)) || '';
  const all = r.members.filter((m) => /^[ABV]/.test(m.key)).map((m) => { const f = frame(m.start, m.end, m.rotation), o = m.outline?.pts, L = o ? tessellate(o, Math.min(3, arcStep(o))) : (() => { const w = built.byId.get(idOf.get(`${g.id}:${m.key}`))?.profile.width / 2 || 0; return [[0, -w], [f.len, -w], [f.len, w], [0, w]]; })(), pts = L.map(([x, u]) => at(toWorld(f, x, u, 0, 0))); return { key: m.key, pts, z: m.start[2], box: boxOf(pts) }; });
  const Rs = rec.dia / 2, foot = r.welds.find((w) => w.key[0] === 'F'), far = Math.max(...all.flatMap((p) => p.pts.map((q) => Math.hypot(...q)))), room = Math.min(W * 0.5 - 40, H - 34 - 52), n = sheetScale('views', pickScale(2 * far, room)), ox = 28 + room / 2, oy = H - 44 - far / n, X = (x) => ox + x / n, Y = (y) => oy + y / n;
  S.T(t(ring || st.strip ? 'sheet.gen.tank.above' : 'sheet.gen.tank.above.plain', { s: ratio(n) }), 22, H - 25, 2.8, { bold: true }); S.toView('above', n);
  const names = []; for (const p of all) {
    const v = visible(p.pts, true, all.filter((q) => q.z > p.z + 0.5)); for (const l of v.seen) S.P(l.map((q) => [X(q[0]), Y(q[1])]), p.key[0] === 'V' ? HID : LINE); for (const l of v.hidden) S.P(l.map((q) => [X(q[0]), Y(q[1])]), HID);
    const id = idOf.get(`${g.id}:${p.key}`); if (id) S.region('part:' + id, p.pts.map((q) => [X(q[0]), Y(q[1])]));
    if (p.key[0] === 'V') continue; let m; if (p.key[0] === 'A') { const a = Math.atan2(p.pts.reduce((z, q) => z + q[1], 0), p.pts.reduce((z, q) => z + q[0], 0)), q = (far + Rs - ring.inside) / 2; m = [q * Math.cos(a), q * Math.sin(a)]; } else m = middle(p.pts);
    const w = [X(m[0]) + (Math.abs(m[0]) / n < 3 ? 5 : 0), Y(m[1]) + (Math.abs(m[1]) / n < 2 ? 1 : -0.8)]; names.push(w); S.T(markOf(p.key), ...w, 2.2, { align: 'center', bold: true });
  }
  if (foot) { const q = Math.hypot(foot.path[0][0] - rec.origin[0], foot.path[0][1] - rec.origin[1]), ts = st.ts1; S.C([ox, oy], q / n, THIN); S.C([ox, oy], (q - ts) / n, THIN); }
  S.P([[X(-far) - 4, oy], [X(far) + 4, oy]], AXIS); S.P([[ox, Y(-far) - 4], [ox, Y(far) + 4]], AXIS);
  { const a = disc ? 0 : -B.dir * D2R, u = [Math.cos(a), Math.sin(a)], q = far / n; S.P([[ox + u[0] * (q + 1), oy + u[1] * (q + 1)], [ox + u[0] * (q + 6), oy + u[1] * (q + 6)]], LINE); S.T('0°', ox + u[0] * (q + 9.5), oy + u[1] * (q + 9.5) - 1, 2.6, { bold: true, align: 'center' }); }
  // the first joint of the annular plates, by its angle from 0° (beside that mark there is no room: the text under the plan says it); the letters of C and D keep clear of it
  const first = ring ? ((ring.turn % (360 / ring.n)) + 360 / ring.n) % (360 / ring.n) : 0; const told = ring && first * D2R * far / n > 4; if (told) { const a = (first - B.dir) * D2R, u = [Math.cos(a), Math.sin(a)], q = far / n; S.P([[ox + u[0] * (q + 1), oy + u[1] * (q + 1)], [ox + u[0] * (q + 4), oy + u[1] * (q + 4)]], THIN); S.T(Math.round(first * 100) / 100 + '°', ox + u[0] * (q + 5) + (u[0] < -0.3 ? -8 : u[0] < 0.3 ? -4 : 0), oy + u[1] * (q + 5) - (u[1] < 0 ? 1.6 : 0), 2.2); }
  // the letters of the joints, where one of each kind is
  const by = (k) => all.filter((p) => p.key[0] === k), call = (l, [x, y], [dx, dy]) => { const q = Math.hypot(dx, dy), e = [X(x) + dx, Y(y) + dy]; S.P([[X(x), Y(y)], [e[0] - dx / q * 2.4, e[1] - dy / q * 2.4]], THIN); S.C([X(x), Y(y)], 0.5, { w: 0.25, fill: true }); S.C(e, 2.4, { w: 0.25 }); S.T(l, e[0], e[1] - 0.9, 2.6, { bold: true, align: 'center' }); };
  const weldAt = (k, pick) => { const l = r.welds.filter((w) => w.key[0] === k && !w.maybe).map((w) => { const p = at(w.path[0]), q = at(w.path[w.path.length - 1]), m = w.path.length > 2 ? at(w.path[w.path.length >> 1]) : [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return { w, m }; }); return l.sort((x, y) => pick(x.m) - pick(y.m))[0] || null; }, toward = (a) => (m) => { const d = Math.atan2(m[1], m[0]) - a * D2R; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
  const jA = disc ? null : weldAt('H', (m) => Math.hypot(...m)) || weldAt('E', (m) => Math.hypot(...m)), jB = weldAt('L', toward(-35)), free = (a, from) => (m) => toward(a)(m) + (told && toward(first - B.dir)(m) < from ? 9 : 0), jC = weldAt('R', free(35, 0.02)), jD = weldAt('F', free(-62, 9 / (far / n))), out = (m, k) => { const q = Math.hypot(...m) || 1; return [m[0] / q * k, m[1] / q * k]; };
  const kinds = [jA && [lapped ? 'lap' : 'butt', jA, joint, [[7, 6], [7, -6], [-7, 6], [-7, -6], [11, 5], [3, 7], [-3, 7]].find((d) => names.every((q) => Math.hypot(q[0] - X(jA.m[0]) - d[0], q[1] - Y(jA.m[1]) - d[1]) > 5.5) && b.at.every((q) => Math.abs(Y((q.y0 + q.y1) / 2) - Y(jA.m[1]) - d[1]) > (q.y1 - q.y0) / 2 / n || q.xs.every((x) => Math.abs(X(x) - X(jA.m[0]) - d[0]) > 3))) || [7, 6]], jB && ['edge', jB, edge, out(jB.m, -9)], jC && ['ring', jC, joint, out(jC.m, 11 + (far - Math.hypot(...jC.m)) / n)], jD && ['foot', jD, shell, out(jD.m, 11)]].filter(Boolean); kinds.forEach(([, j, , to], q) => call('ABCD'[q], j.m, to));
  if (!disc) { const ys = lapped ? b.at.flatMap((q) => (q.i % 2 ? [q.y0, q.y1] : [])) : b.at.slice(1).map((q) => q.y0 - st.joint.bottom.gap / 2), list = [...new Set(ys.map(r1))].sort((x, y) => x - y); if (list.length > 1) S.chainV(list, Y, X(-far) - 7, X(-far) - 2, -6, 'above'); b.at.forEach((q) => S.T(String(q.i + 1), X(far) + 16, Y((q.y0 + q.y1) / 2) - 0.9, 2.4, { bold: true })); S.T(t('sheet.gen.tank.row'), X(far) + 16, Y(far) + 1, 2.1); }
  S.toView(null);
  // ---- the joints, cut through ----
  const model = (key) => { const id = g.made?.w?.[key]?.[0]; return id ? built.welds.find((w) => w.hand && (w.id === id || w.hand === id)) : null; }, k = sheetScale('details', 2), x0 = W * 0.53, cols = [x0 + 38, x0 + 128], tops = [H - 34, H - 92];
  S.toView('joints', k); kinds.forEach(([what, j, draw], q) => {
    const cx = cols[q % 2], cy = tops[q >> 1], w = model(j.w.key); S.T(`${'ABCD'[q]}  ${t('sheet.gen.tank.' + what)}`, cx - 38, cy, 2.6, { bold: true });
    const z = cy - 30, P = (pts, o = LINE) => S.P(pts.map(([x, y]) => [cx + x / k, z + y / k]), o), tip = draw({ P, what }), left = what === 'lap', knee = cx + (left ? -14 : 7); if (w && tip) drawWeld(S, { tips: tip.map(([x, y]) => [cx + x / k, z + y / k]), knee: [knee, cy - 15], dir: left ? -1 : 1, h: 2 }, weldFrom(w)); else if (!w) S.T(t('sheet.gen.tank.no-weld'), cx + 7, cy - 15, 2.1);
    function dim(a, e, y, v, side = 0, label = undefined) { S.dimH(cx + a / k, cx + e / k, z + y / k, z, v, 'joints', side, null, label); } if (tip?.dims) for (const d of tip.dims) dim(...d);
  }); S.toView(null);
  /** A flat plate cut through, open where it goes on: open 'l' or 'r'. */
  function slab(P, a, e, lo, hi, open) { const L = [[a, lo], [e, lo], [e, hi], [a, hi]], m = (lo + hi) / 2, h = (hi - lo) / 2, q = open === 'l' ? a : e, way = open === 'l' ? L : [L[1], L[0], L[3], L[2]]; P(way, LINE); P([[q, lo - 4], [q, m - h * 0.3], [q - 3, m], [q + 3, m], [q, m + h * 0.3], [q, hi + 4]], THIN); }
  function joint({ P, what }) {
    const T = what === 'ring' ? ring.t : b.t, G = what === 'ring' ? st.joint.ring : st.joint.bottom, F = 74;
    if (!G) { slab(P, -F, B.over / 2, 0, T, 'l'); slab(P, -B.over / 2, F, T, 2 * T, 'r'); P([[-B.over / 2, T], [-B.over / 2 - T, T], [-B.over / 2, 2 * T]], { ...LINE, closed: true, fill: true }); return Object.assign([[-B.over / 2 - T * 0.6, T * 1.55]], { dims: [[-B.over / 2, B.over / 2, -14, B.over]] }); }
    const h = G.gap / 2, land = Math.min(G.face, T / 3), run = G.groove === 'square' ? 0 : (G.groove === 'x' ? (T - land) / 2 : T - land) * Math.tan(G.bev * D2R), face = G.groove === 'square' ? [[h, 0], [h, T]] : G.groove === 'x' ? [[h + run, 0], [h, (T - land) / 2], [h, (T + land) / 2], [h + run, T]] : [[h, 0], [h, land], [h + run, T]];
    for (const s1 of [-1, 1]) { const f = face.map(([x, y]) => [s1 * x, y]); P([[s1 * F, 0], ...f, [s1 * F, T]], LINE); const m = T / 2; P([[s1 * F, -4], [s1 * F, m - T * 0.15], [s1 * F - 3, m], [s1 * F + 3, m], [s1 * F, m + T * 0.15], [s1 * F, T + 4]], THIN); }
    const strip = G.back === 'strip'; if (strip) P([[-B.sw / 2, 0], [B.sw / 2, 0], [B.sw / 2, -B.st], [-B.sw / 2, -B.st]], { ...LINE, closed: true }); return Object.assign([[0, T]], { dims: [...(G.gap ? [[-h, h, (strip ? -B.st : 0) - 14, G.gap, 1, sizeText(r1(G.gap))]] : []), ...(strip ? [[-B.sw / 2, B.sw / 2, -B.st - 24, B.sw]] : [])] });
  }
  function edge({ P }) { const T = b.t, Q = Math.min(T, ring.t), h = B.lap / 2; slab(P, -h, 74, -ring.t, 0, 'r'); slab(P, -74, h, 0, T, 'l'); P([[h, 0], [h + Q, 0], [h, Q]], { ...LINE, closed: true, fill: true }); return Object.assign([[h + Q * 0.6, Q * 0.55]], { dims: [[-h, h, -ring.t - 14, B.lap]] }); }
  function shell({ P }) {
    const ts = st.ts1, T = ring ? ring.t : b.t, o = ring ? ring.outside : st.beyond, a = st.foot.in, e = st.foot.out; slab(P, -74, ts + o, -T, 0, 'l'); P([[0, 44], [0, 0], [ts, 0], [ts, 44]], LINE); P([[-4, 44], [ts * 0.3, 44], [ts * 0.5, 41], [ts * 0.5, 47], [ts * 0.7, 44], [ts + 4, 44]], THIN);
    P([[0, 0], [-a, 0], [0, a]], { ...LINE, closed: true, fill: true }); P([[ts, 0], [ts + e, 0], [ts, e]], { ...LINE, closed: true, fill: true }); return Object.assign([[ts + e * 0.55, e * 0.6]], { dims: [[ts, ts + o, -T - 14, r1(o)]] });
  }
  // ---- the pieces, and in words ----
  const from = S.items.length, seen = new Map(); for (const p of all) { const q = markOf(p.key), e = seen.get(q); if (e) e.n++; else { const m = built.byId.get(idOf.get(`${g.id}:${p.key}`)); if (m) seen.set(q, { n: 1, k: p.key[0], m }); } }
  const rows = [...seen].sort((x, y) => 'ABV'.indexOf(x[1].k) - 'ABV'.indexOf(y[1].k) || x[0].localeCompare(y[0], 'en', { numeric: true })).map(([q, e]) => [q, String(e.n), t('sheet.gen.tank.piece.' + e.k), `${sizeText(e.m.profile.t)} x ${lenText(r1(e.m.profile.width))} x ${lenText(r1(e.m.length))}`]), low = H - 92 - (kinds.length > 2 ? 58 : 0) + 6, most = Math.max(3, Math.floor((low - 62) / 4)), shown = rows.slice(0, rows.length > most ? most - 1 : most);
  let y = table(S, x0, low, ['sheet.gen.tank.mark', 'sheet.places.qty', 'sheet.gen.tank.what', 'sheet.gen.tank.size'].map((q) => t(q)), shown, [0, 18, 44, 82]); if (shown.length < rows.length) S.T(t('sheet.places.more', { n: rows.length - shown.length }), x0, y, 2.1);
  const code = rec.code === 'none' ? '' : rec.code === 'awwa-d100-21' ? 'awwa' : rec.code === 'api650-10' ? 'api' : 'api13', J = st.joint, say = []; const odd = (v) => b.at.map((q) => q.i + 1).filter((q) => q % 2 === v).join(', ');
  if (lapped) say.push(t('sheet.gen.tank.note.lay', { a: odd(1), b: odd(0) }), t('sheet.gen.tank.note.press'), t('sheet.gen.tank.note.fillet', { w: sizeText(b.t) })); if (J.bottom?.back === 'strip' || J.ring?.back === 'strip') say.push(t('sheet.gen.tank.note.strip')); if (J.bottom || J.ring) say.push(t('sheet.gen.tank.note.cjp')); if ([J.bottom, J.ring].some((q) => q?.back === 'none')) say.push(t('gen.prob.tank-two-sides'));
  if (lapped && b.rim !== undefined) say.push(t('sheet.gen.tank.note.lap-ends'), t('sheet.gen.tank.note.lap-rim', { d: lenText(Math.floor(b.rim)) }));
  if (ring) say.push(t('sheet.gen.tank.note.inside', { d: lenText(r1(ring.inside)) })); if (b.apart !== null && b.apart !== undefined) say.push(t('sheet.gen.tank.note.three', { d: lenText(Math.floor(b.apart)) }));
  // to set it out: under the plan, how large each circle is and where the annular plates meet
  const Q = st.across, dia = (v) => 'Ø' + lenText(r1(v)), round = (v) => String(Math.round(v * 100) / 100), set = [t('sheet.gen.tank.set.shell', { in: dia(Q.in), out: dia(Q.out) }), t('sheet.gen.tank.set.bottom', { d: dia(2 * Q.R) }), ...(ring ? [t('sheet.gen.tank.set.ring', { in: dia(2 * Q.Ri), out: dia(2 * Q.Ro) })] : [])].join(' ');
  const lines = [...wrap(set, 125), ...(ring ? wrap(t('sheet.gen.tank.set.joints', { n: ring.n, a: round(first), step: round(360 / ring.n) }), 125) : [])]; lines.forEach((v, q) => S.T(v, 22, Y(-far) - 17.5 - q * 3.2, 2));
  const ends = disc ? [] : b.at.filter((q) => q.xs.length); if (ends.length) wrap(t('sheet.gen.tank.note.ends', { list: ends.map((q) => `${q.i + 1}: ${q.xs.map((x) => lenText(r1(lapped ? edgeOf(q, x) : x))).join(', ')}`).join('; ') }), 125).forEach((v, q) => S.T(v, 22, Y(-far) - 18.5 - (lines.length + q) * 3.2, 2)); if (code) say.push(t(`sheet.gen.tank.note.by.${code}${disc ? '.disc' : lapped ? '.lap' : ring ? '.butt.ring' : '.butt'}`));
  const nx = x0 + 88, wide = Math.floor((W - 14 - nx) / 1.25); let ny = low; if (say.length) S.T(t('sheet.notes'), nx, ny, 2.6, { bold: true }); ny -= 4.4; for (const q of say) { for (const v of wrap(q, wide)) { S.T(v, nx, ny, 2); ny -= 3.1; } ny -= 1.1; }
  S.says('notes', [rows, say, b.at || 0, lines], from);
  /** Where the visible edge of a lap in a row is: on the upper plate. */
  function edgeOf(q, x) { const j = q.xs.indexOf(x); return j % 2 ? q.plates[j][1] : q.plates[j + 1][0]; }
  return [{ id: tankSheetId(g), kind: 'gen', title, subtitle: t('sheet.gen.tank.sub'), number: tankSheetNo(g), scale: ratio(n) + (k !== n ? ' / ' + ratio(k) : ''), S, sortKey: i }];
}
