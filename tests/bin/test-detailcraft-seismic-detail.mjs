#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-seismic-detail.mjs — the drawings of a prequalified connection can be read (app/seismic-detail.js): on the site detail and on the assembly every weld has a
 * symbol in a clear place, figures stand beside their own space, nothing is cut short; a welded web's bevel is told where the beam is cut.
 *   node bin/test-detailcraft-seismic-detail.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), lang = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
(await load('i18n.js')).init({ strings: lang('en') });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'); await load('conn-all.js');
const M = await load('marks.js'), D = await load('drawings.js'), Sh = await load('shop.js'), Nf = await load('nc-file.js'), Nm = await load('nc-machine.js'), { sizeSeismic } = await load('conn-size.js'), { toWorld } = await load('geom.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const KINDS = [
  ['rbs', 'moment', { preq: 1, flangeJoin: 1, wWeb: 1, rbsC: 30, rbsA: 100, rbsB: 300 }, 7], ['wufw', 'moment', { preq: 2, flangeJoin: 1 }, 7], ['bfp', 'moment', { preq: 3 }, 2],
  ['4e', 'endplate', { epreq: 1 }, 3], ['4es', 'endplate', { epreq: 2 }, 5], ['8es', 'endplate', { epreq: 3 }, 5]];
const words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s), cut = (s) => words(s).filter((q) => /…$/.test(q));
/** The words of a sheet's views that lie on each other (the figures of rows have their own rules, dimrows.js). */
const clash = (S) => { const l = S.items.filter((q) => q.k === 'text' && !q.rot && q.vw && !/^[\d.]+°?$/.test(q.s)).map((q) => ({ s: q.s, b: D.KIT.textBox(q.s, q.x, q.y, q.h, q) })), out = [];
  l.forEach((a, i) => l.slice(i + 1).forEach((c) => { const e = 0.35; if (a.b.x0 + e < c.b.x1 && c.b.x0 + e < a.b.x1 && a.b.y0 + e < c.b.y1 && c.b.y0 + e < a.b.y1) out.push(a.s + ' / ' + c.s); })); return out; };
