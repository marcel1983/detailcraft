#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-anchor-embed.mjs — a plate cast into concrete with headed studs, holding a beam by a shear tab or by a weld (conn-embed.js): what it is made of,
 * wherever it lies, its file, its lists, drawings and other files, and its strength (anchor/embed.js).
 * Run: node bin/test-detailcraft-anchor-embed.mjs. Exit 0 = pass.
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('anchor-embed'), { L, ok, same, near, model, problems, everywhere, kept, ifc, sheets } = K;

const one = (params = {}, profile = 'W12X26', more = {}) => (tx) => { const beam = tx.addMember({ type: 'beam', profile, start: [0, 0, 3000], end: [4000, 0, 3000] }); return tx.addConnection({ type: 'embed', beam, end: 'start', params, ...more }); };
for (const [what, params, profile] of [['tab', {}], ['flipped tab', { flip: 1, emUp: 30, emOff: -10 }], ['welded', { emJoin: 1, emL: 400 }], ['welded tube', { emJoin: 1, emL: 260, emW: 260 }, 'HSS6X6X3/8'], ['channel', {}, 'C10X15.3']]) {
  const { m } = everywhere(what, one(params, profile)), b = L.build(m.state); kept(m, what, 16);
  same(problems(b), [], what + ': nothing wrong'); same([...b.studs.values()].map((q) => q.at.length), [4], what + ': four studs');
  const pl = b.byId.get(m.state.connections[0].id + '.embed'), f = pl.frame; same(pl.holes.length, 4, what + ': holes for the forms');
  near(f.v[0], -1, 1e-9, what + ': the studs go into the concrete'); ok(b.parts.filter((p) => p.attachTo === pl.id).length === (params.emJoin ? 0 : 1), what + ': the tab is of the plate’s assembly');
}
console.log(1);
{ const { m } = model(one()); await ifc(m, 'ifc'); const s = sheets(m, 'sheets'); console.log(s.sheets.map((x) => x.kind + ' ' + x.id).join('; ')); }
K.done();
