#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-shape-sheets.mjs — walls with a sloped top and slabs by points on paper: the sheet of the element (rc/sheets.js), the concrete on the general plans (rc-plan.js) and the
 * place of its sign (rc-detail.js rcAnchor). That level walls and rectangular slabs are drawn as before is in test-detailcraft-rc-shape.mjs. Invented examples only.
 *   node bin/test-detailcraft-rc-shape-sheets.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang', 'en.json'), 'utf8')) });
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)))); } };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' vs ' + JSON.stringify(b)), near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b} (tol ${tol})`);
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), D = await load('drawings.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), Sh = await load('rc/sheets.js'), P = await load('paper.js'), Pdf = await load('pdf.js');
const Ss = await load('rc/shape-sheet.js'), O = await load('rc/outline.js'), { panelFrame } = await load('rc/elements.js'), { rcPrints } = await load('rc-plan.js');

const WALL = (more = {}) => ({ kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, t: 200, ...more }), SLAB = (more = {}) => ({ kind: 'slab', x: 0, y: 0, L: 8000, B: 6000, z: 3000, t: 200, ...more }), BEAM = (a, b, more = {}) => ({ kind: 'beam', a, b, w: 300, h: 400, ...more });
const ELL = [[-4000, -3000], [4000, -3000], [4000, 0], [-500, 0], [-500, 3000], [-4000, 3000]], YOU = [[-4000, -3000], [4000, -3000], [4000, 3000], [1500, 3000], [1500, -1000], [-1500, -1000], [-1500, 3000], [-4000, 3000]];
const TEN = [[-5000, -3000], [1500, -3500], [5000, -500], [5000, 2500], [2500, 2500], [2500, 800], [600, 800], [600, 3300], [-2000, 4000], [-5000, 1800]];
const DOOR = { at: 1000, sill: 0, w: 900, h: 2100 }, WINDOW = { at: 3500, sill: 900, w: 1200, h: 1200 };
const modelOf = (els, plans = false) => {
  const m = new Md.Model({ ...Md.emptyState('x'), uid: '0123456789abcdef' });
  m.change('levels', (tx) => { tx.setLevels([{ name: 'Ground', z: 0 }, { name: 'Roof', z: 3000 }]); if (plans) tx.setSheetSetup({ planConcrete: true }); }); m.change('made', (tx) => { for (const e of els) tx.addRc(e); }); return m;
};

// ---------------------------------------------------------------- the sheet of an element
/** Its sheet, with the outline of the view, the outlines of the section and the dimensions told apart. */
const sheet = (e, paper = 'A3', which = 0) => {
  const m = modelOf([e].flat()), rb = Rd.rcBuild(m.state), it = rb.items[which], marks = Rd.mergeSchedule(Rb.bendingSchedule([]), rb).byElement.get(it.el.id);
  const s = Sh.elementSheet({ el: it.el, res: it.res, marks, notes: [], n: 1, total: 1 }, { paper: P.paperOf(paper), textWidth: Pdf.textWidth, w: (k, v) => I.t(k, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', apart: true, clear: true });
  const closed = s.items.filter((i) => i.k === 'path' && i.closed && i.w === 0.5).slice(0, -2), n = 1 + it.res.body.openings.length;   // the last two: the frame and the title block
  return { s, el: it.el, res: it.res, marks, ring: closed[0].pts, holes: closed.slice(1, n), cut: closed.slice(n).map((i) => i.pts), dims: (dir) => s.dims.filter((d) => d.dir === dir).map((d) => d.value), texts: s.items.filter((i) => i.k === 'text') };
};
/** What a sheet says of its bars: { n, bar, marks: every one its label means, short, long, times: 2 when it is for each face }. */
const said = (q) => q.texts.flatMap((t) => { const m = /^(?:U-bars at the edges: )?(\d+) (#\d+) (\d+[WS]\d+(?:(?: to |, )\d+[WS]\d+)*)(?:, (\d+) to (\d+))?(, each face|, top layer|, bottom layer)?$/.exec(t.s); if (!m) return []; const marks = m[3].split(', ').flatMap((s) => { const [a, b = a] = s.split(' to '), pre = a.match(/^\d+[WS]/)[0], [i, j] = [a, b].map((v) => Number(v.slice(pre.length))); return Array.from({ length: j - i + 1 }, (_, k) => pre + (i + k)); }); return [{ n: Number(m[1]), bar: m[2], marks, short: Number(m[4]), long: Number(m[5]), times: m[6] === ', each face' ? 2 : 1 }]; });
/** Each label: the bars of one layer and no other mark, how many and how long; all of them together: every bar once. */
const saysAll = (q, of) => {
  const l = said(q), layers = new Map(); for (const { group: g, mark } of q.marks) { const k = /^(f[12]|bot|top)-/.test(g.role) ? g.role : g.role + mark; if (!layers.has(k)) layers.set(k, []); layers.get(k).push({ g, mark }); }
  ok(l.length > 0 && l.every((s) => [...layers.values()].some((v) => { const long = v.map((x) => Math.round(x.g.length)); return v.reduce((t, x) => t + x.g.count, 0) === s.n && v[0].g.bar === s.bar && JSON.stringify([...new Set(v.map((x) => x.mark))].sort()) === JSON.stringify([...s.marks].sort()) && (s.marks.length === 1 || (Math.min(...long) === s.short && Math.max(...long) === s.long)); })), of + ': each label is one layer, with its marks, number and lengths', l);
  same(l.reduce((t, s) => t + s.n * s.times, 0), q.marks.reduce((t, x) => t + x.group.count, 0), of + ': every bar is in one label');
};
/** The place a text takes. */
const box = (t) => { const w = Pdf.textWidth(t.s, t.h, t.bold), a = t.align === 'center' ? -w / 2 : t.align === 'right' ? -w : 0; return t.rot ? [t.x - t.h * 0.72, t.y + a, t.x, t.y + a + w] : [t.x + a, t.y, t.x + a + w, t.y + t.h * 0.72]; };
const over = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const size = (pts) => [0, 1].map((k) => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k])));
/** Is a drawn outline this ring, at the scale of the sheet. */
const drawnAs = (q, ring) => q.ring.length === ring.length && ring.every(([u, v], i) => Math.hypot(q.ring[i][0] - q.ring[0][0] - (u - ring[0][0]) / q.s.scale, q.ring[i][1] - q.ring[0][1] - (v - ring[0][1]) / q.s.scale) < 1e-6);

const CASES = {
  rising: WALL({ tops: [3000, 4000], open: [DOOR, WINDOW] }), falling: WALL({ tops: [4000, 3000] }), gable: WALL({ tops: [3000, 3000, 3000, 4500], open: [DOOR, WINDOW] }), 'peak under the start': WALL({ b: [8000, 0], tops: [5000, 3000, 5000, 4500] }), 'peak under the end': WALL({ b: [8000, 0], tops: [3000, 5000, 3000, 4500] }),
  slanting: WALL({ a: [6000, 4000], b: [1000, -2000], tops: [3000, 4000] }), 'one face': WALL({ t: 150, faces: 1, tops: [3000, 3600] }), long: WALL({ b: [20000, 0], tops: [3000, 5000] }), tall: WALL({ b: [16000, 0], tops: [13000, 15000] }), 'long, falling': WALL({ b: [20000, 0], tops: [3600, 3000] }),
  'ten corners': SLAB({ outline: TEN, open: [{ x: -2500, y: 0, w: 1200, h: 900 }] }), steep: WALL({ b: [4000, 0], tops: [1000, 7000] }), 'steeper than 45 degrees, short': WALL({ b: [3000, 0], tops: [2000, 6000] }), 'two slopes, long': WALL({ b: [26000, 0], tops: [4000, 6000, 9000, 8000], open: [DOOR, WINDOW, { at: 12000, sill: 0, w: 4000, h: 4000 }] }), small: WALL({ b: [900, 0], tops: [600, 900] }),
  L: SLAB({ outline: ELL, open: [{ x: -2300, y: 1500, w: 900, h: 900 }, { x: 2000, y: -1500, w: 1000, h: 800 }] }), U: SLAB({ outline: YOU, rot: 30 }), 'not round its x, y': SLAB({ outline: ELL.map(([x, y]) => [x + 1500, y - 700]) }),
};
for (const [name, e] of Object.entries(CASES)) for (const paper of ['A3', 'A1']) {
  const q = sheet(e, paper), of = name + ', ' + paper, S = P.paperOf(paper);
  { // the line of a label ends in a dot on a bar
    const F = panelFrame(q.el), to = (p) => { const d = p.map((v, i) => v - F.O[i]), on = (a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2]; return [q.ring[0][0] + on(F.eu) / q.s.scale, q.ring[0][1] + on(F.ev) / q.s.scale]; }, bars = q.res.groups.flatMap((g) => g.polys.flatMap((pts) => pts.slice(1).map((p, i) => [to(pts[i]), to(p)])));
    const off = ([x, y], [a, b]) => { const u = b[0] - a[0], v = b[1] - a[1], l = u * u + v * v, k = l ? Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / l)) : 0; return Math.hypot(a[0] + u * k - x, a[1] + v * k - y); }, origin = O.ringOf(q.el)[0];
    const dots = q.s.items.filter((i) => i.k === 'circle' && i.fill && i.r === 0.45), lost = dots.filter((d) => !bars.some((b) => off([d.c[0] + origin[0] / q.s.scale, d.c[1] + origin[1] / q.s.scale], b) < 0.02));
    ok(dots.length > 0 && !lost.length, of + ': every dot of a label is on a bar', [dots.length, lost]);
  }
  ok(drawnAs(q, O.ringOf(q.el)), of + ': the outline is its shape'); ok(q.res.body.openings.length === q.holes.length, of + ': with its openings');
  same([...q.s.labels].sort(), q.marks.map((m) => m.mark).sort(), of + ': every mark is written'); saysAll(q, of);
  const pts = q.s.items.flatMap((i) => (i.k === 'path' ? i.pts : i.k === 'circle' ? [i.c] : [[i.x, i.y]])); ok(pts.every(([x, y]) => x >= 10 - 1e-9 && x <= S.w - 10 + 1e-9 && y >= 10 - 1e-9 && y <= S.h - 10 + 1e-9), of + ': all of it on the paper', pts.filter(([x, y]) => !(x >= 10 && x <= S.w - 10 && y >= 10 && y <= S.h - 10)).slice(0, 3));
  const boxes = q.texts.map((t) => [t.s, box(t)]), hit = boxes.flatMap(([s, x], i) => boxes.slice(i + 1).filter(([, y]) => over(x, y)).map(([r]) => s + ' / ' + r)); ok(!hit.length, of + ': no text on another', hit);
  const lead = q.s.items.filter((i) => i.k === 'path' && i.w === 0.13).flatMap((i) => i.pts.slice(1).map((c, k) => [i.pts[k], c])), through = ([c, d], x) => Array.from({ length: 199 }, (_, k) => [0, 1].map((j) => c[j] + (d[j] - c[j]) * (k + 1) / 200)).some((r) => r[0] > x[0] && r[0] < x[2] && r[1] > x[1] && r[1] < x[3]), struck = boxes.filter(([s, x]) => !/^\d+$/.test(s) && lead.some((l) => through(l, x))); ok(!struck.length, of + ': no line to a bar goes through a mark or a label', struck.map(([s]) => s));
  // the marks at the bars: outside the concrete where a bar ends at its edge
  const own = q.texts.filter((t) => t.h === 2 && /^\d+[WS]\d+$/.test(t.s)), many = new Map(); for (const { group: g, mark } of q.marks) if (/^(f1|bot|top)-/.test(g.role)) { if (!many.has(g.role)) many.set(g.role, []); many.get(g.role).push({ g, mark }); }
  for (const [role, v] of many) if (new Set(v.map((x) => x.mark)).size > 1) { const n = v.map((x) => Number(x.mark.replace(/^\d+[WS]/, ''))), long = v.reduce((c, d) => (d.g.length > c.g.length ? d : c)), pre = long.mark.match(/^\d+[WS]/)[0]; ok([pre + Math.min(...n), pre + Math.max(...n), long.mark].every((m) => own.some((t) => t.s === m)), of + ', ' + role + ': the first, the last and the longest have their mark at the bar', [Math.min(...n), Math.max(...n), long.mark, own.map((t) => t.s)]); }
  ok(own.every((t) => q.marks.some((m) => m.mark === t.s)), of + ': no mark that is not of it');
}
{
  const r = sheet(CASES.rising), g = sheet(CASES.gable), p = sheet(CASES['peak under the start']), e = sheet(CASES['peak under the end']);
  same(r.dims('v'), [2100, 900, 900, 1200, 1900, 3000, 4000, 3500], 'a slope: the door and the window, the height at the start, at the end, and where the section is'); same(r.dims('h'), [1000, 900, 1600, 1200, 1300, 6000, 200], 'and where they are along it, and its length'); same(g.dims('v'), [2100, 900, 900, 1200, 900, 3000, 3000, 4500, 4500], 'a gable: its openings, both ends and the peak'); same(g.dims('h'), [1000, 900, 1600, 1200, 1300, 6000, 3000, 3000, 200], 'and where the peak is');
  same(p.dims('v'), [5000, 3000, 4500, 4600], 'a peak lower than the start'); same(p.dims('h'), [8000, 5000, 3000, 200], 'and its place'); same(e.dims('v'), [3000, 5000, 4500, Math.round(O.topAt(e.el, 4000))], 'lower than the end');
  // the line from the peak to its figure does not go through the wall
  for (const [n, q] of Object.entries({ gable: g, start: p, end: e })) {
    const [, , at, peak] = q.el.tops, y = q.ring[0][1] + peak / q.s.scale, x = q.ring[0][0] + at / q.s.scale, l = q.s.items.filter((i) => i.k === 'path' && i.w === 0.18 && i.pts.length === 2 && i.pts.every((c) => Math.abs(c[1] - y) < 1e-6) && Math.min(...i.pts.map((c) => Math.abs(c[0] - x))) < 1.5);
    ok(l.length === 1 && [0.1, 0.3, 0.5, 0.7, 0.9].every((k) => { const c = l[0].pts[0][0] + (l[0].pts[1][0] - l[0].pts[0][0]) * k, u = (c - q.ring[0][0]) * q.s.scale; return u < 0 || u > 8000 || O.topAt(q.el, u) <= peak; }), n + ': the line to the peak stays over the wall', l.map((i) => i.pts));
  }
}
{
  // the section: as high as the wall is there, only where there is concrete
  const cuts = (e) => { const q = sheet(e), ratio = Number(q.texts.find((t) => /^Section/.test(t.s)).s.match(/1:(\d+)/)[1]); return q.cut.map((c) => size(c).map((v) => Math.round(v * ratio))); };
  same(cuts(CASES.rising), [[200, 3500]], 'the wall where it is cut'); same(cuts(CASES.gable), [[200, 4500]], 'at the peak'); same(cuts(CASES.falling), [[200, 3500]], 'the other way');
  same(cuts(WALL({ tops: [3000, 4000], open: [{ at: 2500, sill: 0, w: 1000, h: 2100 }] })), [[200, 1400]], 'through a door: what is over it'); same(cuts(WALL({ tops: [3000, 4000], open: [{ at: 2500, sill: 900, w: 1000, h: 1200 }] })), [[200, 900], [200, 1400]], 'through a window: under and over it');
  same(cuts(CASES.U), [[2500, 200], [2500, 200]], 'a U: two pieces'); same(sheet(CASES.U).dims('h'), [2500, 3000, 2500, 8000, 2500, 2500], 'each with its dimension, after those of the corners'); same(cuts(SLAB({ outline: YOU, open: [{ x: -2800, y: 0, w: 800, h: 800 }] })), [[800, 200], [900, 200], [2500, 200]], 'an opening in the way');
  same(cuts(SLAB({ outline: [[-4000, -3000], [4000, -3000], [4000, 1000], [2000, 3000], [-4000, 3000]] })), [[8000, 200]], 'a cut corner elsewhere: all of it');
  // every cut bar of the section is in the concrete
  for (const [n, e] of Object.entries(CASES)) { const q = sheet(e), dots = q.s.items.filter((i) => i.k === 'circle' && i.r !== 0.45); ok(dots.length > 3 && dots.every(({ c }) => q.cut.some((l) => { const xs = l.map((p) => p[0]), ys = l.map((p) => p[1]); return c[0] > Math.min(...xs) && c[0] < Math.max(...xs) && c[1] > Math.min(...ys) && c[1] < Math.max(...ys); })), n + ': the bars in the section are in its concrete'); }
}
{
  // laps: of bars that lie over the top at their place, with a line to one of them, once for the two faces; of upright ones beside the wall at their height
  const q = sheet(CASES.tall), k = q.s.scale, x0 = q.ring[0][0], y0 = q.ring[0][1], laps = q.texts.filter((t) => /^lap /.test(t.s)), up = laps.filter((t) => t.x > x0 + 16000 / k), lying = laps.filter((t) => !up.includes(t));
  ok(new Set(q.res.laps.map((l) => l.role)).size === 5, 'laps of every kind', q.res.laps.map((l) => l.role)); ok(lying.length === 2 && new Set(lying.map((t) => t.s)).size === 2, 'the horizontals and the bar along the slope, once each', lying.map((t) => t.s));
  const dots = q.s.items.filter((i) => i.k === 'circle' && i.r === 0.45).map((i) => (i.c[0] - x0) * k); ok(dots.filter((x) => Math.abs(x - 8000) < 420).length >= 2 && lying.every((t) => (t.y - y0) * k > O.topAt(q.el, 8000) - 1500), 'over the top, with a line to where they are', dots); ok(up.length === 1 && Math.abs((up[0].y - y0) * k - 7486) < 3 * k, 'the others beside the wall, once');
}

{
  // ranges: only where nothing is missing between them
  same(Ss.markRuns(['4W3', '4W5', '4W4', '4W10', '4W8', '4W9', '4W12', '4W3']), [['4W3', '4W4', '4W5'], ['4W8', '4W9', '4W10'], ['4W12']], 'runs of marks'); same(Ss.markRuns(['5W1', '4W2', 'M-01', 'M-02', 'A']), [['5W1'], ['4W2'], ['M-01'], ['M-02'], ['A']], 'another size, and marks that are no plain numbers, by themselves');
  // two walls that share some lengths: the second has marks of the first and new ones between which others lie
  const two = [WALL({ tops: [3000, 4000] }), WALL({ a: [0, 9000], b: [6000, 9000], tops: [2600, 3600] }), WALL({ a: [0, 18000], b: [6000, 18000], tops: [3000, 3000, 3000, 4500] })];
  for (const i of [0, 1, 2]) saysAll(sheet(two, 'A3', i), 'wall ' + (i + 1) + ' of three'); ok(sheet(two, 'A3', 1).texts.some((t) => / to .*, \d+[WS]\d+|\d+[WS]\d+, \d+[WS]/.test(t.s)), 'one of them has marks that are apart', said(sheet(two, 'A3', 1)));
  // the note at the peak
  const note = (e) => sheet(e).texts.some((t) => /stop at the higher point/.test(t.s)); ok(note(CASES.gable), 'a gable: its two bars are not joined'); ok(!note(CASES.rising) && !note(CASES.L), 'one slope or none: nothing');
}
{
  // corners of a slab: each has both its places in the lines of dimensions, from the corner itself, and each line adds up
  const all = (ring, name) => {
    const [U, V] = size(ring), c = Ss.cornerLines(ring, U, V), n = ring.length;
    const holds = (k, [u, v]) => { const at = [u, v][k], other = [u, v][1 - k], q = [...c[k ? 'v' : 'u'].low, ...c[k ? 'v' : 'u'].high]; if (at < 0.5 || at > [U, V][k] - 0.5) return true; if (q.some((r) => Math.abs(r.at - at) < 0.5 && Math.abs(r.from - other) < 0.5)) return true; return ring.some((p, i) => { const r = ring[(i + 1) % n]; return Math.abs(p[k] - r[k]) < 0.5 && [p, r].some((s) => s[0] === u && s[1] === v) && q.some((x) => Math.abs(x.at - at) < 0.5); }) || q.some((r) => Math.abs(r.at - at) < 0.5); };
    ok(ring.every((p) => holds(0, p) && holds(1, p)), name + ': every corner', [ring, c]); ok([['u', U], ['v', V]].every(([d, l]) => ['low', 'high'].every((s) => !c[d][s].length || (c[d][s][0].at === 0 && Math.abs(c[d][s].at(-1).at - l) < 1e-6 && c[d][s].every((q, i, a) => !i || q.at > a[i - 1].at)))), name + ': from end to end', c);
    return c;
  };
  const box0 = (l) => { const x = Math.min(...l.map((p) => p[0])), y = Math.min(...l.map((p) => p[1])); return l.map((p) => [p[0] - x, p[1] - y]); };
  const L = all(box0(ELL), 'L'), U = all(box0(YOU), 'U'); same(L.u.high.map((q) => [q.at, q.from, q.across]), [[0, 6000, false], [3500, 6000, false], [8000, 3000, false]], 'an L: over it, where its inner corner is seen from'); same([L.u.low, L.v.low], [[], []], 'nothing twice'); same(L.v.high.map((q) => q.at), [0, 3000, 6000], 'and beside it'); same(U.u.high.map((q) => q.at), [0, 2500, 5500, 8000], 'a U');
  ok(U.v.high.some((q) => q.at === 2000 && q.across) || U.v.low.some((q) => q.at === 2000 && q.across), 'the bottom of its notch is seen from no side: its line goes over the slab');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let tried = 0;
  for (let i = 0; i < 400; i++) { const n = 3 + Math.floor(rnd() * 12), r = O.cleanOutline(Array.from({ length: n }, (_, k) => { const a = 2 * Math.PI * (k + rnd() * 0.8) / n, l = 1500 + rnd() * 5000; return [Math.round(l * Math.cos(a)), Math.round(l * Math.sin(a))]; })); if (!r.outline) continue; tried++; const was = fail; all(box0(r.outline), 'drawn at random ' + i); if (fail > was) break; } ok(tried > 200, 'enough of them', tried);
  { const plain = { ...CASES.L, open: [] }; same(sheet(plain).dims('h'), [3500, 4500, 8000, 3500], 'on the sheet: along'); same(sheet(plain).dims('v'), [3000, 3000, 6000, 200], 'and across'); }
  same(sheet(CASES.L).dims('h'), [5500, 1000, 1500, 1250, 900, 1350, 4500, 3500, 4500, 8000, 3500], 'with openings: theirs nearest the concrete, along'); same(sheet(CASES.L).dims('v'), [1100, 800, 1100, 3000, 3000, 3000, 4050, 900, 1050, 6000, 200], 'and across');
  // many corners: the figures do not stand on one another
  const round = Array.from({ length: 40 }, (_, k) => [Math.round(4000 * Math.cos(k * Math.PI / 20)), Math.round(3000 * Math.sin(k * Math.PI / 20))]), q = sheet(SLAB({ outline: round })), fig = q.texts.filter((t) => /^\d+$/.test(t.s)).map(box); ok(!fig.some((x, i) => fig.slice(i + 1).some((y) => over(x, y))), 'a slab of 40 corners: its figures are apart'); saysAll(q, '40 corners');
}

// ---------------------------------------------------------------- the dimensions of the openings
{
  const OPENINGS = {
    ...Object.fromEntries(['rising', 'gable', 'ten corners', 'two slopes, long', 'L'].map((k) => [k, CASES[k]])),
    'at both ends, and small gaps': WALL({ tops: [3000, 4000], open: [{ at: 25, sill: 900, w: 800, h: 1200 }, { at: 885, sill: 900, w: 400, h: 1200 }, { at: 5100, sill: 0, w: 860, h: 2100 }] }),
    'one over the other': WALL({ tops: [6000, 7000], open: [{ at: 1000, sill: 0, w: 900, h: 2100 }, { at: 700, sill: 3500, w: 1500, h: 1200 }, { at: 3500, sill: 900, w: 1200, h: 1200 }, { at: 3500, sill: 3500, w: 1200, h: 1200 }] }),
    'high in a gable': WALL({ b: [8000, 0], tops: [3000, 3000, 4000, 5000], open: [{ at: 3500, sill: 3200, w: 1000, h: 800 }, { at: 600, sill: 900, w: 1000, h: 1200 }, { at: 3400, sill: 0, w: 1200, h: 2400 }] }),
    'a U, turned': SLAB({ outline: YOU, rot: 30, open: [{ x: -2800, y: 1000, w: 800, h: 800 }, { x: 2800, y: 1000, w: 800, h: 800 }, { x: 0, y: -2000, w: 1000, h: 600 }] }),
  };
  for (const [name, e] of Object.entries(OPENINGS)) {
    // the chains: each opening has both its sides in one of each direction, from the opening itself; each goes from end to end
    const el = Rd.cleanOne(e), F = panelFrame(el), c = Ss.openingLines(F.ring, F.openings, { U: F.U, V: F.V, wall: el.kind === 'wall' });
    for (const [d, i, l] of [['u', 0, F.U], ['v', 1, F.V]]) {
      const chains = [...c[d].low, ...c[d].high]; ok(F.openings.every((o) => chains.some((q) => q.some((x, k) => k && Math.abs(q[k - 1].at - o[i]) < 0.01 && Math.abs(x.at - o[i + 2]) < 0.01))), name + ': every opening has its size, ' + d, chains);
      ok(chains.every((q) => Math.abs(q[0].at) < 0.01 && q.every((x, k) => !k || x.at > q[k - 1].at) && (Math.abs(q.at(-1).at - l) < 0.01 || (el.kind === 'wall' && i))), name + ': from end to end, ' + d, chains);
    }
    for (const paper of ['A3', 'A1']) {
      const q = sheet(e, paper), of = name + ', ' + paper, S = P.paperOf(paper), fig = q.texts.filter((t) => /^\d+$/.test(t.s) && t.h === 2.2), at = q.texts.map((t) => [t, box(t)]);
      ok(el.open.every((o) => q.dims('h').includes(o.w) && q.dims('v').includes(o.h)), of + ': the sizes are written', q.s.dims);
      ok(!fig.some((t) => at.some(([r, b]) => r !== t && over(box(t), b))), of + ': no figure on another text');
      const lines = q.s.items.filter((i) => i.k === 'path' && !i.closed && (i.w === 0.18 || i.w === 0.13)).flatMap((i) => i.pts.slice(1).map((p, k) => [i.pts[k], p])), cut = ([a, b], x) => Array.from({ length: 399 }, (_, k) => [0, 1].map((j) => a[j] + (b[j] - a[j]) * (k + 1) / 400)).some((p) => p[0] > x[0] && p[0] < x[2] && p[1] > x[1] && p[1] < x[3]);
      const struck = fig.filter((t) => lines.some((l) => cut(l, box(t)))).map((t) => t.s); ok(!struck.length, of + ': no line through a figure', struck);
      ok(q.s.items.flatMap((i) => (i.k === 'path' ? i.pts : [])).every(([x, y]) => x >= 10 - 1e-9 && x <= S.w - 10 + 1e-9 && y >= 10 - 1e-9 && y <= S.h - 10 + 1e-9), of + ': on the paper');
    }
  }
  // edges at half millimetres: the figures of a line add up to the whole, and an opening has its own size
  for (const [w, x] of [[1293, -2170], [901, -2300], [777, -1850]]) { const q = sheet(SLAB({ outline: ELL, open: [{ x, y: 1500, w, h: 901 }] })), h = q.dims('h'), v = q.dims('v'), i = h.indexOf(w), j = v.indexOf(901); ok(i > 0 && h[i - 1] + w + h[i + 1] === 3500 && j > 0 && v[j - 1] + 901 + v[j + 1] === 6000, 'an opening ' + w + ' wide: its line adds up', [h, v]); }
  // the figure of the thickness does not stand on its own ticks
  { const q = sheet(CASES.L, 'A3'), t = q.texts.find((x) => x.s === '200' && x.rot), b = box(t), ticks = q.s.items.filter((i) => i.k === 'path' && i.w === 0.35 && i.pts.length === 2 && Math.abs(i.pts[1][0] - i.pts[0][0] - 1.8) < 1e-6).map((i) => [i.pts[0][0], i.pts[0][1], i.pts[1][0], i.pts[1][1]]); ok(!ticks.some((k) => over(b, k)), 'the thickness of a thin slab stands clear of its ticks', [b, ticks.filter((k) => over(b, k))]); }
  // openings in one row share a line
  const row = panelFrame(Rd.cleanOne(OPENINGS.rising)), one = Ss.openingLines(row.ring, [[700, 900, 1900, 2100], [2700, 900, 3900, 2100], [4400, 900, 5600, 2100]], { U: 6000, V: 4000, wall: true }); same([one.u.low.length + one.u.high.length, one.v.low.length + one.v.high.length], [1, 1], 'three windows in a row: one line along, one up');
  // the thickness of a slab stands beside its section, also where the cut goes through an inner edge
  for (const [n, e] of Object.entries({ L: CASES.L, turned: { ...CASES.L, rot: 30 }, U: CASES.U })) { const q = sheet(e), t = q.texts.filter((x) => x.s === '200' && x.rot), left = Math.min(...q.cut.flat().map((p) => p[0])); ok(t.length === 1 && t[0].x < left && left - t[0].x < 9, n + ': the thickness is beside the concrete', [t.map((x) => x.x), left]); }
}

// ---------------------------------------------------------------- the place of its sign
{
  const at = (e) => { const m = modelOf([e]), el = m.state.rc.elements[0], F = panelFrame(el), p = Rd.rcAnchor(m.state, { kind: 'rc', id: el.id }), d = p.map((v, i) => v - F.O[i]), dot = (a) => a.reduce((s, v, i) => s + v * d[i], 0); return { el, F, uv: [dot(F.eu), dot(F.ev)] }; };
  for (const [n, e] of Object.entries(CASES)) { const { el, uv: [u, v] } = at(e), ring = O.ringOf(el); ok(O.ringSpans(ring, 'u', v).some(([a, b]) => u > a + 50 && u < b - 50), n + ': its sign is on it', [u, v]); }
  const { F, uv } = at(SLAB()); same(uv.map(Math.round), [F.U / 2, F.V / 2], 'of a rectangle in the middle');
}

// ---------------------------------------------------------------- what changed since the last issue
{
  const print = (e) => [...rcPrints(modelOf([e]).state).values()][0], wall = (tops, more) => print(WALL({ tops, ...more })), slab = (outline) => print(SLAB({ outline }));
  ok(wall([3000, 4000]) !== wall([3500, 4000]), 'the lower end of a wall'); ok(wall([3000, 4000]) !== print(WALL({ z1: 4000 })), 'a level one of the same height'); ok(wall([3000, 4000]) !== wall([4000, 3000]), 'the other way'); ok(wall([3000, 3000]) === print(WALL()), 'level again: as it was');
  ok(slab(ELL) !== slab(ELL.map(([x, y]) => [x === -500 ? -400 : x, y])), 'a corner of a slab whose box stays'); ok(slab(ELL) !== print(SLAB()), 'and a rectangle'); ok(slab([[-4000, -3000], [4000, -3000], [4000, 3000], [-4000, 3000]]) === print(SLAB()), 'which is none by points');
}

// ---------------------------------------------------------------- the general plans
const plan = (els) => { const m = modelOf(els, true), b = build(m.state); b.rc = Rd.rcBuild(m.state); const k = Mk.markParts(b, {}); k.footingMark = Mk.markFootings(m.state.footings, {}); const s = D.drawingSet(m.state, b, k, {}).sheets.find((q) => q.id === 'plan:Roof'); return { s, items: s.items.filter((i) => i.rl === 'concrete'), texts: s.items.filter((i) => i.k === 'text') }; };
const len = (i, from = 0) => { const l = i.closed ? [...i.pts, i.pts[0]] : i.pts; return l.slice(1).reduce((t, p, k) => t + Math.hypot(p[0] - l[k][0], p[1] - l[k][1]), from); };
/** How much of the lines of the beams is drawn, whole and dashed, in millimeters of the building. */
const beams = (els) => { const q = plan(els), k = Number(String(q.s.scale ?? q.texts.map((t) => t.s).find((t) => /1:\d+/.test(t))).match(/(\d+)\s*$/)[1]), sum = (w, dash) => Math.round(q.items.filter((i) => i.k === 'path' && i.w === w && !!i.dash === dash).reduce((t, i) => len(i, t), 0) * k); return [sum(0.35, false), sum(0.18, true)]; };
{
  // a beam over a wall that was cut to its slope: 400 deep square to it, and going on past both ends
  const up = 400 * Math.hypot(1, 1 / 6), over = (y, lift = 0) => BEAM([-600, y, 2900 + up + lift], [6600, y, 4100 + up + lift]), all = 2 * (7200 + 300), T = { tops: [3000, 4000] }, hid = 2 * 6000;
  near(beams([WALL(T), over(0)])[0], all, 5, 'a beam on the slope of its wall is drawn whole'); near(beams([WALL({ a: [6000, 0], b: [0, 0], tops: [4000, 3000] }), over(0)])[0], all, 5, 'also where the wall was drawn the other way'); near(beams([WALL(T), BEAM([6600, 0, 4100 + up], [-600, 0, 2900 + up])])[0], all, 5, 'or the beam');
  near(beams([WALL({ ...T, t: 400 }), over(0)])[0], all, 5, 'on a wall wider than it'); near(beams([WALL({ ...T, t: 400 }), over(0, -100)])[0], all - hid, 20, 'a beam that lies in the wall is hidden there'); near(beams([WALL({ z1: 4000, t: 400 }), over(0)])[0], all - hid, 20, 'in a level one of the same height it is as before');
  // across a gable, high up and near the end: the beam goes from side to side over it, under it only where the wall is higher
  const G = { tops: [3000, 3000, 3000, 4500], t: 400 }, cross = (x, top) => beams([WALL(G), BEAM([x, -1500, top], [x, 1500, top])])[0], whole = 2 * (3000 + 300);
  near(cross(3000, 4300), whole - 800, 10, 'across the high part, in it: hidden'); near(cross(5700, 3500), whole, 5, 'across the low part, on it: drawn'); near(cross(5700, 3300), whole - 800, 10, 'or in it'); near(cross(5000, 3900), whole, 5, 'one whose wall goes under it on one side: drawn');
}
{
  const at = (more) => SLAB({ x: 4000, y: 3000, outline: ELL, ...more }), all = 2 * (1500 + 300), under = beams([at(), BEAM([1000, 1000, 3000], [2500, 1000, 3000])]), beside = beams([at(), BEAM([5000, 5000, 3000], [6500, 5000, 3000])]);
  near(under[1], all, 5, 'a beam under a slab by points is dashed'); ok(under[0] === 0, 'all of it'); near(beside[0], all, 5, 'one in its empty corner is not'); ok(beside[1] === 0, 'none of it');
  const part = beams([at(), BEAM([2000, 4500, 3000], [6000, 4500, 3000])]); near(part[1], 2 * 1500 + 300, 10, 'one that comes out of it: only under it');
  // its outline and its name
  const inRing = (p, l) => { let on = false; l.forEach((a, i) => { const b = l[(i + 1) % l.length]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1])) on = !on; }); return on; };
  for (const [n, e] of Object.entries({ L: at({ name: 'L-1' }), 'L with an opening in its middle': at({ name: 'L-1', open: [{ x: -1200, y: -700, w: 1000, h: 1000 }] }), U: SLAB({ name: 'L-1', outline: YOU }), 'turned U': SLAB({ name: 'L-1', outline: YOU, rot: 37 }) })) {
    const q = plan([e]), line = q.items.find((i) => i.k === 'path' && i.w === 0.25 && i.closed), t = q.texts.find((i) => /^L-1 /.test(i.s)), w = t && Pdf.textWidth(t.s, t.h) / 2;
    ok(line?.pts.length === e.outline.length, n + ': its outline', line?.pts.length); ok(t && [-w, 0, w].every((d) => [0, t.h * 0.7].every((h) => inRing([t.x + d, t.y + h], line.pts))), n + ': its name is in it', t && [t.x, t.y]);
    if (e.open) { const hole = q.items.filter((i) => i.k === 'path' && i.w === 0.25 && i.closed)[1]; ok(hole && ![-w, 0, w].some((d) => inRing([t.x + d, t.y + 0.8], hole.pts)), n + ': not over the opening'); }
  }
}

console.log(`rc-shape-sheets: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
