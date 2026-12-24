/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-stair.js — a stair with turns, landings and storeys (gen: 2) in the IFC file as a stair: IfcStair, with its flights (IfcStairFlight), landings (IfcSlab LANDING), each made of
 * the pieces that are sent (the assemblies ifc.js writes, or a piece alone); what is of no flight or landing (posts, braces, a railing) is of the stair itself. Other stairs go out as their pieces only, as always. No DOM.
 *   stairsOut(state, built) → null without such a stair, or { take(mainId, entity) → true when it belongs to one, write({ w, S, R, seed, storeyFor, place }) }
 *   groupOf(key)            → 'f1' or 'S2f1' (a flight; of the second storey), 'l2', 'S2l1' or 'T1' (a landing; the one at a floor) or 'more': what a part of a stair is of, by its key
 */
import { getProfile } from './profiles.js';
import { stairGeometry, steelOf } from './stair.js';
import { stairName } from './stair-model.js';

export const groupOf = (key) => /^(?:(?:S\d+)?[fl]|T)\d+/.exec(key)?.[0] || 'more';
const KIND = { straight: '.STRAIGHT_RUN_STAIR.', half: '.HALF_TURN_STAIR.', quarter: '.QUARTER_TURN_STAIR.' };

export function stairsOut(state, built) {
  const list = (state.stairs || []).filter((s) => s.gen === 2); if (!list.length) return null;
  const by = new Map(list.map((s) => [s.id, { st: s, groups: new Map() }]));
  return {
    take(id, entity) { const p = built.byId.get(id), q = by.get(p?.stair); if (!q) return false; const g = groupOf(id.slice(q.st.id.length + 1)); (q.groups.get(g) || q.groups.set(g, []).get(g)).push(entity); return true; },
    write({ w, S, R, seed, storeyFor, place }) {
      for (const { st, groups } of by.values()) {
        if (!groups.size) continue; const G = stairGeometry(st, (n) => getProfile(n, state.profiles), steelOf(built.parts)).gen, at = storeyFor(st.z), lp = place(at, [st.x, st.y, st.z], [0, 0, 1], [1, 0, 0]), name = stairName(state, st), kids = [];
        for (const [g, ids] of groups) {
          const id = 'stair' + st.id + ':' + g, f = G.flights.find((x) => x.id === g), l = G.landings.find((x) => x.id === g); if (!f && !l) { kids.push(...ids); continue; }
          const head = S(seed(id)) + ',$,' + S(name + ' ' + (f ? 'flight ' + f.n : 'landing ' + l.n)) + ',$,$,' + lp + ',$,' + S(name + '-' + g);   // i18n-ignore (IFC element names, a data format)
          const e = w.add(f ? 'IFCSTAIRFLIGHT(' + head + ',' + f.risers + ',' + (f.risers - 1) + ',' + R(f.riser) + ',' + R(G.going) + ',.STRAIGHT.)' : 'IFCSLAB(' + head + ',.LANDING.)');
          w.add('IFCRELAGGREGATES(' + S(seed('rel-' + id)) + ',$,$,$,' + e + ',(' + ids.join(',') + '))'); kids.push(e);
        }
        const s = w.add('IFCSTAIR(' + S(seed('stair' + st.id)) + ',$,' + S(name) + ',$,$,' + lp + ',$,' + S(name) + ',' + (G.storeys.length > 1 || !KIND[st.shape] ? '.NOTDEFINED.' : KIND[st.shape]) + ')');   // i18n-ignore (IFC element name, a data format)
        w.add('IFCRELAGGREGATES(' + S(seed('rel-stair' + st.id)) + ',$,$,$,' + s + ',(' + kids.join(',') + '))'); at.contents.push(s);
      }
    },
  };
}
