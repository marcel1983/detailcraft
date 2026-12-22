#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit3-model.mjs — a session that ends before another model opens, platforms moved and mirrored whole, mirrored stair rails,
 * rails on a grating deck, the welds of stairs, rails and ladders, a stair that does not fit, phases, the clipboard's sections, repeated ids, the limits.
 * DOM-free, invented models only.
 *   node bin/test-detailcraft-audit3-model.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;   // the class room's sealing, as the page's import map has it
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true }; const m = /^@noble\\/(\\w+)\\/(.*)$/.exec(s); return m ? { url: '${VENDOR}/noble-' + m[1] + '/2.4.0/' + m[2], format: 'module', shortCircuit: true } : n(s, c); }`));
const strings = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
(await load('i18n.js')).init({ strings });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), X = await load('transform.js'), Cb = await load('clipboard.js'), PS = await load('plantsteel/plantsteel.js');
const { getProfile } = await load('profiles.js'), { STAIR_DEFAULTS } = await load('stair.js'), WL = await load('weld-list.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).slice(0, 500)); } };
const beam = (y = 0, o = {}) => ({ type: 'beam', profile: 'W12x26', start: [0, y, 3000], end: [3000, y, 3000], ...o });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const model = () => new Md.Model(Md.starterState('Audit three'));
/** A platform 6000 x 3000 with its top of steel at 3000, a guard rail on its four edges and a ladder. */
function deck(o = {}) {
  const m = model(), id = {};
  m.change('p', (tx) => {
    const add = (rec) => { const r = PS.clean({ ...PS.defaults(rec.kind), ...rec }); return tx.addPlant({ rec: r, phase: 1 }, r.kind === 'platform' || r.kind === 'rack' ? PS.build(r).members : []).id; };
    id.p = add({ kind: 'platform', ...o });
    id.g = add({ kind: 'guard', host: { plant: id.p, edges: [0, 1, 2] }, gaps: [{ edge: 0, at: 1000, width: 900 }] });
    id.l = add({ kind: 'ladder', host: { plant: id.p, edge: 0, at: 4000 }, cage: 'on' });
  });
  return { m, id, mine: () => m.state.members.filter((x) => x.gen).map((x) => ({ kind: 'member', id: x.id })), rec: (i) => m.state.plant.find((x) => x.id === i).rec };
}
const drift = (m, id) => m.plantDrift(id, PS.build(m.state.plant.find((x) => x.id === id).rec).members);

// ---- 220: the session ends before another model opens ----
await part('session', async () => {
  const { createLive } = await load('live.js'), { LiveClient } = await load('live-client.js'), { leaveSession } = await load('save-file.js');
  const a = model(), b = model(); let open = a;
  const L = createLive(() => open), sent = [];
  const c = new LiveClient({ transport: { open() {}, send: (x) => sent.push(x), close() {} }, adapter: L, name: 'a', role: 'host' }); c.c = 1; c.role = 'host'; L.bind(c);
  const snap = L.hash();
  open = b;
  L.apply([{ o: 'put', path: ['name'], v: 'From the session' }], 'remote');
  ok(b.state.name === 'Audit three' && a.state.name === 'From the session', 'what comes in late stays in the model the session is on');
  ok(L.hash() !== snap && !JSON.stringify(b.state).includes('From the session'), 'and the file opened since is not the one that is shared');
  let ended = 0; const end = c.end.bind(c); c.end = () => { ended++; end(); };
  ok(leaveSession(c) === true && c.final && ended === 1, 'the host ends it for everyone, at once: ' + c.status);
  ok(leaveSession(c) === false && leaveSession(null) === false && ended === 1, 'and only once');
  const g = new LiveClient({ transport: { open() {}, send() {}, close() {} }, adapter: createLive(() => a), name: 'b', role: 'editor' }); g.role = 'editor'; let gEnd = 0; g.end = () => { gEnd++; };
  ok(leaveSession(g) && g.final && !gEnd, 'anyone else leaves and ends nothing');
  L.unbind();
  new LiveClient({ transport: { open() {}, send() {}, close() {} }, adapter: L, name: 'a', role: 'host' });
  ok(!L.hash().includes('From the session'), 'a new session starts on the model open now');
});
await part('looking in', async () => {
  const src = fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8');
  const body = src.slice(src.indexOf('async function confirmDiscard()'));
  const at = (s) => body.indexOf(s);
  ok(at("tr('live.cr.noopen')") > 0 && at("tr('live.cr.noopen')") < at('leaveSession(session)') && at('leaveSession(session)') < at('ST.model.dirty'), 'no other file while looking at a student\'s; the session stops before the question about unsaved work');
  const set = src.slice(src.indexOf('function setModel(m) {'));
  ok(set.indexOf('leaveSession(') > 0 && set.indexOf('leaveSession(') < set.indexOf('ST.model = m'), 'and before the model changes in any case');
  // a teacher who leaves while looking gets the own file back
  const { createLive } = await load('live.js'), { LiveClient } = await load('live-client.js'), lc = await load('live-classroom.js');
  const m = model(), L = createLive(() => m), c = new LiveClient({ transport: { open() {}, send() {}, close() {} }, adapter: L, name: 'a', role: 'host' }); c.c = 1; c.role = 'host'; L.bind(c);
  const room = lc.attachClassroom(c, { el: null }, { ui: false, timers: { set: () => 0, clear() {} } }); await room.api.start();
  ok(/client\.on\('status'[^\n]*client\.final && mode === 'host'\) backToClassSilently/.test(fs.readFileSync(path.join(APP, 'live-classroom.js'), 'utf8')), 'leaving brings the teacher\'s own file back, as ending does');
  c.leave(); ok(!globalThis.ccClassLookIn, 'and nothing says it is still looking');
});

// ---- 221: a platform moves whole ----
await part('platform', () => {
  const q = deck({ openings: [{ x: 3000, y: 0, w: 3000, h: 1000 }] }), { m, id } = q, before = build(m.state), shift = [500, -700, 1200];
  m.change('mv', (tx) => X.transformRefs(tx, tx.s, q.mine(), X.moveXf(...shift)));
  const after = build(m.state);
  ok(q.rec(id.p).origin[0] === 500 && q.rec(id.p).origin[1] === -700 && q.rec(id.p).z === 4200 && q.rec(id.p).baseZ === 1200 && q.rec(id.l).bottomZ === 1200, 'moved 500, -700, 1200: top of steel 3000 + 1200 = 4200');
  ok(before.parts.length === after.parts.length && before.parts.every((p) => { const n = after.byId.get(p.id); return n && dist(p.start.map((v, i) => v + shift[i]), n.start) < 0.01 && dist(p.end.map((v, i) => v + shift[i]), n.end) < 0.01; }), 'every part went with it: deck, rails, ladder');
  ok(drift(m, id.p) === 0, 'and the record makes the members where they are');
  // a quarter turn about the origin: x, y goes to -y, x
  const q2 = deck(), b2 = build(q2.m.state);
  q2.m.change('t', (tx) => X.transformRefs(tx, tx.s, q2.mine(), X.rotateXf([0, 0], 90)));
  const a2 = build(q2.m.state);
  ok(b2.parts.every((p) => { const n = a2.byId.get(p.id); return n && dist([-p.start[1], p.start[0], p.start[2]], n.start) < 0.01; }) && drift(q2.m, q2.id.p) === 0, 'turned 90 degrees: all of it');
});
await part('platform mirrored', () => {
  // across x = 0: the guard rail's edges 0 (y = 0), 1 (x = 6000), 2: after it, no part may be left at x > 60
  const q = deck({ spansY: [3000, 2000], openings: [{ x: 3000, y: 0, w: 3000, h: 3000 }] }), { m, id } = q, b0 = build(m.state);
  const gone = m.state.members.map((x) => x.id); let r;
  m.change('mi', (tx) => { r = X.transformRefs(tx, tx.s, q.mine(), X.mirrorXf([0, 0], [0, 1000])); });
  const b1 = build(m.state), key = (p, s) => [p.role, ...[p.start, p.end].map((e) => [Math.round(s * e[0]) || 0, Math.round(e[1]), Math.round(e[2])].join()).sort()].join('|');
  const kinds = (b, s, f) => b.parts.filter(f).map((p) => key(p, s)).sort().join('\n');
  ok(!r.notes.some((n) => n.key === 'xf.note.detached') && m.state.members.every((x) => x.gen && gone.includes(x.id)), 'no member leaves the platform: ' + JSON.stringify(r.notes));
  const up = (p) => /post|Deck|deck|Grating/i.test(p.role) || p.group === 'deck';
  ok(b0.parts.some(up) && kinds(b0, -1, up) === kinds(b1, 1, up), 'the deck, its opening and the posts are the mirror image');
  const rung = (p) => /rung|stile/i.test(p.role);
  ok(kinds(b0, -1, rung) === kinds(b1, 1, rung), 'the ladder is on the mirrored edge at the mirrored place');
  ok(drift(m, id.p) === 0, 'the record makes the members where they are: ' + drift(m, id.p));
  // applied again, nothing moves
  const was = JSON.stringify(m.state.members.map((x) => [x.id, x.start, x.end]));
  m.change('again', (tx) => tx.updatePlant(id.p, q.rec(id.p), PS.build(q.rec(id.p)).members));
  ok(JSON.stringify(m.state.members.map((x) => [x.id, x.start, x.end])) === was, 'and Apply leaves every member and its ends as they are');
});
await part('platform in part', () => {
  const q = deck(), { m, id } = q, some = q.mine().slice(0, 2), xf = X.moveXf(0, 0, 100);
  ok(X.plantMoves(m.state, some, xf).loose.length === 2 && !X.plantMoves(m.state, some, xf).whole.length, 'two of its members alone: two to detach');
  let r; m.change('mv', (tx) => { r = X.transformRefs(tx, tx.s, some, xf); });
  ok(r.notes.find((n) => n.key === 'xf.note.detached')?.n === 2 && some.every((s) => !m.member(s.id).gen) && q.rec(id.p).z === 3000, 'they leave the platform, which stays, and it is said');
  const lean = X.rotateAxisXf([0, 0, 0], [1000, 0, 0], 90), q2 = deck();
  ok(X.plantMoves(q2.m.state, q2.mine(), lean).loose.length === q2.mine().length, 'laid on its side a platform is plain members');
  // a rack 5000 up: its tiers are measured from its base
  const k = model(); let rid; k.change('r', (tx) => { const rec = PS.clean(PS.defaults('rack')); rid = tx.addPlant({ rec, phase: 1 }, PS.build(rec).members).id; });
  const refs = k.state.members.map((x) => ({ kind: 'member', id: x.id }));
  k.change('up', (tx) => X.transformRefs(tx, tx.s, refs, X.moveXf(0, 0, 5000)));
  ok(k.state.members.every((x) => x.gen) && drift(k, rid) === 0 && k.state.plant[0].rec.tiers[0].z === 4000, 'a rack goes up 5000 with its record');
  k.change('mi', (tx) => X.transformRefs(tx, tx.s, refs, X.mirrorXf([0, 0], [700, 400])));
  ok(k.state.members.every((x) => x.gen) && drift(k, rid) === 0, 'and is mirrored about a slanted line: ' + drift(k, rid));
  const c = Cb.copyClip(q2.m.state, q2.mine(), { connections: true });
  ok(c.counts.plant === 1, 'a copy says that the deck, rails and ladders stay behind');
});

// ---- 222, 226: stairs moved and mirrored ----
const stair = (o = {}) => { const m = model(); let id; m.change('s', (tx) => { id = tx.addStair({ ...STAIR_DEFAULTS, gen: 1, x: 0, y: 0, z: 0, rise: 3000, ...o }); }); return { m, id: typeof id === 'string' ? id : m.state.stairs[0].id }; };
await part('stairs', () => {
  const { m, id } = stair({ rails: 'left' }), y0 = build(m.state).parts.filter((p) => p.stair && /rail/i.test(p.role)).map((p) => p.start[1]);
  m.change('mi', (tx) => X.transformRefs(tx, tx.s, [{ kind: 'stair', id }], X.mirrorXf([0, 0], [1000, 0])));
  const y1 = build(m.state).parts.filter((p) => p.stair && /rail/i.test(p.role)).map((p) => p.start[1]);
  ok(m.stair(id).rails === 'right' && y0.length && y1.length === y0.length && Math.sign(y0[0]) === -Math.sign(y1[0]), 'the rail on the left is on the right of the image');
  const c = X.selectionCenter(m.state, [{ kind: 'stair', id }]);
  ok(c && c.every(Number.isFinite), 'a generator stair has a middle to turn about: ' + c);
  let r; m.change('t', (tx) => { r = X.transformRefs(tx, tx.s, [{ kind: 'stair', id }], X.rotateXf(c, 90)); });
  ok(r.stairs === 1, 'and turns');
});

// ---- 223 and 224: feet under a deck ----
await part('rail on a grating deck', () => {
  const { m, id } = deck(), b = build(m.state), dH = PS.platformEdges(PS.defaults('platform'))[0].a[2] - 3000;
  const posts = b.parts.filter((p) => p.plant === id.g && p.role === 'Rail post');
  ok(dH > 0 && posts.length > 4 && posts.every((p) => Math.abs(p.start[2] - 3000) < 0.01), 'the posts stand on the beam at 3000, not on the bars at ' + (3000 + dH));
  const top = b.parts.find((p) => p.plant === id.g && p.role === 'Top rail');
  near(top.start[2] + top.profile.depth / 2, 3000 + dH + 1066.8, 0.1, 'the top of the rail is 42 in. over the walking surface');
  // no deck panel in a post: a 40 mm post reaches 20 mm in from the edge
  const wide = (p) => Number(/^PL[\d.]+x([\d.]+)$/.exec(p.profile.name)?.[1] ?? p.profile.width), pan = b.parts.filter((p) => p.plant === id.p), yLo = Math.min(...pan.map((p) => Math.min(p.start[1], p.end[1]) - (Math.abs(p.start[0] - p.end[0]) > 1 ? wide(p) / 2 : 0)));
  near(yLo, Math.max(10, posts[0].profile.depth / 2), 0.1, 'the panels stop at the posts');
  // corners: rails and toe plates of two sides meet and do not overlap
  const box = (p) => [0, 1].map((i) => { const h = Math.abs(p.end[i] - p.start[i]) > 1 ? 0 : (p.profile.kind === 'PL' ? p.profile.t : p.profile.width || p.profile.depth) / 2; return [Math.min(p.start[i], p.end[i]) - h, Math.max(p.start[i], p.end[i]) + h]; });
  for (const role of ['Top rail', 'Midrail', 'Knee rail', 'Toe plate']) {
    const ps = b.parts.filter((p) => p.plant === id.g && p.role === role).map(box); let worst = 0, meet = 0;
    for (let i = 0; i < ps.length; i++) for (let j = 0; j < i; j++) { const o = [0, 1].map((k) => Math.min(ps[i][k][1], ps[j][k][1]) - Math.max(ps[i][k][0], ps[j][k][0])); worst = Math.max(worst, Math.min(...o)); if (Math.min(...o) > -0.01) meet++; }
    ok(worst < 0.01 && meet === 2, `${role}: the two corners meet with no overlap (${worst.toFixed(2)}, ${meet})`);
  }
});
await part('stair with a landing', () => {
  const { m } = stair({ rise: 4000, landings: 1, endCuts: 'floor' }), b = build(m.state), p = b.parts.filter((x) => x.stair);
  const beams = p.filter((x) => /\.\w*beam[LR]$/.test(x.id)), top = beams[0].start[2] + beams[0].profile.depth / 2;
  const feet = p.filter((x) => x.type === 'stringer' && x.profile.name === beams[0].profile.name && x.start[2] > 1000 && x.end[2] - x.start[2] > 500);
  const low = (x) => Math.min(...[-1, 1].map((s) => { const v = s * x.profile.depth / 2, f = x.frame, e = x.endCuts.start, a = (e.x0 || 0) + (e.kv || 0) * v; return f.o[2] + f.x[2] * a + f.v[2] * v; }));
  ok(feet.length === 2 && feet.every((x) => Math.abs(low(x) - top) < 0.5), `the second flight stands on the landing's beams at ${top.toFixed(1)}: ${feet.map((x) => low(x).toFixed(1))}`);
});

