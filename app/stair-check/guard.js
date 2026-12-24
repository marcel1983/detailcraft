/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/guard.js — railings of a stair (G.railing of steelstair/rail-make.js): rails, posts, bars, their fixings, by hand methods, to ANSI/AISC 360-22, AISC Design Guide 34 chapter 7
 * and the loads of ASCE 7-22 4.5.1. No DOM. N, mm, MPa.
 *
 *   checkGuards(cx)                 cx: see members.js. One line of posts and rails at a time; a rail is taken from post to post without counting on the next one
 *   railMoment({ P, w, L })         the worst of the single load in the middle and the spread one, N·mm
 *   postForce({ P, w, trib })       what a post gets, N
 *   stiffHold({ M, b, t, w, gap, Fy, Fw })   the plate under a post (rail-stiff.js): bent in its own plane, and what its weld to the flange pulls, the web holding the other side
 *   webWidth({ N, k, tf, bf })      how much of a channel's flange helps where a post stands on it: DG34 7-1
 */
import { E, available } from '../aisc/strength.js';
import { elastic, elasticLimit } from '../aisc/weldgroup.js';
import { boltStress } from '../aisc/materials.js';
import * as B from '../aisc/bolts.js';
import * as X from './section.js';
import { flatBar } from './plates.js';
import { anchorsOf, concrete } from './concrete.js';
import { endSegs } from './joints.js';
import { hostOf } from '../steelstair/rail-stiff.js';

export const railMoment = ({ P, w, L }) => Math.max(P * L / 4, w * L * L / 8);
export const postForce = ({ P, w, trib }) => Math.max(P, w * trib);
export const webWidth = ({ N, k, tf, bf }) => N + 5 * (k - tf / 2 + bf);
/** b: the weld along the flange, one side; full: the width of the plate; gap: from the middle of the web to the weld's near end. The post's moment is a pair: the web on one side, the weld on the other. */
export const stiffHold = ({ M, b, w, gap }) => { const arm = gap + b / 2, T = M / arm; return { arm, T, area: 2 * b * w * 0.7071 }; };
/** A rail, a post or a bar is pushed from any side: the weaker of its two ways of bending. */
const weaker = (S, Lb) => [X.bend(S, 'x', { Lb }), X.bend(S, 'y')].filter(Boolean).reduce((a, q) => (!a || q.Rn < a.Rn ? q : a), null);
const FOOT = 305;   // the infill load's square, one foot

