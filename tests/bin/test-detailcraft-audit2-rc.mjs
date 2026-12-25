#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-rc.mjs — stirrup hooks of 90°, lapped bars that do not run into each other, top-cast bars in walls, EN hooks,
 * starter hooks in a narrow footing, spacing on the drawing, corbel friction steel, the column's way on a footing. The numbers expected
 * are worked out by hand in the comments. Invented examples only.
 *   node bin/test-detailcraft-audit2-rc.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Pr = await load('profiles.js'), Md = await load('model.js'), G = await load('geom.js'), { build } = await load('build.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const B = await load('rc/bars.js'), A = await load('rc/anchorage.js'), E = await load('rc/elements.js'), L = await load('rc/loose.js'), R = await load('rebar.js'), C = await load('corbel.js'), F = await load('foundation.js');
const bar = (n) => R.BARS.get(n);

// a #4 stirrup, 300 x 600 beam, cover 40, hooks of 90°: rc = 2.5 · 12.7 = 31.75; tail 76.2 straight.
// centre lines 207.3 x 507.3: 2 · 714.6 = 1429.2; five bends of 90° each save 2·31.75 − π/2·31.75 = 13.63 of the vertex path;
// vertex path 1429.2 + 2 · (76.2 + 31.75) = 1645.1; cut 1645.1 − 5 · 13.63 = 1577
{
  const b = bar('#4'), rc = B.bend(b, 'tie').rc, pts = (h) => B.closedTie([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 207.3, 507.3, 76.2 + rc * Math.tan((h === 90 ? 45 : 67.5) * Math.PI / 180), 12.7, h, rc);
  const p90 = pts(90), d = B.outDims('T90', p90, b, rc);
  near(d.C, 76.2, 0.1, 'the 90° tail'); near(d.A, 220, 0.1, 'its width'); near(d.B, 520, 0.1, 'its height');
  near(B.cutLength('T90', p90, b, rc), 1577, 1.5, 'its cut length');
  ok(L.classify(p90) === 'T90' && L.classify(pts(135)) === 'T', 'read back as what they are');
  near(B.outDims('T', pts(135), b, rc).C, 76.2, 0.1, 'the 135° one as before');
}

const S = E.cleanSettings({ stock: 12000 });
const ctx = (s = S) => ({ bars: R.BARS, settings: s, elements: [], footings: [] });
const made = (raw, s) => { const c = E.cleanElement(raw, R.BARS); if (!c.ok) throw new Error(JSON.stringify(c)); return { el: c.element, res: E.elementBars(c.element, ctx(s)) }; };

// lapped pieces of a beam: every pair of bars at a section is at least a bar apart, centre to centre
{
  const { res } = made({ id: 'rc1', kind: 'beam', a: [0, 0, 0], b: [15000, 0, 0], w: 300, h: 600, cover: 40, bot: { bar: '#7', n: 4 }, top: { bar: '#7', n: 5 } });
  const at = (role) => res.groups.filter((g) => g.role === role).flatMap((g) => g.polys);
  for (const role of ['bot', 'top']) {
    const runs = at(role).map((p) => { const q = p.reduce((m, x, i) => (i && Math.abs(x[0] - p[i - 1][0]) > m.len ? { len: Math.abs(x[0] - p[i - 1][0]), a: p[i - 1], b: x } : m), { len: 0 }); return q; });
    let least = Infinity;
    runs.forEach((p, i) => runs.slice(i + 1).forEach((q) => { if (Math.min(Math.max(p.a[0], p.b[0]), Math.max(q.a[0], q.b[0])) - Math.max(Math.min(p.a[0], p.b[0]), Math.min(q.a[0], q.b[0])) > 10) least = Math.min(least, Math.hypot(p.a[1] - q.a[1], p.a[2] - q.a[2])); }));
    ok(runs.length > 5 && least > 22.2 - 0.1, role + ': lapped bars touch, none inside another: ' + least);
    ok(runs.every((p) => Math.abs(p.a[1]) <= 150 - 40 - 9.5 - 11), role + ': and stay inside the stirrup');
  }
}

// a wall 3 m high: ψt = 1.3 on the horizontal bars. #4, 28 MPa, 420 MPa: ld = 420 · 1.3 / (2.1 · 5.2915) · 12.7 = 624; class B 1.3 · 624 = 811 → 825
{
  const { res } = made({ id: 'rc1', kind: 'wall', a: [0, 0], b: [20000, 0], z0: 0, z1: 3000, t: 250, cover: 40, u: { bar: '#4', s: 300 }, v: { bar: '#4', s: 300 } }, E.cleanSettings({ stock: 12000, fc: 28, fy: 420, code: 'aci' }));
  const u = res.info.layers[0].dirs.u, v = res.info.layers[0].dirs.v;
  near(u.lap.req.value, 811, 2, 'a horizontal lap in a wall'); near(u.lap.use, 825, 0.1, 'rounded up');
  near(v.lap.req.value, 624, 2, 'an upright one as before');
}

// EN 1992-1-1 Table 8.2, a bent bar: H16, C30, fyk 500, cd 48 = 3φ, so α2 = 1 and α1 = 1: the whole lb,rqd = 572 mm. cd 56: α2 = 1 − 0.15 · 8/16 = 0.925, α1 = 0.7: 370 mm
{
  const o = { code: 'ec2', fc: 30, fy: 500, clear: 500 };
  near(A.hookDevelop(bar('H16'), { ...o, cover: 48 }).value, 572, 2, 'hook, cd 48');
  near(A.hookDevelop(bar('H16'), { ...o, cover: 56 }).value, 370, 2, 'hook, cd 56');
  near(A.develop(bar('H16'), { ...o, cover: 48 }).value, 572 * 0.7, 2, 'a straight bar as before');
}

// starter hooks across a 900 mm footing: #8 at ±250 with a 406 mm leg reach 644 of 450
{
  const f = (L_, B_) => ({ id: 'f1', x: 0, y: 0, top: 0, L: L_, B: B_, H: 500, rotation: 0, material: 'C', mat: { barX: '#5', barY: '#5', sX: 200, sY: 200, cover: 75, hooks: false }, starters: { on: true, bar: '#8', nx: 1, ny: 2, sx: 250, sy: 500, projection: 600, hook: true } });
  const told = (x) => R.footingProblems(x).some((p) => /starter hooks/.test(p.text));
  ok(told(f(3000, 900)), 'a hook that leaves the short side is told');
  ok(!told(f(900, 3000)) && !told(f(3000, 3000)), 'one with room is not');
}

// corbel: shear friction steel with fy 600 as with 420: 500000 / (0.75 · 420 · 1.4) = 1134 mm²; steel needed 2/3 · 1134 + 100000 / (0.75 · 600) = 978
{
  const r = C.checkCorbel({ bw: 400, d: 450.5, h: 500, Vu: 500, Nuc: 100, av: 100, fy: 600, mainBar: '#6', mainN: 3 });
  near(r.figures.Avf, 1134, 1, 'Avf'); near(r.figures.Asc, 978, 2, 'Asc');
  ok(r.checks.find((x) => x.id === 'main-steel').status === 'fail' && r.checks.some((x) => x.id === 'friction-fy'), 'three #6 (852 mm²) do not do, and the lower fy is told');
  ok(!C.checkCorbel({ bw: 400, d: 450.5, h: 500, Vu: 500, Nuc: 100, av: 100, fy: 420 }).checks.some((x) => x.id === 'friction-fy'), 'nothing to tell at 420');
}

// the column's way on its footing: a column at rotation 0 has its depth along world x
{
  const way = (rot) => G.frame([0, 0, 0], [0, 0, 3000], rot).v, size = [178, 599], on = (rot, foot) => F.columnOnFooting(size, way(rot), foot).join('x');
  ok(on(0, 0) === '599x178' && on(90, 0) === '178x599' && on(0, 90) === '178x599' && on(90, 90) === '599x178' && on(180, 0) === '599x178', 'depth along the way it points: ' + on(0, 0));
  const [a, b] = F.columnOnFooting(size, way(45), 0);
  ok(a === b && a <= 178 / Math.SQRT2 + 1, 'at 45°, no more than fits inside the column');
}

// the drawing gives the spacing the stirrups really have
{
  const Sh = await load('rc/sheets.js'), { el, res } = made({ id: 'rc1', kind: 'beam', a: [0, 0, 0], b: [8000, 0, 0], w: 300, h: 600, cover: 40, bot: { bar: '#6', n: 3 }, top: { bar: '#6', n: 3 }, stir: { bar: '#3', s: 250, rule: { k: 'fixed', n: 5 }, ends: { s: 100, len: 1200 }, first: 50, hook: 135 } });
  ok(res.info.trueS.mid > 700, 'the rule leaves them far apart: ' + res.info.trueS.mid);
  const words = [];
  const o = { w: (k, v) => { if (k === 'rc.sheet.zone') words.push(v.s); return k; }, bar: bar, barLabel: (n) => n, shapeCode: (x) => x, scheduleDims: (s, d) => d, codeName: '', codesName: '', paper: { w: 420, h: 297, k: 1, key: 'A3' }, textWidth: (s, h) => s.length * h * 0.6, model: 'M', ref: 'R', date: '', first: 1, total: 1, bars: R.BARS };
  try { Sh.elementSheet({ el, res, marks: res.groups.map((g, i) => ({ group: g, mark: 'B' + i })), notes: [], n: 1, total: 1 }, o); } catch (e) { ok(false, 'the sheet: ' + e.stack.slice(0, 300)); }
  ok(words.length === 3 && !words.some((x) => /^250/.test(x)) && Math.abs(Number(String(words[1]).replace(/[^0-9.]/g, '')) - res.info.trueS.mid) < 2, 'the middle zone says so: ' + words.join(' | '));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