// ---- 225: the welds of what the shop welds ----
await part('welds', () => {
  const { m, id } = deck(), b = build(m.state), rows = WL.weldRows(m.state, b, markParts(b, m.state));
  const of = (i, w) => b.welds.filter((x) => x.plant === i && x.where === w);
  const rungs = b.parts.filter((p) => p.plant === id.l && p.role === 'Ladder rung').length;
  ok(rungs > 5 && of(id.l, 'rung to stile').length === 2 * rungs, 'each rung to both stiles: ' + rungs + ' rungs');
  near(of(id.l, 'rung to stile')[0].length, 80, 0.01, 'all round a 20 x 20 rung: 4 x 20');
  const posts = b.parts.filter((p) => p.plant === id.g && p.role === 'Rail post').length;
  ok(of(id.g, 'post to top rail').length === posts && of(id.g, 'top rail to top rail').length === 2, 'each post to its top rail, and the rails at two corners');
  ok(rows.length === b.welds.length && rows.every((r) => r.mark && r.size > 0 && r.size <= 6 && r.length > 0), 'every one is in the list with a mark, a size of 6 at most and a length');
  // the cage: every hoop is joined to both stiles
  const hoops = new Set(b.parts.filter((p) => p.plant === id.l && p.role === 'Cage hoop').map((p) => /hoop(\d+)/.exec(p.id)[1])).size;
  ok(hoops > 1 && of(id.l, 'cage hoop to stile').length === 2 * hoops, 'two bars join each of the ' + hoops + ' hoops to the stiles');
  const st = build(stair({ rise: 4000, landings: 1, rails: 'both' }).m.state), left = WL.unlisted(st);
  const where = new Set(st.welds.map((w) => w.where));
  ok(['post to rail', 'baluster to rail', 'cross angle to landing beam', 'landing post to beam'].every((w) => where.has(w)), 'a stair: ' + [...where].join(', '));
  ok(left === st.parts.filter((x) => x.attachTo && !st.welds.some((w) => w.between.includes(x.id))).length, 'and what no weld names is counted: ' + left);
});

