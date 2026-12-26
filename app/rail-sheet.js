/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rail-sheet.js — the assembly sheet of one shop piece of a railing (steelstair/rail-make.js): opened out flat along its line in true shape, the posts and the bars from its end, its slope and heights,
 * and the templates its tubes are coped to. It takes the place of the general assembly sheet, which knows one straight main piece. No DOM.
 *   railSheet(kit, { state, built, marks }, row) → a sheet for drawings.js, or two: [it, the piece from above (rail-plan.js)] for one that turns in plan; or null for an assembly that is not a railing's
 *     kit: { sheetBuilder, frameOfSheet, SHEET, ratio, pickScale, partList, assemblyGeometry } of drawings.js
 *   openPart(part, st)  → [[S, z] …] loops: the outline of a part as seen square to the railing, S along its line in plan   (st = a strip of steelstair/rail-line.js)
 */
import { t } from './i18n.js';
import { paintNotes } from './paint-notes.js';
import { lenText, sizeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { wrap, steps } from './gen-sheet-more.js';
import { stairGeometry, steelOf } from './stair.js';
import { getProfile } from './profiles.js';
import { endX, toWorld, dot } from './geom.js';
import { rolledPoint, dirAt } from './curve.js';
import { tessellate } from './plate.js';
import { unroll } from './saddle.js';
import { pointsOf, turnsIn, railPlanSheet } from './rail-plan.js';

const LINE = { w: 0.35 }, THIN = { w: 0.18 }, HID = { w: 0.15, dash: [1.6, 1] }, deg = (a) => String(Math.round(a * 10) / 10) + '°', r1 = (v) => Math.round(v * 10) / 10;
const made = new WeakMap();
const railOf = (st, state, parts) => { let by = made.get(parts); if (!by) made.set(parts, by = new Map()); if (!by.has(st)) by.set(st, stairGeometry(st, (n) => getProfile(n, state.profiles), steelOf(parts)).gen?.railing || null); return by.get(st); };
const hull = (P) => { const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; }; return [...half(p), ...half(p.reverse())]; };

