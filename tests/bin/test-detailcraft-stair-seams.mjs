#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stair-seams.mjs: where the pieces of a stair, its railing and its sheets meet: what stands on steel, what a weld joins, one railing in one place, no stubs, a railing bent across its weaker
 * side, what is told not checked, the opening of every storey, names that stay, the storeys in IFC, and sheets a shop can work from: corners in plan, site welds, places, anchors by level, bought treads,
 * notes that fit. DOM-free.
 *   node bin/test-detailcraft-stair-seams.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href).catch(() => ({})), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
const I18n = await load('i18n.js'); I18n.init({ strings: words('en') });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), MR = await load('mark-rules.js'), { writeIfc } = await load('ifc.js'), { drawingSet } = await load('drawings.js'), { getProfile } = await load('profiles.js'), { rodProfile } = await load('rod-section.js'), Cl = await load('clipboard.js');
const { defaults2, clean2 } = await load('steelstair/stair-rec.js'), { build2 } = await load('steelstair/stair-make.js'), { railDefaults } = await load('steelstair/rail-rec.js'), { defaultJoints } = await load('steelstair/stair-joint-rec.js'), { defaults3 } = await load('steelstair/rail-own.js');
const { checkStair } = await load('stair-check/check.js'), { checkDefaults, useOf } = await load('steelstair/stair-check-rec.js'), Room = await load('stair-room.js'), { stairName } = await load('stair-model.js'), { pointsOf, turnsIn } = await load('rail-plan.js');
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' — ' + x : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, String(JSON.stringify(a)).slice(0, 300) + ' not ' + String(JSON.stringify(b)).slice(0, 300)), near = (a, b, t, m) => ok(Math.abs(a - b) <= t, m, a + ' not ' + b), group = (n, f) => { console.log(n); try { f(); } catch (e) { fail++; console.log('  FAIL ' + n + ': ' + e.message); } };
const profileOf = (n) => getProfile(n, []) || rodProfile(n);
/** A record: `rail` null for none; two storeys where `S` is 2. */
const rec = (o = {}) => { const d = defaults2(o.rule); return { ...d, storeys: [{ rise: 3000 }], ...o, ...Object.fromEntries(['tread', 'land', 'hold', 'fin'].map((k) => [k, { ...d[k], ...o[k] }])), joints: { ...defaultJoints(), head: 'conc', ...o.joints }, rail: o.rail === null ? undefined : { ...railDefaults(o.rule), ...o.rail } }; };
const make = (o) => { const r = clean2(rec(o)); if (!r.ok) throw new Error('record: ' + r.error); return [build2(r.stair, { profileOf }), r.stair]; }, codes = (G) => G.problems.map((p) => p.code);
const start = () => new Md.Model(Md.starterState('Made-up stairs')), look = (m) => { const built = build(m.state), marks = Mk.markParts(built, MR.markOpts(m.state)); marks.footingMark = Mk.markFootings(m.state.footings, {}); return { state: m.state, built, marks }; };
const model = (r) => { const m = start(), id = m.change('s', (tx) => tx.addStair(r)); return [m, id, look(m)]; }, sheets = (m, L, o = {}) => drawingSet(m.state, L.built, L.marks, { date: 'x', ...o }).sheets, said = (q) => q.items.filter((i) => i.k === 'text').map((i) => i.s);
const two = [{ rise: 3000 }, { rise: 3000 }], HOLE = { a: -295, c: -640, l: 3860, w: 2640, slab: 150, edge: 13, shaft: false };