export function checkGuards(cx) {
  const { rec, G, set, fam, profileOf, steelOf, assume, confirm } = cx, runs = G.railing?.runs || [], hands = G.railing?.hands || [], parts = new Map(G.parts.map((p) => [p.key, p])), L = set.method === 'ASD' ? 1 : 1.6, FG = fam.of('guards');
  if (!runs.length && !hands.length) { FG.look({ what: 'stair' }, (Q) => Q.open('guard', 'all', '', 'no-guard')); return; }
  const P = set.guard.P * 1000, w = set.guard.w, one = (key) => { const q = parts.get(key), p = q && profileOf(q.profileName), m = p && steelOf(p, q.material); return m ? { q, p, m, S: X.sectionFor(p, m), H: p.depth ?? p.b, B: p.width ?? p.bf ?? p.t } : null; }, lim = elasticLimit(set.fexx);
  runs.forEach((r, i) => {
    const who = { what: 'guard', n: i + 1 }, gaps = r.posts.slice(1).map((v, j) => v - r.posts[j]), span = Math.max(0, ...gaps), top = one([...parts.keys()].find((k) => (r.groups || []).some((g) => G.railing.groups[g]?.main === k)) || ''), sp = top?.S;
    // ---- the rail ----
    if (!top?.S.kind || !span) FG.look(who, (Q) => Q.open('grade', 'rail', '', 'grade', { grade: top?.q.material || '' })); else FG.look(who, (Q) => {
      const b = weaker(sp, 0), I = Math.min(sp.x.I, sp.y.I); if (!b) return void Q.open('bend', 'rail', '', 'slender-flange'); Q.add('bend', 'rail', b, L * railMoment({ P, w, L: span }), { unit: 'Nmm', vars: { L: span } });
      Q.limit('sag', 'rail', 'DG34 Table 3-6', Math.max(P * span ** 3 / (48 * E * I), 5 * w * span ** 4 / (384 * E * I)), span / 120, { unit: 'mm', inputs: [['L', span, 'mm'], ['L/', 120, ''], ['I', I, '']] });
    }, { fix: 'rail.top', part: top?.q.key });
    // ---- the posts ----
    const seen = new Set();
    (r.postKeys || []).forEach((key, j) => {
      const o = one(key); if (!o || seen.has(key)) return; seen.add(key); if (!o.S.kind) { FG.look(who, (Q) => Q.open('section', 'post', '', 'section', { name: o.q.profileName })); return; }
      const trib = ((gaps[j - 1] || 0) + (gaps[j] || 0)) / 2, F = L * postForce({ P, w, trib }), h = o.q.length, M = F * h, D = P * h ** 3 / (3 * E * Math.min(o.S.x.I, o.S.y.I)), Dw = w * trib * h ** 3 / (3 * E * Math.min(o.S.x.I, o.S.y.I)), b = weaker(o.S, h);
      FG.look(who, (Q) => {
        if (!b) Q.open('bend', 'post', '', 'slender-flange'); else Q.add('bend', 'post', b, M, { unit: 'Nmm', vars: { h, trib } });
        Q.limit('sag', 'post', 'DG34 Table 3-6', Math.max(D, Dw), h / 60, { unit: 'mm', inputs: [['h', h, 'mm'], ['h/', 60, '']] });
      }, { fix: 'rail.post', part: key });
      footing(who, o, F, M);
    });
    // ---- what closes it ----
    const kinds = new Set((r.bays || []).map((q) => q.infill)); if (kinds.has('cable')) FG.look(who, (Q) => Q.open('bend', 'post', '', 'cable-pull')); if (r.panels?.length || kinds.has('glass') || kinds.has('mesh') || kinds.has('cable')) FG.look(who, (Q) => Q.open('infill', 'panel', '', 'maker'));
    const mids = (r.bays || []).filter((q) => q.infill === 'rails' || q.infill === 'bars');   // the rails between the posts under the top one: the load on the infill, on one of them alone
    if (mids.length) {
      const keys = [...parts.keys()].filter((k) => /^r.*(mid|low)\d+$/.test(k) && (r.groups || []).some((g) => G.railing.groups[g]?.group === parts.get(k).group)), o = keys.length ? one(keys[0]) : null, Lm = Math.max(...mids.map((q) => q.b - q.a));
      if (!o?.S.kind) FG.look(who, (Q) => Q.open('grade', 'mid', '', 'grade', { grade: o?.q.material || '' })); else FG.look(who, (Q) => {
        const F = set.guard.inf * 1000, b = weaker(o.S, 0), I = Math.min(o.S.x.I, o.S.y.I); if (!b) return void Q.open('bend', 'mid', '', 'slender-flange');
        Q.add('bend', 'mid', b, L * F * Math.max(Lm / 4 - FOOT / 8, 0), { unit: 'Nmm', vars: { L: Lm } }); Q.limit('sag', 'mid', 'DG34 Table 3-6', F * Lm ** 3 / (48 * E * I), Lm / 120, { unit: 'mm', inputs: [['L', Lm, 'mm'], ['L/', 120, ''], ['I', I, '']] });
      }, { fix: 'rail.mid', part: keys[0] });
    }
    if (r.bars?.length) {
      const bar = [...parts.values()].find((q) => /^r.*bar\d+$/.test(q.key) && (r.groups || []).some((g) => G.railing.groups[g]?.group === q.group)), o = bar && one(bar.key); if (o?.S.kind) FG.look(who, (Q) => {
        const xs = r.bars.map((q) => q.S), pitch = Math.max(20, Math.min(...xs.slice(1).map((v, k) => v - xs[k]).filter((v) => v > 1), 400)), n = Math.max(1, Math.floor(FOOT / pitch)), H = o.q.length, F = set.guard.inf * 1000 / n, M = F * (H / 4 - FOOT / 8), s = weaker(o.S, H);
        if (s) Q.add('bend', 'bar', s, L * Math.max(M, 0), { unit: 'Nmm', vars: { n } }); Q.limit('sag', 'bar', 'DG34 Table 3-6', F * H ** 3 / (48 * E * Math.min(o.S.x.I, o.S.y.I)), H / 120, { unit: 'mm', inputs: [['L', H, 'mm']] });
      }, { fix: 'rail.bar', part: bar.key });
    }
  });
  if (hands.length) FG.look({ what: 'hand' }, (Q) => Q.open('fix', 'handBracket', '', 'hand-bracket'));
  assume.add('guard-simple'); assume.add('guard-load');

  /** Where a post stands: welded to steel, bolted through a side plate, on a base plate with anchors, or in the concrete. */
  function footing(who, o, F, M) {
    const key = o.q.key, mine = G.welds.filter((q) => q.between.includes(key)), hold = (k) => { const q = parts.get(k); return q && !/^r/.test(k) ? q : null; }, base = mine.find((q) => q.where === 'post to base plate'), side = mine.find((q) => q.where === 'side plate to post'), own = mine.find((q) => q.between.some((k) => k !== key && hold(k)));
    const w = base || side || own; if (!w) { FG.look(who, (Q) => Q.open('fix', 'postFoot', '', 'no-joint')); return; }
    FG.look(who, (Q) => {
      if (side) { const g = elastic([-1, 1].map((s) => ({ a: [s * o.H / 2, -w.length / 4], b: [s * o.H / 2, w.length / 4], w: w.size, n: 1 })), { Fz: F, Mx: M }); if (g) Q.add('weld', 'postFoot', { ...lim, inputs: [...lim.inputs, ['w', w.size, 'mm'], ['M', M, 'Nmm']] }, g.most, { unit: 'MPa', vars: { fix: 'rail.weld' } }); }
      else { const g = elastic(endSegs(o.p, w.size), { Fy: F, Mx: M }); if (g) Q.add('weld', 'postFoot', { ...lim, inputs: [...lim.inputs, ['w', w.size, 'mm'], ['M', M, 'Nmm'], ['F', F, 'N']] }, g.most, { unit: 'MPa', vars: { fix: 'rail.weld' } }); }
      const pk = (base || side) && w.between.find((k) => k !== key), pl = pk && parts.get(pk), pp = pl && profileOf(pl.profileName), mp = pp && steelOf(pp, pl.material);
      if (pl) {
        const Bw = pp.b || rec.rail?.[base ? 'base' : 'plate']?.b, bo = rec.rail?.[base ? 'base' : 'plate'], d = bo?.d; if (!d || !mp) return void Q.open('fix', 'postPlate', '', 'joint-kind');
        const e = Math.max(1.5 * d, 20), lever = (base ? bo.b : bo.h) - 2 * e, T = M / (2 * lever * (base ? 0.9 : 1)) + (side ? F / 4 : 0), bs = boltStress(base ? set.anchor : 'A325', { d, thread: 'N' });
        if (!bs.ok) Q.open('bolt', 'postFoot', 'J3-1', 'bolt', { d }); else { const st = { ...bs, fnv: bs.fnvN }; Q.add(base ? 'anchor' : 'bolt', 'postFoot', B.boltTension({ d, stress: st }), T); if (base) Q.add('anchor', 'shear', B.boltShear({ d, stress: st }), F / 4); }
        const arm = base ? Math.max(0, bo.b / 2 - e - o.H / 2) : Math.max(0, bo.w / 2 - e - o.B / 2); Q.add('bend', 'postPlate', flatBar(base ? Bw : bo.h / 2, pp.t, mp.fy), base ? 2 * T * arm : T * arm, { unit: 'Nmm', vars: { fix: base ? 'rail.base.t' : 'rail.plate.t' } });
        if (base) {   // two anchors hold the moment, whichever way the railing is pushed; all four take the shear
          const at = anchorsOf(G, pl, 4); if (at) at.plate = [bo.b, bo.b]; const hi = at && Math.max(...at.pts.map((q) => q[1])); concrete(Q, cx, { at, rail: true, N: at ? at.pts.map((q) => (hi - q[1] < 1 ? T : 0)) : [], V: [0, F], both: true }); return;
        }
      }
      const top = (rec.rail?.fix || 'top') === 'top', under = top && own && w === own ? hostOf(G, key) || { key: own.between.find((k) => k !== key), over: 0 } : null, host = under ? parts.get(under.key) : null, ph = host && profileOf(host.profileName), mh = ph && steelOf(ph, host.material), H = mh && X.sectionFor(ph, mh);
      const sf = G.railing.stiff?.[key], ps = sf?.key && parts.get(sf.key), ms = ps && steelOf(profileOf(ps.profileName), ps.material);
      if (sf?.met) Q.open('bend', 'postHost', 'DG34 7.3.3', 'guard-met');
      else if (ms && H) {
        const h = stiffHold({ M, b: sf.b, w: sf.w, gap: H.tw / 2 + 3 + (sf.wide - sf.b) });
        Q.add('bend', 'postStiff', flatBar(sf.t, sf.wide, ms.fy), M, { unit: 'Nmm', vars: { fix: 'rail.stiffT' } });
        Q.add('weld', 'postStiff', { ...lim, inputs: [...lim.inputs, ['w', sf.w, 'mm'], ['T', h.T, 'N'], ['b', sf.b, 'mm']] }, h.T / h.area, { unit: 'MPa', vars: { fix: 'rail.stiffT' } });
      } else if (H?.kind === 'C') { const k = H.k || H.tf * 2, be = webWidth({ N: o.H + 2 * under.over, k, tf: H.tf, bf: H.bf }); Q.add('bend', 'web', flatBar(be, H.tw, mh.fy), M, { unit: 'Nmm' }); if (M > available(set.method, flatBar(be, H.tw, mh.fy))) confirm.add('post-stiff'); } else Q.open('bend', 'postHost', 'DG34 7.3.3', 'guard-host');
      Q.open('twist', 'postHost', 'DG34 7.3.3', 'guard-twist');
    }, { part: key });
  }
}
