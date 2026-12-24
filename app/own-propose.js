/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-propose.js — from a joint that was measured (own-read.js) to a connection of the user's: what each side of each piece follows, and the numbers.
 * No DOM. Millimeters.
 *
 *   proposeOwn(reading, { name, adds }) → { own (for cleanOwn / Tx.putOwn), asks }
 *     asks: [{ at: 'pieces.p1.z' | 'ends.beam', why: 'near' | 'middle' | 'end' | 'on' | 'weld', text, options: [{ text, set }] }]: what was not sure, the taken answer first
 *   answer(own, option) → another definition with that answer in it
 *
 * The rules, in order. A side within TOUCH of a face touches it and follows it: sure. A piece the same on both sides of a middle follows the middle.
 * Any other side is held to the nearest face at the distance it has, and is asked about. A size that nothing holds at both sides is a number;
 * equal thicknesses, bolts, holes and welds share one, and so do two pieces alike on both sides of a middle. Where a beam meets a web and ends past the
 * flanges, its end follows the flange tips and a plate that reaches it follows its end. The corners of a shaped piece are held to the nearest side of the piece itself, so that cut
 * corners keep their size when the piece grows. As modeled, the answer is always the joint that was measured.
 */
import { memberPlanes } from './own-frame.js';
import { OWN_MOST, ROLES } from './own-def.js';
import { roleText, planeText } from './own-solve.js';
import { t } from './i18n.js';

export const TOUCH = 0.5;
const USUAL = 30;   // what a bolt has over its grip in the app's own connections (their `allowance`): taken when it gives the length there is
const AX = ['x', 'y', 'z'], r3 = (v) => Math.round(v * 1000) / 1000 + 0, txt = (v) => String(Math.round(v * 10) / 10 + 0);