// ---- 227, 233: a stair that does not fit, and one limit only ----
await part('stair too short', () => {
  const { m, id } = stair({ rise: 4000, run: 900, landings: 1 }), b = build(m.state), said = b.problems.filter((p) => p.ref === id);
  ok(!b.parts.length && !b.welds.length && !b.bolts.length && said.some((p) => p.hard && /too short/.test(p.text)), 'a run of 900 with a 900 landing in it makes nothing and says why: ' + said.map((p) => p.text).join('|'));
  ok(X.selectionCenter(m.state, [{ kind: 'stair', id }]), 'and can still be picked up');
  const one = build(stair({ rise: 3000, run: 3000, rule: 'ibc' }).m.state).problems.map((p) => p.text).join('|');
  ok(!/null|undefined|to  mm|\( to/.test(one) && /going of [\d.]+ mm is under this rule set's 279.4 mm/.test(one), 'one limit is said as one: ' + one);
});

// ---- 228: phases ----
await part('phases', () => {
  const { m, id, mine } = deck(), ph = (i) => m.state.plant.find((x) => x.id === i).phase || 1;
  m.change('ph', (tx) => { tx.addPhase('Two'); tx.setPhaseOf(mine().slice(1), 2); });
  ok(ph(id.p) === 1, 'a platform with a member left in phase 1 stays there');
  m.change('ph', (tx) => tx.setPhaseOf(mine(), 2));
  ok(ph(id.p) === 2 && ph(id.g) === 2 && ph(id.l) === 2 && build(m.state).parts.every((p) => p.phase === 2), 'with all of them in phase 2 its deck, rails and ladder are too');
});

// ---- 229: the clipboard takes the sections a stair names ----
await part('clipboard', () => {
  const m = model(), dst = model(), names = ['postSection', 'crossSection', 'railSection', 'postSection2', 'balusterBar'], made = Object.fromEntries(names.map((k, i) => [k, 'SHOP' + i])); let id;
  m.change('s', (tx) => { names.forEach((k, i) => tx.addProfile({ name: 'SHOP' + i, kind: 'RHS', d: 40 + i, b: 40, t: 4, h: 40 + i })); id = tx.addStair({ ...STAIR_DEFAULTS, gen: 1, rise: 4000, landings: 1, ...made }); });
  const c = Cb.copyClip(m.state, [{ kind: 'stair', id: m.state.stairs[0].id }], {});
  dst.change('p', (tx) => Cb.pasteInto(tx, Cb.readClip(c.clip), [0, 0, 0]));
  ok(names.every((k, i) => getProfile('SHOP' + i, dst.state.profiles)), 'all five come along: ' + dst.state.profiles.map((p) => p.name).join());
});

// ---- 230: a repeated id ----
await part('ids', () => {
  const m = model(); let a, b, c;
  m.change('m', (tx) => { a = tx.addMember(beam()); b = tx.addMember(beam(1000)); c = tx.addMember(beam(2000)); });
  const j = JSON.parse(m.toJSON()); j.members[1].id = a;
  // the number a new id starts from is already the third member's
  for (const n of [100000, 100001, 100002, 100003]) j.members.push({ ...j.members[2], id: 'm' + n });
  const r = Md.readModel ? Md.readModel(JSON.parse(JSON.stringify(j))) : null, back = model(); back.load(JSON.stringify(j));
  const ids = back.state.members.map((x) => x.id);
  ok(new Set(ids).size === 7 && [100000, 100001, 100002, 100003].every((n) => ids.includes('m' + n)), 'the one that repeats gets a number nobody has: ' + ids);
  ok([100000, 100001, 100002, 100003].every((n) => back.member('m' + n)?.start[1] === 2000) && back.state.members.filter((x) => x.start[1] === 1000).length === 1, 'and no one else loses the number the connections know them by');
  const said = (r?.warnings || back.warnings || []).join('|');
  ok(/1 thing in this file had the same number/.test(said) || !r, 'and it is said: ' + said);
});

// ---- 231: a ladder at a corner ----
await part('ladder', () => {
  // clear width 450 and stiles 10 thick: its middle needs 225 + 10 = 235 to each corner of a 6000 edge
  const p = PS.clean(PS.defaults('platform')), lookup = () => ({ kind: 'platform', rec: p }), profileOf = (n) => getProfile(n, []);
  const at = (v) => PS.build({ ...PS.defaults('ladder'), clearWidth: 450, stileSection: 'PL10x65', host: { plant: 'w1', edge: 0, at: v } }, { profileOf, lookup }).problems.filter((q) => q.code === 'corner');
  ok(at(100).length === 1 && at(234).length === 1 && at(236).length === 0 && at(5764).length === 0 && at(5766).length === 1, 'needs 235 to a corner');
  near(at(100)[0].fills.need, 235, 0.01, 'and says so');
});

// ---- 232: more than a file is opened with ----
await part('limit', () => {
  const m = model(), one = { id: 'm1', ...beam() };
  ok(Md.overFile({ members: Array(20000).fill(one), connections: [] }) === 0 && Md.overFile({ members: Array(20003).fill(one), connections: Array(20001).fill({}) }) === 4, '20 003 members and 20 001 connections: 3 + 1 would be left out');
  const s = { ...m.state, plant: [], stairs: Array(2001).fill(null) }, over = Md.overFile(s);
  ok(over === 1, 'stairs too');
  ok(!build(m.state).problems.length, 'a small model has nothing said');
});

// ---- 233: a height that changed nothing ----
await part('origin', () => {
  const at = (z) => JSON.stringify(PS.build({ ...PS.defaults('platform'), origin: [0, 0, z] }).members.map((x) => [x.start, x.end]));
  ok(at(0) === at(500) && !/0, 1, 2\]\.flatMap/.test(fs.readFileSync(path.join(APP, 'plant-ui.js'), 'utf8')), 'the start z of a platform makes nothing, so it is not asked');
});

// ---- found on review: welds only where the steel meets, whole sizes, a side beside a gap, a move past the record's limits ----
const boxOf = (p) => { const f = p.frame, w = (p.profile.width ?? p.profile.b) / 2, d = p.profile.depth / 2, q = []; for (const a of [0, p.length]) for (const u of [-w, w]) for (const v of [-d, d]) q.push([0, 1, 2].map((i) => f.o[i] + f.x[i] * a + f.u[i] * u + f.v[i] * v)); return [0, 1, 2].map((i) => [Math.min(...q.map((c) => c[i])), Math.max(...q.map((c) => c[i]))]); };
const apart = (a, b) => Math.max(...[0, 1, 2].map((i) => Math.max(a[i][0] - b[i][1], b[i][0] - a[i][1])));
await part('welds at corners', () => {
  for (const [name, o] of [['all round', { edges: [0, 1, 2, 3], gaps: [] }], ['a gap at a corner', { edges: [0, 1, 2, 3], gaps: [{ edge: 0, at: 0, width: 900 }] }], ['a gap at the far corner', { edges: [0, 1, 2, 3], gaps: [{ edge: 0, at: 5100, width: 900 }] }]]) {
    const { m, id } = deck();
    m.change('g', (tx) => { tx.updatePlant(id.g, PS.clean({ ...PS.defaults('guard'), host: { plant: id.p, edges: o.edges }, gaps: o.gaps }), []); tx.removePlant(id.l); });
    const b = build(m.state), bad = b.welds.filter((w) => w.between[0] === w.between[1] || apart(...w.between.map((i) => boxOf(b.byId.get(i)))) > 0.6);
    // the lower rails start (40 + 42.4) / 2 + 21.2 = 62.4 from the corner, 42.4 clear of its post
    ok(b.welds.length > 40 && !bad.length, `${name}: every weld is between parts that touch: ${bad.map((w) => w.where + ' ' + w.between)}`);
    const held = new Set(b.welds.filter((w) => w.where === 'post to top rail').map((w) => w.between[1])), posts = b.parts.filter((p) => p.role === 'Rail post');
    ok(posts.every((p) => held.has(p.id) && apart(boxOf(p), boxOf(b.byId.get(p.attachTo))) < 0.6), name + ': every post is welded to a top rail, and goes to the shop with one it touches');
    ok(b.welds.every((w) => Number.isInteger(w.size) && w.size > 0), name + ': whole sizes: ' + [...new Set(b.welds.map((w) => w.size))]);
  }
  const { m } = deck({}, 0), b = build(m.state), two = b.welds.filter((w) => w.where === 'rail to rail');
  ok(two.length === 4 && b.welds.filter((w) => w.where === 'toe plate to toe plate').length === 2, 'two corners: two lower rails and a toe plate each, welded to one another: ' + two.length);
  ok(b.welds.filter((w) => w.where === 'post to top rail').every((w) => w.allRound && w.length === 160 && w.size === 3), 'a 40 x 40 x 4 post on a 3.2 rail: 3 mm all round, 4 x 40');
});
await part('stair weld sizes and the landing beams', () => {
  const { m } = stair({ rise: 4500, landings: 1, rails: 'both', treadType: 'grating' }), b = build(m.state);
  ok(b.welds.length > 100 && b.welds.every((w) => Number.isInteger(w.size)), 'whole sizes: ' + [...new Set(b.welds.map((w) => w.size))]);
  const beams = b.parts.filter((x) => /beam[LR]$/.test(x.id)), top = beams[0].start[2] + beams[0].profile.depth / 2, end = beams[0].end[0];
  // the second flight's axis has to be at half its depth over the cut to leave its foot: its lower edge meets the beam's top at the axis point plus (d / 2) / sin A
  const f2 = b.parts.find((x) => x.id.endsWith('.f2stringerL')), dz = f2.end[2] - f2.start[2], L = dist(f2.start, f2.end), sin = dz / L, tan = dz / (f2.end[0] - f2.start[0]);
  const foot = f2.start[0] + (top - f2.start[2]) / tan + f2.profile.depth / 2 / sin;
  ok(end > foot - 0.5, `the landing's beams (${end.toFixed(1)}) go on under the whole foot of the second flight (${foot.toFixed(1)})`);
  const low = b.parts.filter((x) => x.id.includes('.rl1') && /Rail post|Baluster/.test(x.role));
  ok(low.length > 4 && low.every((x) => x.start[2] > top - 0.5) && low.some((x) => Math.abs(x.start[2] - top) < 0.5), 'the landing\'s rail stands on the beam at ' + top.toFixed(1));
});
await part('a platform moved past its limits, and undo', () => {
  const q = deck(), { m, id } = q, was = JSON.stringify(m.state);
  // top of steel 3000 - 2900 = 100, and a platform's has to be 300 at least
  const p = X.plantMoves(m.state, q.mine(), X.moveXf(0, 0, -2900));
  ok(p.loose.length === q.mine().length && !p.whole.length, 'is asked about before its members leave it');
  ok(X.plantMoves(m.state, q.mine(), X.moveXf(0, 0, -2000)).whole.length === 1, 'and one still over 300 goes whole');
  m.change('mi', (tx) => X.transformRefs(tx, tx.s, q.mine(), X.mirrorXf([100, 0], [700, 430])));
  ok(JSON.stringify(m.state) !== was && drift(m, id.p) === 0, 'mirrored about a slanted line');
  m.undo(); ok(JSON.stringify(m.state) === was, 'one undo brings the platform, its members\' names, the rails and the ladder back');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
