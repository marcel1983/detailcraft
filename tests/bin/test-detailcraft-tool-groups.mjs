#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/*
 * test-detailcraft-tool-groups.mjs: how the tools are grouped (ui.inc, input-detailcraft.js, workspace-detailcraft.js). Every command has the button it presses, both ribbons have every command
 * once, the tools of modeling by hand come first and in their order, what a form makes is in Assistants, and the bars of concrete are in Detailing. No browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(HERE, 'public_html/assets/apps/detailcraft/dev'), read = (f) => fs.readFileSync(path.join(APP, f), 'utf8').replaceAll('\r\n', '\n'), load = (f) => import(pathToFileURL(path.join(APP, f)));
let pass = 0, fail = 0;
const ok = (v, what) => { if (v) pass++; else { fail++; console.error('FAIL ' + what); } }, same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const { COMMANDS, STYLES, GROUPS } = await load('input-detailcraft.js'), byId = new Map(COMMANDS.map((c) => [c.id, c]));
const ids = (it) => (typeof it === 'string' ? [it] : it.split || [it.id]), all = (pn) => [...pn.items, ...(pn.more || [])].flatMap(ids), tabOf = (s, name) => STYLES[s].tabs.find((t) => t.label === 'input.m.' + name), panel = (s, tab, name) => all(tabOf(s, tab).panels.find((p) => p.label === 'input.m.' + name));

// ---- each command and its button ----
const ui = read('ui.inc'), dc = read('detailcraft.js');
const listOf = (from, id) => { const i = ui.indexOf(`    '${id}' => [`, ui.indexOf(from)); return [...ui.slice(i, ui.indexOf('\n    ]],', i)).matchAll(/^\s+\['([\w:-]+)', /gm)].map((m) => m[1]); };
const row = (id) => listOf('$__tools = [', id), menu = (id) => listOf('$__groupMore = [', id);
const rows = ['file', 'place', 'assist', 'connect', 'rebar', 'edit', 'output'].flatMap(row), menus = { place: menu('place'), assist: menu('assist'), connect: menu('connect'), output: menu('output') };
for (const c of COMMANDS) {
  let m = /^\.dc-tool-row > \[data-act="([^"]+)"\]$/.exec(c.sel); if (m) { ok(rows.includes(m[1]), c.id + ' is a button of the toolbar'); continue; }
  m = /^\[data-(\w+)-menu\] \[data-act="([^"]+)"\]$/.exec(c.sel); if (m && m[1] !== 'edit' && !m[2].startsWith('conn:')) ok(menus[m[1]].includes(m[2]), c.id + ' is in the menu of ' + m[1]);
  m = /^\[data-tab="(\w+)"\]$/.exec(c.sel); if (m) ok(ui.includes(`data-tab="${m[1]}"`), c.id + ' opens a tab that is there');
}
for (const a of [...menus.place, ...menus.assist, ...rows]) ok(a.startsWith('tool:') || dc.includes(/^(gen|plant|rc):/.test(a) ? `a.startsWith('${a.split(':')[0]}:')` : `case '${a}':`), a + ' does something');
same(byId.size, COMMANDS.length, 'no command is there twice');
ok(COMMANDS.every((c) => GROUPS.includes(c.group)), 'every group has its place in Settings');

// ---- what the forms make ----
{ const { GEN_KINDS } = await load('gen-kinds.js'), { KINDS } = await load('plantsteel/plantsteel.js'), forms = [...menus.assist, ...rows].filter((x) => /^(gen|plant):/.test(x));
  for (const a of forms) { const [w, k] = a.split(':'); ok(w === 'gen' ? k in GEN_KINDS : KINDS.includes(k), a + ' is a form'); }
  for (const k of Object.keys(GEN_KINDS)) ok(forms.includes('gen:' + k), 'the form ' + k + ' has its own button'); }