/** How far apart two parts of a stair at dir 0 are: the ends of the first one's line against the box of the other along its own line. */
function gap(a, b) {
  if (Math.abs(b.end[2] - b.start[2]) > 50) { const d = [0, 1].map((i) => b.end[i] - b.start[i]), l = Math.hypot(...d), foot = a.start[2] < a.end[2] ? a.start : a.end, w = [0, 1].map((i) => foot[i] - b.start[i]), t = (w[0] * d[0] + w[1] * d[1]) / l, off = Math.abs(w[0] * d[1] - w[1] * d[0]) / l; return Math.max(-t, t - l, off - 80, 0); }   // a stringer: cut plumb, so seen from above
  const x = b.end.map((v, i) => v - b.start[i]), l = Math.hypot(...x), u = x.map((v) => v / l), h = Math.max(b.profile?.depth || 0, b.profile?.width || 0, profileOf(b.profileName)?.depth || 0, profileOf(b.profileName)?.width || 0, Number(/x([\d.]+)$/.exec(b.profileName)?.[1]) || 0) / 2;
  return Math.min(...[a.start, a.end].map((p) => { const d = p.map((v, i) => v - b.start[i]), t = d.reduce((s, v, i) => s + v * u[i], 0), side = Math.hypot(...d.map((v, i) => v - t * u[i])); return Math.max(-t, t - l, side - h * 1.42, 0); }));
}
const box = (p) => { const q = profileOf(p.profileName), w = q ? Math.max(q.width, 1) : 0; return [0, 1].map((i) => { const along = Math.abs(p.end[i] - p.start[i]) > 1; const m = along ? 0 : (q ? w : Number(/x([\d.]+)$/.exec(p.profileName)?.[1]) || 0) / 2; return [Math.min(p.start[i], p.end[i]) - m, Math.max(p.start[i], p.end[i]) + m]; }); };

group('every railing post stands on steel, every weld joins what touches', () => {
  for (const [n, o] of Object.entries({ usual: { storeys: [{ rise: 4000 }] }, 'its own landing at the top': { storeys: [{ rise: 4000 }], top: true }, straight: { shape: 'straight', storeys: [{ rise: 4500 }] }, quarter: { shape: 'quarter' }, plate: { stringer: 'PL12x300' }, tube: { stringer: 'HSS10x4x1/4', joints: { end: 'plate' } }, level: { bend: 'run' }, osha: { rule: 'us-osha-1910' }, toe: { rail: { toe: 100 } }, face: { rail: { fix: 'face' } }, two: { storeys: two }, inward: { toes: 'in' } })) {
    const [G] = make(o), by = new Map(G.parts.map((p) => [p.key, p])), far = G.welds.filter((w) => w.where === 'rail post to stair').map((w) => { const [a, b] = w.between.map((k) => by.get(k)), post = /post\d+$/.test(a.key) ? a : b; return [w.between.join('+'), gap(post, post === a ? b : a)]; }).filter(([, d]) => d > 3);
    ok(n === 'face' || G.welds.some((w) => w.where === 'rail post to stair'), n + ': has posts on steel'); eq(far, [], n + ': no post beside the steel it is welded to');
    const posts = G.parts.filter((p) => /^r.*post\d+$/.test(p.key)); eq(posts.flatMap((p, i) => posts.slice(i + 1).filter((q) => Math.hypot(...p.start.map((v, j) => v - q.start[j])) < 60).map((q) => p.key + '+' + q.key)), [], n + ': no two posts in one place');
  }
});

group('a landing of its own at the top: one railing round it', () => {
  const [G] = make({ storeys: [{ rise: 4000 }], top: true }), R = G.parts.filter((p) => /^r.*(top|low|hand)\d+$/.test(p.key)), run = (p) => p.key.replace(/\d+$/, '');
  const level = R.filter((p) => Math.abs(p.start[2] - p.end[2]) < 1), b = (p) => box(p), over = level.flatMap((p, i) => level.slice(i + 1).filter((q) => run(p) !== run(q) && Math.abs(p.start[2] - q.start[2]) < 10 && [0, 1].every((k) => Math.min(b(p)[k][1], b(q)[k][1]) - Math.max(b(p)[k][0], b(q)[k][0]) > 30) && [0, 1].some((k) => Math.min(b(p)[k][1], b(q)[k][1]) - Math.max(b(p)[k][0], b(q)[k][0]) > 80)).map((q) => p.key + '+' + q.key)); eq(over, [], 'no rail along another');
});

