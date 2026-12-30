#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/* test-detailcraft-ribbon-edit.mjs: a ribbon a person changes on the screen (app-workspace-tools.js): what is under a group's arrow stays there, and a button of two tools is one tool. No browser. */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { shapeRibbon, specFromData, editTools, heldTool } = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public_html/assets/js/app-workspace-tools.js')).href);
let pass = 0, fail = 0; const eq = (a, b, m) => { const s = JSON.stringify(a), t = JSON.stringify(b); if (s === t) pass++; else { fail++; console.log('FAIL ' + m + ': ' + s + ' vs ' + t); } };

const app = (face = 's1') => [{ tab: 'home', label: 'Home', groups: [
  { id: 'g', label: 'Model', large: [face, 'b'], stacks: [['c', 'd']], more: ['m1', 'm2', 'm3'], splits: { s1: ['s1', 's2'], s2: ['s1', 's2'] } }, { id: 'h', label: 'Edit', large: [], stacks: [['x', 'y']] }, { id: 'u', label: 'Under', large: [], stacks: [], more: ['z'] }] }];
const spec = specFromData('ribbon', app()), at = (tool, group = 'g') => ({ tab: 'home', group, tool });
const see = (s, face) => { const g = shapeRibbon(app(face), s)[0].groups[0]; return [g.large, g.stacks.flat(), g.more || []]; }, now = [['s1', 'b'], ['c', 'd'], ['m1', 'm2', 'm3']];
eq(see(spec), now, 'a layout made from what is seen shows the same'); eq(spec.tabs[0].groups.map((g) => g.visible ?? null), [4, null, 1], 'only groups with an arrow count what they show');
const go = (s, a, c) => editTools(s, { ...a, tool: heldTool(s, app(), a) }, c), run = (a, c, s = spec) => { const r = go(s, a, c); return [r.changed, ...see(r.spec)]; };
eq(run(at('c'), { op: 'remove' }), [true, ['s1', 'b'], ['d'], ['m1', 'm2', 'm3']], 'removed: nothing comes out from under the arrow'); eq(run(at('m2'), { op: 'remove' }), [true, ['s1', 'b'], ['c', 'd'], ['m1', 'm3']], 'removed under the arrow');
eq(run(at('c'), { op: 'add', tool: 'n' }), [true, ['s1', 'b'], ['c', 'n', 'd'], ['m1', 'm2', 'm3']], 'added: it is seen'); eq(run(at('d'), { op: 'add', tool: 'n' })[2], ['c', 'd', 'n'], 'after the last one too'); eq(run(at('d'), { op: 'add', tool: 'm2' }), [true, ['s1', 'b'], ['c', 'd', 'm2'], ['m1', 'm3']], 'one that was under the arrow comes out'); eq(run(at('d'), { op: 'add', tool: 'b' })[0], false, 'one that is seen is not added twice');
eq(run(at('x', 'h'), { op: 'to', group: 'g' }), [true, ['s1', 'b'], ['c', 'd', 'x'], ['m1', 'm2', 'm3']], 'from another group: it is seen'); eq(run(at('b'), { op: 'move', by: 1 }), [true, ['s1', 'b'], ['c', 'd'], ['m1', 'm2', 'm3']].map((x, i) => (i === 0 ? true : x)), 'moved along the group: as large as it was');
{ let s = spec; for (const t of ['s1', 'b', 'c', 'd']) s = go(s, at(t), { op: 'remove' }).spec; eq(s.tabs[0].groups[0].visible, 1, 'with all that was seen gone, one shows'); for (const t of ['m1', 'm2', 'm3']) s = go(s, at(t), { op: 'remove' }).spec; eq([s.tabs[0].groups[0].visible ?? null, s.tabs[0].groups[0].tools], [null, []], 'an empty group counts nothing'); }
// a button of two tools
eq(see(spec, 's2')[0], ['s2', 'b'], 'the tool used last is its face, as large and in the same place'); eq(shapeRibbon(app('s2'), spec)[0].groups[0].splits, { s2: ['s1', 's2'] }, 'with the arrow that has both'); eq(heldTool(spec, app('s2'), at('s2')), 's1', 'the layout knows it by the other name'); eq(run(at('s2'), { op: 'remove' })[1], ['b'], 'so it can be removed');
{ const both = go(spec, at('b'), { op: 'add', tool: 's2' }).spec; eq(see(both, 's2')[0].concat(see(both, 's2')[1]).filter((x) => x === 's2').length, 1, 'both on the ribbon: neither is drawn twice'); }
console.log(`ribbon edit: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
