#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shop-room.mjs: the views of a part drawing keep out of the title block and inside the sheet, on every paper, with the title block in the corner and down the side; a sheet that was issued stays as it was.
 *   node tests/bin/test-detailcraft-shop-room.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js');
const speak = (l) => I.init({ strings: l === 'en' ? text('en') : { ...text('en'), ...text(l) }, locale: l }); speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), { shopSet } = await load('shop.js'), { itemBox } = await load('sheet-moves.js'), { planIssue, sheetStatus } = await load('issues.js'), { PAPER_KEYS } = await load('paper.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + m); } };
const shop = (m, o = {}) => { const b = build(m.state); return shopSet(b, Mk.markParts(b, markOpts(m.state)), { state: m.state, issues: m.state.issues, model: 'm', date: '2026-12-25', ...o }).sheets; };
const newer = (m, on) => m.change('s', (tx) => tx.setSheetSetup({ sheetGen: on ? 3 : null }));
/** What of the views is on the title block or under the frame, measured from the finished sheet. */
function runsIn(s) {
  const at = s.cad.titleAt, tb = s.items.slice(at).filter((q) => q.k === 'path').map(itemBox), b = { x0: Math.min(...tb.map((q) => q.x0)), x1: Math.max(...tb.map((q) => q.x1)), y1: Math.max(...tb.map((q) => q.y1)) };
  return s.items.slice(0, at).filter((q) => q.vw === 'part' || q.vw === 'flange').filter((q) => { const c = itemBox(q); return (c.x1 > b.x0 && c.x0 < b.x1 && c.y0 < b.y1) || c.y0 < 10; }).map((q) => q.s || q.k);
}
const column = (profile, L, holes, at = 0) => (tx) => { const c = tx.addMember({ type: 'column', profile, start: [at, 0, 0], end: [at, 0, L] }); for (const [face, x, y] of holes) tx.addHole(c, { face, x, y, d: 22 }); };
const made = (...fns) => { const m = new Md.Model(Md.starterState('x')); m.change('made', (tx) => { fns.forEach((f) => f(tx)); return true; }); return m; };
const FLANGE = [['top', 2925, -70], ['top', 2925, 70], ['top', 3075, -70], ['top', 3075, 70]], BOTH = [...FLANGE, ['bottom', 900, -70], ['bottom', 900, 70], ['bottom', 1000, 70], ['web', 500, 0]];

{ // by hand: the W14x68 of 6000 on A4, where 2925, 3075 and 6000 stood over the part mark
  const m = made(column('W14x68', 6000, FLANGE)); newer(m, false); ok(runsIn(shop(m, { paper: 'A4' })[0]).includes('3075'), 'as it was: 3075 on the title block'); newer(m, true);
  const s = shop(m, { paper: 'A4' })[0]; ok(!runsIn(s).length, 'clear of it: ' + runsIn(s)); for (const w of ['2925', '3075', '6000']) ok(s.items.some((q) => q.vw === 'flange' && q.s === w), w + ' is still said');
  ok(JSON.stringify(shop(m, { paper: 'A1' })[0].items) === JSON.stringify((newer(m, false), shop(m, { paper: 'A1' })[0].items)), 'a sheet with room is drawn as before');
}
{ // issued as it was, then the newer way: it does not read as changed; a hole moved, and it gets the room
  const m = made(column('W14x68', 6000, BOTH)); newer(m, false); const l = shop(m, { paper: 'A4' }); m.change('i', (tx) => tx.addIssues(planIssue(l, [], l.map((s) => s.id), { date: '2026-12-25', note: 'x' }))); newer(m, true);
  const now = shop(m, { paper: 'A4' }); ok(![...sheetStatus(now, m.state.issues).values()].some((q) => q.changed), 'issued, and not changed'); ok(runsIn(now[0]).length > 0, 'it is the sheet that was issued');
  const c = m.state.members[0].id; m.change('h', (tx) => tx.addHole(c, { face: 'web', x: 4000, y: 0, d: 22 })); const then = shop(m, { paper: 'A4' }); ok([...sheetStatus(then, m.state.issues).values()].some((q) => q.changed) && !runsIn(then[0]).length, 'changed by a hole: it gets the room');
}
{ // every paper, both title blocks, two languages, shapes of many depths with holes in one and in both flanges
  const shapes = [['W14x68', 6000], ['W24x68', 9000], ['W8x31', 2400], ['W10x49', 12000], ['W36x150', 7000], ['C10x20', 5000], ['HSS8x8x3/8', 6000]], papers = [...PAPER_KEYS, 'C-297x279', 'C-400x210', 'C-420x210', 'C-600x250']; let n = 0;
  const m = made(...shapes.flatMap(([p, L], i) => [FLANGE, BOTH].map((h, j) => column(p, L, h.map(([f, x, y]) => [f, x * L / 6000, /^(C|HSS|W8)/.test(p) ? Math.sign(y) * 25 : y]), (2 * i + j) * 2000)))); newer(m, true);
  for (const l of ['en', 'es-MX']) { speak(l); for (const paper of papers) for (const block of ['corner', 'side']) for (const s of shop(m, { paper, block })) { n++; const r = runsIn(s); ok(!r.length, [l, paper, block, s.title, s.profileName, s.length, JSON.stringify(s.scale)].join(' ') + ': ' + r); } } speak('en'); ok(n > 500, n + ' sheets');
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