group('no stubs of rail', () => {
  const bad = []; for (let rise = 2700; rise <= 4300; rise += 100) for (const o of [{ stringer: 'PL12x300' }, { stringer: 'PL10x250' }, { rail: { turn: 'elbow' } }]) { const [G] = make({ ...o, storeys: [{ rise }] }); for (const p of G.parts) if (/^r.*(top|low|hand|mid)\d+$/.test(p.key) && !p.bought && !p.curve && !p.bends) { const l = Math.hypot(...p.end.map((v, i) => v - p.start[i])), d = profileOf(p.profileName).depth; if (l < d) bad.push(`${rise} ${p.key} ${Math.round(l)}`); } } eq(bad, [], 'no rail shorter than it is wide');
});

group('the posts and the deck of a landing name the steel they touch', () => {
  for (const s of [[3000, 3500], [3500, 3000], [3550, 3950], [3300, 3900]]) { const [G] = make({ storeys: s.map((rise) => ({ rise })), rail: null, joints: { post: 'weld' } }), by = new Map(G.parts.map((p) => [p.key, p])); const w = G.welds.filter((q) => q.where === 'landing post to beam'); ok(w.length >= 8, s + ': welded posts'); eq(w.map((q) => [q.between.join('+'), (() => { const [a, c] = q.between.map((k) => by.get(k)), post = /post/.test(a.key) ? a : c; return gap(post, post === a ? c : a); })()]).filter(([, d]) => d > 5), [], s + ': each to a beam over it'); }
  for (const width of [1120, 1500]) { const [G] = make({ width, rail: null }), by = new Map(G.parts.map((p) => [p.key, p])), miss = G.welds.filter((q) => q.where === 'deck to landing steel').filter((q) => { const [a, c] = q.between.map((k) => box(by.get(k))); return ![0, 1].every((k) => Math.min(a[k][1], c[k][1]) - Math.max(a[k][0], c[k][0]) > -3); }); eq(miss.map((q) => q.between.join('+')), [], width + ': no panel welded to a beam it does not reach'); }
});

group('a middle stringer: risers are held, the tread plate is told', () => {
  const o = { sides: 1, stringer: 'HSS10x6x3/8', rail: null, tread: { kind: 'plate', riser: 'closed' } }, [G, r] = make(o), on = new Set(G.welds.flatMap((w) => w.between)); eq(G.parts.filter((p) => /riser/i.test(p.role) && !on.has(p.key)).map((p) => p.key), [], 'no riser plate held by nothing'); ok(G.parts.some((p) => /riser/i.test(p.role)), 'it has risers');
  const c = checkStair(r, G, { profileOf, set: checkDefaults() }); ok(c.rows.some((q) => q.why === 'tread-stub' && q.status !== 'ok'), 'the tread plate over its bearer: not checked, and told');
});

group('toe plates: the same side whichever way the stair turns', () => {
  const at = (hand) => make({ hand, rule: 'us-osha-1910', rail: { toe: 100 } })[0].parts.filter((p) => /toe\d+$/.test(p.key)).map((p) => [p.key, ...[[p.start, p.end], [p.end, p.start]].map((l) => l.map((q) => [Math.round(q[0]), Math.round(q[1] * hand)].join()).join('>')).sort()].join(' ')).sort(); ok(at(1).length > 3, 'it has them'); eq(at(1), at(-1), 'left and right hand alike');
});

group('a deck goes round the posts that pass it, or it is told', () => { for (const o of [{ tread: { kind: 'pan', t: 3 }, land: { deck: 'pan' } }, { rule: 'us-osha-1910', land: { deck: 'grating' } }]) { const [G] = make(o); ok(codes(G).includes('rail-in-' + o.land.deck), o.land.deck + ': told', codes(G).join()); } });