/** Where a point is along the line, also past its two ends. */
function along(st, p) {
  const S = st.near(p.slice(0, 2), p[2]).S; for (const [at, sg] of [[0, -1], [st.len, 1]]) if (Math.abs(S - at) < 1e-6) { const q = st.at(at), d = (p[0] - q.p[0]) * q.head[0] + (p[1] - q.p[1]) * q.head[1]; if (d * sg > 0) return at + d; } return S;
}
export function openPart(p, st) {
  const at = (w) => [along(st, w), w[2]], pt = (x, u, v) => (p.curve ? rolledPoint(p, x, u, v) : toWorld(p.frame, x, u, v, p.voff || 0)), mid = pt(p.length / 2, 0, 0), q = st.at(Math.max(0, Math.min(st.len, along(st, mid)))), h = [...q.head, 0];
  if (p.profile.kind === 'PL' && (p.outline || p.type === 'plate')) {
    const w = p.profile.width / 2, t2 = p.profile.t / 2, loop = p.outline ? tessellate(p.outline.pts) : [[0, -w], [p.length, -w], [p.length, w], [0, w]], face = Math.abs(dot(p.frame.v, h)) < 0.05 && Math.abs(p.frame.v[2]) < 0.05;
    return [face ? loop.map(([x, u]) => at(pt(x, u, 0))) : hull(loop.flatMap(([x, u]) => [at(pt(x, u, -t2)), at(pt(x, u, t2))]))];
  }
  const across = (f) => { const x = f.x, s = Math.hypot(dot(x, h), x[2]); return s < 0.05 ? null : [-x[2] / s, dot(x, h) / s]; }, seen = (w) => [dot(w, h), w[2]], N = across(p.frame);
  if (!N) { const w = p.profile.width / 2, d = p.profile.depth / 2, c = at(mid); return [p.profile.kind === 'CHS' ? Array.from({ length: 24 }, (_, i) => [c[0] + d * Math.cos(i * Math.PI / 12), c[1] + d * Math.sin(i * Math.PI / 12)]) : hull([[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => at(pt(p.length / 2, u, v))))]; }   // seen end on
  const byV = Math.abs(seen(p.frame.v)[0] * N[0] + seen(p.frame.v)[1] * N[1]) >= Math.abs(seen(p.frame.u)[0] * N[0] + seen(p.frame.u)[1] * N[1]), hw = (byV ? p.profile.depth : p.profile.width) / 2, uv = (k) => (byV ? [0, k * hw] : [k * hw, 0]);
  const side = (k) => { const [u, v] = uv(k), a = endX(p, 'start', u, v), b = endX(p, 'end', u, v), n = p.curve ? Math.max(8, Math.ceil(p.length / 25)) : 1; return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
  const edge = (k) => side(k).map((x) => {   // off its middle line square to it, in the opened-out view: at a corner the two sides are as long as the middle
    const c = at(pt(x, 0, 0)), qh = st.at(Math.max(0, Math.min(st.len, c[0]))).head, d = p.curve ? dirAt(p, x).x : p.frame.x, s0 = d[0] * qh[0] + d[1] * qh[1], l = Math.hypot(s0, d[2]) || 1; if (!p.curve) { const [u, v] = uv(k), w = at(pt(x, u, v)); return w; } return [c[0] - k * hw * d[2] / l, c[1] + k * hw * s0 / l];
  });
  return [[...edge(1), ...edge(-1).reverse()]];
}

/** The pieces of an assembly with a coped end, each template once. */
function templates(all, marks) {
  const out = [];
  for (const p of all) for (const end of ['start', 'end']) if (p.endCuts?.[end]?.saddle && p.profile.kind === 'CHS') {
    const rows = unroll(p, end, 48), key = p.profileName + '|' + rows.map((r) => Math.round(r.back * 2)).join(), had = out.find((q) => q.key === key), who = `${marks.partMark.get(p.id)} ${t('sheet.rail.' + end)}`;
    if (had) { if (!had.who.includes(who)) had.who.push(who); had.n++; } else out.push({ key, rows, who: [who], n: 1, d: p.profile.depth, on: p.endCuts[end].saddle.cut?.d ?? 2 * p.endCuts[end].saddle.R });
  }
  return out;
}

export function railSheet(kit, { state, built, marks }, row) {
  const p0 = built.byId.get(row.ids[0]); if (!p0?.stair || p0.markAs !== 'hr') return null;
  const rec = (state.stairs || []).find((x) => x.id === p0.stair), rail = rec?.gen > 1 && railOf(rec, state, built.parts), key = p0.id.slice(p0.stair.length + 1), g = rail && rail.groups.find((q) => q.main === key); if (!g) return null;
  const hand = g.kind === 'hand', run = hand ? rail.hands.find((h) => h.legs.some((l) => l.key === g.of)) : rail.runs[g.strip]; if (!run) return null;
  const st = run.strip, all = built.parts.filter((p) => marks.asmOf.get(p.id) === p0.id), { SHEET, ratio, pickScale, partList } = kit, W = SHEET.w, H = SHEET.h, S = kit.sheetBuilder(), id = 'assembly:' + row.mark, title = t('sheet.asm.title', { mark: row.mark }), A = { main: p0, subs: all.filter((p) => p !== p0) };
  kit.frameOfSheet(S); const name = (p) => p.id.slice(p0.stair.length + 1), is = (p, what) => new RegExp(what + '\\d+$').test(name(p)), openS = st.legs[0].leg.side === 'R';
  S.T(t(hand ? 'sheet.rail.hand' : 'sheet.rail.guard'), 22, H - 18, 4.2, { bold: true });
  const list = partList(S, A, marks, row, (w) => W - 16 - w, H - 20);
  // ---- opened out ----
  const loops = all.map((p) => [p, openPart(p, st)]), pts = loops.flatMap(([, l]) => l.flat()), x0 = Math.min(...pts.map((q) => q[0])), x1 = Math.max(...pts.map((q) => q[0])), z0 = Math.min(...pts.map((q) => q[1])), z1 = Math.max(...pts.map((q) => q[1]));
  const T = templates(all, marks), room = [Math.min(list.left - 34, W - 60) - 30, H - 34 - (T.length ? 92 : 62)], n = sheetScale('views', Math.max(pickScale(x1 - x0, room[0]), pickScale(z1 - z0, room[1]))), bx = 36, base = H - 40 - (z1 - z0) / n, X = (v) => bx + (v - x0) / n, Y = (v) => base + (v - z0) / n;
  S.T(t('sheet.rail.open', { s: ratio(n), from: t(openS ? 'sheet.rail.from-out' : 'sheet.rail.from-in') }), 22, H - 27, 2.8, { bold: true });
  S.toView('open', n);
  for (const [p, l] of loops) for (const q of l) { const P = q.map(([a, b]) => [X(a), Y(b)]); S.P(P, { ...(is(p, 'splice') ? HID : is(p, 'cable') || is(p, 'bar') ? THIN : LINE), closed: true }); S.region('part:' + p.id, P); }
  // where the walking surface or the nosing line is
  const from = Math.max(0, x0), to = Math.min(st.len, x1), ground = st.cut(from, Math.max(from + 1, to)).map((v) => [X(along(st, v.p)), Y(v.p[2])]); if (ground.length > 1 && ground.every((q) => q[1] > 28)) { S.P(ground, { w: 0.13, dash: [4, 1, 0.6, 1] }); }
  // marks
  const mid = { d: 40 }, mk = (p) => marks.partMark.get(p.id), said = new Set();
  for (const [p, l] of loops) { const c = l[0], cx = c.reduce((s, q) => s + q[0], 0) / c.length, cy = c.reduce((s, q) => s + q[1], 0) / c.length; if (is(p, 'bar') || is(p, 'cable') || is(p, 'cap') || is(p, 'splice')) { const k = mk(p); if (said.has(k)) continue; said.add(k); }
    if (is(p, 'post')) { const low = Y(Math.min(...c.map((q) => q[1]))); S.T(mk(p), X(cx) + (p.profile.width / 2) / n + 2.9, low + 6 + mid.d / n, 2, { rot: Math.PI / 2 }); }
    else if (is(p, 'splice') || is(p, 'cap') || is(p, 'arm')) S.T(mk(p), X(cx) + 1.5, Y(cy) + (is(p, 'arm') ? -4 : 4), 1.8); else if (is(p, 'bar')) S.T(mk(p), X(cx) + 2.9, Y(cy), 2, { rot: Math.PI / 2 });
    else { const u = p.curve ? p.length * 0.3 : p.length / 2, w = p.curve ? rolledPoint(p, u, 0, 0) : toWorld(p.frame, u, 0, 0, 0), q = p.outline ? [cx, cy] : [along(st, w), w[2]]; const up = !p.outline && Math.abs((p.curve ? dirAt(p, u).x : p.frame.x)[2]) > 0.9; if (up) S.T(mk(p), X(q[0]) + (p.profile.depth / 2) / n + 3, Y(q[1]), 2.2, { rot: Math.PI / 2, align: 'center', bold: true }); else S.T(mk(p), X(q[0]), Y(q[1]) + (p.outline ? -1 : (p.profile.depth / 2) / n + 1), 2.2, { align: 'center', bold: true }); } }
  // posts from the end
  const own = loops.filter(([p]) => !is(p, 'splice')).flatMap(([, l]) => l.flat()).map((q) => q[0]), xa = Math.min(...own), xb = Math.max(...own);   // from end to end of the rails, without what sticks out to be slid into the next piece
  const posts = loops.filter(([p]) => is(p, 'post')).map(([p]) => along(st, toWorld(p.frame, p.length / 2, 0, 0, 0))).sort((a, b) => a - b), rnd = (v) => Math.round(v * 2) / 2, bottom = Y(z0) - 12;
  if (!hand) loops.filter(([p]) => is(p, 'post')).map(([p, l]) => [along(st, toWorld(p.frame, p.length / 2, 0, 0, 0)), Math.min(...l[0].map((q) => q[1]))]).sort((a, b) => a[0] - b[0]).forEach(([v, z], i) => S.T(String(i + 1), X(v) - 1.6, Y(z) - 3.4, 2.4, { align: 'center', bold: true }));   // the posts' numbers, for the notes
  const vals = [xa, ...(hand ? run.holds.filter((v) => v > xa && v < xb) : posts), xb].map(rnd).filter((v, i, l) => !i || v - l[i - 1] > 4); S.chainH(vals, X, bottom + 3, Y(z0) - 1, -7, 'open');
  // heights: at the first post, plumb, from the nosing line or the walking surface to the top of the rail
  const S1 = (hand ? vals[1] : posts.find((v) => v > 1 && v < st.len - 1)) ?? (x0 + x1) / 2, zs = st.at(Math.max(0, Math.min(st.len, S1))).p[2]; const low = Y(zs) < Math.min(28, Y(z0)); if (!low) S.dimV(Y(zs), Y(zs + run.h), X(x0) - 9, X(S1), Math.round(run.h), 'open', 1);   // a short piece drawn large: in words
  S.toView(null);
  // ---- what is to be known ----
  const slopes = [...new Set(st.V.slice(1).map((v, i) => [st.V[i], v]).filter(([a, b]) => b.S - a.S > 5 && b.S > x0 && a.S < x1).map(([a, b]) => r1(Math.atan2(b.p[2] - a.p[2], b.S - a.S) * 180 / Math.PI)))].filter((v) => v), bays = [];
  if (!hand) for (let i = -1; i < posts.length; i++) { const a = i < 0 ? xa : posts[i], e = i + 1 < posts.length ? posts[i + 1] : xb, bars = run.bars.filter((b) => b.S > a && b.S < e).map((b) => b.S - a); if (bars.length) { if (i < 0 || i + 1 === posts.length) { bays.push({ say: steps(bars.map((v) => r1(v))), edge: i < 0 ? 'start' : 'end', at: i < 0 ? 1 : posts.length }); continue; } const say = steps(bars.map((v) => Math.round(v * 10) / 10)), had = bays.find((b) => b.say === say && !b.edge); if (had) had.at.push(i + 1); else bays.push({ say, at: [i + 1] }); } }
  const bent = all.filter((p) => p.curve && !p.bought), tubes = all.filter((p) => is(p, 'top') || is(p, 'hand')), line = pointsOf(tubes, (p) => along(st, p)), plan = turnsIn(line), field = siteWelds(built, marks, p0.id), anchored = built.bolts.some((b) => b.kind === 'ANCHORBOLT' && b.on?.some?.((q) => marks.asmOf.get(q) === p0.id)) || all.some((p) => is(p, 'base'));
  const notes = [t(hand ? 'sheet.rail.how.hand' : 'sheet.rail.how'), ...(low ? [t('sheet.rail.height', { h: lenText(Math.round(run.h)) })] : []), ...(!hand && st.V.some((v) => v.kind === 'post' && Math.abs(v.turn) > 5 && v.S > x0 - 60 && v.S < x1 + 60) ? [t('sheet.rail.grind')] : []), ...(slopes.length ? [t('sheet.rail.slope', { a: slopes.map(deg).join(', ') })] : []), ...bays.map((b) => b.edge ? t('sheet.rail.bars.' + b.edge, { at: b.at, list: b.say }) : t('sheet.rail.bars', { at: b.at.map((i) => i + '–' + (i + 1)).join(', '), list: b.say })),
    ...(bent.length ? [t('sheet.rail.bent', { list: [...new Set(bent.map((p) => mk(p) + ': ' + bendsOf(p)))].join('; ') })] : []), ...(all.some((p) => is(p, 'splice')) ? [t('sheet.rail.splice')] : []), ...(field.length ? [t('sheet.rail.field.list', { list: field.join('; ') })] : []), ...(anchored ? [t('sheet.rail.field.anchors')] : []), ...(plan ? [t('sheet.rail.plan', { mark: 'A-' + row.mark + ' P' })] : []),
    ...(all.some((p) => p.bought) ? [t('sheet.rail.bought', { list: [...new Set(all.filter((p) => p.bought).map((p) => p.profileName))].join(', ') })] : []), ...(rec.rail.vent === 'tell' ? [t('sheet.rail.vent', { d: sizeText(rec.rail.ventD) })] : rec.rail.vent === 'draw' ? [t('sheet.rail.vent-drawn')] : []), ...(marks.assemblies.some((a) => a !== row && a.ids.some((q) => q.startsWith(p0.stair + '.r'))) ? [t('sheet.rail.hand-of')] : []), ...paintNotes({ state, built, marks }, row, { plain: true })];
  const nx = Math.max(list.left, W * 0.56), i0 = S.items.length; let y = list.y - 8; S.T(t('sheet.notes'), nx, y, 2.6, { bold: true }); y -= 4.6;
  for (const q of notes) { for (const l of wrap(q, Math.floor((W - 16 - nx) / 1.35))) { S.T(l, nx, y, 2.1); y -= 3.6; } y -= 1; }
  S.says('notes', notes, i0);
  // ---- the tubes' templates, in true size where they fit ----
  if (T.length) {
    const top = bottom - 16, one = (q) => ({ L: Math.PI * q.d, h: Math.max(...q.rows.map((r) => r.back)) }), tall = Math.max(...T.map((q) => one(q).h)), free = (list.y - 8 - y > 0 && y < top + 4 ? nx - 8 : W - 16) - 22, blockX = kit.TB.w ? W - 10 - kit.TB.w - 6 : W - 16;
    /** As large as they go in a room, and which of them: beside the title block, or over it. */
    const lay = (wide, low) => { const least = Math.min(...T.map((q) => one(q).L)); let k = 1; while ((tall / k > top - low - 24 || least / k > wide) && k < 10) k = k === 1 ? 2 : k === 2 ? 5 : 10; const shown = [], rows = Math.max(1, Math.floor((top - 5 - low) / (tall / k + 19))); let x = 22, row = 0; for (const q of T) { const w = Math.max(one(q).L / k, 40) + 14; if (one(q).L / k > wide) continue; if (x + one(q).L / k > 22 + wide) { if (row + 1 >= rows) continue; row++; x = 22; } shown.push([q, x, row]); x += w; } return { k, shown }; };
    const beside = lay(Math.min(free, blockX - 22), 18), over = lay(free, kit.TB.h + 16), { k, shown } = kit.TB.w && (beside.k < over.k || (beside.k === over.k && beside.shown.length >= over.shown.length)) ? beside : over;
    const i1 = S.items.length; S.T(t('sheet.rail.templates', { s: ratio(k) }), 22, top, 2.8, { bold: true }); S.toView('template', k);
    for (const [q, at, row] of shown) {
      const { L, h } = one(q), up = top - row * (tall / k + 19), y0 = up - 10 - tall / k, P = q.rows.map((r) => [at + r.arc / k, y0 + (tall - r.back) / k]); S.P([[at, y0 - 4], ...P, [at + L / k, y0 - 4]], LINE); S.P([[at, y0 - 4], [at + L / k, y0 - 4]], HID); for (let i = 0; i <= 4; i++) S.P([[at + L * i / 4 / k, y0 - 4], [at + L * i / 4 / k, y0 - 5.5]], THIN);
      ['sheet.rail.t.top', 'sheet.rail.t.side', 'sheet.rail.t.under', 'sheet.rail.t.side', 'sheet.rail.t.top'].forEach((w, i) => S.T(t(w), at + L * i / 4 / k, y0 - 8.2, 1.7, { align: 'center' }));
      S.T(t('sheet.rail.t.of', { list: q.who.slice(0, 4).join(', ') + (q.who.length > 4 ? ' …' : '') }), at, up - 5, 2); S.T(t('sheet.rail.t.size', { d: sizeText(r1(q.d)), on: sizeText(r1(q.on)), l: lenText(r1(L)), h: lenText(r1(h)) }), at, y0 - 11.6, 1.9);
    }
    S.toView(null); if (shown.length < T.length) S.T(t('sheet.rail.templates.more', { n: T.length - shown.length }), 22, 19, 2.1); S.says('templates', T.map((q) => q.key), i1);
  }
  const first = { id, kind: 'assembly', title, scale: ratio(n), S, sortKey: 0, asm: A };
  return plan ? [first, railPlanSheet(kit, { marks }, row, { pts: line, all, tubes })] : first;
}
/** What is welded at the site: where, the size of the fillet and how many, from the welds of the model between this piece and another. */
export function siteWelds(built, marks, id) {
  const by = new Map(); for (const w of built.welds) { const on = w.between.map((q) => marks.asmOf.get(q) ?? q); if (!on.includes(id) || on.every((q) => q === id)) continue; const k = `${w.where} ${w.size ? sizeText(w.size) : ''}`.trim(); by.set(k, (by.get(k) || 0) + 1); }
  return [...by].map(([k, n]) => `${k} (${n})`);
}
const bendsOf = (p) => p.curve.runs.filter((r) => r.R).map((r) => `${deg(r.a)} R${sizeText(r1(r.R))}`).join(', ');