// ---- both ribbons ----
for (const s of ['steel', 'drafting']) {
  const shown = STYLES[s].tabs.filter((t) => s !== 'steel' || t.label !== 'input.m.home').flatMap((t) => t.panels.flatMap(all)), placed = new Set([...shown, ...STYLES[s].menus.flatMap((m) => m.items), ...STYLES[s].quick]);
  for (const id of shown) ok(byId.has(id), s + ': ' + id + ' is a command');
  same(shown.filter((id, i) => shown.indexOf(id) !== i), [], s + ': nothing is there twice');
  same(COMMANDS.filter((c) => !c.keyOnly && !placed.has(c.id)).map((c) => c.id), [], s + ': no command is left out');
}
{ const home = STYLES.steel.tabs[0], list = home.panels.flatMap(all), rest = new Set(STYLES.steel.tabs.slice(1).flatMap((t) => t.panels.flatMap(all)));
  same(home.label, 'input.m.home', 'Steel ribbon: Home is the first tab'); same(home.panels.map((p) => p.label.slice(8)), ['select', 'modeling', 'detailing', 'edit', 'drawings'], 'Home: a group for each kind of work');
  same(list.filter((id, i) => list.indexOf(id) !== i || !rest.has(id)), [], 'Home: every tool once, and in the tab of its own kind too'); }
const HAND = ['place.column', 'place.beam', 'place.plate', 'place.bolt', 'place.footing', 'place.wall', 'place.slab', 'place.grids'], order = (list) => list.filter((id) => HAND.includes(id));
same(order(tabOf('steel', 'modeling').panels.flatMap(all)), HAND, 'Steel ribbon: modeling by hand, in its order');
same(order(panel('drafting', 'home', 'draw')), HAND, 'Drafting classic: the same order');
{ const box = /\['place', \[(.*?)\]\]/s.exec(read('workspace-detailcraft.js'))[1]; same(order([...box.matchAll(/'([\w.-]+)'/g)].map((m) => m[1])), HAND, 'the toolbox: the same order');
  const bar = [...row('place'), ...menus.place], at = ['tool:column', 'tool:beam', 'tool:plate', 'tool:bolt', 'tool:footing', 'rc:wall', 'rc:slab', 'grids'].map((a) => bar.indexOf(a)); ok(at.every((n, i) => n >= 0 && (!i || n > at[i - 1])), 'the toolbar: the same order, ' + at); }
for (const s of ['steel', 'drafting']) { const a = tabOf(s, 'assist').panels.flatMap(all); same(a[0], 'assist.portal', s + ': the portal frame is the first assistant'); same([...a].sort(), COMMANDS.filter((c) => c.group === 'assist').map((c) => c.id).sort(), s + ': the assistants are together'); }
same(panel('steel', 'detailing', 'rebar').slice(0, 2), ['rebar.bar', 'place.concrete'], 'Detailing: the bars of concrete');
same(tabOf('steel', 'edit').panels[0].items.map((i) => i.id).slice(0, 2), ['edit.move', 'edit.duplicate'], 'Edit: moving and copying first');

// ---- the words ----
for (const l of ['en', 'es-MX', 'es-ES']) {
  const w = JSON.parse(read('lang/' + l + '.json')), labels = ['steel', 'drafting'].flatMap((s) => [...STYLES[s].tabs.flatMap((t) => [t.label, ...t.panels.map((p) => p.label)]), ...Object.values(STYLES[s].labels || {})]);
  const no = [...new Set([...COMMANDS.map((c) => c.label), ...GROUPS.map((g) => 'input.grp.' + g), ...labels, ...[...ui.matchAll(/Lang::[te]\('([\w.-]+)'/g)].map((m) => m[1])])].filter((k) => !(k in w));
  same(l === 'en' ? no : no.filter((k) => /^(input\.(m|grp|lbl)\.|page\.group|page\.tool\.(form|rcadd|grids))/.test(k)), [], l + ': every word is there');
}

// ---- the page of the development server ----
const dev = [path.join(HERE, 'devshell/index.html'), path.join(HERE, '..', 'devshell/index.html')].find((f) => fs.existsSync(f));
if (dev) {
  const html = fs.readFileSync(dev, 'utf8'), part = (g) => { const i = html.indexOf(`role="group" aria-label="${g}"`), j = html.indexOf('class="dc-tool-group"', i); return [...html.slice(i, j).matchAll(/data-act="([^"]+)"/g)].map((m) => m[1]); };
  same(part('Place'), [...row('place'), ...menus.place], 'devshell/index.html: Place as in ui.inc'); same(part('Assistants'), [...row('assist'), ...menus.assist], 'devshell/index.html: Assistants'); same(part('Reinforcement'), row('rebar'), 'devshell/index.html: Reinforcement');
}

console.log(`tool groups: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