group('checked across the weaker side, and the rails between', () => {
  const o = { shape: 'straight', storeys: [{ rise: 4000 }], rail: { top: 'HSS3x1x1/8', post: 'HSS2x2x1/4', mid: 'HSS1-1/2x1-1/2x1/8', mat: 'A500 Gr B', every: 3000, infill: 'rails' } }, [G, r] = make(o), c = checkStair(r, G, { profileOf, set: checkDefaults() }), g = c.rows.filter((q) => q.family === 'guards'), sag = g.filter((q) => q.place === 'rail' && q.id === 'sag');
  ok(sag.length > 0 && sag.every((q) => q.status === 'fail' && q.ratio > 1.4 && q.ratio < 1.8), 'a flat tube pushed sideways sags too much', sag.map((q) => q.ratio).join());   // by hand, 890 N at midspan of 2545 mm: 1.64 of L/120
  ok(g.some((q) => q.place === 'mid' && Number.isFinite(q.ratio)), 'the middle rails have rows');
  eq([useOf?.('us-osha-1910'), useOf?.('us-ibc-2021')], ['work', checkDefaults().use], 'an OSHA 1910 stair starts with workplace loads');
});

group('the opening: for every storey, and what is wrong is told', () => {
  for (const [n, o] of Object.entries({ two: { storeys: two }, straight: { shape: 'straight', storeys: two }, quarter: { shape: 'quarter', storeys: two }, unequal: { storeys: [{ rise: 3300 }, { rise: 3000 }] } })) { const [G, r] = make({ ...o, rail: null }), op = Room.openingFor(r, G), [G2, r2] = make({ ...o, rail: null, opening: op }), q = Room.roomOf(r2, G2, {}); eq(q.problems.map((p) => p.code).filter((c) => /^opening/.test(c)), [], n + ': the smallest one it proposes is not too small'); ok(G2, n); }
  const [G, r] = make({ storeys: two, rail: null, opening: { ...HOLE, l: 1500 } }); { const c = Room.roomOf(r, G, {}).problems.map((p) => p.code); ok(c.some((q) => /^(opening|head)/.test(q)), 'one too short is told', c.join()); }
  const [H] = make({ storeys: two, opening: HOLE, rail: { hole: 'guard' } }), f3 = H.flights.find((f) => f.storey === 2 || /^S2f1$/.test(f.id)), in1 = H.parts.filter((p) => /^ro1.*(top|low|post|hand)\d*$/.test(p.key) && Math.abs(p.start[2] - f3.z0) < 1600), y = (p) => [Math.min(p.start[1], p.end[1]), Math.max(p.start[1], p.end[1])], x = (p) => [Math.min(p.start[0], p.end[0]), Math.max(p.start[0], p.end[0])], foot = f3.foot;
  ok(in1.length > 0, 'the middle floor has a guard'); eq(in1.filter((p) => x(p)[0] < foot[0] + 400 && x(p)[1] > foot[0] - 400 && y(p)[0] < foot[1] + 450 && y(p)[1] > foot[1] - 450).map((p) => p.key), [], 'and the way to the next flight is free');
  ok(!H.railing.checks?.some((c) => c.ok === false && /hand-into|into/.test(c.id || c.code || '') && /^o/.test(c.key || c.of || '')), 'no fault of a guard on the floor for the width of a stair');
});

group('names of its own', () => {
  const m = start(); let a, b, c; m.change('x', (tx) => { a = tx.addStair(rec()); b = tx.addStair(rec({ x: 9000 })); c = tx.addStair(defaults3()); }); const S = m.state.stairs, name = (id) => stairName(m.state, S.find((q) => q.id === id)); eq([a, b, c].map(name), ['ST-1', 'ST-2', 'RL-1'], 'a number each');
  m.change('y', (tx) => tx.updateStair(a, { storeys: [{ rise: 3500 }] })); eq(stairName(m.state, m.state.stairs.find((q) => q.id === a)), 'ST-1', 'which a change keeps'); const n = new Md.Model(); n.load(m.toJSON()); eq(n.state.stairs.map((q) => stairName(n.state, q)), ['ST-1', 'ST-2', 'RL-1'], 'and the file'); m.undo(); m.undo(); eq(m.state.stairs?.length || 0, 0, 'undone');
  const [q, id, L] = model(rec()), sh = sheets(q, L).filter((s) => /-P1$/.test(s.number)); eq(sh.map((s) => s.number), ['ST-1-P1'], 'the sheets have it'); ok(!said(sh[0]).some((s) => s.includes(id)), 'and not the number of the record');
});

