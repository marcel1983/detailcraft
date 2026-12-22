#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-stairs.mjs — what is welded to an end cut by hand, the steel stair's treads and posts, a platform's joists and what is
 * changed on it by hand, the guard, the cage and the mitre's welds. DOM-free, invented models only.
 *   node bin/test-detailcraft-audit2-stairs.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { getProfile } = await load('profiles.js'), Md = await load('model.js'), G = await load('geom.js'), { build } = await load('build.js');
const St = await load('steelstair/steelstair.js'), Pl = await load('plantsteel/plantsteel.js'), Au = await load('autopilot.js'), Cl = await load('clash.js');
const { ncRefusal } = await load('nc1.js'), { shopDrawing } = await load('shop.js'), { constructability } = await load('constructability.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Runs one topic: a throw fails it and leaves the others to run. */
const topic = (name, fn) => { try { fn(); } catch (e) { ok(false, name + ': ' + (e.stack || e).toString().split('\n').slice(0, 2).join(' ')); } };
const profileOf = (n) => getProfile(n, []), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const empty = (o = {}) => ({ ...Md.starterState(), members: [], connections: [], footings: [], stairs: [], plant: [], ...o });
const stair = (o = {}) => { const r = St.clean({ ...St.defaults(), x: 0, y: 0, z: 0, dir: 0, ...o }); r.id = 's1'; const s = empty({ stairs: [r] }); return { s, r, b: build(s) }; };
const plant = (kind, o = {}, code) => Pl.clean({ ...Pl.defaults(kind, { code }), ...o });
const plants = (list) => { const s = empty({ plant: list.map((rec, i) => ({ id: 'w' + (i + 1), kind: rec.kind, rec, phase: 1 })) }); return { s, b: build(s) }; };
/** Pairs of parts of the two roles that run into each other by more than 2 mm. */
const into = (s, b, one, two) => { const q = Cl.solids(s, b, null), role = (x) => b.byId.get(x.id)?.role || ''; let n = 0; for (const x of q) for (const y of q) if (x !== y && one.test(role(x)) && two.test(role(y)) && Cl.overlapOf(x, y, 2)) n++; return n; };
const roles = (b, re) => b.parts.filter((p) => re.test(p.role || ''));

topic('end cut by hand', () => {
  for (const [type, params] of [['baseplate', {}], ['clipangle', { webWeld: 1 }]]) for (const web of [0, 15]) {
    const m = new Md.Model(empty());
    m.change('x', (tx) => {
      const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [6000, 0, 0], end: [6000, 0, 6000], position: 'middle' }), b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000], position: 'top' });
      const base = type === 'baseplate';
      if (web) tx.addCut(base ? c : b, { kind: 'skew', end: base ? 'start' : 'end', web, flange: 0, back: 0 });
      tx.addConnection(base ? { type, column: c, params } : { type, beam: b, end: 'end', column: c, params });
    });
    const text = build(m.state).problems.map((p) => p.text).join(' | ');
    ok(web ? /welded to the end/.test(text) : !/cut at an angle/.test(text), `${type} on an end cut at ${web}°: ${text || 'nothing said'}`);
  }
});

/** A platform in a model, connected as the dialog does. */
const placed = (o) => {
  const m = new Md.Model(empty()), rec = plant('platform', o), g = Pl.build(rec, { profileOf }); let id, left;
  m.change('p', (tx) => {
    id = tx.addPlant({ rec, phase: 1 }, g.members).id;
    const items = Au.propose(m.state, {}).items.filter((i) => i.conn.type !== 'splice'), more = Au.frameTabs(m.state, new Set(m.state.members.map((x) => x.id)), items, {});
    Au.apply(tx, { items: [...items, ...more.items] }); left = more.left;
  });
  return { m, id, g, left };
};
topic('platform', () => {
  for (const o of [{ spansX: [3000, 3000] }, { spansX: [3000, 3000], spansY: [3000, 3000] }]) {
    const { m, left } = placed({ columns: 'corners', ...o }), b = build(m.state), con = new Set(m.state.connections.map((c) => c.beam + ':' + c.end));
    const loose = m.state.members.filter((x) => x.type === 'beam').flatMap((x) => ['start', 'end'].filter((e) => !con.has(x.id + ':' + e)).map((e) => x.gen + e));
    ok(!loose.length && left === 0, 'columns at the corners: every beam end has a connection, not ' + loose.join(' '));
    ok(!b.problems.length, 'and fits: ' + b.problems.map((p) => p.text));
  }
});

