#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/* test-detailcraft-show-first.mjs: bringing pieces to the middle of the view (show-refs.js), which material a button of two shows (material-first.js), and the words of both. No browser. */
import path from 'node:path'; import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const { spanOf, focusRefs, cornersOf } = await load('show-refs.js'), { faceOf, settled } = await load('material-first.js'), Md = await load('model.js'), { build } = await load('build.js'), { cleanRc } = await load('rc/elements.js').then((m) => m, () => ({}));
let pass = 0, fail = 0; const eq = (a, b, m) => { const s = JSON.stringify(a), t = JSON.stringify(b); if (s === t) pass++; else { fail++; console.log('FAIL ' + m + ': ' + s + ' vs ' + t); } }, ok = (c, m) => eq(!!c, true, m);

const m = new Md.Model(Md.starterState('Example')), id = {}; m.change('make', (tx) => { id.b = tx.addMember({ type: 'beam', profile: 'W12X26', start: [1000, 2000, 3000], end: [7000, 2000, 3000] }); id.f = tx.addFooting({ x: 0, y: 0, top: -100, L: 2000, B: 1000, H: 400 }); });
const s = m.state, R = (k, i) => ({ kind: k, id: i });
eq(spanOf(s, [R('member', id.b)]), { lo: [1000, 2000, 3000], hi: [7000, 2000, 3000] }, 'a beam from end to end'); eq(spanOf(s, [R('footing', id.f)]), { lo: [-1000, -1000, -500], hi: [1000, 1000, -100] }, 'a footing with its size'); eq(spanOf(s, [R('member', id.b), R('footing', id.f)]).lo, [-1000, -1000, -500], 'both');
eq(spanOf(s, [R('weld', 'w1')], { extra: () => [1, 2, 3] }), { lo: [1, 2, 3], hi: [1, 2, 3] }, 'a weld put in by hand'); eq([spanOf(s, []), spanOf(s, [R('picture', 'x'), R('member', 'gone')])], [null, null], 'nothing that has a place');
{ let got = null; const view = { focusPoint: (p, d) => { got = [p, Math.round(d)]; } }; eq([focusRefs(view, s, [R('member', id.b)]), got], [true, [[4000, 2000, 3000], 8400]], 'the middle of it, with room'); eq(focusRefs(view, s, []), false, 'nothing to show'); eq(focusRefs(null, s, [R('member', id.b)]), false, 'no view'); }
{ const b = build(s), parts = [{ stair: 's', start: [0, 0, 0], end: [3000, 0, 2000] }, { stair: 't', start: [9e5, 0, 0], end: [9e5, 0, 0] }]; eq(spanOf(s, [R('stair', 's')], { built: { ...b, parts } }), { lo: [0, 0, 0], hi: [3000, 0, 2000] }, 'a stair by its parts'); }
eq(cornersOf(null), [], 'nothing known has no corners');

const P = ['place.column', 'place.rccolumn'];
eq([faceOf(P), faceOf(P, { 'place.column': 'place.rccolumn' }), faceOf(P, { 'place.column': 'other' })], [P[0], P[1], P[0]], 'both: the last one used, steel at the start');
eq([faceOf(P, { 'place.column': 'place.rccolumn' }, 'steel'), faceOf(P, {}, 'concrete')], P, 'a material chosen: always that one'); eq([settled(P, 'both'), settled(P, 'steel'), settled(['a', 'b', 'c'], 'steel'), settled(['a'], 'steel')], [false, true, false, false], 'what the setting decides'); eq(faceOf(['a', 'b'], { a: 'b' }, 'concrete'), 'b', 'a button without a concrete tool is as before');

const words = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, JSON.parse(text('lang/' + l + '.json'))])), page = text('settings.inc') + text('ui.inc');
for (const k of ['set.prefer.legend', 'set.prefer.both', 'set.prefer.steel', 'set.prefer.concrete', 'set.prefer.hint', 'page.edit.show-selection']) ok(page.includes("'" + k + "'"), k + ' is on the page');
for (const k of ['ws.br.views', 'ws.br.plans', 'ws.br.elevs', 'input.cmd.view.selection', 'app.bar.show-selection', 'app.show.none', 'rc.f.size', 'set.prefer.legend', 'set.prefer.hint', 'page.edit.show-selection']) for (const [l, w] of Object.entries(words)) ok(w[k], k + ' in ' + l);
console.log(`show first: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
