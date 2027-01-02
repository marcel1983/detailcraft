/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/confined-sheet.js — the drawing of a confined wall (confined.js): elevation with its castillos, dalas, ties and courses, plan of its castillos, sections and details 1:10, tables and notes. No DOM.
 *
 *   confinedSheets(kit, state, built, w, i) → [sheet] or null      as masonrySheets (mas-sheet.js): kind 'masonry', ids 'mas:<id>', 'mas:<id>:2' …, numbers MW-01, MW-01.2 …
 *   confinedRef(state, built, w) → text      what these sheets depend on besides the model: the wall, those its castillos depend on, the types of both and the masonry code of the project
 *
 * No place, length or rule is worked out here: they come from confinedOf, the bars and their marks from rcBuild (built.rc). Every sheet says what is not checked, and the code, its edition and the class of building.
 * The view: the first of SCALES at which the wall fits and a course and a piece can still be told; else parts at 1:50, cut at the middle of a castillo, which is on both. Sections and details are always 1:10 (FIG): they go under the
 * view when all of them have room there, else on sheets that follow. No word is written over another: each has a box, and lines are drawn last and stop beside the words. What has no place is named in a note.
 */
import { t } from '../i18n.js';
import { textWidth } from '../pdf.js';
import { lenText, tenthText, areaText, unitText, dimStyle } from '../dim-style.js';
import { sheetScale } from '../sheet-context.js';
import { tessellate } from '../rc/bars.js';
import { NTCM, RULES, TOOTH } from '../codes/ntcm-2023.js';
import { confinedOf, confinedCount, confinedFill, confinedQty, neighbours, frameOf, barFor, FIRST_TIE } from './confined.js';
import { PLAIN_FY } from './confined-rec.js';
import { checkText, codeNotes } from './confined-words.js';
import { homeBars } from './confined-body.js';
import { courseLines } from './mas-body.js';
import { masName, mortarText } from './mas-words.js';
import { toVerify } from './mas-pieces.js';
import { sheetNo, letterOf, within, on, beside, crosses, meets, holds, wrap, uniq, steps } from './mas-sheet.js';   // one way to letter, to keep words clear of each other and to draw beside them

const SCALES = [20, 25, 50], LOW = 1.2, SHORT = 2, TIES = 0.8, FIG = 10;   // mm on paper: the least pitch of the courses, the least piece and the least pitch of ties that are drawn
const SIDE = 92, GAP = 6, LEFT = 8, RIGHT = 17, DIMS = 16, PLAN = 34.7, SMALL = 300;   // as in mas-sheet.js; PLAN: what the plan over the elevation takes besides the thickness of the wall
const THIN = { w: 0.13 }, JOINT = { w: 0.13 }, EDGE = { w: 0.5 }, OPEN = { w: 0.3 }, BODY = { w: 0.3 }, OTHER = { w: 0.25, dash: [2, 1] }, CUT = { w: 0.09 }, TIE = { w: 0.1 }, BAR = { w: 0.35 }, MATCH = { w: 0.25, dash: [8, 1.5, 1, 1.5] }, H = 2.1, NUM = 1.8, STROKES = 2.6, E = 0.5, YD3 = 0.764554857984;

const OWN = new Set(['foot', 'no-class', 'no-code', 'cross', 'door-dala', 'sill', 'lintel']);   // notes of confined.js that the sheet has in words of its own
const keyOf = (l, h) => Math.round(l) + 'x' + Math.round(h);
const whole = (state, built) => built?.whole?.state || state, barText = (b) => (b === '1/4' ? '1/4"' : b);

export function confinedRef(state, built, w) {
  const S = whole(state, built), all = S.masonry || [], C = confinedOf(w, all); return JSON.stringify([w, neighbours(w, all), [...C.ks, ...C.ds].map((p) => p.type), C.shared.map((s) => typeAt(s, all)), S.codes?.masonry ?? null]);
}
const ownerOf = (s, all) => { const v = all.find((x) => x.id === s.of); return v ? confinedOf(v, all).ks.find((k) => k.id === s.k) : null; }, typeAt = (s, all) => ownerOf(s, all)?.type || '';

const pairs = (pts) => pts.slice(1).map((p, k) => [pts[k], p]);

