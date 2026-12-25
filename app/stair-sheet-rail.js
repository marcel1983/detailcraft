/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-sheet-rail.js — where the railing of a stair, or a railing by itself, stands: a plan for each storey with its pieces, every post and wall bracket by its place, level and anchors, and what is
 * welded at the site; and its fixings for the sheets of joints. No DOM.
 *   railPlans(X)  → [sheet] 'R1' …          X as stair-sheet.js makes it
 *   railJoints(X) → joints as G.joints has them (stair-sheet-joints.js), one for each place: a post on steel, on a side plate, on a base plate, in the concrete; a handrail's bracket; a rail's end at another piece's post
 *   footOf(X, key) → { kind ('steel' | 'plate' | 'base' | 'cast'), host (a part's key), size (its weld), plate, z } what a post stands on
 */
import { t } from './i18n.js';
import { sub, add, mul, dot } from './geom.js';
import { lenText, sizeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { roomFor, seenView, boxIn, listOf, wrapTo, zText, spotText, cornersOf } from './stair-sheet-more.js';

const THIN = { w: 0.18 }, isRail = (k) => /^r/.test(k), midOf = (p) => mul(add(p.start, p.end), 0.5);
const keyIn = (X, id) => id.slice(X.st.id.length + 1), partOf = (X, k) => X.ctx.built.byId.get(k?.[0] === '@' ? k.slice(1) : X.st.id + '.' + k);

/** The storey a piece of the railing is drawn on: its flight's or landing's; round an opening, the one that comes to that floor. */
function storeyOf(G, of) {
  const o = /^o(\d+)/.exec(of); if (o) return Number(o[1]); const id = /^(?:(?:S\d+)?[fl]|T)\d+/.exec(of)?.[0]; return [...G.flights, ...G.landings].find((q) => q.id === id)?.storey || 1;
}
/** The posts of the railing in their order: [{ key, S (along its line), n, head, run, storey }]. */
function postsOf(X) {
  const { G } = X, out = [], seen = new Set();
  for (const r of G.railing.runs) r.postKeys.forEach((key, i) => { if (!key || seen.has(key) || !partOf(X, key)) return; seen.add(key); const S = r.posts[i], at = r.strip.at(Math.max(0, Math.min(r.strip.len, S))); out.push({ key, S, n: at.n, head: at.head, run: r, storey: storeyOf(G, key.slice(1)) }); });
  return out;
}
export function footOf(X, key) {
  const { G, st } = X, on = G.welds.filter((w) => w.between.includes(key)), other = (w) => w.between.find((k) => k !== key), base = on.find((w) => /base\d+$/.test(other(w))), side = on.find((w) => /side\d+$/.test(other(w))), steel = on.find((w) => !isRail(other(w))), low = Math.min(...cornersOf(partOf(X, key)).map((c) => c[2]));
  if (base) return { kind: 'base', plate: other(base), size: base.size, z: Math.min(...cornersOf(partOf(X, other(base))).map((c) => c[2])) };
  if (side) return { kind: 'plate', plate: other(side), size: side.size, host: behind(X, partOf(X, other(side))), z: low };
  if (steel) return { kind: 'steel', host: other(steel), size: steel.size, z: low };
  const free = (G.feet || []).find((f) => f.key === key); return free ? { kind: 'steel', host: null, size: free.size, z: free.p[2] } : { kind: 'cast', z: low, deep: st.rail.embed };
}
/** The steel a side plate is bolted to. */
const behind = (X, plate) => { const at = boltsOn(X, plate).map((b) => add(b.head, mul(b.axis, b.length * 0.6))); return X.own.map((p) => [keyIn(X, p.id), p]).find(([k, p]) => /stringer|beam/.test(k) && !isRail(k) && at.some((q) => { const c = cornersOf(p); return [0, 1, 2].every((i) => q[i] > Math.min(...c.map((v) => v[i])) - 1 && q[i] < Math.max(...c.map((v) => v[i])) + 1); }))?.[0] || null; };
const boltsOn = (X, p) => { const c = cornersOf(p), lo = [0, 1, 2].map((i) => Math.min(...c.map((q) => q[i])) - 5), hi = [0, 1, 2].map((i) => Math.max(...c.map((q) => q[i])) + 5); return X.ctx.built.bolts.filter((b) => { const q = add(b.head, mul(b.axis, (b.proj || 0) + (b.grip || 0) / 2)); return b.stair === X.st.id && q.every((v, i) => v > lo[i] && v < hi[i]); }); };
const rodText = (l) => (l.length ? l.length + ' × Ø' + sizeText(l[0].d) + ' x ' + sizeText(l[0].length) : '');

/** The fixings of the railing as joints of the stair's sheets: `box` is what the detail shows, `where` where it is, `site` the size of the weld made there. */
export function railJoints(X) {
  const { G, ctx: { marks, built } } = X; if (!G.railing) return []; const out = [], near = (p, a, b = a) => [[p[0] - a, p[1] - a, p[2] - b], [p[0] + a, p[1] + a, p[2] + b]], place = (key) => { const id = /^(?:(?:S\d+)?[fl]|T)\d+/.exec(key.slice(1))?.[0], f = G.flights.find((q) => q.id === id), l = G.landings.find((q) => q.id === id), n = (f || l)?.n; return f ? t('sheet.st.at.flight', { n }) : l ? t('sheet.st.at.land', { n }) : t(X.st.gen === 3 ? 'sheet.st.at.line' : 'sheet.st.at.hole', { n: storeyOf(G, key.slice(1)) }); };
  const posts = postsOf(X);
  for (const q of posts) {
    const f = footOf(X, q.key), p = partOf(X, q.key), at = [midOf(p)[0], midOf(p)[1], f.z], more = { on: q.key, p: at, dir: [...q.head, 0], face: [...q.n, 0], where: place(q.key), rail: true, bolts: 0 }, stiff = G.railing.stiff?.[q.key]?.key;
    if (f.kind === 'base') out.push({ ...more, kind: 'rail-base', parts: [f.plate], to: null, weld: f.size });
    else if (f.kind === 'plate') out.push({ ...more, kind: 'rail-plate', parts: [f.plate], to: f.host, weld: f.size });
    else if (f.kind === 'cast') out.push({ ...more, kind: 'rail-cast', parts: [], to: null, box: near([at[0], at[1], at[2] + (f.deep || 0) / 2], 90, (f.deep || 0) / 2 + 60), H: f.deep });
    else out.push({ ...more, kind: 'rail-post', parts: stiff ? [stiff] : [], to: f.host, site: f.size, box: near(at, 110, 150) });
  }
  for (const w of G.welds) {
    if (!['bracket arm', 'rail to corner post', 'rail to post'].includes(w.where)) continue;   // i18n-ignore
    const [a, b] = w.between, post = [a, b].find((k) => /post\d+$/.test(k)), rail = [a, b].find((k) => k !== post), P = post && partOf(X, post), R = partOf(X, rail);
    if (w.where === 'bracket arm') {   // i18n-ignore
      const arm = [a, b].find((k) => /arm\d+$/.test(k)), on = [a, b].find((k) => k !== arm), hand = G.welds.find((q) => q.where === 'bracket to handrail' && q.between.includes(arm))?.between.find((k) => k !== arm), A = partOf(X, arm), wall = /wall\d+$/.test(on); if (!A || !hand) continue;   // i18n-ignore
      const c = midOf(A), d = sub(A.end, A.start), l = Math.hypot(d[0], d[1]) || 1, face = [d[0] / l, d[1] / l, 0]; out.push({ kind: wall ? 'rail-wall' : 'rail-arm', parts: wall ? [arm, on] : [arm], on: hand, to: wall ? null : on, p: c, face: [-face[1], face[0], 0], dir: face, where: place(on), rail: true, bolts: 0, site: G.welds.find((q) => q.where === 'bracket to handrail' && q.between.includes(arm)).size, box: near(c, 75, 75) }); continue;   // i18n-ignore
    }
    if (!P || !R || marks.asmOf.get(P.id) === marks.asmOf.get(R.id)) continue; const q = posts.find((x) => x.key === post); if (!q) continue;
    const e = Math.hypot(...sub(R.start, midOf(P)).slice(0, 2)) < Math.hypot(...sub(R.end, midOf(P)).slice(0, 2)) ? R.start : R.end, d = sub(e, midOf(R)), l = Math.hypot(d[0], d[1]) || 1, dir = [d[0] / l, d[1] / l, 0]; out.push({ kind: 'rail-end', parts: [], on: rail, to: post, p: [midOf(P)[0], midOf(P)[1], e[2]], dir, face: [-dir[1], dir[0], 0], where: place(rail), rail: true, bolts: 0, site: w.size, box: near([midOf(P)[0], midOf(P)[1], e[2]], 110, 110) });
  }
  return out;
}

export function railPlans(X) {
  const { G, st } = X; if (!G.railing?.groups.length) return []; const posts = postsOf(X), n = Math.max(1, G.storeys.length), out = [];
  for (let i = 1; i <= n; i++) {
    const groups = G.railing.groups.filter((g) => storeyOf(G, g.of) === i); if (!groups.length) continue; const list = plan(X, i, n, groups, posts.filter((q) => q.storey === i)); for (const s of list) out.push(X.sheet('R' + (out.length + 1), s.title, s.S, s.scale));
  }
  return out;
}

function plan(X, i, many, groups, posts) {
  const { kit, ctx, st, G, own, W } = X, { state, built, marks } = ctx, S = kit.sheetBuilder(), A = kit.area(), H = kit.SHEET.h; kit.frameOfSheet(S); const title = X.title('rail', { n: many > 1 ? t('sheet.st.storey', { n: i }) : '' }).trim(); S.T(title, 22, H - 18, 4.2, { bold: true });
  const mains = new Set(groups.map((g) => st.id + '.' + g.main)), rail = own.filter((p) => isRail(keyIn(X, p.id)) && mains.has(marks.asmOf.get(p.id))), walls = own.filter((p) => /^r.*wall\d+$/.test(keyIn(X, p.id)) && storeyOf(G, keyIn(X, p.id).slice(1)) === i), show = [...new Set([...rail, ...walls])];
  const under = own.filter((p) => { const k = keyIn(X, p.id); return !isRail(k) && [...G.flights, ...G.landings].some((q) => q.storey === i && k.startsWith(q.id) && !/^\d/.test(k.slice(q.id.length))); });
  let d = ((st.dir % 90) + 90) % 90; if (d > 45) d -= 90; const c = Math.cos(d * Math.PI / 180), s = Math.sin(d * Math.PI / 180), o = [st.x, st.y, st.z], V = { o, R: [c, s, 0], U: [-s, c, 0], N: [0, 0, 1] }, at = (p) => { const r = sub(p, o); return [dot(r, V.R), dot(r, V.U)]; };
  const box = boxIn([...show, ...under], at), side = Math.min(150, (A.x1 - A.x0) * 0.4), room = roomFor(kit, box.x1 - box.x0, box.y1 - box.y0, { l: 26, r: 14, b: 16, t: 20, side }), k = sheetScale('views', Math.max(kit.pickScale(box.x1 - box.x0, room.x1 - room.x0), kit.pickScale(box.y1 - box.y0, room.y1 - room.y0))), mx = (v) => (room.x0 + room.x1) / 2 + (v - (box.x0 + box.x1) / 2) / k, my = (v) => (room.y0 + room.y1) / 2 + (v - (box.y0 + box.y1) / 2) / k;
  const feet = posts.map((q, j) => ({ ...q, no: String(j + 1), f: footOf(X, q.key), p: partOf(X, q.key) })), brackets = walls.map((p, j) => ({ p, no: 'W' + (j + 1) }));
  S.inView('rail', () => {
    if (under.length) seenView(X, S, 'under', under, { ...V, win: [box.x0 - 20, box.x1 + 20, box.y0 - 20, box.y1 + 20], step: k }, mx, my, { line: { w: 0.1 } });
    const bases = show.filter((p) => /(base|side|wall)\d+$/.test(p.id)), lines = show.filter((p) => /(top|hand|base|side|wall|arm|toe)\d+$/.test(p.id)); if (lines.length) seenView(X, S, 'rail', lines, { ...V, win: [box.x0 - 20, box.x1 + 20, box.y0 - 20, box.y1 + 20], step: k }, mx, my, { line: { w: 0.35 } });
    for (const b of bases) for (const q of boltsOn(X, b)) if (Math.abs(q.axis[2]) > 0.9) { const [x, y] = at(q.head); S.C([mx(x), my(y)], Math.max(0.4, q.d / 2 / k), { w: 0.18, hole: { d: q.d, rod: true } }); }
    for (const q of feet) { const [x, y] = at(midOf(q.p)), v = [dot([...q.n, 0], V.R), dot([...q.n, 0], V.U)], a = [mx(x), my(y)], w = Math.max(1, q.p.profile.width / 2 / k), e = [-v[1], v[0]]; S.P([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([m, n]) => [a[0] + w * (m * v[0] + n * e[0]), a[1] + w * (m * v[1] + n * e[1])]), { ...THIN, closed: true, fill: true }); label(S, q.no, a, v, 2.1); }
    for (const q of brackets) { const [x, y] = at(midOf(q.p)), a = [mx(x), my(y)]; label(S, q.no, a, [0, 1], 2.1); }
    for (const g of groups) { const p = partOf(X, g.main); if (!p) continue; const l = built.parts.filter((q) => marks.asmOf.get(q.id) === p.id && /(top|hand)\d+$/.test(q.id)).sort((a, b) => b.length - a.length)[0] || p, hand = /hand\d+$/.test(l.id), tips = l.curve ? [midOf(l)] : (hand ? [0.3, 0.25, 0.35, 0.2] : [0.7, 0.65, 0.75, 0.8]).map((f) => add(mul(l.start, 1 - f), mul(l.end, f))), on = tips.map((q) => { const [x, y] = at(q); return [mx(x), my(y)]; }), m = marks.asmMark.get(p.id) || '', tip = on[0]; S.mark('mark', p.id, tip, () => { const spots = []; for (const r of [6, 9, 12, 16]) for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) spots.push([tip[0] + r * a, tip[1] + r * b * 0.8, a > 0 ? {} : { align: 'right' }]); S.labelFree(m, spots, 2.4, on, true); }); }
  });
  // ---- the lists, on as many sheets as they need ----
  const runs = G.railing.runs, along = (q) => lenText(Math.round(q.S)), postRows = feet.map((q) => [q.no, marks.asmMark.get(marks.asmOf.get(q.p.id)) || '', spotText(state, midOf(q.p)), zText(q.f.z), t('sheet.st.rail.line', { n: runs.indexOf(q.run) + 1, v: along(q) }), q.f.kind === 'base' ? rodText(boltsOn(X, partOf(X, q.f.plate))) : q.f.kind === 'cast' ? t('sheet.st.rail.cast', { v: lenText(q.f.deep) }) : q.f.kind === 'plate' ? rodText(boltsOn(X, partOf(X, q.f.plate))) : t('sheet.st.rail.weld', { size: sizeText(q.f.size), on: q.f.host ? marks.partMark.get(partOf(X, q.f.host)?.id) || '' : t('sheet.st.rail.steel') })]);
  const wallRows = brackets.map((q) => [q.no, marks.partMark.get(q.p.id) || '', spotText(state, midOf(q.p)), zText(midOf(q.p)[2]), rodText(boltsOn(X, q.p))]), site = new Map();
  for (const w of built.welds) { const [a, b] = w.between.map((id) => marks.asmOf.get(id) ?? id); if (a === b || !w.between.some((id) => show.some((p) => p.id === id)) || !w.where) continue; const key = w.where + '|' + (w.size || 0), e = site.get(key) || site.set(key, { where: w.where, size: w.size, n: 0, l: 0 }).get(key); e.n++; e.l += w.length || 0; }
  const feetFree = (G.feet || []).length; if (feetFree) site.set('feet', { where: t('sheet.st.rail.feet'), size: G.feet[0].size, n: feetFree, l: G.feet.reduce((a, f) => a + f.length, 0) });
  const blocks = [[t('sheet.st.rail.posts'), [['', t('sheet.gen.mark'), t('sheet.places.place'), t('sheet.st.rail.foot'), t('sheet.st.rail.along'), t('sheet.st.rail.fix')], ...postRows], [3], 'posts'], ...(wallRows.length ? [[t('sheet.st.rail.walls'), [['', t('sheet.parts.col.part'), t('sheet.places.place'), t('sheet.st.level'), t('sheet.st.anchors.rods')], ...wallRows], [3], 'walls']] : []),
    ...(site.size ? [[t('sheet.st.rail.site'), [[t('sheet.st.rail.where'), t('sheet.st.rail.size'), t('sheet.parts.col.qty'), t('sheet.st.rail.total')], ...[...site.values()].map((q) => [q.where, q.size ? sizeText(q.size) : t('sheet.st.rail.butt'), String(q.n), lenText(Math.round(q.l))])], [1, 2, 3], 'site']] : [])].filter((b) => b[1].length > 1);
  const notes = [t('sheet.st.rail.note.line'), ...(site.size ? [t('sheet.st.rail.note.site')] : []), ...(feet.some((q) => ['base', 'cast'].includes(q.f.kind)) || walls.length ? [t('sheet.st.anchors.grade', { g: boltGrade(X, walls, feet) }), t('sheet.st.anchors.check')] : []), t('sheet.st.note.check')].filter(Boolean);
  const pages = [{ title, S, scale: kit.ratio(k) }]; let P = S, x = A.x1 - side, y = H - 34, wide = side; const low = A.y0, next = () => { if (P !== S && x + 2 * wide + 8 < A.x1) { x += wide + 8; y = H - 34; return; } P = kit.sheetBuilder(); kit.frameOfSheet(P); const two = title + ' ' + (pages.length + 1); P.T(two, 22, H - 18, 4.2, { bold: true }); pages.push({ title: two, S: P, scale: '—' }); x = A.x0 + 7; y = H - 34; wide = side; };
  for (const [head, rows, right, key] of blocks) { let rest = rows.slice(1); while (rest.length) { const fit = Math.floor((y - low - 10) / 4.4); if (fit < Math.min(3, rest.length)) { next(); continue; } const mine = rest.slice(0, fit), from = P.items.length; P.T(head, x, y, 2.8, { bold: true }); y = listOf(P, x, y - 5, [rows[0], ...mine], { right, room: wide }) - 5; P.says(key, mine, from); rest = rest.slice(mine.length); } }
  const lines = notes.flatMap((q) => wrapTo(q, wide, 2.1)); if (y - 3.5 * lines.length < low) next(); for (const l of lines) { P.T(l, x, y, 2.1); y -= 3.5; }
  return pages;
}
const boltGrade = (X, walls, feet) => [...new Set([...walls, ...feet.filter((q) => q.f.plate).map((q) => partOf(X, q.f.plate))].flatMap((p) => boltsOn(X, p)).filter((b) => b.kind === 'ANCHORBOLT').map((b) => b.grade))].join(', ') || '—';
/** A number off a post, on the side away from the walking surface or the nearest place that is free. */
function label(S, text, a, v, h) { const spots = []; for (const r of [3.4, 5, 7, 9, 12]) for (const g of [0, 40, -40, 90, -90, 150, 180]) { const q = Math.atan2(v[1], v[0]) + g * Math.PI / 180; spots.push([a[0] + r * Math.cos(q), a[1] + r * Math.sin(q) - h * 0.36, { align: 'center' }]); } S.labelFree(text, spots, h, [a]); }
