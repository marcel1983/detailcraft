#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The made-up frame with every joint and cut of file version 16 (tests/lib/joint-frame.mjs) as a project on the shop's server: two people open it and change it, one line is cut, the server
 *  starts again from its own disk, and all hold the same model. Run: node bin/test-detailcraft-joints-server.mjs */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
// the server's files read the app beside them, so the test takes both from the checkout: one copy of every module
const app = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), srv = (f) => import(pathToFileURL(path.join(HERE, 'server', f)).href);
const I18n = await app('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang/en.json'), 'utf8')) }); await app('conn-all.js');
const { Model, starterState } = await app('model.js'), { createLive } = await app('live.js'), { LiveClient, pack, unpack } = await app('live-client.js'), { build } = await app('build.js'), { Room } = await srv('room.mjs'), { Store } = await srv('store.mjs'), { jointFrame } = await import('../lib/joint-frame.mjs');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } };
const later = () => new Promise((r) => setTimeout(r, 15)), settle = async () => { for (let i = 0; i < 8; i++) await later(); }, dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dc-joints-')), 'p1');

function room() {
  const lines = new Map(), R = new Room(new Store(dir), { send: (c, m) => lines.get(c)?.(m), all: (m, x) => { for (const [k, f] of lines) if (k !== x) f(m); }, drop: (c) => lines.get(c)?.drop?.() }); R.lines = lines; R.opened = R.open(); return R;
}
let K = 0;
async function person(R, name) {
  const m = new Model(starterState('own')), live = createLive(() => m), p = { m, live, says: [], refused: [] }, who = { id: name.padEnd(16, '0'), name, rights: ['detail', 'issue', 'status', 'unlock', 'manage'], phases: null };
  const transport = (h) => {
    const id = 'k' + ++K; let open = true; const f = (msg) => { const b = unpack(pack(msg)); queueMicrotask(() => { if (open) h.message(pack(b)); }); };
    f.drop = () => { if (!open) return; open = false; R.lines.delete(id); if (R.conns.has(id)) R.leave(id); h.close('gone', 1012); };
    R.lines.set(id, f); queueMicrotask(() => h.open()); return { send: (b) => { if (!open) return; const x = unpack(b); if (x.t === 'hello') R.join(id, who, x.b); else R.message(id, x); }, close: () => f.drop() };
  };
  const c = p.c = new LiveClient({ adapter: live, transport, name, proof: { t: 'x', away: null } }); c.on('warn', (b) => p.says.push(b)); c.on('refused', (r) => p.refused.push(r)); live.bind(c); c.connect(); await settle(); p.end = () => { c.leave(); live.unbind(); }; return p;
}
const plain = (m) => { const { seq, ...z } = JSON.parse(m.toJSON()); void seq; return JSON.stringify(z, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((q) => [q, v[q]])) : v)); };   // whatever the order they are written in

const { m, id } = await jointFrame(app); Store.make(dir, m.toJSON(), { by: 'Ana' });
let R = room(); const a = await person(R, 'ana'), b = await person(R, 'beto');
ok(plain(a.m) === plain(m) && plain(b.m) === plain(m), 'both have the frame as it was put on the server');
const STEPS = [['slotEp', { shKind: 3, shDir: 2, shAng: 30 }], ['base', { shbL: 95 }], ['embed', { emLen: 320 }], ['haunch', { haunchL: 560 }], ['mitre', { mBevel: 40 }], ['wall', { weld: 8 }], ['step', { barT: 8 }], ['long', { shfKind: 2 }]];
for (const [i, [k, v]] of STEPS.entries()) { (i % 2 ? b : a).m.change(k, (tx) => tx.updateConnection(id[k], v)); await settle(); }
a.m.change('cut', (tx) => tx.addCut(id.b5, { kind: 'block', look: 'u', side: '', x: 1500, pts: [[-60, 90], [60, 90], [60, 190], [-60, 190]] })); await settle();
b.m.change('anc', (tx) => tx.setConnFields(id.embed, { design: { ...b.m.connection(id.embed).design, anc: { from: 'typed', fc: 35, ha: 350, cover: 40, edges: { yp: 700, ym: 900 } } } })); await settle();
ok(!a.refused.length && !b.refused.length, 'nothing was refused', [a.refused, b.refused]); ok(a.live.hash() === R.live.hash() && b.live.hash() === R.live.hash(), 'the server and both windows hold the same');
for (const [k, v] of STEPS) for (const [f, x] of Object.entries(v)) ok(b.m.connection(id[k]).params[f] === x && a.m.connection(id[k]).params[f] === x, k + '.' + f);
b.m.undo(); await settle(); ok(a.m.connection(id.embed).design.anc.fc === 28 && a.live.hash() === R.live.hash(), 'what one undoes is undone for the other');
const kept = plain(a.m), tons = (q) => build(q.state).parts.reduce((s, p) => s + p.weight, 0), kg = tons(a.m); a.end(); b.end(); await settle();
R = room(); const c = await person(R, 'caro'); ok(plain(c.m) === kept, 'the server starts again: the same model from its disk'); ok(Math.abs(tons(c.m) - kg) < 1e-6 && JSON.parse(c.m.toJSON()).version === 16, 'the same weight, file version 16'); c.end(); await settle();
console.log(fail ? `${fail} failed, ${pass} passed` : `all ${pass} checks passed`); process.exit(fail ? 1 : 0);
