#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-more.mjs — a copied framing panel is its own, side bars longer than the stock, starters of another size and too few of
 * them, numbers in a live session. Invented examples only.
 *   node bin/test-detailcraft-audit2-more.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), E = await load('rc/elements.js'), R = await load('rebar.js'), Cl = await load('clipboard.js'), Lv = await load('live.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);

// a copy of a panel's pieces does not belong to the panel
{
  const m = new Md.Model(Md.starterState('P')); let id;
  m.change('a', (tx) => { id = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 0], end: [3000, 0, 0], panel: 'p1w' }); });
  const clip = Cl.copyClip(m.state, [{ kind: 'member', id }]);
  m.change('p', (tx) => Cl.pasteInto(tx, clip.clip || clip, [0, 5000, 0]));
  ok(m.state.members.length === 2 && m.state.members[0].panel === 'p1w' && !m.state.members[1].panel, 'the copy has no panel, the first keeps its own');
}

const made = (raw, s, extra = {}) => { const c = E.cleanElement(raw, R.BARS); if (!c.ok) throw new Error(JSON.stringify(c)); const ctx = { bars: R.BARS, settings: s, elements: [], footings: [], ...extra }, res = E.elementBars(c.element, ctx); return { res, checks: E.checkElement(c.element, res, ctx) }; };

// side bars of an 18 m beam from 12 m stock
{
  const { res } = made({ id: 'rc1', kind: 'beam', a: [0, 0, 0], b: [18000, 0, 0], w: 300, h: 900, cover: 40, skin: { bar: '#4', n: 2 } }, E.cleanSettings({ stock: 12000 }));
  const sk = res.groups.filter((g) => g.role === 'skin');
  ok(sk.length && sk.every((g) => g.length <= 12000) && sk.reduce((n, g) => n + g.count, 0) === 8, 'two pieces each, none longer than the stock: ' + sk.map((g) => g.count + 'x' + Math.round(g.length)).join(' '));
  ok(res.laps.some((l) => l.role === 'skin'), 'and their lap is listed');
}

// a column of #8 on #5 starters, f'c 21, tension: the #8 develops in 420 / (1.7 · 4.583) · 25.4 = 1369 mm. 8 · 510 = 4080 mm² of steel over 4 · 200 = 800
{
  const s = E.cleanSettings({ code: 'aci', fc: 21, fy: 420, colLap: 'tension', stock: 12000 });
  const f = { id: 'f1', x: 0, y: 0, top: 0, L: 2000, B: 2000, H: 500, rotation: 0, starters: { on: true, bar: '#5', nx: 2, ny: 2, sx: 250, sy: 250, projection: 950, hook: true } };
  const { checks } = made({ id: 'rc1', kind: 'column', x: 0, y: 0, z0: 0, z1: 4000, w: 500, d: 500, cover: 40, long: { bar: '#8', nw: 3, nd: 3 } }, s, { footings: [f] });
  const lap = checks.find((x) => x.id === 'lap-base'), n = checks.find((x) => x.id === 'lap-base-n');
  near(lap.req.value ?? lap.req, 1369, 3, 'the larger bar decides'); ok(lap.status !== 'ok', 'and 950 is too short');
  ok(n && n.status !== 'ok', 'too little steel from below is told');
}

// numbers in a live session: past the highest of anything, pictures and plant steel too
{
  const m = new Md.Model(Md.starterState('L')), live = Lv.createLive(() => m), block = 2 * 1000000;
  m.change('a', (tx) => tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 0], end: [3000, 0, 0] }));
  m.state.pictures = [{ id: 'g999' }];
  live.bind({ c: 0, on() {}, undoStack: [], redoStack: [] }); live.unbind();
  ok(m.state.seq === 1000, 'the next number is past the picture\'s: ' + m.state.seq + ' ' + block);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