group('IFC: every storey', () => { const [m, , L] = model(rec({ storeys: two, rail: null })), F = String(writeIfc(m.state, L.built, L.marks, null, { now: new Date(0) })); eq([(F.match(/=IFCSTAIRFLIGHT\(/g) || []).length, (F.match(/=IFCSLAB\([^;]*LANDING/g) || []).length], [4, 2], 'four flights, two landings'); });

group('sheets of a railing', () => {
  const [m, , L] = model(rec({ storeys: two, opening: HOLE, rail: { hole: 'guard' } })), all = sheets(m, L), by = (re) => all.filter((q) => re.test(q.number)); ok(!/undefined|NaN/.test(JSON.stringify(all.map((q) => q.items))), 'all words and numbers');
  const P = by(/^A-HR\d+ P$/); ok(P.length > 0, 'a sheet from above for a piece that turns'); ok(P.every((q) => by(new RegExp('^' + q.number.slice(0, -2) + '$')).length === 1), 'beside its first sheet'); ok(by(/^A-HR\d+$/).filter((q) => said(q).some((s) => /turns in plan/.test(s))).length === P.length, 'which names it');
  ok(by(/^A-HR\d+$/).some((q) => /rail post to stair 6|rail post to stair 8/.test(said(q).join(' '))), 'site welds with their size on the sheets of the pieces'); ok(by(/^ST-1-J/).some((q) => said(q).some((s) => /^Site weld: \d/.test(s))), 'and in the details'); eq(by(/^ST-1-R\d$/).length >= 2, true, 'a plan of the railing for each storey');
  const count = [...new Set(L.built.parts.filter((p) => /\.r.*post\d+$/.test(p.id)).map((p) => p.id))].length; ok(count > 20, 'posts'); eq(by(/^ST-1-A\d$/).length, 2, 'anchors: one sheet for each level');
  ok(by(/^ST-1-P/).every((q) => said(q).some((s) => /Opening/.test(s))), 'the opening is on the plans');
  const a = pointsOf?.([{ start: [0, 0, 0], end: [1000, 0, 0] }, { start: [1000, 0, 0], end: [1000, 500, 0] }].map((p, i) => ({ ...p, id: 'q' + i, length: i ? 500 : 1000, profile: { depth: 48, width: 48, kind: 'CHS' }, frame: { o: p.start, x: i ? [0, 1, 0] : [1, 0, 0] } })), (p) => p[0] + p[1]); ok(a && turnsIn(a), 'a turn in plan is seen', JSON.stringify(a)?.slice(0, 200));
});

group('a railing by itself on concrete and on steel', () => {
  const d = defaults3(), r = { ...d, pts: [[0, 0, 0], [2000, 0, 0], [2000, 1200, 0], [0, 1200, 0], [0, 0, 0]] }, [m, , L] = model(r), all = sheets(m, L), T = all.filter((q) => /^A-HR/.test(q.number)).flatMap(said).join(' '); ok(!/welded to the beams/.test(T), 'on base plates: no word of beams'); ok(/anchor/i.test(T), 'anchored'); ok(all.some((q) => /^RL-1-R1$/.test(q.number)), 'its place has a sheet');
  const an = L.built.bolts.filter((b) => b.kind === 'ANCHORBOLT'); ok(an.length > 0 && an.every((b) => b.proj > 0 && b.grade === 'F1554 Gr 36'), 'anchors with what stands over the plate, one name for the grade');
  const osha = { ...defaults3('us-osha-1910') }; osha.rail = { ...osha.rail, toe: 100 }; const [n] = model(osha); ok(build(n.state).problems.length > 0, 'the gap under a toe plate is told');
});

group('grating treads as bought', () => {
  const o = rec({ stringer: 'C12x20.7', toes: 'in', tread: { kind: 'grating', carry: 'bolt' }, land: { deck: 'grating' }, rail: null }), [m, , L] = model(o), T = sheets(m, L).filter((q) => /-T1$/.test(q.number)), w = T.flatMap(said); ok(w.includes('30') && w.includes('65'), 'the depth of the bars and of the end plate'); ok(!w.includes('5'), 'not the sheet of the same weight'); ok(w.some((s) => /2 holes Ø14/.test(s)), 'and its holes'); ok(!/NaN|undefined/.test(JSON.stringify(T.map((q) => q.items))), 'all numbers');
  const [G] = make(o); const s = G.steps.find((q) => q.ends); eq([s.ends.at.length, s.ends.h, s.ends.d], [2, 65, 14], 'from the model');
});

group('what is written stays on the paper and off the title block', () => {
  for (const [n, o] of Object.entries({ 'storeys of 3250 and 3650': { storeys: [{ rise: 3250 }, { rise: 3650 }], floors: true }, 'width 1180': { width: 1180, stringer: 'HSS10x4x1/4', top: true, joints: { end: 'plate' } }, brackets: { storeys: two, hold: { kind: 'brackets' }, tread: { kind: 'folded' } }, 'one long straight': { shape: 'straight', bend: 'run', stringer: 'C12x20.7', storeys: [{ rise: 3400 }, { rise: 3400 }], hold: { brace: 'all' } } })) {
    const [m, , L] = model(rec(o)), bad = []; for (const q of sheets(m, L)) { if (!/^(A-|ST-)/.test(q.number)) continue; const cut = q.items.findIndex((i) => i.k === 'text' && i.s === 'Drawing'); q.items.forEach((i, k) => { const p = i.k === 'text' ? [[i.x, i.y]] : i.pts || []; if (p.some(([x, y]) => !(x > 4 && y > 4 && x < q.w - 4 && y < q.h - 4))) bad.push(q.number + ' off'); if (k < cut - 6 && i.k === 'text' && i.x > q.w - 172 && i.y < 49) bad.push(q.number + ' on the title block: ' + i.s); }); }
    eq([...new Set(bad)], [], n);
  }
});

group('the marks of a railing have a leader to their own piece', () => {
  const [m, id, L] = model(rec({ storeys: [{ rise: 4000 }] })), T = sheets(m, L), R1 = T.find((q) => q.number === 'ST-1-R1'), dots = (q) => q.items.filter((i) => i.k !== 'text' && i.fill && Math.abs((i.r || 0) - 0.4) < 0.01).length, hr = R1.items.filter((i) => i.k === 'text' && /^HR\d+$/.test(i.s) && Math.abs(i.h - 2.4) < 0.01).length;
  ok(hr > 5 && dots(R1) >= hr, 'the plan of the railing', hr + ' marks, ' + dots(R1) + ' leaders'); const P = T.filter((q) => /^A-HR\d+ P$/.test(q.number)); ok(P.length > 0, 'it has sheets from above');
  for (const q of P) { const n = q.items.filter((i) => i.k === 'text' && /^hr\d+$/.test(i.s)).length; ok(n > 1 && dots(q) >= n, q.number, n + ' marks, ' + dots(q) + ' leaders'); }
});

group('cut list', () => { const [m, , L] = model(rec()), w = sheets(m, L).filter((q) => /^ST-1-C/.test(q.number)).flatMap(said); ok(w.some((s) => /^saddle/.test(s)), 'a saddle is called so'); ok(w.some((s) => /^(up and down|sideways) [\d.]+°/.test(s)), 'a pipe has no web and no flange'); });

group('messages say which way', () => {
  const P = [...'en es-MX es-ES'.split(' ')].map(words); for (const W of P) for (const k of ['stair.sc.prob.head-in', 'stair.sc.prob.head-far', 'stair.sc.prob.head-end', 'stair.sc.prob.head-kind', 'stair.sc.prob.opening-short', 'stair.sc.prob.foot-over', 'stair.chk.odd.work']) ok(W[k], k); ok(/60/.test(P[0]['stair.sc.bad.risers']), 'the most risers of a flight are said');
});
console.log(`stair seams: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
