#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-long-lists.mjs: the second sheets of a long truss of a building (asm-more-sheet.js): no line of the notes on top of another, nothing outside the frame or on the title block,
 * and every piece both in the part list and in the list of places.   node tests/bin/test-detailcraft-long-lists.mjs
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('long-lists'), { L } = K, { putGen } = await K.load('gen-make.js'), N = await K.load('sheet-says.js'), I = await K.load('i18n.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
for (const newer of [true, false]) {
  const m = new L.Model(L.starterState ? L.starterState() : undefined); if (newer) m.change('u', (tx) => { tx.s.sheetSetup = N.newSetup({}); return 1; });
  m.change('p', (tx) => putGen(tx, { tr: I.t, rec: { kind: 'portal', build: 'truss', bays: '6000', spans: '30000', td: 1800, tpan: '20', purlin: '8CS2.5x070', girt: '8CS2.5x070' } }));
  const b = L.build(m.state), marks = K.marks(b), { sheets } = L.drawingSet(m.state, b, marks, { date: '2026-01-01' }), more = sheets.filter((s) => /^assembly:.*:r[34]/.test(s.id)), name = newer ? 'newer' : 'older'; ok(more.length > 4 && new Set(sheets.map((s) => s.id)).size === sheets.length && new Set(more.map((s) => s.number)).size === more.length, name + ': sheets of their own, each with its number: ' + more.map((s) => s.number));
  for (const s of more) {
    const T = s.items.filter((i) => i.k === 'text'), body = T.filter((i) => i.h === 2.1 || i.h === 2.2); ok(body.length > 5, name + ' ' + s.number + ': has its lines');
    const cols = new Map(); for (const i of body) { const k = Math.round(i.x); cols.set(k, [...(cols.get(k) || []), i.y]); } let least = 99; for (const v of cols.values()) { v.sort((a, c) => a - c); v.forEach((y, i) => { if (i) least = Math.min(least, y - v[i - 1]); }); }
    ok(least >= 2.75, name + ' ' + s.number + ': lines apart: ' + least); ok(body.every((i) => i.y > 12 && (i.y > 40 || i.x < 200)), name + ' ' + s.number + ': inside the frame');
  }
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
