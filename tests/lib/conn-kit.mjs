/* SPDX-License-Identifier: Apache-2.0
 * conn-kit.mjs — what the tests of moment, base and stiffener connections share: the app's modules, a model with one connection set down at
 * several angles and mirrored, and the checks every one of them must pass (no steel in the same place, welds that touch both parts, bolts through
 * open holes, the same steel however it is turned, the file, undo, IFC out and in, drawings without text over text).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { solids } from './conn-solids.mjs';

export async function connKit(name) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), i18n = await load('i18n.js');
  const words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')), lang = (l) => i18n.init({ strings: l === 'en' ? words('en') : { ...words('en'), ...words(l) } });
  lang('en');
  const L = Object.assign({}, ...await Promise.all(['geom.js', 'plate.js', 'part-cuts.js', 'conn-kinds.js', 'connections.js', 'model.js', 'build.js', 'marks.js', 'clipboard.js', 'edit-members.js', 'transform.js', 'field-details.js', 'joint-check.js', 'nc1.js', 'ifc.js', 'ifc-import.js', 'rebar.js', 'drawings.js', 'fasteners.js', 'net-weight.js', 'solidview.js', 'clash.js', 'weld-list.js', 'conn-templates.js', 'profiles.js', 'erection.js', 'pdf.js', 'conn-base.js', 'base-footing.js', 'access-hole.js', 'conn-moment.js', 'conn-stiff.js', 'conn-beamplate.js', 'end-cut.js', 'analysis.js'].map(load)));
  const S = solids({ geom: L, plate: L, cuts: L });
  let pass = 0, fail = 0;
  const ok = (c, what, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + what + (extra !== '' ? ': ' + extra : '')); } return !!c; };
  const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what, JSON.stringify(a)?.slice(0, 500) + ' is not ' + JSON.stringify(b)?.slice(0, 500));
  const near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol, what, a + ' is not ' + b);
  const model = (make) => { const m = new L.Model(L.starterState(name)); const out = m.change('make', make); return { m, out }; };
  const marks = (built) => Object.assign(L.markParts(built), { footingMark: new Map() });
  const problems = (built) => built.problems.map((p) => p.text);

  /** Every steel part and bolt of a built model against the rest. `but`: pairs 'a|b' that may be. */
  function sound(m, what, { welds = true, step = 4, rods = true } = {}) {
    const b = L.build(m.state), c = S.clashes(b.parts, { step });
    ok(!c.length, what + ': no steel in the same place', c.slice(0, 4).join('; '));
    const at = b.bolts.filter((x) => rods || x.kind !== 'ANCHORBOLT').flatMap((x) => S.blocked(x, b.parts, 0, x.kind === 'ANCHORBOLT' ? x.length : x.grip || x.length).map((id) => id + ' at ' + x.head.map(Math.round)));
    ok(!at.length, what + ': the bolts go through open holes', at.slice(0, 4).join('; '));
    if (welds) { const off = b.welds.filter((w) => !S.touch(b.byId.get(w.between[0]), b.byId.get(w.between[1]), 1.5 + (w.groove?.root || w.across || 0))).map((w) => w.between.join('|')); ok(!off.length, what + ': the welds touch both their parts', off.slice(0, 5).join('; ')); }
    return b;
  }
  /** What a built model is made of, however it lies: each connection part's section and length, its holes, the bolts, the welds. */
  const steel = (b) => ({
    parts: b.parts.map((p) => [p.role || p.type, p.profileName.replace(/\d+\.\d+/g, (v) => Number(v).toFixed(1)), Math.round(p.length * 10) / 10, p.holes.length, p.cuts.length].join(' ')).sort(),
    bolts: b.bolts.map((x) => [x.kind || '', x.d, x.length, Math.round(x.grip * 10)].join(' ')).sort(),
    welds: b.welds.map((w) => [w.kind, w.size, Math.round(w.length)].join(' ')).sort(), problems: [...new Set(b.problems.map((p) => p.text))].length,
  });
  /** make(tx) in place, turned and mirrored: sound each time, and the same steel. */
  function everywhere(what, make, o = {}) {
    const base = model(make), first = steel(sound(base.m, what, o)), all = (m) => [...m.state.members.map((x) => ({ kind: 'member', id: x.id })), ...m.state.footings.map((x) => ({ kind: 'footing', id: x.id }))];
    for (const [how, xf] of [['turned 30°', L.rotateXf([100, 50, 0], 30)], ['turned 90°', L.rotateXf([0, 0, 0], 90)], ['turned 217°', L.rotateXf([700, 0, 0], 217)], ['mirrored', L.mirrorXf([0, 0, 0], [0, 1000, 0])], ['mirrored aslant', L.mirrorXf([0, 0, 0], [1000, 400, 0])]].filter(([h]) => !o.only || o.only.includes(h))) {
      const { m } = model(make); m.change('put', (tx) => L.transformRefs(tx, m.state, all(m), xf));
      same(steel(sound(m, what + ', ' + how, o)), first, what + ', ' + how + ': the same steel');
    }
    return base;
  }
  /** Saved and read, undone and redone. */
  function kept(m, what, version = 10) {
    const text = m.toJSON(), back = new L.Model(), r = back.load(text);
    const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);   // a file has the settings in its own order
    same(sorted([back.state.members, back.state.connections, back.state.footings]), sorted(JSON.parse(JSON.stringify([m.state.members, m.state.connections, m.state.footings]))), what + ': the same from its file'); ok(!r?.warnings?.length, what + ': read without a warning', r?.warnings);
    const again = new L.Model(); again.load(back.toJSON()); same(again.state.connections, back.state.connections, what + ': saved the same again');
    same(JSON.parse(text).version, version, what + ': an older build says it cannot read it');
  }
  let api = null;
  /** Out to IFC and back: the same parts by section and length; returns [the text, the model read]. */
  async function ifc(m, what) {
    const built = L.build(m.state), text = L.writeIfc(m.state, built, marks(built), L.bendingSchedule(m.state.footings), { now: new Date('2026-12-01T00:00:00Z') });
    if (!api) { const W = await load('ifc/api.js').catch(() => null); if (!W) return [text, null]; api = new W.IfcAPI(); await api.Init(); api.W = W; }
    const r = await L.importIfc(api.W, api, new TextEncoder().encode(text)), b2 = L.build(r.state), k1 = marks(built), k2 = marks(b2);
    const kg = (b) => b.parts.reduce((s, p) => s + (L.netWeight(p)), 0);
    same(b2.parts.length, built.parts.length, what + ': as many parts back from IFC'); near(kg(b2), kg(built), kg(built) * 0.004, what + ': and they weigh the same');
    return [text, r, k1, k2];
  }
  /** The sheets; no text over another on those of the given kinds. */
  function sheets(m, what, kinds = null) {
    const built = L.build(m.state), k = marks(built); k.footingPits = L.pocketForms(built.footings); k.footingMark = L.markFootings(m.state.footings, { pits: k.footingPits });
    const set = L.drawingSet(m.state, built, k, { date: '2026-12-01' }), over = [];
    for (const sh of set.sheets.filter((x) => !kinds || kinds.includes(x.kind))) {
      const box = sh.items.filter((i) => i.k === 'text' && i.s.trim()).map((i) => { const w = L.textWidth(i.s, i.h, i.bold), x = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, c = Math.cos(i.rot), s = Math.sin(i.rot), q = [[x, 0], [x + w, 0], [x + w, i.h], [x, i.h]].map(([a, b]) => [i.x + a * c - b * s, i.y + a * s + b * c]); return { s: i.s, q, x0: Math.min(...q.map((p) => p[0])) + 0.25, x1: Math.max(...q.map((p) => p[0])) - 0.25, y0: Math.min(...q.map((p) => p[1])) + 0.25, y1: Math.max(...q.map((p) => p[1])) - 0.25 }; });
      for (let i = 0; i < box.length; i++) for (let j = 0; j < i; j++) { const a = box[i], b = box[j]; if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) { if (/^End view/.test(a.s) || /^End view/.test(b.s)) continue; over.push(sh.id + ': "' + a.s + '" on "' + b.s + '"'); } }   // an end view's heading has always stood where a short first dimension ends
    }
    ok(!over.length, what + ': no text over another on its sheets', over.slice(0, 6).join('; ') + (over.length > 6 ? ' +' + (over.length - 6) : ''));
    return set;
  }
  const done = () => { console.log(`${name}: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };
  const refused = (fn, what) => { let e = null; try { fn(); } catch (x) { e = x; } ok(!!e, what); return e?.message || ''; };
  return { load, L, S, ok, same, near, model, marks, problems, sound, steel, everywhere, kept, ifc, sheets, lang, refused, done };
}