topic('changed by hand', () => {
  const { m, id, g } = placed({}), one = m.state.members.find((x) => /PM-1-1$/.test(x.gen));
  ok(m.plantDrift(id, g.members) === 0, 'as placed: nothing to lose');
  m.change('x', (tx) => tx.updateMember(one.id, { profile: 'W18x35' }));
  ok(m.plantDrift(id, g.members) === 1, 'one beam changed by hand is counted');
  const rk = new Md.Model(empty()), rec = plant('rack'), rg = Pl.build(rec, { profileOf }).members; let rid;
  rk.change('r', (tx) => { rid = tx.addPlant({ rec, phase: 1 }, rg).id; });
  ok(rk.plantDrift(rid, rg) === 0, 'a rack as placed: nothing to lose');
});

topic('stair posts, balusters and rails', () => {
  for (const rise of [2000, 3500, 4500]) {
    const { s, b } = stair({ rise }), posts = roles(b, /^Rail post/);
    ok(!into(s, b, /Baluster|Rail post/, /^Stringer/), `rise ${rise}: posts and balusters stand on the stringers, not in them`);
    ok(posts.filter((p) => /\.r\d/.test(p.id)).every((p) => p.endCuts), `rise ${rise}: a flight's posts are cut to the slope`);
  }
});

topic('treads', () => {
  const { s, b } = stair({ rise: 3000 }), tread = b.byId.get('s1.f1tread1');
  ok(b.bolts.length > 0 && b.bolts.length === b.byId.get('s1.f1stringerL').holes.length * 2, 'bolted treads: a bolt in each hole of the stringers, ' + b.bolts.length);
  ok(b.welds.every((w) => w.length > 0), 'and no weld of length 0');
  ok(tread.bends?.list.length === 1, 'a folded tread is one bent sheet');
  ok(!constructability(s, b, {}).length, 'nothing for the wrench or the welder to trip on');
  const g = stair({ rise: 3000, treadType: 'grating' }).b.byId.get('s1.f1tread1'), d = plants([plant('platform')]).b.parts.find((p) => /^Grating/.test(p.role || ''));
  for (const p of [g, d]) ok(/^Grating/.test(p.profileName) && ncRefusal(p) && shopDrawing(p, { mark: 'x' }).refused, 'grating is called grating, with no NC file or shop drawing: ' + p.profileName);
});

topic('grating deck, guard and cage', () => {
  const rec = plant('platform'), { s, b } = plants([rec, plant('guard', { host: { plant: 'w1', edges: [0, 1, 2, 3] } }), plant('ladder', { cage: 'on', host: { plant: 'w1', edge: 0, at: 1500 } })]);
  ok(!into(s, b, /Midrail|Knee rail|Toe plate/, /Rail post/), 'what is under the top rail passes beside the posts');
  const top = (re) => Math.max(...roles(b, re).flatMap((p) => { const e = Math.abs(p.frame.u[2]) * p.profile.width / 2 + Math.abs(p.frame.v[2]) * p.profile.depth / 2; return [p.start[2] + e, p.end[2] + e]; }));
  near(top(/hoop/), top(/Cage bar/), 1, 'the last hoop is at the bars\' tips');
  ok(roles(b, /hoop/).every((p) => Math.abs(p.frame.u[2]) > 0.999), 'and the hoops stand on edge');
});

topic('mitre', () => {
  const m = new Md.Model(empty());
  m.change('x', (tx) => { const a = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [4000, 0, 3000], position: 'middle' }), b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [4000, 0, 3000], end: [4000, 0, 0], position: 'middle' }); tx.addConnection({ type: 'mitre', a, aEnd: 'end', b, bEnd: 'start', params: { stiffs: 1 } }); });
  const b = build(m.state), round = b.welds.filter((w) => /around/i.test(w.where)), pr = getProfile('W16x26'), stiff = b.parts.filter((p) => p.conn && p.outline);
  // the widths of the flanges stay, what runs along the depth is longer by 1/cos 45°
  const along = pr.perimeter - (round[0].length - pr.perimeter) / (Math.SQRT2 - 1);
  ok(round.length === 2 && along > 3 * pr.bf && along < 4 * pr.bf + 1, `only the depth is longer on the cut: ${round[0].length} on a perimeter of ${pr.perimeter}`);
  ok(stiff.length === 4 && stiff.every((p) => p.outline.pts.length === 6), 'four stiffeners, each with two corners cut');
  // the cut corners are on the web's side: the outline's middle leans away from it
  ok(stiff.every((p) => { const own = b.byId.get(p.attachTo), at = (y) => Math.abs(G.toLocal(own.frame, G.toWorld(p.frame, 0, y, 0, 0), 0).u), ends = p.outline.pts.filter(([x]) => x < 1e-6).map(([, y]) => at(y)); return Math.min(...ends) > pr.tw / 2 + 5 && Math.abs(Math.max(...ends) - pr.bf / 2) < 1; }), 'at the web, where the section\'s fillets are');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