export function proposeOwn(R, { name = '', adds = false } = {}) {
  const roles = ROLES[R.place], beam = R.place === 'column' || R.place === 'girder', nums = [], asks = [], share = new Map(), count = {};
  /** A number of the connection's own for a size, or the plain figure when it is 0 or there are too many. */
  const number = (kind, v, label, { same = null, whole = false, min } = {}) => {
    v = r3(v); { const w = Math.round(v * 100) / 100; if (Math.abs(v - w) < 0.0015) v = w; } const k = same && same + '|' + v; if (k && share.has(k)) return share.get(k);
    if (nums.length >= OWN_MOST.nums) return v;
    const key = kind + (count[kind] = (count[kind] || 0) + 1); let n = label, i = 2; while (nums.some((q) => q.name === n)) n = label.slice(0, OWN_MOST.name - 5) + ' (' + i++ + ')';
    nums.push({ key, name: n.slice(0, OWN_MOST.name), v, ...(whole ? { whole: true } : {}), ...(min !== undefined ? { min } : {}) });
    const text = '=' + key; if (k) share.set(k, text); return text;
  };
  const far = (what, v, plane) => (Math.abs(v) < 0.02 ? 0 : number('dist', v, t('own.num.from', { piece: what, plane: planeText(ownFor(R), plane) })));

  // the planes there are: the joint's, the members' (a beam that climbs has only its middle, where its bolts are), and those of the pieces before
  const planes = { x: [], y: [], z: [] }, put = (a, plane, at, who) => planes[a].push({ plane, at, who });
  put('x', 'joint.x', 0, 'joint');
  for (const r of [...roles].reverse()) {   // the support first: what stands on it is held to it
    const P = memberPlanes(R.D.get(R.roles[r]), R.J), tilted = R.J.tan && r === 'beam';
    for (const a of AX) for (const [k, at] of Object.entries(P[a])) if (!(tilted && a === 'z') && !(a === 'x' && R.J.mains[r])) put(a, r + '.' + a + k, at, r);
    if (R.J.mains[r]) put('x', r + '.x' + (r === 'b' ? '1' : '0'), R.ends[r], r);
  }
  if (R.J.tan) { const l = R.groups.filter((g) => g.axis === 'y' && g.through.some((q) => q.on === 'beam')).flatMap((g) => g.spots.map((s) => s[0])); put('z', 'beam.zm', R.J.tan * (l.length ? (Math.min(...l) + Math.max(...l)) / 2 : R.ends.beam), 'beam'); }
  const isMid = (p) => p.plane.endsWith('m');
  /** The face at `v`, the ones of `first` before the others; mids only when nothing else is there. */
  const touching = (a, v, first = [], mids = false) => { const l = planes[a].filter((p) => isMid(p) === mids && Math.abs(p.at - v) <= TOUCH), rank = (p) => { const i = first.indexOf(p.who); return i < 0 ? 99 : i; }; return l.sort((p, q) => rank(p) - rank(q) || Math.abs(p.at - v) - Math.abs(q.at - v))[0] || null; };
  const nearest = (a, v, first = []) => { const w = (p) => Math.abs(p.at - v) + (first.includes(p.who) ? 0 : 0.01); return [...planes[a]].filter((p) => !isMid(p)).sort((p, q) => w(p) - w(q))[0] || planes[a][0]; };
  const tied = (p, v, what) => [p.plane, Math.abs(v - p.at) <= 0.02 ? 0 : far(what, v - p.at, p.plane)], sure = (p, v) => [p.plane, Math.abs(v - p.at) < 0.02 ? 0 : r3(v - p.at)];

  const own = { name, place: R.place, ...(R.face ? { face: R.face } : {}), ...(R.slope ? { slope: R.slope } : {}), ...((adds || R.adds) && R.place !== 'pair' ? { adds: true } : {}), made: Object.fromEntries(roles.map((r) => [r, R.D.get(R.roles[r])?.profile.name]).filter((x) => x[1])), nums, ends: {}, copes: [], pieces: [], bolts: [], welds: [] };
  for (const [r, v] of Object.entries(R.ends)) {
    const line = R.J.mains[r], base = line.P.m[line.end].reduce((s, c, i) => s + (c + line.P.frame.v[i] * line.P.voff - R.J.o[i]) * R.J.axes.x[i], 0);
    if (Math.abs(v - base) <= 0.02) continue;
    const gap = (d) => number('gap', d, t('own.num.gap', { who: roleText(r) }).slice(0, OWN_MOST.name)), T = tips(v); if (!T) { own.ends[r] = ['joint.x', gap(v)]; continue; }
    // at a web, a beam that ends past the flange tips: a wider column needs it farther out
    own.ends[r] = [T.plane, gap(v - T.at)]; const say = (q, d) => t('own.ask.end', { at: roleText(r), d: txt(d), plane: planeText(ownFor(R), q) });
    asks.push({ at: 'ends.' + r, why: 'end', text: say(T.plane, v - T.at), options: [{ text: say(T.plane, v - T.at), set: { [r]: own.ends[r] } }, { text: say('joint.x', v), set: { [r]: ['joint.x', r3(v)] } }] });
  }
  if (!Object.keys(own.ends).length) delete own.ends;

  const held = carried();
  for (const p of held) {
    const la = p.long[1], ta = p.thick[1], first = [/^p/.test(p.on || '') && p.on, 'joint', p.on, ...[...roles].reverse()].filter(Boolean), out = { key: p.key, name: p.name, ...(p.on ? { on: p.on } : {}), steel: p.steel, thick: p.thick, long: p.long };
    for (const a of AX) {
      const [lo, hi] = p.box[a], size = hi - lo, at = 'pieces.' + p.key + '.' + a, what = p.name, fixed = p.profile && a !== la;
      const sized = () => (fixed ? {} : { size: a === ta && !p.profile ? number('thick', size, t('own.num.thick', { piece: what }), { same: 'thick' }) : number('size', size, t(sizeKey(R.place, a), { piece: what })) });
      const A = touching(a, lo, first), B = touching(a, hi, first), M = touching(a, (lo + hi) / 2, p.on && /^p/.test(p.on) ? [p.on, 'beam'] : ['beam', ...first], true);
      if (A && B && a !== ta && !fixed && A.plane !== B.plane) out[a] = { lo: sure(A, lo), hi: sure(B, hi) };
      else if (A && !B && a === 'x' && !fixed && own.ends?.beam && tips(R.ends.beam) && hi > tips(R.ends.beam).at) {   // out to the beam's end, past the flanges: it goes as far as that end does
        out[a] = { lo: sure(A, lo), hi: ['beam.x0', r3(hi - R.ends.beam)] }; const say = t('own.ask.reach', { at: what, d: txt(hi - R.ends.beam) });
        asks.push({ at, why: 'end', text: say, options: [{ text: say, set: { [a]: out[a] } }, { text: t('own.ask.size', { at: what }), set: { [a]: { lo: out[a].lo, size: r3(size) } } }] });
      } else if (A && !(B && !first.includes(A.who) && first.includes(B.who))) out[a] = { lo: sure(A, lo), ...sized() };
      else if (B) out[a] = { hi: sure(B, hi), ...sized() };
      else if (M) {
        out[a] = { mid: sure(M, (lo + hi) / 2), ...sized() };
        const N = nearest(a, lo, first), S = out[a].size; asks.push({ at, why: 'middle', text: t('own.ask.middle', { at: what, plane: planeText(ownFor(R), M.plane) }), options: [{ text: t('own.ask.size', { at: what }), set: { [a]: out[a] } }, ...(fixed ? [] : both(a, lo, hi, first, what)), { text: t('own.ask.near', { at: what, d: txt(Math.abs(lo - N.at)), plane: planeText(ownFor(R), N.plane) }), set: { [a]: { lo: [N.plane, r3(lo - N.at)], ...(fixed ? {} : { size: S }) } } }] });
      } else {
        const N = nearest(a, lo, first), Q = nearest(a, hi, first), low = Math.abs(lo - N.at) <= Math.abs(hi - Q.at), P = low ? N : Q, v = low ? lo : hi, C = middleOf(p, a), I = C && (lo + hi) / 2 > C.at ? 'lo' : 'hi', e = C && (I === 'lo' ? lo - C.at : C.at - hi);
        const near = { text: t('own.ask.near', { at: what, d: txt(Math.abs(v - P.at)), plane: planeText(ownFor(R), P.plane) }), side: low ? 'lo' : 'hi' }, mid = C && { text: t('own.ask.mid', { at: what, d: txt(Math.abs(e)), plane: planeText(ownFor(R), C.plane) }) };
        if (C?.pair && e > 0) {   // two alike, one on each side of the middle: one distance for both
          const n = number('dist', e, t('own.num.pair', { piece: what }), { same: 'pair' + a + C.plane }), S = sized(); out[a] = { [I]: [C.plane, I === 'lo' ? n : typeof n === 'string' ? '=-' + n.slice(1) : -n], ...S };
          asks.push({ at, why: 'middle', text: mid.text, options: [{ text: mid.text, set: { [a]: out[a] } }, { text: near.text, set: { [a]: { [near.side]: sure(P, v), ...S } } }, ...(fixed ? [] : both(a, lo, hi, first, what))] }); continue;
        }
        out[a] = { [near.side]: tied(P, v, what), ...sized() }; const { [near.side]: _, ...S } = out[a];
        asks.push({ at, why: 'near', text: t('own.ask.near', { at: what, d: txt(Math.abs(v - P.at)), plane: planeText(ownFor(R), P.plane) }), options: [{ text: t('own.ask.near', { at: what, d: txt(Math.abs(v - P.at)), plane: planeText(ownFor(R), P.plane) }), set: { [a]: out[a] } }, ...(mid ? [{ text: mid.text, set: { [a]: { [I]: [C.plane, r3((I === 'lo' ? lo : hi) - C.at)], ...S } } }] : []), ...(fixed ? [] : both(a, lo, hi, first, what))] });
      }
    }
    if (p.profile) out.profile = p.profile;
    const corner = (a, v) => { const [lo, hi] = p.box[a], c = '.' + a; return Math.abs(v - (lo + hi) / 2) < 0.02 ? [p.key + c + 'm', 0] : v - lo <= hi - v ? [p.key + c + '0', r3(v - lo)] : [p.key + c + '1', r3(v - hi)]; };
    const wa = AX.find((x) => x !== la && x !== ta), loop = (l) => l.map((q) => [corner(la, q[0]), corner(wa, q[1]), ...(q[2] ? [q[2]] : [])]);
    if (p.pts) out.pts = loop(p.pts); if (p.inner) out.inner = p.inner.map(loop);
    own.pieces.push(out);
    for (const a of AX) for (const [k, at] of [['0', p.box[a][0]], ['1', p.box[a][1]], ['m', (p.box[a][0] + p.box[a][1]) / 2]]) put(a, p.key + '.' + a + k, at, p.key);
  }

  R.groups.forEach((g, i) => {
    const key = 'b' + (i + 1), what = t('own.name.bolts', { n: i + 1 }), axes = AX.filter((a) => a !== g.axis), out = { key, axis: g.axis, ...(g.dir < 0 ? { dir: -1 } : {}) }, uniq = (l) => [...l].sort((p, q) => p - q).filter((v, k, s) => !k || v - s[k - 1] > 0.5), rows = [0, 1].map((k) => uniq(g.spots.map((s) => s[k])));
    const holders = g.through.map((q) => q.on).filter((k) => /^p\d/.test(k)), first = [...holders, 'joint', ...[...roles].reverse()];
    const grow = {}, way = (a) => { if (rows.some((l) => l.length < 2)) return ''; const s = axisText(R.place, a); return ' (' + s[0].toLowerCase() + s.slice(1) + ')'; };   // rows both ways: said which
    axes.forEach((a, k) => {
      const l = rows[k], n = l.length, step = n > 1 ? (l[n - 1] - l[0]) / (n - 1) : 0, even = l.every((v, j) => Math.abs(v - l[0] - j * step) < 0.05), mid = (l[0] + l[n - 1]) / 2, M = touching(a, mid, first, true);
      // held to the piece they go through: from its middle when they are in it, else from the side they are nearer
      const host = R.pieces.find((p) => p.key === holders[0]), from = host ? (Math.abs(l[0] - host.box[a][0]) <= Math.abs(host.box[a][1] - l[n - 1]) ? { plane: host.key + '.' + a + '0', at: host.box[a][0], lo: true } : { plane: host.key + '.' + a + '1', at: host.box[a][1] }) : null;
      const F = M ? { mid: sure(M, mid) } : from ? (from.lo ? { lo: [from.plane, far(what, l[0] - from.at, from.plane)] } : { hi: [from.plane, far(what, l[n - 1] - from.at, from.plane)] }) : (() => { const N = nearest(a, l[0], first); return { lo: [N.plane, far(what, l[0] - N.at, N.plane)] }; })();
      if (even) { out[k ? 'b' : 'a'] = { ...F, n: n > 1 ? number('rows', n, t('own.num.rows', { piece: what }) + way(a), { whole: true, min: 1 }) : 1, step: n > 1 ? number('step', step, t('own.num.step', { piece: what }) + way(a)) : 0 }; if (n > 1 && M && host && M.who === host.key) grow[a] = { host, l, ...out[k ? 'b' : 'a'] }; }
      else { const [kind, T] = Object.entries(F)[0], ref = kind === 'lo' ? l[0] : kind === 'hi' ? l[n - 1] : mid, base = typeof T[1] === 'number' ? T[1] : null; out[k ? 'b' : 'a'] = { at: l.map((v) => [T[0], base === null ? (v === ref ? T[1] : T[1] + (v > ref ? '+' : '-') + r3(Math.abs(v - ref))) : r3(base + v - ref)]) }; }
    });
    const skip = rows[0].flatMap((p, x) => rows[1].map((q, y) => (g.spots.some((s) => Math.abs(s[0] - p) <= 0.5 && Math.abs(s[1] - q) <= 0.5) ? null : [x, y]))).filter(Boolean); if (skip.length) out.skip = skip;
    const sizes = new Map(); for (const q of g.through) sizes.set(q.d, (sizes.get(q.d) || 0) + 1); const main = [...sizes].sort((p, q) => q[1] - p[1])[0][0];
    out.d = number('bolt', g.d, t('own.num.bolt'), { same: 'bolt' }); out.hole = number('hole', main, t('own.num.hole'), { same: 'hole' });
    if (g.open) { out.open = true; out.d = out.hole; } else { out.grade = g.grade; if (g.rod) out.rod = { proj: g.rod.proj, embed: g.rod.embed }; else { const most = Math.floor((g.length - g.grip) * 10 + 1e-6) / 10, over = most >= USUAL && most - USUAL < 4.9 ? USUAL : most; if (Math.abs(g.length / 5 - Math.round(g.length / 5)) < 1e-6 && over > 0 && Math.ceil((g.grip + over) / 5 - 1e-9) * 5 === g.length) out.over = over; else if (g.std) out.over = USUAL; else out.length = g.length; } if (g.shop) out.shop = true; }
    out.through = g.through.map((q) => ({ on: q.on, ...(q.wall !== undefined ? { wall: q.wall } : {}), ...(Math.abs(q.d - main) > 0.01 ? { hole: q.d } : {}), ...(q.slot ? { slot: q.slot } : {}) }));
    own.bolts.push(out);
    // a piece whose bolts are in its middle can be asked to grow with them
    for (const [a, q] of Object.entries(grow)) {
      const at = 'pieces.' + q.host.key + '.' + a, mine = own.pieces.find((p) => p.key === q.host.key), span = mine[a]; if (span.size === undefined || typeof q.n !== 'string') continue;
      const edge = r3(q.host.box[a][1] - q.l[q.l.length - 1]), opt = { text: t('own.ask.grow', { at: q.host.name }), set: { [a]: { ...span, size: '=(' + q.n.slice(1) + '-1)*' + q.step.slice(1) + '+' + txt3(2 * edge) } } };
      const had = asks.find((x) => x.at === at); if (had) { if (!had.options.some((o) => o.text === opt.text)) had.options.push(opt); } else asks.push({ at, why: 'middle', text: t('own.ask.size', { at: q.host.name }), options: [{ text: t('own.ask.size', { at: q.host.name }), set: { [a]: span } }, opt] });
    }
  });

  R.welds.forEach((w, i) => {
    const out = { on: w.on, kind: w.kind }; for (const k of ['both', 'field', 'all', 'groove', 'along', 'around']) if (w[k]) out[k] = w[k];
    if (w.size !== undefined) out.size = w.size > 0 ? number('weld', w.size, t('own.num.weld'), { same: 'weld' }) : 0;
    if (w.line) {   // held to the sides of its own piece, so that it grows with it
      const mine = w.on.filter((k) => /^p\d/.test(k)).reverse(), first = [...mine, 'joint', ...[...roles].reverse()];
      out.line = w.line.map((q) => q.map((v, k) => { const a = AX[k], P = touching(a, v, first) || touching(a, v, first, true) || [...planes[a]].filter((p) => mine.includes(p.who)).sort((p, r) => Math.abs(p.at - v) - Math.abs(r.at - v))[0] || nearest(a, v, first); return sure(P, v); }));
    }
    if (w.long !== undefined) { out.long = number('length', w.long, t('own.name.weld', { n: i + 1 })); asks.push({ at: 'welds.' + (i + 1), why: 'weld', text: t('own.ask.weld', { at: t('own.name.weld', { n: i + 1 }), d: txt(w.long) }), options: [] }); }
    own.welds.push(out);
  });
  for (const c of R.copes) { const X = nearest('x', c.x, ['support']), Z = nearest('z', c.z, ['support']); own.copes.push({ side: c.side, x: [X.plane, r3(c.x - X.at)], z: [Z.plane, r3(c.z - Z.at)] }); }
  if (!own.copes.length) delete own.copes;
  return { own, asks };

  /** The flange tips of the support on the beam's side, when the beam ends past them. */
  function tips(v) { const q = beam && planes.x.find((p) => p.plane === 'support.x1'); return q && q.at > 5 && v > q.at ? q : null; }
  /** The middle of a member across an axis, for a piece beside it. pair: another piece alike stands on the other side, as far from it. */
  function middleOf(p, a) {
    const [lo, hi] = p.box[a], M = planes[a].filter((q) => isMid(q) && roles.includes(q.who) && (q.at < lo || q.at > hi)); if (!M.length) return null;
    const pair = M.find((m) => R.pieces.some((q) => q !== p && q.thick[1] === p.thick[1] && (q.profile || '') === (p.profile || '') && AX.every((x) => { const [c, d] = q.box[x], [e, f] = x === a ? [2 * m.at - hi, 2 * m.at - lo] : p.box[x]; return Math.abs(c - e) < 0.1 && Math.abs(d - f) < 0.1; })));
    return { ...(pair || M[0]), pair: !!pair };
  }
  /**
   * The pieces with what each goes out welded to, in an order that has each after what it is on. A loose piece with a shop weld goes with what it is welded to: a
   * member before a piece. Of pieces welded to each other only, the one bolted to the support carries the others, or else to the beam.
   */
  function carried() {
    const by = new Map(R.pieces.map((p) => [p.key, p])), on = new Map(R.pieces.map((p) => [p.key, p.on])), done = new Set(R.pieces.filter((p) => p.on).map((p) => p.key)), asked = new Set();
    const leads = (k, to) => { for (let n = 0; k && n < 99; n++) { if (k === to) return true; k = on.get(k); } return false; };
    const with_ = (p) => R.welds.filter((w) => !w.field && w.on.includes(p.key)).map((w) => w.on.find((k) => k !== p.key)), bolted = (p, to) => R.groups.some((g) => !g.open && g.through.some((q) => q.on === p.key) && g.through.some((q) => to.includes(q.on)));
    for (let left = R.pieces.filter((p) => !done.has(p.key)); left.length; left = left.filter((p) => !done.has(p.key))) {
      let hit = false;
      for (const p of left) { const to = with_(p), k = to.find((x) => roles.includes(x)) || to.find((x) => done.has(x) && !leads(x, p.key)); if (!k) continue; on.set(p.key, k); done.add(p.key); asked.add(p.key); hit = true; }
      if (!hit) done.add((left.find((p) => with_(p).length && bolted(p, roles.slice(-1))) || left.find((p) => with_(p).length && bolted(p, roles)) || left.find((p) => with_(p).length) || left[0]).key);
    }
    const out = [], had = new Set(roles); for (let n = -1; out.length !== n;) { n = out.length; for (const p of R.pieces) if (!had.has(p.key) && (!on.get(p.key) || had.has(on.get(p.key)))) { had.add(p.key); out.push({ ...p, on: on.get(p.key) }); } }
    for (const p of out) if (asked.has(p.key)) { const text = t('own.ask.on', { at: p.name, to: roles.includes(p.on) ? roleText(p.on) : by.get(p.on).name }); asks.push({ at: 'pieces.' + p.key + '.on', why: 'on', text, options: [{ text, set: { on: p.on } }, { text: t('own.ask.alone', { at: p.name }), set: { on: undefined } }] }); }
    return out;
  }
  /** Held to the nearest face on both sides: the piece grows with what is there. */
  function both(a, lo, hi, first, what) {
    const A = nearest(a, lo, first), B = [...planes[a]].filter((p) => !isMid(p) && p.at > A.at + 1).sort((p, q) => Math.abs(p.at - hi) - Math.abs(q.at - hi))[0]; if (!B) return [];
    return [{ text: t('own.ask.both', { at: what }), set: { [a]: { lo: [A.plane, r3(lo - A.at)], hi: [B.plane, r3(hi - B.at)] } } }];
  }
}
/** An axis of the joint, in words. */
export const axisText = (place, a) => t('own.axis.' + (place === 'foot' || place === 'top' || place === 'pair' ? place : 'beam') + '.' + a);
/** What a size along an axis is called: at a column's foot the first axis goes up. */
export const sizeKey = (place, a) => (place === 'foot' || place === 'top' ? 'own.num.foot.' + a : place === 'pair' && a === 'x' ? 'own.num.pair.x' : 'own.num.' + a);
const txt3 = (v) => String(r3(v));
const ownFor = (R) => ({ name: '', place: R.place, made: Object.fromEntries(ROLES[R.place].map((r) => [r, R.D.get(R.roles[r])?.profile.name])), pieces: R.pieces, bolts: [], nums: [] });

/** The same definition with another answer for one side of a piece: `option` of the ask at `at`. */
export function answer(own, at, option) {
  const [what, key] = at.split('.'); if (what === 'ends') return { ...own, ends: { ...own.ends, ...structuredClone(option.set) } };
  return { ...own, pieces: own.pieces.map((p) => (p.key === key ? { ...p, ...structuredClone(option.set) } : p)) };
}