for (const [name, type, params, least] of KINDS) {
  const m = new Model(starterState()); let bid;
  m.change('m', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W14x193', material: 'A992', start: [0, 0, 0], end: [0, 0, 6000] }), b = bid = tx.addMember({ type: 'beam', profile: 'W24x76', material: 'A992', start: [0, 0, 3000], end: [8000, 0, 3000] }); const id = tx.addConnection({ type, beam: b, end: 'start', column: c, params: { plateGrade: 'A572 Gr 50', ...params } }); tx.setConnFields(id, { design: { method: 'LRFD', thread: 'X', fexx: 482.633, pr: 800, seis: { frame: 'smf', lc: 7300, vg: 80, lb: 1000, slab: type === 'moment' } } }); });
  { const r = sizeSeismic(m.state, m.state.connections[0]); ok(r.ok, name + ' has sizes'); m.change('s', (tx) => tx.updateConnection(m.state.connections[0].id, r.params)); }
  const b = build(m.state), mk = M.markParts(b), set = D.drawingSet(m.state, b, mk, { date: '2026-01-01' }).sheets, field = set.filter((s) => s.kind === 'field'), F = field[0];
  ok(field.length === 1, name + ': one site detail');
  ok(!cut(F).length, name + ': no note cut short: ' + cut(F)); ok(!words(F).some((q) => /have no symbol/.test(q)), name + ': every weld of the site detail has its symbol');
  ok(!clash(F).length, name + ', site detail: words apart: ' + clash(F).slice(0, 3));
  const kinds = new Set(b.welds.filter((w) => w.conn === m.state.connections[0].id && !/^stiff\./.test(w.whereKey || '')).map((w) => w.whereKey)); ok(kinds.size >= least - 1, name + ': its welds: ' + [...kinds]);
  for (const s of set.filter((q) => q.kind === 'assembly')) {
    ok(!words(s).some((q) => /have no symbol/.test(q)), name + ', ' + s.title + ': every shop weld has its symbol'); ok(!clash(s).length, name + ', ' + s.title + ': words apart: ' + clash(s).slice(0, 4));
  }
  if (type === 'endplate') {   // the welds of the end plate are on the site detail too, and the stiffener's groove on the beam's assembly
    const asm = set.find((s) => s.kind === 'assembly' && s.title.includes(mk.asmMark.get(bid))), n = (s, re) => words(s).filter((q) => re.test(q)).length;
    ok(n(F, /^CJP DC/) === 1 && n(asm, /^CJP DC/) === 1, name + ': the flange groove on both'); if (params.epreq > 1) ok(n(F, /^CJP( TYP\.)?$/) === 1 && n(asm, /^CJP p\d+ TYP\. \(2\)/) === 1, name + ': the stiffener to the end plate on both');
  }
  // the web's bevel: on the part drawing, the assembly and in the NC file; no word of it where the web has none
  const part = b.byId.get(bid), shop = Sh.shopSet(b, mk, { state: m.state }).sheets.find((s) => s.mark === mk.partMark.get(bid)), asm = set.find((s) => s.kind === 'assembly' && s.title.includes(mk.asmMark.get(bid)));
  const says = (s) => words(s).some((q) => /Web at x = .*bevel/.test(q)), web = !!b.welds.find((w) => w.whereKey === 'moment.weld.web');
  if (shop && asm) ok(says(shop) === web && says(asm) === web, name + ': the bevel of the web on the beam\'s drawings: ' + [web, says(shop), says(asm)]);
  for (const w of b.welds.filter((q) => ['moment.weld.tab-side', 'moment.weld.tab-web', 'conn.weld.tab', 'endplate.weld.stiff-flange', 'endplate.weld.stiff-plate', 'endplate.weld.reinf'].includes(q.whereKey))) {   // on a plate's own drawing the arrow is at the edge it is about
    const pl = w.between.map((id) => b.byId.get(id)).find((q) => q?.type === 'plate' && !(w.whereKey === 'endplate.weld.stiff-plate' && /plate$/.test(q.id) && q.profile.b > 200)), other = b.byId.get(w.between.find((id) => id !== pl.id)), at = Sh.weldSpot(pl, other, w), p = toWorld(pl.frame, at.x, at.y, 0, pl.voff || 0);
    if (/tab-(side|web)/.test(w.whereKey)) ok(p[0] > 197 + 80, name + ': the site fillet at the far edge of the web plate: ' + p[0].toFixed(0));
    if (w.whereKey === 'conn.weld.tab') ok(p[0] < 197 + 12, name + ': the shop fillet at the column: ' + p[0].toFixed(0));
    if (w.whereKey === 'endplate.weld.stiff-flange') ok(Math.min(Math.abs(p[2] - 3000), Math.abs(p[2] - 2393)) < 3, name + ': the stiffener at the flange: ' + p[2].toFixed(0));
    if (w.whereKey === 'endplate.weld.reinf') ok(Math.min(Math.abs(p[2] - 2983), Math.abs(p[2] - 2410)) < 3, name + ': inside the flange, not at the middle: ' + p[2].toFixed(0));
  }
  if (web) { const N = Nf.ncFile(part, { order: '1', mark: 'B1', count: 1 }, { ...Nm.NC_DEFAULTS, cuts: true }); ok(JSON.stringify(N).toLowerCase().includes('web'), name + ': and with the NC file'); }
}
for (const l of ['es-MX', 'es-ES']) { const k = lang(l); ok(['sheet.field.no-room', 'moment.bevel.web', 'moment.bevel.web-wps', 'nc1.bevel.web'].every((q) => k[q]), l + ' has the texts'); }
console.log(`seismic-detail: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