export function confinedSheets(kit, state, built, w, i = 0) {
  const J = whole(state, built), all = J.masonry || [], C = confinedOf(w, all), conf = w.conf, { L, H: high, t: thick } = C; if (!C.panels.length && !C.ks.length) return null;
  const A = kit.area(), wide = A.x1 - A.x0, small = wide < SMALL, name = masName(w, all), no = sheetNo(w, all), { l, h } = w.piece, pitch = h + w.joint, open = w.open || [], out = [], lost = [], tags = new Map();
  const frame = frameOf(w), o0 = frame.at(0, 0, 0), axis = (p) => p.map((v, k) => v - o0[k]), T0 = axis(frame.at(1, 0, 0)), N0 = axis(frame.at(0, 1, 0)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], local = (p) => { const d = axis(p); return [dot(d, T0), dot(d, N0), d[2]]; };
  const shared = C.shared.map((s) => ({ ...s, type: typeAt(s, all) })), posts = [...C.ks, ...shared.map((s) => ({ ...s, other: true }))].sort((a, b) => a.x0 - b.x0), X0 = Math.min(0, ...posts.map((k) => k.x0)), X1 = Math.max(L, ...posts.map((k) => k.x1)), fullD = C.ds.filter((d) => d.opening === undefined);

  // ---- the pieces of all panels, and the count with its letters
  const count = confinedCount(w, all), cutRows = [...count.cuts].map((q) => ({ l: q.l, h: q.h, n: q.n })).sort((a, b) => b.h - a.h || b.l - a.l).map((q, k) => ({ ...q, letter: letterOf(k) })), lettered = new Map(cutRows.map((q) => [keyOf(q.l, q.h), q]));
  const walls = C.panels.map((P) => ({ P, lined: courseLines(P.w, P.lay), courses: P.lay.courses.map((c) => ({ z0: c.z0 + P.z0, z1: c.z1 + P.z0, pieces: c.pieces.map((p) => ({ kind: p.kind, x0: p.x0 + P.x0, x1: p.x1 + P.x0, z0: p.z0 + P.z0, z1: p.z1 + P.z0 })) })) }));

  // ---- the bars, by the castillo or dala they are in, in the wall's own axes
  const R = built?.rc, item = R?.masonry?.find((q) => q.el.id === w.id), barsOf = new Map(), marks = new Map(), dia = (b) => barFor(b)?.db || 10;
  for (const q of all) for (const x of R?.schedule?.byElement?.get(q.id) || []) marks.set(x.group, x.mark);
  for (const b of homeBars(item)) (barsOf.get(b.home) || barsOf.set(b.home, []).get(b.home)).push({ ...b, tie: /t$/.test(b.group.role) });
  const markText = (l) => [...new Set(l.map((b) => marks.get(b.group)).filter(Boolean))].join(', '), line3 = (b, by = local) => tessellate(b.pts, b.group.rc).map(by);

  // ---- what is said
  const cls = conf.class ? t('mas.conf.dwg.class.' + conf.class) : t('mas.conf.dwg.class.none'), K0 = C.ks[0], fact = (k, v) => t('mas.conf.dwg.' + k, v), codeSaid = codeNotes(J).join(' ');
  const head = [fact('head', { code: NTCM.name, cls, no })], laps = [...C.ks.flatMap((k) => k.laps.map((q) => q.z1 - q.z0))], lapsD = C.ds.flatMap((d) => d.laps.map((q) => q.x1 - q.x0)), lengths = (q) => [...new Set(q.map(Math.round))].sort((a, b) => a - b).map(lenText).join(', ');
  const unsolved = C.crossings.filter((c) => !c.done).map((c) => all.find((x) => x.id === c.with)).filter(Boolean).map((v) => masName(v, all)), notes0 = new Map(C.checks.filter((c) => c.status === 'note').map((c) => [c.id, c]));
  const problems = [...new Set(C.checks.filter((c) => c.status === 'not' || (c.status === 'note' && !OWN.has(c.id))).map((c) => checkText(c, all)))], fills = confinedFill(w, all), fillOf = (k) => [...new Set(fills.filter((f) => f[k] !== undefined).map((f) => f[k]))].sort((a, b) => a - b).map((n) => fact('fill.' + k, { n: n + 1, h: lengths(fills.filter((f) => f[k] === n).map((f) => f.h)) })), onTop = fills.filter((f) => f.over === undefined && f.under === undefined).map((f) => f.h);
  const facts = [
    t('mas.dwg.size', { l: lenText(L), h: lenText(high), t: lenText(thick) }) + (X1 - X0 > L + 1 ? ' ' + fact('ends', { l: lenText(X1 - X0) }) : ''),
    t('mas.dwg.piece', { piece: [thick, h, l].map(tenthText).join(' x '), joint: tenthText(w.joint), head: tenthText(w.head), bond: t(w.bond === 'stack' ? 'mas.dwg.bond.stack' : 'mas.dwg.bond.running') }), ...(toVerify(w.piece) ? [t('mas.verify')] : []),
    codeSaid, cls, fact('steel', { fc: conf.fc, fy: conf.fy }) + ([conf.k.tie, conf.d.tie].includes('1/4') ? ' ' + fact('steel.plain', { fy: PLAIN_FY }) : ''), fact('cover.note', { c: tenthText(conf.k.cover) }), fact('hooks', { d: unitText(tenthText(35) + ' mm') }) + (conf.foot?.hook === 180 ? ' ' + fact('hooks.180') : ''), fact('first', { d: lenText(FIRST_TIE) }),
    laps.length ? fact('lap.k', { l: lengths(laps) }) + (conf.k.lap ? '' : ' ' + fact('lap.rule')) : fact('lap.none'), ...(lapsD.length ? [fact('lap.d', { l: lengths(lapsD) }) + (conf.d.lap ? '' : ' ' + fact('lap.rule'))] : []),
    fact('order'), fact('inside'), fact(conf.edge ? 'edge.' + conf.edge : 'edge.none', { d: tenthText(TOOTH), clause: RULES.toothed.clause }), fact('pipes', { clause: NTCM.name + ', ' + RULES.pipes.clause }),
    ...(C.openings.some((q) => q.framed) ? [fact('lintel', { clause: NTCM.name + ', ' + RULES.sill.clause })] : []), ...(notes0.has('door-dala') ? [fact('door')] : []),
    conf.foot ? fact('foot', { into: lenText(conf.foot.into) }) + (conf.foot.hook ? ' ' + fact('foot.hook', { a: conf.foot.hook }) : '') : fact('foot.none'),
    ...(shared.length ? [fact('shared', { names: [...new Set(shared.map((s) => all.find((x) => x.id === s.of)).filter(Boolean).map((v) => masName(v, all)))].join(', ') })] : []), ...(unsolved.length ? [fact('cross', { names: unsolved.join(', ') })] : []),
    ...(cutRows.length ? [t('mas.dwg.cut')] : []), ...(onTop.length ? [fact('fill', { h: lengths(onTop) })] : []), ...fillOf('under'), ...fillOf('over'), ...problems, t('mas.limits'),
  ];   // always in this order

  // ---- the scale, and the parts of a wall that is too long for one sheet
  const over = (list) => Math.max(0, kit.wrapped(list.join(' '), wide - 4, H).length - 3) * 3, tall = (rows) => rows.reduce((s, r) => s + r.h, 0), room = A.y1 - A.y0 - 8, textRows = () => { const notes = lines([...facts, ...tags.values(), ...missing()], SIDE), l = [3.9, 3.3].map((h) => [...table(h), ...concrete(h), ...notes]); return small || tall(l[0]) <= room || tall(l[1]) > room ? l[0] : l[1]; };   // closer rows only where that saves a sheet
  const narrow = small || tall(textRows()) > room, used = narrow ? over(head) : 0, more = over(head);   // narrow: the column has not all the notes or is not there, so a line under the title says what is compared and where they are. Each note is on one of the sheets, once and whole
  const reachOf = (n) => [wide - (small ? 0 : SIDE + GAP) - LEFT - RIGHT, A.y1 - A.y0 - used - DIMS - PLAN - thick / n].map((v) => v * n), fits = (n) => { const [x, y] = reachOf(n); return X1 - X0 <= x + 0.01 && high <= y + 0.01; }, plain = (n) => pitch / n >= LOW - 1e-6 && l / n >= SHORT - 1e-6;
  const n = sheetScale('views', SCALES.find((k) => fits(k) && plain(k)) || [50, 25, 20].find(plain) || 20), [rx, ry] = reachOf(n), broad = Math.max(0, ...posts.map((k) => k.x1 - k.x0));
  /** Cut at the last of these places that the room reaches. */
  const cuts = (from0, to, reach, places) => { const at = [from0]; while (to - at.at(-1) > reach + 0.01) { const from = at.at(-1); at.push(places.filter((v) => v > from + 1 && v <= from + reach).at(-1) ?? from + reach); } return [...at, to]; };
  const XS = cuts(X0, X1, X1 - X0 <= rx + 0.01 ? rx : Math.max(200, rx - broad), posts.map((k) => (k.x0 + k.x1) / 2)), ZS = cuts(0, high, Math.max(200, ry), fullD.map((d) => d.z1).sort((a, b) => a - b)), edgeOf = (s, side) => posts.find((k) => Math.abs((k.x0 + k.x1) / 2 - s) < E)?.[side] ?? s;
  const tiles = ZS.slice(1).flatMap((z1, b) => XS.slice(1).map((s1, a) => ({ s0: XS[a], s1, z0: ZS[b], z1, a, b, v0: a ? edgeOf(XS[a], 'x0') : XS[a], v1: a < XS.length - 2 ? edgeOf(s1, 'x1') : s1 }))), numbered = (k) => no + (k ? '.' + (k + 1) : '');

  const said = new Map(), pages = tiles.map((T, k) => { const S = start(fact('title', { name }) + (tiles.length > 1 ? '. ' + t('mas.dwg.part', { i: k + 1, n: tiles.length }) : ''), narrow || k > 0 && !small); view(S, T, k); return S; });
  let figs = figures(), texts = textRows();
  const under = A.y1 - used - 1 - PLAN - thick / n - high / n - DIMS - 5, placed = tiles.length === 1 ? pack(figs, A.x0, small ? A.x1 : A.x1 - SIDE - GAP, under, A.y0) : null; if (placed && !placed.rest.length) { place(pages[0], placed.at); figs = []; }
  if (!small) texts = column(pages[0], texts, A.x1 - SIDE, A.y1 - 1 - used, A.y0);
  pages.forEach((S) => push(S, kit.ratio(n)));
  if (!small) { figs = [...figs, ...blocks(texts)]; texts = []; }
  for (const [title, list, scale] of [['title.more', figs, kit.ratio(FIG)], ['title.list', blocks(texts), '']]) for (let rest = list, guard = 0; rest.length && guard < 60; guard++) { const S = start(fact(title, { name }), true), p = pack(rest, A.x0 + 2, A.x1 - 2, A.y1 - 1 - more, A.y0, true); place(S, p.at); rest = p.rest; push(S, scale); }
  return out;

  function push(S, scale) { const k = out.length; S.toView(null); out.push({ id: 'mas:' + w.id + (k ? ':' + (k + 1) : ''), kind: 'masonry', number: numbered(k), title: fact('title', { name }), subtitle: t('mas.dwg.sub'), scale: scale || t('sheet.field.scales'), S, sortKey: i, masonry: w.id }); }
  function start(title, withHead) {
    const S = kit.sheetBuilder(), y = A.y1 + (withHead ? 11.5 : 8); kit.frameOfSheet(S); S.T(title, A.x0 + 2, y, 3.5, { bold: true });
    if (withHead) kit.wrapped(head.join(' '), wide - 4, H).forEach((s, k) => S.T(s.trim(), A.x0 + 2, y - 4 - k * 3, H)); return S;
  }
  function missing() { return lost.length ? [t('cdwg.no-room', { list: [...new Set(lost)].join('; ') })] : []; }

  // ---- tables and notes, as rows with a height

  /** Each note is one row: it is never cut between two columns or two sheets. */
  function lines(list, room) { return list.map((s) => { const l = wrap(kit, s, room, H); return { h: 3 * l.length + 1.2, draw: (S, x, y) => l.forEach((q, k) => S.T(q, x, y - 2.3 - 3 * k, H)) }; }); }
  /** keep: how many rows have to stay with it, itself too. */
  function row(cells, o = {}) { const h = o.h || 3.9; return { h, keep: o.keep && o.keep * h, draw(S, x, y) { for (const [s, at, align = 'left'] of cells) if (s) S.T(s, x + at, y - 2.8, 2.2, { align, bold: !!o.bold }); if (o.line) { const z = y - Math.max(h - 0.2, 3.6); S.P([[x, z], [x + SIDE, z]], THIN); } } }; }
  function volume(m3) { return dimStyle().units === 'ftin' ? (m3 / YD3).toFixed(3) : m3.toFixed(3); }
  function table(high) {
    const of = (a, b, c, o) => row([[a, 0], [b, SIDE * 0.42], [c, SIDE, 'right']], { ...o, h: high }), size = (a, b) => tenthText(a) + ' x ' + tenthText(b), W = w.waste || {}, us = dimStyle().units === 'ftin';
    return [of(t('mas.dwg.count'), '', '', { bold: true, keep: 3 }), of(t('mas.dwg.h.piece'), t('mas.dwg.h.size'), t('cdwg.h.n'), { bold: true, line: true }),
      ...(count.whole ? [of(t('mas.dwg.whole'), size(l, h), String(count.whole))] : []), ...(count.half ? [of(t('mas.dwg.half'), size((l - w.head) / 2, h), String(count.half))] : []),
      ...cutRows.map((q) => of(q.letter + '   ' + t('mas.dwg.cut.one'), size(q.l, q.h), String(q.n))), of(t('rep.total'), '', String(count.pieces), { bold: true, keep: 2 + (W.pieces > 0) + !!w.mortar }), of(t('mas.dwg.net'), '', areaText(count.m2) + (us ? ' ft²' : ' m²')),
      ...(W.pieces > 0 ? [of(t('mas.dwg.waste', { p: W.pieces }), '', String(Math.ceil(count.pieces * (1 + W.pieces / 100) - 1e-9)))] : []), ...(w.mortar ? [of(W.mortar > 0 ? t('mas.dwg.mortar.waste', { p: W.mortar }) : t('mas.dwg.mortar'), '', mortarText(count.m2 * w.mortar / 1000 * (1 + (W.mortar || 0) / 100)))] : []), { h: 3, draw() {} }];
  }
  function concrete(high) {
    const Q = confinedQty(w, all), us = dimStyle().units === 'ftin', of = (a, b, c, d, e, o) => row([[a, 0], [b, 14], [c, 50, 'right'], [d, 70, 'right'], [e, SIDE, 'right']], { ...o, h: high });
    return [of(fact('concrete', { fc: Q.fc }), '', '', '', '', { bold: true, keep: 3 }), of(fact('h.type'), fact('h.size'), t('cdwg.h.n'), us ? 'yd³' : 'm³', fact('h.form') + (us ? ' ft²' : ' m²'), { bold: true, line: true }),
      ...Q.rows.map((r) => of(r.type, r.size.map(tenthText).join(' x '), String(r.n), volume(r.m3), areaText(r.form))), of(t('rep.total'), '', '', volume(Q.m3), areaText(Q.form), { bold: true }), { h: 3, draw() {} }];
  }
  /** Rows one under the other. → those that have no room */
  function column(S, rows, x, top, floor) { const from = S.items.length; let y = top, k = 0; for (; k < rows.length && y - (rows[k].keep || rows[k].h) >= floor; k++) { rows[k].draw(S, x, y); y -= rows[k].h; } S.says('mas.list', listSaid(), from); return rows.slice(k); }
  function listSaid() { return [facts, [count.whole, count.half, cutRows.map((q) => [q.l, q.h, q.n]), Math.round(count.m2 * 1000), w.waste || null, w.mortar || null]]; }
  /** Rows as columns that are put on a sheet like figures. */
  function blocks(rows) {
    const most = A.y1 - 1 - more - A.y0, l2 = []; let now = [];
    for (const r of rows) { if (now.length && tall(now) + (r.keep || r.h) > most) { l2.push(now); now = []; } now.push(r); } if (now.length) l2.push(now);
    return l2.map((rs) => ({ w: SIDE, h: tall(rs), draw: (S, x, y) => column(S, rs, x, y, -1e9) }));
  }
  /** Figures in rows, from the top left. loose: one that is higher than the room is put there all the same when it is alone. → { at: [[figure, x, top]], rest } */
  function pack(list, x0, x1, top, floor, loose = false) {
    const at = []; let x = x0, y = top, tallest = 0;
    for (let k = 0; k < list.length; k++) { const f = list[k]; if (x > x0 && x + f.w > x1 + 0.01) { x = x0; y -= tallest + GAP; tallest = 0; } if (y - f.h < floor - 0.01 && !(loose && !at.length)) return { at, rest: list.slice(k) }; at.push([f, x, y]); x += f.w + GAP; tallest = Math.max(tallest, f.h); }
    return { at, rest: [] };
  }
  function place(S, list) { for (const [f, x, y] of list) f.draw(S, x, y); }

  // ---- one part of the wall, with the plan of its castillos over it

  function view(S, T, page) {
    const V = 'masonry', from = S.items.length, pw = thick / n, ox = A.x0 + LEFT, y1 = A.y1 - used - 1 - PLAN - pw, oy = y1 - (T.z1 - T.z0) / n, X = (s) => ox + (s - T.v0) / n, Y = (z) => oy + (z - T.z0) / n, x1 = X(T.v1), box = { x0: ox, x1, y0: oy, y1 }, boxes = [], leads = [], drawn = [], F = dimStyle().h, inX = (k) => k.x1 > T.v0 + E && k.x0 < T.v1 - E;
    S.toView(V, n);
    const line = (a, b, o) => drawn.push([a, b, o]), textBox = (s, x, y, size, o = {}) => kit.textBox(s, x, y, size, o), free = (b) => !boxes.some((q) => meets(q, b)) && !leads.some(([p, q]) => within(p, q, b)), say = (s, x, y, size, o = {}) => { S.T(s, x, y, size, o); boxes.push(textBox(s, x, y, size, o)); };
    const inPart = (s0, z0, s1, z1, o) => { const a = [X(s0), Y(z0)], b = [X(s1), Y(z1)], c = within(a, b, box); if (c) line(on(a, b, c[0]), on(a, b, c[1]), o); }, seen = posts.filter(inX), dalas = C.ds.filter((d) => d.z1 > T.z0 + E && d.z0 < T.z1 - E), turned = { align: 'center', rot: Math.PI / 2 }, level = { align: 'center' };
    /** A word inside a box of the wall, as near to its middle as there is room. */
    const inBox = (s, r, ways, by) => { for (const o of ways) for (const d of by) { const x = (r.x0 + r.x1) / 2 + (o === turned ? H * 0.36 : d), y = (r.y0 + r.y1) / 2 + (o === turned ? d : -H * 0.36), b = textBox(s, x, y, H, o); if (holds({ x0: r.x0 - 0.35, x1: r.x1 + 0.35, y0: r.y0 - 0.35, y1: r.y1 + 0.35 }, b) && free(b)) { say(s, x, y, H, o); return true; } } return false; };

    const jambs = open.flatMap((o, k) => (C.openings.find((q) => q.i === k)?.framed ? [] : [o.at, o.at + o.w])), inH = (v) => v > T.v0 + E && v < T.v1 - E;
    chain('h', uniq([T.v0, ...seen.flatMap((k) => [k.x0, k.x1]).filter(inH), ...jambs.filter(inH), T.v1]), oy, (a, b) => seen.some((k) => a > k.x0 - E && b < k.x1 + E), [T.s0, T.s1]);
    chain('v', uniq([T.z0, ...fullD.flatMap((d) => [d.z0, d.z1]).filter((v) => v > T.z0 + E && v < T.z1 - E), T.z1]), x1, (a, b) => fullD.some((d) => a > d.z0 - E && b < d.z1 + E), [T.z0, T.z1]);
    numbers(); openings();
    for (const k of seen) { const r = { x0: Math.max(ox, X(k.x0)), x1: Math.min(x1, X(k.x1)), y0: oy, y1 }; if (k.type && !inBox(k.type, r, [turned, level], steps((y1 - oy) / 2 - 3, 2))) lost.push(k.type); }
    for (const d of dalas) { const some = d.spans.filter(inX).map((s) => inBox(d.type, { x0: Math.max(ox, X(s.x0)), x1: Math.min(x1, X(s.x1)), y0: Y(d.z0), y1: Y(d.z1) }, [level], steps((Math.min(x1, X(s.x1)) - Math.max(ox, X(s.x0))) / 2 - 3, 2))); if (some.length && !some.includes(true)) lost.push(d.type); }
    zones(); lapsSaid(); const cutRects = letters(); plan();

    // the lines, last; a soft box keeps words away and not lines
    const hard = boxes.filter((b) => !b.soft);
    for (const { P, lined, courses } of walls) {
      for (const { z, runs } of lined) for (const [p, q] of runs) inPart(P.x0 + p, P.z0 + z, P.x0 + q, P.z0 + z, JOINT);
      const mine = P.w.open || [], sill = (z) => mine.some((o) => Math.abs(P.z0 + o.sill - z) < E || Math.abs(P.z0 + o.sill + o.h - z) < E), reach = Math.max(14, w.head + 1);
      for (const c of courses) {
        if (c.z1 < T.z0 + E || c.z0 > T.z1 - E) continue; const ps = [...c.pieces].sort((a, b) => a.x0 - b.x0 || a.z0 - b.z0), foot = (z) => (z <= c.z0 + w.joint + E ? c.z0 : z);
        for (const p of ps) {
          const nextTo = ps.filter((q) => q !== p && q.x0 > p.x1 - E && q.x0 < p.x1 + reach && q.z0 < p.z1 && p.z0 < q.z1);
          for (const q of nextTo) { const x = (p.x1 + q.x0) / 2; inPart(x, foot(Math.max(p.z0, q.z0)), x, Math.min(p.z1, q.z1), JOINT); }
          if (p.z1 < c.z1 - E && !sill(p.z1)) inPart(p.x0, p.z1, p.x1, p.z1, JOINT); if (foot(p.z0) !== c.z0 && !sill(p.z0)) inPart(p.x0, p.z0, p.x1, p.z0, JOINT);
        }
      }
    }
    for (const r of cutRects) for (const [p, q] of kit.hatchLines([[[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]]], r.y1 - r.y0 < 2.5 ? 1 : 1.6)) line(p, q, CUT);
    for (const o of open) { const [a, b, c, d] = [o.at, o.at + o.w, o.sill, o.sill + o.h]; inPart(a, d, b, d, OPEN); if (c > E) inPart(a, c, b, c, OPEN); for (const s of [a, b]) inPart(s, c, s, d, OPEN); inPart(a, c, b, d, THIN); inPart(a, d, b, c, THIN); }
    const tight = (v) => v.length > 1 && Math.min(...pairs(v).map(([a, b]) => b - a)) / n < TIES, c0 = conf.k.cover;
    for (const k of seen) { const o = k.other ? OTHER : BODY; for (const x of [k.x0, k.x1]) if (x > X0 + E && x < X1 - E) inPart(x, 0, x, high, o); if (!k.other && !tight(k.ties)) for (const z of k.ties) inPart(k.x0 + c0, z, k.x1 - c0, z, TIE); }
    for (const d of dalas) { for (const s of d.spans) { inPart(s.x0, d.z0, s.x1, d.z0, BODY); inPart(s.x0, d.z1, s.x1, d.z1, BODY); } if (!tight(d.ties)) for (const x of d.ties) inPart(x, d.z0 + c0, x, d.z1 - c0, TIE); }
    const tighter = hard.map((q) => ({ x0: q.x0 + 0.35, x1: q.x1 - 0.35, y0: q.y0 + 0.35, y1: q.y1 - 0.35 }));   // as in mas-sheet.js: the edge of an opening goes on past a word that only comes near it
    S.as('masonry', () => { for (const [a, b, o] of drawn) for (const q of beside(a, b, o === OPEN ? tighter : hard)) S.P(q, o); });
    S.as('masonry', () => {
      const edge = (a, b) => S.P([a, b], EDGE), match = (a, b) => { const d = [Math.sign(b[0] - a[0]) * 4, Math.sign(b[1] - a[1]) * 4]; S.P([[a[0] - d[0], a[1] - d[1]], [b[0] + d[0], b[1] + d[1]]], MATCH); };
      (T.z0 < E ? edge : match)([ox, oy], [x1, oy]); (T.z1 > high - E ? edge : match)([ox, y1], [x1, y1]); if (T.s0 <= X0 + E) edge([ox, oy], [ox, y1]); if (T.s1 >= X1 - E) edge([x1, oy], [x1, y1]);
      for (const s of [T.s0, T.s1]) if (s > X0 + E && s < X1 - E) { const a = [X(s), oy - 1.5], b = [X(s), y1 + 1.5]; for (const q of beside(a, b, hard)) S.P(q, MATCH); }
    });
    S.toView(null);
    S.says('mas.view', [page, walls.map((q) => q.courses.map((c) => c.pieces.map((p) => [p.x0, p.x1, p.z0, p.z1].map(Math.round)))), posts.map((k) => [k.type, Math.round(k.x0), Math.round(k.x1), (k.ties || []).map(Math.round), (k.laps || []).map((q) => [q.z0, q.z1].map(Math.round))]), C.ds.map((d) => [d.type, d.z0, d.z1, d.spans.map((s) => [s.x0, s.x1].map(Math.round)), d.ties.map(Math.round)]), open.map((o) => [o.kind, ...[o.at, o.sill, o.w, o.h].map(Math.round)]), Math.round(thick)], from);

    /** A chain from base, and the whole beyond it. light(a, b): a figure that may be left out where it has no room, for a section gives it. */
    function chain(way, vals, base, light, ends = null, side = way === 'h' ? -1 : 1) {
      const h1 = way === 'h', P = h1 ? X : Y, near = base + side * Math.max(4.5, F + 2), far = base + side * 13, tips = ends && vals.length > 2 ? ends.map(P) : []; S.track.begin(V, way, base, 'mas' + way + vals.map(Math.round).join(','));
      const put = (a, b, at) => {
        const long = Math.abs(P(b) - P(a)), need = textWidth(lenText(b - a), F) + STROKES; if (light?.(a, b) && need > long && at === near) return;
        S[h1 ? 'dimH' : 'dimV'](P(a), P(b), at, base, b - a, V); const it = S.items.at(-1), r = () => textBox(it.s, it.x, it.y, it.h, it); if (need <= long || at === far) { boxes.push(r()); return; }
        const along = h1 ? 'x' : 'y', c = it[along]; it[h1 ? 'y' : 'x'] = at + side * (it.h + 1.9) - (side > 0 && h1 ? it.h : 0) + (side > 0 && h1 ? 0.6 : 0); for (const d of steps(14, 1)) { it[along] = c + d; const q = r(), w1 = { ...q, [along + '0']: q[along + '0'] - 0.4, [along + '1']: q[along + '1'] + 0.4 }; if (free(w1) && !tips.some((v) => v > q[along + '0'] - 0.3 && v < q[along + '1'] + 0.3)) { boxes.push(q); if (Math.abs(d) > long / 2 + 1) S.P(h1 ? [[c, at], [c + d, at + side * 1.5]] : [[at, c], [at + 1.5, c + d]], THIN); return; } }
        lost.push(it.s); S.items.pop();
      };
      if (ends) put(ends[0], ends[1], vals.length > 2 ? far : near); if (ends && vals.length < 3) { S.track.end(); return; }
      const roomy = (k) => textWidth(lenText(vals[k] - vals[k - 1]), F) + STROKES <= Math.abs(P(vals[k]) - P(vals[k - 1])); for (const first of [true, false]) for (let k = 1; k < vals.length; k++) if (roomy(k) === first) put(vals[k - 1], vals[k], near); S.track.end();   // first those with room between their ticks: the others go round them
    }

    function numbers() {
      const rows = C.rows.filter((c) => c.z1 > T.z0 + E && c.z0 < T.z1 - E), each = pitch / n >= 3.5, last = rows.at(-1);
      for (const c of rows) { if (!each && c !== last && (c.n % 5 || (last.n - c.n) * pitch / n < 2.6)) continue; say(String(c.n), ox - 1.6, Y((Math.max(c.z0, T.z0) + Math.min(c.z1, T.z1)) / 2) - NUM * 0.36, NUM, { align: 'right' }); }
    }

    function openings() {
      const named = new Set(fills.map((f) => f.over ?? f.under));   // a note speaks of them by their number
      open.forEach((o, k) => {
        const Q = { x0: Math.max(ox, X(o.at)), x1: Math.min(x1, X(o.at + o.w)), y0: Math.max(oy, Y(o.sill)), y1: Math.min(y1, Y(o.sill + o.h)) }; if (Q.x1 - Q.x0 < 0.05 || Q.y1 - Q.y0 < 0.05) return;   // not in this part
        const B2 = { x0: Q.x0 + 0.8, x1: Q.x1 - 0.8, y0: Q.y0 + 0.8, y1: Q.y1 - 0.8 }, bw = B2.x1 - B2.x0, bh = B2.y1 - B2.y0, tiny = bw < 0.5 || bh < 0.5;
        const top = t('mas.dwg.head', { z: lenText(o.sill + o.h) }), low = o.sill > E ? t('mas.dwg.sill', { z: lenText(o.sill) }) : '', kind = t('rc.draw.' + o.kind) + (open.length > 1 || named.has(k) ? ' ' + (k + 1) : ''), size = lenText(o.w) + ' x ' + lenText(o.h), cutUp = (s) => (s ? wrap(kit, s, bw - 0.9, H) : []), groups = tiny ? [] : [cutUp(top), [...cutUp(kind), ...cutUp(size)], cutUp(low)], rows = groups.flat(), cx = (Q.x0 + Q.x1) / 2, up = 3;
        if (!tiny && rows.every((s) => textWidth(s, H) + 0.9 <= bw) && rows.length * up + 3 <= bh) {
          groups[0].forEach((s, j) => say(s, cx, B2.y1 - 2.3 - j * up, H, level)); groups[2].forEach((s, j) => say(s, cx, B2.y0 + 0.9 + (groups[2].length - 1 - j) * up, H, level));
          const a = B2.y1 - groups[0].length * up, b = B2.y0 + groups[2].length * up, mid = (a + b) / 2 + groups[1].length * up / 2; groups[1].forEach((s, j) => say(s, cx, mid - 2.2 - j * up, H, level)); return;
        }
        tags.set(k, t('mas.dwg.opening', { n: k + 1, text: [t('rc.draw.' + o.kind) + ' ' + size, low, top].filter(Boolean).join('; ') })); const s = String(k + 1), y = (B2.y0 + B2.y1) / 2 - 0.9, b = textBox(s, cx, y, 2.5, { ...level, bold: true });
        if (!tiny && holds({ x0: B2.x0 - 0.6, x1: B2.x1 + 0.6, y0: B2.y0 - 0.6, y1: B2.y1 + 0.6 }, b) && free(b)) say(s, cx, y, 2.5, { ...level, bold: true }); else if (!near2(s, [cx, (B2.y0 + B2.y1) / 2], tiny ? Q : B2, 2.5)) lost.push(t('mas.dwg.opening', { n: s, text: size }));
      });
    }
    /** A word beside what it names, with a line to it: the nearest free place in the wall. */
    function near2(s, c, r, size) {
      const tw = textWidth(s, size, true), places = []; for (const off of [1.2, 3.5, 6, 9]) for (const d of steps(6, 2)) places.push([r.x1 + off + tw / 2, c[1] + d], [r.x0 - off - tw / 2, c[1] + d], [c[0] + d, r.y1 + off + size / 2], [c[0] + d, r.y0 - off - size / 2]);
      for (const p of places) { const b = textBox(s, p[0], p[1] - size * 0.36, size, { ...level, bold: true }); if (!holds(box, b) || !free(b)) continue; const e = [Math.max(b.x0, Math.min(b.x1, c[0])), Math.max(b.y0, Math.min(b.y1, c[1]))]; if (boxes.some((q) => within(c, e, q)) || leads.some(([q, v]) => crosses(c, e, q, v))) continue; say(s, p[0], p[1] - size * 0.36, size, { ...level, bold: true }); S.P([c, e], THIN); leads.push([c, e]); return true; }
      return false;
    }

    /** The zones of ties, beside one castillo of each type: those with room for their words. The table of types has all. */
    function zones() {
      const done = new Set(said.get('zones') || []), blocked = (r) => open.some((o) => meets(r, { x0: X(o.at), x1: X(o.at + o.w), y0: Y(o.sill), y1: Y(o.sill + o.h) })) || boxes.some((q) => meets(r, q));
      for (const k of seen) {
        if (k.other || done.has(k.type) || k.x0 < T.v0 - E || k.x1 > T.v1 + E) continue; const list = k.zones.filter((z) => z.why !== 'dala' && z.n > 1 && z.z0 > T.z0 - E && z.z1 < T.z1 + E).map((z) => ({ ...z, s2: fact('zone', { n: z.n, s: tenthText(z.s) }) })).filter((z) => textWidth(z.s2, F) + STROKES <= (z.z1 - z.z0) / n); if (!list.length) continue;
        for (const [at, base] of [[X(k.x1) + F + 2.2, X(k.x1)], [X(k.x0) - 1.6, X(k.x0)]]) {
          const r = { x0: at - F - 1.6, x1: at + 1.2, y0: Y(list[0].z0), y1: Y(list.at(-1).z1) }; if (r.x0 < ox || r.x1 > x1 || blocked(r)) continue;
          for (const z of list) { S.dimV(Y(z.z0), Y(z.z1), at, base, z.z1 - z.z0, V, 0, null, z.s2); const it = S.items.at(-1); boxes.push(textBox(it.s, it.x, it.y, it.h, it)); } boxes.push({ x0: Math.min(base, at - 1.5), x1: Math.max(base, at + 1.2), y0: r.y0 - 1, y1: r.y1 + 1, soft: true }); done.add(k.type); break;
        }
      }
      said.set('zones', [...done]);
    }
    /** Laps: two short lines side by side, and their length beside them. A length with no room beside any of its laps is said farther off, with a line to one. */
    function lapsSaid() {
      const put = new Set(), later = [];
      /** ways: [x, y, how, is it beside the lap]; from: where on the lap a line to the word begins. */
      const tell = (s, ways, from, far = false) => {
        if (!far) later.push([s, ways, from, true]); for (const [x2, y2, o, at] of ways) {
          if (!at !== far) continue; const r = textBox(s, x2, y2, H, o); if (!holds(box, r) || !free(r)) continue; const c = from((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2), e = [Math.max(r.x0, Math.min(r.x1, c[0])), Math.max(r.y0, Math.min(r.y1, c[1]))]; if (!at && boxes.some((q) => within(c, e, q))) continue;
          say(s, x2, y2, H, o); put.add(s); if (!at) { S.P([c, e], THIN); boxes.push({ x0: Math.min(c[0], e[0]) - 0.3, x1: Math.max(c[0], e[0]) + 0.3, y0: Math.min(c[1], e[1]) - 0.3, y1: Math.max(c[1], e[1]) + 0.3, soft: true }); } return;
        }
      }, inside = (v, a, b) => Math.max(a + (b - a) / 4, Math.min(b - (b - a) / 4, v)), away = [0, 3, -3, 6, -6, 9, -9, 12, -12, 16, -16];
      for (const k of seen) for (const q of k.laps || []) {
        const x = X((k.x0 + k.x1) / 2), a = Math.max(oy, Y(q.z0)), b = Math.min(y1, Y(q.z1)); if (b - a < 1) continue; for (const d of [-0.45, 0.45]) line([x + d, a], [x + d, b], BAR);
        tell(fact('lap', { l: lenText(q.z1 - q.z0) }), [0, 4, 8, 12].flatMap((v) => away.flatMap((d) => [X(k.x0) - 1.2 - v, X(k.x1) + H + 1.2 + v].map((x2) => [x2, (a + b) / 2 + d, turned, !v && Math.abs(d) <= (b - a) / 4]))), (_, y) => [x, inside(y, a, b)]);
      }
      for (const d of dalas) for (const q of d.laps) {
        const a = Math.max(ox, X(q.x0)), b = Math.min(x1, X(q.x1)), y = Y((d.z0 + d.z1) / 2); if (b - a < 1) continue; for (const e of [-0.45, 0.45]) line([a, y + e], [b, y + e], BAR);
        tell(fact('lap', { l: lenText(q.x1 - q.x0) }), [0, 4, 8].flatMap((v) => away.flatMap((e) => [Y(d.z1) + 1 + v, Y(d.z0) - H - 0.9 - v].map((y2) => [(a + b) / 2 + e, y2, level, !v && Math.abs(e) <= (b - a) / 4]))), (x) => [inside(x, a, b), y]);
      }
      for (const q of later) if (!put.has(q[0])) tell(...q); for (const s of new Set(later.map((q) => q[0]))) if (!put.has(s)) lost.push(s);
    }

    /** The cut pieces: their letters, and the length of each size once. → their places on the paper */
    function letters() {
      const Rs = [], by = new Map();
      for (const { courses } of walls) for (const c of courses) for (const p of c.pieces) if (p.kind === 'cut') { const r = { x0: Math.max(ox, X(p.x0)), x1: Math.min(x1, X(p.x1)), y0: Math.max(oy, Y(p.z0)), y1: Math.min(y1, Y(p.z1)) }; if (r.x1 - r.x0 < 0.05 || r.y1 - r.y0 < 0.05) continue; Rs.push(r); const q = lettered.get(keyOf(p.x1 - p.x0, p.z1 - p.z0)); if (q) (by.get(q) || by.set(q, []).get(q)).push(r); }
      const into = (s, r) => { const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2; for (const [o, x, y] of [[level, cx, cy - NUM * 0.36], [turned, cx + NUM * 0.36, cy]]) { const b = textBox(s, x, y, NUM, o); if (holds({ x0: r.x0 - 0.3, x1: r.x1 + 0.3, y0: r.y0 - 0.3, y1: r.y1 + 0.3 }, b) && free(b)) { say(s, x, y, NUM, o); return true; } } return false; };
      const rest = cutRows.filter((q) => {   // first those with room in their own piece, then a place beside for the others
        const L2 = by.get(q); if (!L2) return false; const size = Math.abs(q.h - h) <= 1 ? lenText(q.l) : lenText(q.l) + ' x ' + lenText(q.h), full = L2.findIndex((r) => into(q.letter + '  ' + size, r)); let any = full >= 0; L2.forEach((r, k) => { if (k !== full && into(q.letter, r)) any = true; }); return !any;
      });
      for (const q of rest) {
        if (!by.get(q).slice(0, 8).some((r) => near2(q.letter, [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2], r, NUM))) lost.push(q.letter);
      }
      return Rs;
    }

    /** The plan of the castillos, from where the elevation is seen, and where the wall goes on. */
    function plan() {
      const py = y1 + 11, ly = py + pw + 5, base = ly + 3.2, strip = { x0: ox, x1, y0: py, y1: py + pw }, around = { x0: ox - 4, x1: x1 + 4, y0: py - 4.4, y1: py + pw + 4.4 }, Q = (p) => [X(p[0]), py + pw / 2 + p[1] / n];
      S.T(fact('plan'), ox, base + 12, 2.5, { bold: true }); const x = ox - 4.5; S.P([[x, y1 + 1], [x, y1 + 5.5]], THIN); S.P([[x, y1 + 5.5], [x - 0.8, y1 + 3.5], [x + 0.8, y1 + 3.5]], { w: 0.1, closed: true, fill: true }); say(t('mas.dwg.seen'), ox, y1 + 2, NUM);
      if (tiles.length > 1) { const next = tiles.findIndex((q) => q.a === T.a + 1 && q.b === T.b), up = tiles.findIndex((q) => q.a === T.a && q.b === T.b + 1), s = [next >= 0 ? t('mas.dwg.match.right', { no: numbered(next) }) : '', up >= 0 ? t('mas.dwg.match.up', { no: numbered(up) }) : ''].filter(Boolean).join('. '); if (s) say(s, Math.max(x1, ox + textWidth(t('mas.dwg.seen'), NUM) + 4 + textWidth(s, NUM)), y1 + 2, NUM, { align: 'right' }); }
      S.as('masonry', () => {
        for (const c of C.crossings) { const v = all.find((q) => q.id === c.with); if (!v) continue; const f = frameOf(v), D2 = confinedOf(v, all), e = D2.t / 2, q = [[0, -e], [D2.L, -e], [D2.L, e], [0, e]].map(([a, b]) => Q(local(f.at(a, b, 0)))); q.forEach((p, k) => { const r = q[(k + 1) % 4], z = within(p, r, around); if (z) for (const s of beside(on(p, r, z[0]), on(p, r, z[1]), [strip])) S.P(s, OTHER); }); }
        for (const b of C.bays) { const a = Math.max(ox, X(b.x0)), c = Math.min(x1, X(b.x1)); if (c - a < 0.05 || C.openings.some((q) => q.framed && open[q.i] && open[q.i].at > b.x0 - E && open[q.i].at + open[q.i].w < b.x1 + E)) continue; for (const y of [py, py + pw]) S.P([[a, y], [c, y]], OPEN); }
        for (const k of seen) { const a = Math.max(ox, X(k.x0)), b = Math.min(x1, X(k.x1)), half = (k.across || thick) / n / 2, m = py + pw / 2, r = [[a, m - half], [b, m - half], [b, m + half], [a, m + half]]; if (b - a < 0.05) continue; S.P(r, { ...(k.other ? OTHER : BODY), closed: true }); for (const q of kit.hatchLines([r], 1)) S.P(q, CUT); }
      });
      for (const k of seen) { if (!k.type) continue; const c = Math.max(ox, Math.min(x1, X((k.x0 + k.x1) / 2))); let put = false; for (const d of steps(8, 1)) { const b = textBox(k.type, c + d, ly, H, level); if (b.x0 < ox - 6 || b.x1 > x1 + 8 || !free(b)) continue; say(k.type, c + d, ly, H, level); if (Math.abs(d) > 2) S.P([[c, py + pw + 0.3], [c + d, ly - 0.7]], THIN); put = true; break; } if (!put) lost.push(k.type); }
      const mids = uniq(seen.map((k) => (k.x0 + k.x1) / 2).filter((v) => v > T.v0 - E && v < T.v1 + E)); if (mids.length > 1) chain('h', mids, base, null, null, 1);
    }
  }

  // ---- sections and details, 1:10

  function figures() {
    const list = [], first = (ps) => { const M = new Map(); for (const p of ps) if (!M.has(p.type)) M.set(p.type, p); return [...M.values()]; };
    for (const k of first(C.ks)) list.push(section(k, true)); for (const d of first(C.ds)) list.push(section(d, false));
    const kinds = new Set(); for (const c of C.crossings) if (c.done && !kinds.has(c.kind)) { const f = crossing(c); if (f) { kinds.add(c.kind); list.push(f); } }
    const fr = C.openings.find((q) => q.framed && q.over !== undefined && (q.right || q.left)); if (fr) { const f = corner(fr); if (f) list.push(f); }
    if (conf.edge) list.push(edge()); if (K0) list.push(footing(K0)); return [...list, ...types(first)];
  }
  /** What is drawn is kept, measured and put on a sheet later. Lines stop beside the words, those with `over` do not. G: P, C, T as a sheet has them, and dimensions X (level), Y (upright); all in mm of the paper, from a corner of its own. */
  function figure(title, says, draw) {
    const ops = [], words = [], F = dimStyle().h, B = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }, grow = (b) => { B.x0 = Math.min(B.x0, b.x0); B.x1 = Math.max(B.x1, b.x1); B.y0 = Math.min(B.y0, b.y0); B.y1 = Math.max(B.y1, b.y1); }, all2 = (pts) => pts.forEach(([x, y]) => grow({ x0: x, x1: x, y0: y, y1: y }));
    const G = {
      P(pts, o = BODY) { all2(pts); if (o.over || o.fill) ops.push((S, x, y) => S.P(pts.map((p) => [p[0] + x, p[1] + y]), o)); else for (const [a, b] of pairs(o.closed ? [...pts, pts[0]] : pts)) ops.push((S, x, y) => { for (const q of beside(a, b, words)) S.P(q.map((p) => [p[0] + x, p[1] + y]), { ...o, closed: false }); }); },
      C(c, r) { grow({ x0: c[0] - r, x1: c[0] + r, y0: c[1] - r, y1: c[1] + r }); ops.push((S, x, y) => S.C([c[0] + x, c[1] + y], r, { w: 0.1, fill: true })); },
      T(s, x0, y0, size = H, o = {}) { const b = kit.textBox(s, x0, y0, size, o); words.push(b); grow(b); ops.push((S, x, y) => S.T(s, x0 + x, y0 + y, size, o)); },
      X(a, b, y0, from, v) { const s = lenText(v), tw = textWidth(s, F), ok = b - a >= tw + 1, c = (a + b) / 2; words.push(kit.textBox(s, c, y0 + (ok ? 0.8 : -F - 1), F, { align: 'center' })); grow({ x0: Math.min(a, c - tw / 2) - 1, x1: Math.max(b, c + tw / 2) + 1, y0: y0 - (ok ? 1.5 : F + 2), y1: y0 + F + 1.3 }); ops.push((S, x, y) => S.dimH(a + x, b + x, y0 + y, from + y, v, 'fig')); },
      Y(a, b, x0, from, v) { const s = lenText(v), tw = textWidth(s, F), c = (a + b) / 2; words.push(kit.textBox(s, x0 - 0.8, c, F, { align: 'center', rot: Math.PI / 2 })); grow({ x0: x0 - F - 1.6, x1: x0 + 1.5, y0: Math.min(a, c - tw / 2) - 1, y1: Math.max(b, c + tw / 2) + 1 }); ops.push((S, x, y) => S.dimV(a + y, b + y, x0 + x, from + x, v, 'fig')); },
    };
    draw(G); const s = title + (says === null ? '' : '   ' + kit.ratio(FIG)), up = B.y1 + 2; B.x1 = Math.max(B.x1, B.x0 + textWidth(s, 2.5, true) + 1); B.y1 = up + 3.2;
    return { w: B.x1 - B.x0, h: B.y1 - B.y0, draw(S, x, y) { const from = S.items.length; S.inView('fig', () => { S.T(s, x, y - B.y1 + up, 2.5, { bold: true }); S.as('masonry', () => { for (const op of ops) op(S, x - B.x0, y - B.y1); }); }, FIG); S.says('mas.conf', says, from); } };
  }
  /** Where the bars cut a plane: axis k (0 along, 1 across, 2 up) at v. */
  function cutAt(list, k, v) { const at = []; for (const b of list) for (const [p, q] of pairs(b.pts.map(local))) if ((p[k] < v) !== (q[k] < v)) { const f = (v - p[k]) / (q[k] - p[k]); at.push({ b, p: p.map((c, j) => c + (q[j] - c) * f) }); } return at; }
  function section(p, up) {
    const g = barsOf.get(p.id) || [], k = up ? 2 : 0, sp = up ? null : p.spans[0] || p, v = up ? p.z0 + (p.z1 - p.z0) * 0.22 : sp.x0 + (sp.x1 - sp.x0) * 0.22, xc = (p.x0 + p.x1) / 2, zc = (p.z0 + p.z1) / 2, to = (q) => (up ? [(q[0] - xc) / FIG, q[1] / FIG] : [q[1] / FIG, (q[2] - zc) / FIG]), a = (up ? p.x1 - p.x0 : p.across) / FIG / 2, b = (up ? p.across : p.z1 - p.z0) / FIG / 2, size = up ? [p.x1 - p.x0, p.across] : [p.across, p.z1 - p.z0];
    const long = cutAt(g.filter((q) => !q.tie), k, v), ties = g.filter((q) => q.tie), tie = ties.reduce((m, q) => { const d = Math.abs(local(q.pts[0])[k] - v); return !m || d < m.d ? { q, d } : m; }, null)?.q, bars = [...new Set(long.map((q) => q.b.group.bar))];
    const same = [...C.ks, ...C.ds].filter((q) => q.type === p.type).flatMap((q) => barsOf.get(q.id) || []), longs = markText(same.filter((q) => !q.tie)), tieMarks = markText(same.filter((q) => q.tie));   // one section is for all of its type
    return figure(fact('section', { type: p.type }), [p.type, size.map(Math.round), long.length, bars, longs, tieMarks, conf.k.cover], (G) => {
      G.P([[-a, -b], [a, -b], [a, b], [-a, b]], { ...BODY, closed: true }); const x = a + 6; if (tie) G.P(line3(tie).map(to), { w: 0.25, over: true }); for (const q of long) G.C(to(q.p), Math.max(0.4, dia(q.b.group.bar) / FIG / 2));
      if (long.length) { const c = long.map((q) => to(q.p)).sort((m, q) => q[0] + q[1] - m[0] - m[1])[0]; const said3 = kit.wrapped([String(long.length), bars.map(barText).join(', '), longs].filter(Boolean).join(' '), 42, H); said3.forEach((s, j) => G.T(s.trim(), x, 3.2 + (said3.length - 1 - j) * 3)); G.P([c, [x - 0.8, 4]], { ...THIN, over: true }); }
      if (tie) { const r = Math.max(...line3(tie).map((q) => to(q)[0])); G.T([barText(tie.group.bar), tieMarks].filter(Boolean).join(' '), x, -0.8); G.P([[r, 0], [x - 0.8, 0]], { ...THIN, over: true }); } G.T(fact('cover', { c: tenthText(conf.k.cover) }), x, -4.8);
      G.X(-a, a, -b - 6.5, -b, size[0]); G.Y(-b, b, -a - 5, -a, size[1]);
    });
  }
  function crossing(c) {
    const v = all.find((q) => q.id === c.with); if (!v) return null; const owner = c.own ? w : v, guest = c.own ? v : w, kid = c.own ? c.k : C.shared.find((q) => q.id === c.k && q.of === v.id)?.k, k = confinedOf(owner, all).ks.find((q) => q.id === kid); if (!k) return null;
    const FO = frameOf(owner), same = owner === w, back = (f) => (p) => local(f.at(p[0], p[1], 0)), mid = back(FO)([(k.x0 + k.x1) / 2, 0]), to = (p) => [(p[0] - mid[0]) / FIG, (p[1] - mid[1]) / FIG], REACH = 250, strips = [];
    for (const q of [w, v]) {
      const D2 = confinedOf(q, all), id = q === owner ? k.id : D2.shared.find((s) => s.of === owner.id && s.k === k.id)?.id; if (!id) continue;
      for (const b of D2.bays) { const s = b.left === id ? [b.x0, Math.min(b.x1, b.x0 + REACH)] : b.right === id ? [b.x1, Math.max(b.x0, b.x1 - REACH)] : null; if (s) strips.push({ q, pts: [[s[0], -D2.t / 2], [s[1], -D2.t / 2], [s[1], D2.t / 2], [s[0], D2.t / 2]].map(back(frameOf(q))).map(to) }); }
    }
    const K = [[k.x0, -k.across / 2], [k.x1, -k.across / 2], [k.x1, k.across / 2], [k.x0, k.across / 2]].map(back(FO)).map(to), xs = K.map((p) => p[0]), ys = K.map((p) => p[1]), R0 = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    const own = homeBars(R?.masonry?.find((q) => q.el.id === owner.id)).filter((b) => b.home === k.id), isTie = (b) => /t$/.test(b.group.role), z = k.z0 + (k.z1 - k.z0) * 0.22 + FO.at(0, 0, 0)[2] - o0[2], long = cutAt(own.filter((b) => !isTie(b)), 2, z), tie = own.find(isTie), down = strips.some((s) => s.pts[1][1] < R0.y0 - 5), upward = strips.some((s) => s.pts[1][1] > R0.y1 + 5), sy = down && !upward ? 1 : -1;
    return figure(fact('crossing.' + c.kind, { a: name, b: masName(v, all) }), [c.kind, k.type, K.flat().map(Math.round), strips.map((s) => s.pts.flat().map(Math.round)), long.length], (G) => {
      const named = new Set(); G.P(K, { ...BODY, closed: true }); if (tie) G.P(line3(tie).map(to), { w: 0.25, over: true }); for (const q of long) G.C(to(q.p), Math.max(0.4, dia(q.b.group.bar) / FIG / 2));
      for (const { q, pts } of strips) {
        const along = Math.abs(pts[1][0] - pts[0][0]) > Math.abs(pts[1][1] - pts[0][1]), right = pts[1][0] > pts[0][0], s = masName(q, all), e = Math.max(...pts.map((p) => p[1])), low = Math.min(...pts.map((p) => p[1]));
        if (!named.has(q)) { named.add(q); if (along) G.T(s, right ? R0.x1 + 2.5 : R0.x0 - 2.5, sy < 0 ? e + 1.4 : low - H - 1.2, H, { align: right ? 'left' : 'right' }); else G.T(s, Math.max(...pts.map((p) => p[0])) + 1.5, pts[1][1] > pts[0][1] ? e - 3.5 : low + 1.5); }
        G.P([pts[0], pts[1]], OPEN); G.P([pts[3], pts[2]], OPEN); for (const l2 of kit.hatchLines([pts], 1.8)) G.P(l2, CUT); const m = [(pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2], u = along ? [1, 0] : [0, 1]; G.P([pts[1], [m[0] + u[0], m[1] + u[1]], [m[0] - u[0], m[1] - u[1]], pts[2]], THIN);
      }
      const edgeY = sy < 0 ? R0.y0 : R0.y1; G.T(k.type, R0.x1 + 2.5, edgeY + (sy < 0 ? -5.5 : 3.6)); G.P([[R0.x1 - 1, edgeY - sy], [R0.x1 + 2, edgeY + sy * 3.9]], { ...THIN, over: true }); if (!(down && upward)) G.X(R0.x0, R0.x1, edgeY + sy * 7.5, edgeY, (R0.x1 - R0.x0) * FIG);
    });
  }
  /** Lines of bars and of ties seen from the front, in a window [x0, x1, z0, z1] of the wall. */
  function front(G, parts, win, to) { const B = { x0: win[0], x1: win[1], y0: win[2], y1: win[3] }; for (const p of parts) for (const b of barsOf.get(p.id) || []) for (const [a, q] of pairs(b.tie ? spread(line3(b), p) : line3(b).map((r) => [r[0], r[2]]))) { const c = within(a, q, B); if (c) G.P([to(on(a, q, c[0])), to(on(a, q, c[1]))], b.tie ? THIN : BAR); } }
  function spread(pts, p) { const up = p.zones !== undefined, x = pts.map((q) => q[0]), z = pts.map((q) => q[2]), m = (l2) => (Math.min(...l2) + Math.max(...l2)) / 2; return up ? [[Math.min(...x), m(z)], [Math.max(...x), m(z)]] : [[m(x), Math.min(...z)], [m(x), Math.max(...z)]]; }
  function clip(G, win, to) { const B = { x0: win[0], x1: win[1], y0: win[2], y1: win[3] }; return (x0, z0, x1, z1, o) => { const a = [x0, z0], b = [x1, z1], c = within(a, b, B); if (c) G.P([to(on(a, b, c[0])), to(on(a, b, c[1]))], o); }; }
  function corner(q) {
    const k = C.ks.find((p) => p.id === (q.right || q.left)), d = C.ds.find((p) => p.id === q.over); if (!k || !d) return null; const right = !!q.right, jamb = right ? k.x0 : k.x1, sg = right ? 1 : -1, outer = right ? k.x1 : k.x0, ends = [jamb - sg * 320, outer + sg * 150].sort((a, b) => a - b), win = [Math.max(X0, ends[0]), Math.min(X1, ends[1]), Math.max(0, d.z0 - 260), Math.min(high, d.z1 + 160)], to = ([x, z]) => [(x - jamb) / FIG, (z - d.z0) / FIG];
    return figure(fact('corner'), [k.type, d.type, k.x1 - k.x0, d.z1 - d.z0], (G) => {
      const l2 = clip(G, win, to), roomW = (right ? jamb - win[0] : win[1] - jamb) / FIG, words = kit.wrapped(fact('lintel.short'), roomW - 4, H), cx = (right ? win[0] + jamb : jamb + win[1]) / 2;
      words.forEach((s, j) => G.T(s.trim(), to([cx, 0])[0], -6 - j * 3, H, { align: 'center' })); G.T(k.type, to([(k.x0 + k.x1) / 2, 0])[0], to([0, win[2]])[1] - 3.5, H, { align: 'center' }); G.T(d.type, to([right ? win[0] : win[1], 0])[0] - sg * 1.2, to([0, (d.z0 + d.z1) / 2])[1] - 0.8, H, { align: right ? 'right' : 'left' });
      front(G, [k, d], win, to); l2(k.x0, 0, k.x0, high, BODY); l2(k.x1, 0, k.x1, high, BODY); l2(right ? win[0] : jamb, d.z0, right ? jamb : win[1], d.z0, EDGE); l2(right ? win[0] : jamb, d.z1, right ? jamb : win[1], d.z1, BODY); l2(jamb, win[2], jamb, d.z0, EDGE);
    });
  }
  function edge() {
    const rows = Math.min(4, Math.max(2, Math.floor(620 / pitch))), long = (K0 ? K0.x1 - K0.x0 : conf.k.along) / FIG, tooth = conf.edge === 'toothed' ? TOOTH / FIG : 0, high2 = rows * pitch / FIG, far = long + 34;
    return figure(fact('edge'), [conf.edge, rows, long], (G) => {
      const words = kit.wrapped(fact('edge.' + conf.edge, { d: tenthText(TOOTH), clause: RULES.toothed.clause }), 62, H), at = (r) => long + (tooth && r % 2 ? tooth : 0), prof = []; words.forEach((s, j) => G.T(s.trim(), 0, -7 - j * 3, H)); G.T(C.ks[0]?.type || '', long / 2, high2 / 2 - 0.8, H, { align: 'center' });
      for (let r = 0; r < rows; r++) { const y = r * pitch / FIG, y2 = y + pitch / FIG; prof.push([at(r), y], [at(r), y2]); G.P([[at(r), y2], [far, y2]], JOINT); G.P([[long + 12 + (r % 2 ? 9 : 0), y], [long + 12 + (r % 2 ? 9 : 0), y2]], JOINT); if (!tooth && r % 2 === 0) G.P([[2, y2 - 0.25], [far, y2 - 0.25]], BAR); }
      G.P(prof, BODY); G.P([[0, 0], [0, high2]], BODY);
    });
  }
  function footing(k) {
    const f = k.foot, deep = f ? f.into : 0, long = deep > 800, shown = long ? 200 : deep, win = [k.x0 - 120, k.x1 + 250, long ? -shown : -shown - 60, 420], to = ([x, z]) => [(x - k.x0) / FIG, z / FIG], under = [win[0], win[1], -deep - 60, -deep + 240], up = deep - shown - 240 - 40, low1 = ([x, z]) => to([x, z + up]),   // long: a piece of it is left out between two break lines, and the end is drawn
      d = C.ds.find((q) => q.why === 'floor');
    return figure(fact('detail.foot', { type: k.type }), [k.type, f, Math.round(k.x1 - k.x0)], (G) => {
      const l2 = clip(G, win, to), words = kit.wrapped(f ? fact('foot', { into: lenText(f.into) }) + (f.hook ? ' ' + fact('foot.hook', { a: f.hook }) : '') : fact('foot.none'), 48, H), low = long ? low1([0, under[2]])[1] : to([0, win[2]])[1];
      words.forEach((s, j) => G.T(s.trim(), 0, low - 3.5 - j * 3, H)); G.T(k.type, to([(k.x0 + k.x1) / 2, 0])[0], 43.5, H, { align: 'center' }); front(G, [k, ...(d ? [d] : [])], win, to); if (long) { front(G, [k], under, low1); for (const y of [to([0, win[2]])[1], low1([0, under[3]])[1]]) { const a = to([k.x0, 0])[0] - 3, b = to([k.x1, 0])[0] + 3, m = (a + b) / 2; G.P([[a, y], [m - 1, y], [m - 0.5, y + 1.5], [m + 0.5, y - 1.5], [m + 1, y], [b, y]], THIN); } } l2(k.x0, 0, k.x0, high, BODY); l2(k.x1, 0, k.x1, high, BODY); G.P([to([win[0], 0]), to([win[1], 0])], EDGE);
      for (const s of d?.spans || []) l2(s.x0, d.z1, s.x1, d.z1, BODY); if (deep) G.Y(long ? low1([0, -deep])[1] : -deep / FIG, 0, to([win[0], 0])[0] - 3, to([win[0], 0])[0], deep);
    });
  }
  /** The table of types, in as many parts as the height of a sheet asks for. What is of one type and has other bars, ties or laps has a row of its own, with its place. */
  function types(first) {
    const cols = [0, 20, 30, 54, 88, 160], W = Math.min(190, wide - 6), laid = (l2) => [...new Set(l2)].join('; '), cellsOf = (p) => {
      const up = p.zones !== undefined, g = barsOf.get(p.id) || [], ties = g.filter((b) => b.tie), long = g.filter((b) => !b.tie), c = up ? conf.k : conf.d, size = [up ? p.x1 - p.x0 : p.z1 - p.z0, p.across];
      const zoneList = up ? [p.zones.filter((z) => z.why !== 'dala').map((z) => (z.s ? fact('zone', { n: z.n, s: tenthText(z.s) }) : String(z.n))).join(' + '), ...p.zones.filter((z) => z.why === 'dala').map((z) => fact(z.z0 < E ? 'zone.low' : 'zone.top', { n: z.n }))].filter(Boolean).join('; ') : laid(p.spans.map((s) => { const x = p.ties.filter((v) => v > s.x0 - E && v < s.x1 + E); return x.length > 1 ? fact('zone', { n: x.length, s: tenthText(x[1] - x[0]) }) : String(x.length); }));
      return [size.map(tenthText).join(' x '), [c.n + ' ' + barText(c.bar), markText(long)].filter(Boolean).join(' '), p.ties.length ? [barText(c.tie), markText(ties)].filter(Boolean).join(' ') + ': ' + zoneList : t('cmp.none'), p.laps.length ? lengths(p.laps.map((q) => (up ? q.z1 - q.z0 : q.x1 - q.x0))) : t('cmp.none')];
    }, rows = [C.ks, C.ds].flatMap((l2) => first(l2).flatMap((f) => {
      const by = new Map(); for (const p of l2) if (p.type === f.type) { const c = cellsOf(p), k = JSON.stringify(c), had = by.get(k); if (had) had.ps.push(p); else by.set(k, { c, ps: [p] }); }
      return [...by.values()].map(({ c, ps }) => { const where = by.size < 2 ? [] : [...new Set(ps.map((p) => (p.zones !== undefined ? fact('at', { z: lenText(p.x) }) : p.opening === undefined ? fact('at', { z: lenText(p.z0) }) : fact('at.open', { z: lenText(p.z0), n: p.opening + 1 }))))]; return [f.type, String(ps.length), ...c].map((s, j) => { const fit = (q) => kit.wrapped(q, (cols[j + 1] ?? W) - cols[j] - 2, H).map((v) => v.trim()); return j ? fit(s) : [s, ...where.flatMap(fit)]; }); });
    })), headRow = ['h.type', null, 'h.size', 'h.long', 'h.ties', 'h.lap'].map((k) => [k ? fact(k) : t('cdwg.h.n')]), most = A.y1 - A.y0 - more - 14, parts = [[]], deep = (r) => Math.max(...r.map((c) => c.length)) * 3 + 1.4;
    for (const r of rows) { if (parts.at(-1).length && parts.at(-1).reduce((s, q) => s + deep(q), 5) + deep(r) > most) parts.push([]); parts.at(-1).push(r); }
    return parts.map((list) => figure(fact('types'), null, (G) => { let y = 0; for (const [j, r] of [headRow, ...list].entries()) { r.forEach((c, q) => c.forEach((s, z) => G.T(s, cols[q], y - 2.6 - z * 3, H, { bold: !j }))); y -= deep(r); G.P([[0, y + 0.3], [W, y + 0.3]], { ...THIN, over: true }); } }));
  }
}
