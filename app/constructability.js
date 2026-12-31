/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — rule ids and problem codes; the words the person reads come from the language file (cons.*) */
/**
 * constructability.js — the things an experienced detailer catches (0.8 round 2, EG.43). No DOM: tests/bin/test-constructability.mjs
 * runs it in Node. Rules in Problems, building on the spacing and edge warnings DetailCraft's connections already give (EN 1993-1-8 Table 3.3).
 *
 *   constructability(state, built, opts) → [problem]
 *   constructSteps(state, built, opts)       the same as a generator that stops after each joint, for who has other things to do in between (late-checks.js): its
 *                                            return value is the list; what it has worked out before it is left stays in opts.cache. opts.marks: the marks, when who
 *                                            calls has them, for the bolts no connection made
 *
 * Six rules:
 *   cons.access   a bolt or nut a wrench cannot reach: the socket's cylinder, outward for the socket's length from the head's bearing face or the nut's outer
 *                 face, runs into another part (the beam's web or flange, the column's other flange, a plate). Every bolt is looked at: also those of
 *                 frames, stairs and the ones put in by hand (cons-gens.js), but for loose ones through one piece only, which are counted in a note.
 *   cons.bolts    bolts so close that the socket over one touches the head of the next.
 *   cons.weld     fillet weld sizes outside the limits of AISC 360-16 J2.2b and Table J2.4: the smallest by the thinner part's thickness
 *                 (3 mm to 6.35 mm thick, 5 mm to 12.7, 6 mm to 19.05, 8 mm above) and, along an edge of material under 6.35 mm, no bigger than
 *                 the material, else 1.6 mm less. A weld that says its edge and face (a clip angle's to the column, along the leg's edge onto a flange
 *                 or web) takes the smallest from the thinner of the two and the biggest from the edge it runs along.
 *   cons.water    a hollow section that holds water or cannot be galvanised: an open upper end of an upright or sloping tube (rain runs in), and a
 *                 tube closed at both ends (it needs a vent and a drain hole: hot-dip galvanising practice, ISO 14713-2).
 *
 * The wrench numbers are typical, not a catalogue's, and can be changed: a heavy hex nut is about 1.7·d across flats, so about 1.96·d across corners;
 * the socket adds a wall of `socketWall` mm to that and is `socketLength` mm long. Defaults: 60 mm long, 4 mm wall (an impact socket). A bolt tightened
 * by hand with a spanner needs less room; one tightened by a bigger tool, more.
 *
 *   cons.swing    a beam that is longer than the room between its supports, has no play there, or cannot be turned in between them (cons-swing.js).
 *
 *   cons.weldaccess  a fillet weld the welder cannot reach (0.8 round 3). The model does not keep a weld's line in space, so only an all-round fillet
 *                 weld (an end plate, a base plate, a mitre plate: the weld runs round the member's section where the plate meets it) is located: its
 *                 line is the member's section outline at the end nearest the plate. A fillet is made with the torch on the bisector of the angle it
 *                 fills (half way between the member's outer face and the plate's face, 45° to each), so from each point of the line, every 20 mm,
 *                 a cylinder of `torchRadius` (a gun nozzle is 16 to 22 mm across) runs out along that bisector, from where it first clears both faces of the fillet (radius × √2) for `torchReach` mm; if it meets the member's
 *                 own flange or another part, the weld there is blocked. Typical numbers, not a standard's: ask the fabricator for the process and nozzle.
 */
import { solidsHeld, seesOf, depthIn, solidIndex } from './clash.js';
import { Prints, rodMeets, boxOfRod } from './cons-print.js';
import { mainOf, endAt, kindHas, kindAsk } from './conn-kinds.js';
import { hardware } from './bolt-size.js';
import { someLoose, looseJoints, alikeLines } from './cons-gens.js';   // the bolts no connection made
import { linesMeet } from './cons-rays.js';   // steel of any thickness across a socket
import { swingSteps } from './cons-swing.js';   // can a beam be brought in between its supports
import { markParts } from './marks.js';
import { markOpts } from './mark-rules.js';
import { add3 as add, cross3 as cross, dot3 as dot, scale3 as mul, sub3 as sub } from './geom-vec.js';   // shared helpers (0.11 PERF.74; tools/perf/util-copies.mjs)
import { endX } from './geom.js';

export const CONS_DEFAULTS = Object.freeze({ socketLength: 60, socketWall: 4, nutRatio: 0.8, headRatio: 0.65, cornersRatio: 1.96, torchRadius: 10, torchReach: 30, rules: ['access', 'bolts', 'weld', 'weldaccess', 'water', 'swing'] });
const unit = (a) => { const n = Math.hypot(...a) || 1; return mul(a, 1 / n); };
const r1 = (v) => Math.round(v * 10) / 10;

/** Two vectors across an axis. */
function perp(a) {
  const h = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = unit(cross(a, h));
  return [u, cross(a, u)];
}

/**
 * Do two welded parts lie face on face? AISC 360 J2.2b (b) limits a fillet along the edge of a part, which is a lap joint; a T joint (an
 * end plate, a base plate, a shear tab on a flange, a stiffener) has no such limit. An angle is taken to lie on its leg.
 */
function laps(a, b) {
  if (!a?.frame || !b?.frame) return false;
  if (a.profile.kind === 'L' || b.profile.kind === 'L') return true;
  const flat = (p) => p.profile.kind === 'PL' || p.profile.kind === 'FLAT';
  if (!flat(a)) [a, b] = [b, a];
  if (!flat(a)) return false;
  const n = a.frame.v, t2 = a.profile.t / 2, mid = (p) => p.frame.o.map((x, i) => x + p.frame.x[i] * p.length / 2 + p.frame.v[i] * (p.voff || 0));
  const d = sub(mid(a), mid(b)), touch = (at, half) => Math.abs(Math.abs(at) - half - t2) < 2;
  if (flat(b)) return Math.abs(dot(n, b.frame.v)) > 0.999 && touch(dot(d, b.frame.v), b.profile.t / 2);
  const { width, depth, tw, kind } = b.profile, u = dot(d, b.frame.u), v = dot(d, b.frame.v);
  if (Math.abs(dot(n, b.frame.v)) > 0.999) return touch(v, depth / 2);
  return Math.abs(dot(n, b.frame.u)) > 0.999 && Math.abs(v) < depth / 2 && (touch(u, width / 2) || ((kind === 'I' || kind === 'T' || kind === 'Z') && touch(u, tw / 2)));
}

/** Does a point lie inside the OBB of a solid (with margin)? */
function inBox(S, p, m = 2) {   // the same sums as dot(sub(p, c), axis), without a vector per call
  const c = S.box.c, ax = S.box.ax, h = S.box.h, x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
  for (let i = 0; i < 3; i++) { const a = ax[i]; if (Math.abs(x * a[0] + y * a[1] + z * a[2]) > h[i] + m) return false; }
  return true;
}

const REF = (b) => (b.conn ? { kind: 'conn', id: b.conn } : b.loose ? { kind: 'bolt', id: b.loose } : b.stair ? { kind: 'stair', id: b.stair } : null);

export function constructability(state, built, opts = {}) {
  const run = constructSteps(state, built, opts);
  for (;;) { const r = run.next(); if (r.done) return r.value; }
}

const AT_ONCE = 80, KEPT = 20000;   // answers kept that the last run did not ask for (an undo asks for them again)
export function* constructSteps(state, built, optsIn = {}) {
  const o = { ...CONS_DEFAULTS, ...optsIn };
  const on = new Set(o.rules);
  const out = [], source = { kind: 'engine', name: 'detailcraft.constructability' };
  // the steel and the grid of its boxes, a stretch at a time: the list is solidsHeld()'s, and `within` gives its order
  const S = [], held = [], bare = { ...state, footings: [] };
  for (let i = 0; i < built.parts.length; i += AT_ONCE) { for (const q of solidsHeld(bare, { parts: built.parts.slice(i, i + AT_ONCE) }, null)) (q.only ? held : S).push(q); yield; }
  for (const q of held) S.push(q);
  const index = solidIndex(S, { first: 0 });   // 0.10 FX.144: a sample point meets only the few solids whose box holds it
  for (let i = 0; i < S.length; i += AT_ONCE) { index.grow(AT_ONCE); yield; }
  const byPartId = new Map();   // the first solid of an id, as S.find gave it
  for (const q of S) if (!byPartId.has(q.id)) byPartId.set(q.id, q);
  // The answers of joints and welds, by what each hangs on (cons-print.js): equal joints are worked out once, and with `optsIn.cache` (a Map the caller keeps) an edit
  // works out only what it touched. Other options change the answer, so they clear it.
  const cache = optsIn.cache instanceof Map ? optsIn.cache : new Map();
  const optKey = JSON.stringify({ ...o, cache: undefined, marks: undefined });
  if (cache.get('opts') !== optKey) { cache.clear(); cache.set('opts', optKey); cache.set('prints', new Prints()); cache.set('joints', new Map()); cache.set('welds', new Map()); cache.set('swings', new Map()); }
  const prints = cache.get('prints'), joints = cache.get('joints'), weldsKept = cache.get('welds'), swings = cache.get('swings'), asked = new Set();
  const partLabel = (id) => id;
  const discs = new Map(), fine = Array.from({ length: Math.ceil(o.socketLength / FINE) + 1 }, (_, i) => Math.min(o.socketLength, i * FINE));
  const push = (code, severity, vars, about, key, words = '') => out.push({ id: 'cons:' + code + ':' + key, code: 'cons.' + code, severity, msg: { key: 'cons.prob.' + code + (words && '-' + words), vars }, about, source });

  if (on.has('access') || on.has('bolts')) {
    const seats = new Map(state.connections.filter((c) => c.type === 'joistseat').map((c) => [c.id, c.joist]));   // their bolts are under the joist's chord: the nut is turned, below the beam's flange
    const byConn = new Map();
    for (const b of built.bolts) {
      if (b.kind !== 'BOLT' || !b.conn || !b.head || !b.axis) continue;
      if (!byConn.has(b.conn)) byConn.set(b.conn, []);
      byConn.get(b.conn).push(b);
    }
    for (const [conn, list] of byConn) {
      const { hits, worst } = jointAnswer(conn, list);
      if (on.has('access')) for (const h of hits) if (h.side !== 'head' || !seats.has(conn) || (h.part !== seats.get(conn) && h.part !== seats.get(conn) + '.2') || hits.some((q) => q.side === 'nut')) push('access', 'warning', { conn, n: h.n, side: h.side, part: partLabel(h.part), free: r1(h.free), need: o.socketLength }, [{ kind: 'conn', id: conn }], conn + ':' + h.side + ':' + h.part);
      if (on.has('bolts') && worst) push('bolts', 'warning', { conn, spacing: r1(worst.lat), need: r1(worst.need), d: worst.d }, [{ kind: 'conn', id: conn }], conn);
      yield;
    }
    if (someLoose(built)) {   // a generator's, a stair's and those put in by hand (cons-gens.js): equal joints are one line
      const marks = optsIn.marks || markParts(built, markOpts(state)), { joints: list, out: left } = yield* looseJoints({ state, built, marks }), met = [], close = [], markOf = (id) => marks.partMark.get(id) || id; yield;
      for (const j of list) {
        const { hits, worst } = jointAnswer(undefined, j.bolts);
        for (const h of hits) met.push({ joint: j, ...h });
        if (worst) close.push({ joint: j, n: j.bolts.length, free: worst.lat, need: worst.need, d: worst.d });
        yield;
      }
      const whose = (l) => l.joint.pieces.join('+') + (l.joint.key.match(/#\d+$/)?.[0] || '');
      if (on.has('access')) {
        for (const l of alikeLines(met, markOf)) push('access', 'warning', { n: l.n, all: l.all, k: l.k, joined: l.joint.joined, where: l.where, part: l.mark, free: r1(l.free), need: o.socketLength }, l.joint.about, 'gen:' + whose(l) + ':' + l.side + ':' + l.part, (l.all === 1 ? 'gen-one-' : 'gen-') + l.side);
        if (left.length) push('access', 'note', { n: left.length }, left.slice(0, 20).map((b) => ({ kind: 'bolt', id: b.loose })), 'gen:out', 'gen-out');
      }
      if (on.has('bolts')) for (const l of alikeLines(close, markOf)) push('bolts', 'warning', { n: l.n, k: l.k, joined: l.joint.joined, where: l.where, spacing: r1(l.free), need: r1(l.need), d: l.d }, l.joint.about, 'gen:' + whose(l), 'gen');
    }
  }
  if (on.has('weld')) {
    const full = new Set((state.gens || []).filter((g) => g.kind === 'tank').flatMap((g) => Object.entries(g.made?.w || {}).filter(([k]) => /^[HEL]/.test(k)).flatMap(([, l]) => l)));   // the laps of a tank's bottom: its standard asks for a fillet as large as the plate is thick, and its sheet says so (AISC 360 J2.2b lets a drawing ask for that)
    const groups = new Map();   // the same size on the same thickness is one problem naming every connection that has it
    let k = 0;
    for (const w of built.welds || []) {
      if (++k % 200 === 0) yield;
      if (w.kind !== 'fillet' || !w.size) continue;
      const th = (id) => { const p = built.byId.get(id); const pr = p?.profile; if (!pr) return null; const t = pr.t ?? Math.min(pr.tf ?? Infinity, pr.tw ?? Infinity); return Number.isFinite(t) ? t : null; };
      const ts = w.edge ? [w.edge, w.face] : (w.between || []).map(th).filter((t) => t != null);
      if (!ts.length) continue;
      const thin = Math.min(...ts), along = w.edge || thin;   // along: the part whose edge the fillet runs on
      const min = thin <= 6.35 ? 3 : thin <= 12.7 ? 5 : thin <= 19.05 ? 6 : 8;
      const max = along < 6.35 || full.has(w.hand) ? along : along - 1.6;
      const which = w.size < min - 1e-6 ? 'min' : w.size > max + 1e-6 && laps(...w.between.map((id) => built.byId.get(id))) ? 'max' : null;
      if (!which) continue;
      const said = which === 'max' ? along : thin, key = which + ':' + w.size + ':' + r1(said);
      if (!groups.has(key)) groups.set(key, { which, size: w.size, limit: which === 'min' ? min : r1(max), t: r1(said), conns: new Set() });
      groups.get(key).conns.add(w.conn || w.member || w.stair || w.plant || w.hand);   // FX.852: a weld between members belongs to its main part
    }
    for (const [key, g] of groups) push('weld', 'warning', { n: g.conns.size, conns: [...g.conns].slice(0, 6).join(', '), size: g.size, limit: g.limit, t: g.t, which: g.which }, [...g.conns].filter((id) => !/^w\d/.test(id)).map((id) => ({ kind: /^m\d/.test(id) ? 'member' : /^s\d/.test(id) ? 'stair' : /^y\d/.test(id) ? 'weld' : 'conn', id })), key);
  }
  if (on.has('weldaccess')) {
    const groups = new Map();
    // of a rolled member the piece the other part is at, or, for a joint of one rolled to one arc, the bar it is made to
    const off = (q, c) => { const d = sub(c, q.box.c); return Math.hypot(...q.box.ax.map((a, i) => Math.max(0, Math.abs(dot(d, a)) - q.box.h[i]))); };
    const partOf = (id, conn, other) => { const q = byPartId.get(id); if (!q?.open) return q; const L = S.filter((s) => s.id === id && seesOf(s, conn)), c = byPartId.get(other)?.box.c; return c ? L.reduce((m, s) => (!m || off(s, c) < off(m, c) ? s : m), null) : L[0]; };
    for (const w of built.welds || []) {
      if (w.kind !== 'fillet' || !w.allRound || !w.between || w.between.length < 2 || !w.conn) continue;
      const [A, B] = [[0, 1], [1, 0]].map(([i, j]) => partOf(w.between[i], w.conn, w.between[j]));
      if (!A || !B || !A.loops?.[0]) continue;
      const trial = weldAnswer(w, A, B);
      yield;
      const { blocked, total, free } = trial, by = trial.byId === null ? null : byPartId.get(trial.byId);
      if (!blocked || !by) continue;
      const key = w.conn + ':' + by.id;
      const g = groups.get(key) || { conn: w.conn, part: by.id, blocked: 0, total: 0, free: Infinity, size: w.size, where: w.where };
      g.blocked += blocked; g.total += total; g.free = Math.min(g.free, free);
      groups.set(key, g);
    }
    for (const g of groups.values()) push('weldaccess', 'warning', { conn: g.conn, part: partLabel(g.part), pct: Math.round(100 * g.blocked / g.total), free: r1(g.free), need: o.torchReach, size: g.size, where: g.where || '' }, [{ kind: 'conn', id: g.conn }], g.conn + ':' + g.part);
  }
  if (on.has('water')) {
    const closed = new Set(), vented = new Set(); let k = 0;   // vented: shut by a plate with a hole in it for air or water
    for (const c of state.connections) {
      if (++k % 50 === 0) yield;
      if (kindHas(c, 'closes') && !c.extra?.adds) (kindAsk(c, 'vents', c) ? vented : closed).add(mainOf(c) + ':' + endAt(state, c, mainOf(c)));
    }
    /** Has this piece an opening as wide as the tube: a flange with its bore, a rolled plate with the hole of a pipe. The tube goes through it, and it shuts nothing. */
    const lets = (id, p) => { const q = built.byId.get(id), m = q && state.members.find((x) => x.id === q.member), wide = (l) => { const x = l.map((v) => v[0]); return Math.max(...x) - Math.min(...x); }; return !!m && (!!m.shell?.ops?.some((o) => o.d >= p.width - 1) || !!m.outline?.inner?.some((l) => wide(l) >= p.width - 1)); };
    for (const w of built.welds) {   // an end welded all round by hand to another piece is shut by it (a truss's web on its chord)
      if (!w.hand || !w.allRound || !w.path?.length) continue;
      const mid = [0, 1, 2].map((k) => { const v = w.path.map((q) => q[k]); return (Math.min(...v) + Math.max(...v)) / 2; });
      for (const id of w.between) {
        const m = built.byId.get(id), p = m?.profile; if (!p || (p.kind !== 'RHS' && p.kind !== 'CHS') || w.between.some((o) => o !== id && lets(o, p))) continue;
        for (const e of ['start', 'end']) if (Math.hypot(...m[e].map((v, k) => v - mid[k])) < Math.max(p.width, p.depth)) closed.add(id + ':' + e);
      }
    }
    for (const m of state.members) {
      if (++k % 200 === 0) yield;
      const p = built.byId.get(m.id)?.profile;
      if (!p || (p.kind !== 'RHS' && p.kind !== 'CHS') || (p.kind === 'CHS' && p.t >= p.D / 2 - 0.2)) continue;   // a solid round bar (rod-section.js) holds no water
      const dz = m.end[2] - m.start[2], len = Math.hypot(m.end[0] - m.start[0], m.end[1] - m.start[1], dz);
      if (len < 1) continue;
      const upper = dz >= 0 ? 'end' : 'start', lower = upper === 'end' ? 'start' : 'end';
      const slope = Math.asin(Math.abs(dz) / len) * 180 / Math.PI;
      const upClosed = closed.has(m.id + ':' + upper), lowClosed = closed.has(m.id + ':' + lower);
      if (upClosed && lowClosed) out.push({ id: 'cons:water:' + m.id + ':closed', code: 'cons.water', severity: 'note', msg: { key: 'cons.prob.water-closed', vars: { member: m.id, kind: 'closed' } }, about: [{ kind: 'member', id: m.id }], source });
      else if (!upClosed && !vented.has(m.id + ':' + upper) && slope > 10) push('water', 'note', { member: m.id, kind: 'open' }, [{ kind: 'member', id: m.id }], m.id + ':open');
    }
  }
  if (on.has('swing')) {
    const list = yield* swingSteps({ state, built, marks: optsIn.marks || markParts(built, markOpts(state)) }, (id) => byPartId.get(id), swings, prints, asked), r2 = (v) => Math.round(v * 100) / 100;
    for (const q of list) push('swing', q.find === 'long' ? 'warning' : 'note', { mark: q.mark, n: q.n, where: q.where, ...(q.find === 'tight' ? { marks: q.marks } : {}), l: r2(q.L), b: r2(q.B), play: r2(Math.abs(q.play)), ...(q.D ? { d: r2(q.D) } : {}) }, q.ids.slice(0, 50).map((id) => ({ kind: 'member', id })), (q.find === 'tight' ? '' : q.ids[0] + ':') + q.find, q.find + (q.advice ? '-' + q.advice : ''));
  }
  for (const kept of [joints, weldsKept, swings]) if (kept.size > asked.size + KEPT) for (const k of kept.keys()) if (!asked.has(k)) kept.delete(k);
  return out;

  /** The bolts of one joint: the parts a socket meets on each side, and the two bolts that are too close. */
  function jointAnswer(conn, list) {
    const org = list[0].head, rods = [], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    let reach = 0, sig = conn ? 'j' : 'k';
    for (const b of list) {
      const ax = unit(b.axis), H = hardware(b), corners = H ? H.corners : o.cornersRatio * b.d, Rs = corners / 2 + o.socketWall, nutT = H ? H.nut + H.washer : o.nutRatio * b.d;
      const sides = on.has('access') ? [
        { side: 'head', from: add(b.head, mul(ax, -2 - (b.pack?.head || 0))), dir: mul(ax, -1) },
        { side: 'nut', from: add(b.head, mul(ax, b.grip + (b.pack?.nut || 0) + nutT + 2)), dir: ax },
      ] : [];
      for (const sd of sides) {
        rods.push({ ...sd, Rs, here: [] });
        const b3 = boxOfRod(sd.from, sd.dir, o.socketLength); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], b3[0][i] - Rs); hi[i] = Math.max(hi[i], b3[1][i] + Rs); }
        reach = Math.max(reach, Math.hypot(...sub(sd.from, org)) + o.socketLength + Rs + 5);
      }
      sig += '|' + [...b.head.map((v, i) => Math.round((v - org[i]) * 100)), ...ax.map((v) => Math.round(v * 1e6)), ...[b.d, b.grip, b.pack?.head || 0, b.pack?.nut || 0, H ? H.corners : 0, nutT].map((v) => Math.round(v * 100))].join();
    }
    // only the steel each socket's cylinder can be in, in the list's order; a joint of a member rolled to one arc: with the bar it is made to
    const about = rods.length ? index.within(lo, hi, 3).filter((q) => !((q.only || q.but) && !seesOf(q, conn))) : [];
    for (const w of rods) w.here = about.filter((q) => rodMeets(q, w.from, w.dir, o.socketLength, w.Rs));
    const near = [...new Set(rods.flatMap((q) => q.here))], no = new Map(near.map((q, i) => [q, i]));
    const key = sig + near.map((q, i) => '|' + prints.solid(q, org, org, reach) + same(near, i)).join('') + rods.map((q) => '|' + q.here.map((s) => no.get(s))).join('');
    let a = joints.get(key);
    asked.add(key);
    if (!a) {
      const hits = new Map();   // side|part → { n, free }
      for (const { side, from, dir, Rs, here } of rods) {
        if (!here.length) continue;
        const f = conn ? firstMet(here, from, dir, Rs) : anyMet(here, from, dir, Rs);
        if (!f || (!conn && f.s >= o.socketLength)) continue;
        const k = side + '|' + f.q.id, h = hits.get(k) || { n: 0, free: Infinity, side, at: no.get(f.q) };
        h.n++; h.free = Math.min(h.free, f.s);
        hits.set(k, h);
      }
      joints.set(key, a = { hits: [...hits.values()], worst: on.has('bolts') ? tooClose(list) : null });
    }
    return { worst: a.worst, hits: a.hits.map((h) => ({ ...h, part: near[h.at].id })) };
  }
  /** The same for the bolts no connection made: also steel too thin to be met by looking every so often (cons-rays.js), and how far out it is. Those of connections, looked at at every quarter
      of the socket, keep the answers people have. */
  function anyMet(here, from, dir, Rs) {
    const [u, v] = perp(dir), f = firstMet(here, from, dir, Rs, fine), r = linesMeet(here, disc(Rs).map(([a, b]) => [0, 1, 2].map((i) => from[i] + u[i] * a + v[i] * b)), dir, o.socketLength);
    if (f) f.s = justMet(f, here, from, dir, Rs);
    return r && (!f || r.s < f.s) ? r : f;
  }
  /** Where the solid met by looking every FINE mm begins, to a millimeter. */
  function justMet(f, here, from, dir, Rs) {
    for (let s = Math.max(0, Math.floor(f.s - FINE) + 1); s < f.s; s++) { const q = firstMet(here, from, dir, Rs, [s]); if (q) { f.q = q.q; return s; } }
    return f.s;
  }
  /** A grid over the socket's disc, an eighth of its radius apart: fine enough to meet a 6 mm web for bolts up to 36 mm; one per radius. */
  function disc(Rs) {
    let pts = discs.get(Rs);
    if (!pts) {
      const step = Math.max(2.5, Rs / 8); pts = [[0, 0]];
      for (let gx = -Rs; gx <= Rs; gx += step) for (let gy = -Rs; gy <= Rs; gy += step) if ((gx || gy) && gx * gx + gy * gy <= Rs * Rs) pts.push([gx, gy]);
      discs.set(Rs, pts);
    }
    return pts;
  }
  /** The first solid a socket of radius Rs meets, going out from the bolt; at: how far out it is looked at. */
  function firstMet(here, from, dir, Rs, at = [0, 1, 2, 3, 4].map((k) => o.socketLength * k / 4)) {
    const [u, v] = perp(dir), p = [0, 0, 0], pts = disc(Rs);
    for (const s of at) {
      const x = from[0] + dir[0] * s, y = from[1] + dir[1] * s, z = from[2] + dir[2] * s;
      for (const [gx, gy] of (s === 0 ? [[0, 0]] : pts)) {
        p[0] = x + (u[0] * gx + v[0] * gy); p[1] = y + (u[1] * gx + v[1] * gy); p[2] = z + (u[2] * gx + v[2] * gy);
        for (const q of here) if (inBox(q, p) && depthIn(q, p) > 0.5) return { q, s };
      }
    }
    return null;
  }
  function tooClose(list) {
    let worst = null;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], c = list[j], A = unit(a.axis), C = unit(c.axis);
      if (Math.abs(dot(A, C)) < 0.999) continue;
      const sameSide = dot(A, C) > 0;
      const dv = sub(c.head, a.head), along = dot(dv, A), lat = Math.hypot(...sub(dv, mul(A, along)));
      const wide = (q) => hardware(q)?.corners || q.d * o.cornersRatio, need = wide(a) / 2 + o.socketWall + wide(c) / 2;
      const headH = o.headRatio * Math.max(a.d, c.d);
      if (sameSide && Math.abs(along) <= headH + 1 && lat < need - 1e-6 && (!worst || lat < worst.lat)) worst = { lat, need, d: Math.max(a.d, c.d) };
      if (!sameSide && Math.abs(along - b2grip(a)) <= headH + 1 && lat < need - 1e-6 && (!worst || lat < worst.lat)) worst = { lat, need, d: Math.max(a.d, c.d) };
    }
    return worst;
  }
  /** The all-round fillet of A on B: how many of its places the torch cannot come to, and what stands nearest in its way. */
  function weldAnswer(w, A, B) {
    // the end of the member nearest the plate; the direction away from the plate along the member
    const atStart = Math.hypot(...sub(A.frame.o, B.box.c)) <= Math.hypot(...sub(add(A.frame.o, mul(A.frame.x, A.L)), B.box.c));
    const lx = atStart ? 0 : A.L, away = atStart ? A.frame.x : mul(A.frame.x, -1);
    const x = (u, v) => (A.ends ? endX(A.ends, atStart ? 'start' : 'end', u, v) : lx);   // an end cut on a slope: where the steel ends at that place
    const world = (u, v) => add(add(A.frame.o, mul(A.frame.x, x(u, v))), add(mul(A.frame.u, u), mul(A.frame.v, v + A.voff)));
    const off = (u, v) => (A.ends ? unit(add(away, mul(add(mul(A.frame.u, x(u + 0.5, v) - x(u - 0.5, v)), mul(A.frame.v, x(u, v + 0.5) - x(u, v - 0.5))), atStart ? -1 : 1))) : away);   // square to the plate
    const s0 = o.torchRadius * Math.SQRT2 + 1;   // where the nozzle's side first clears both faces of the fillet, if they are square
    const org = add(A.frame.o, mul(A.frame.x, lx)), R = Math.max(...A.loops.flat().map(([u, v]) => Math.hypot(u, v + A.voff))) + s0 + o.torchReach + 2 * o.torchRadius + 5;
    const ends = A.ends ? A.loops.flat().map(([u, v]) => (x(u, v) - lx) * (atStart ? 1 : -1)) : [0], lo = Math.min(...ends), hi = Math.max(...ends), slope = hi - lo > 0.01, reach = slope ? R + Math.max(Math.abs(lo), Math.abs(hi)) : R;   // on a slope the weld goes up along the member: the steel beside all of it
    const near = index.within(org, org, reach).filter((q) => q.id !== B.id && !((q.only || q.but) && !seesOf(q, w.conn)) && (slope ? rodMeets(q, add(org, mul(away, lo)), away, hi - lo + s0 + o.torchReach + 2 * o.torchRadius, R) : rodMeets(q, org, away, 0, R)));   // the steel within the torch's reach of the weld
    const key = 'w' + atStart + (w.outside ? 'o' : '') + '|' + prints.solid(A, org, org, reach) + near.map((q, i) => '|' + prints.solid(q, org, org, reach) + same(near, i) + (q === A)).join('');
    let a = weldsKept.get(key);
    asked.add(key);
    if (!a) weldsKept.set(key, a = torchTrial(A, off, world, near, w.outside));
    return { blocked: a.blocked, total: a.total, free: a.free, byId: a.at < 0 ? null : near[a.at].id };
  }
  /** outside: the weld says that it runs round the outside of a tube only, so no torch has to go in. */
  function torchTrial(A, off, world, near, outside) {
    let blocked = 0, total = 0, free = Infinity, at = -1;
    const rings = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    for (const loop of outside ? A.loops.slice(0, 1) : A.loops) {
      for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
        const a = loop[j], b = loop[i], e = [b[0] - a[0], b[1] - a[1]], len = Math.hypot(e[0], e[1]);
        if (len < 1e-6 || (len < 5 && loop === A.loops[0] && hollow(loop, j) && hollow(loop, i))) continue;   // the rounding between web and flange: the torch comes there from the corner, and the places beside it are looked at
        const steps = Math.max(1, Math.min(40, Math.round(len / 20)));
        let nrm = [e[1] / len, -e[0] / len];
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n0 = off(...mid), e3 = add(mul(A.frame.u, e[0] / len), mul(A.frame.v, e[1] / len)), away = A.ends ? unit(sub(n0, mul(e3, dot(n0, e3)))) : n0;   // across this side of the section: leaning along it, the nozzle would go into the member
        // the outward side is the one that leaves the member's section
        const probe = world(mid[0] + nrm[0] * 0.8, mid[1] + nrm[1] * 0.8);
        const inside = (pt) => depthIn(A, add(pt, mul(away, 0.01))) > 0 || depthIn(A, pt) > 0;
        if (inside(probe)) nrm = [-nrm[0], -nrm[1]];
        const outW = add(mul(A.frame.u, nrm[0]), mul(A.frame.v, nrm[1]));
        const dir = unit(add(outW, away)), s0 = o.torchRadius * Math.sqrt(2 / (1 + dot(outW, away))) + 1;   // midway between the member's face and the plate's face
        const [pu, pv] = perp(dir);
        for (let k = 0; k < steps; k++) {
          const f = (k + 0.5) / steps, p0 = world(a[0] + e[0] * f, a[1] + e[1] * f);
          total++;
          let hit = null;
          const from = add(p0, mul(dir, s0)), here = near.filter((q) => rodMeets(q, from, dir, o.torchReach, o.torchRadius));
          if (here.length) for (let s = s0; s <= s0 + o.torchReach && !hit; s += 5) {
            for (const [gx, gy] of rings) {
              const pt = add(add(p0, mul(dir, s)), add(mul(pu, gx * o.torchRadius), mul(pv, gy * o.torchRadius)));
              for (const q of here) if (inBox(q, pt) && depthIn(q, pt) > 0.5) { hit = { q, s }; break; }
              if (hit) break;
            }
          }
          if (hit) { blocked++; if (hit.s < free) { free = hit.s; at = near.indexOf(hit.q); } }
        }
      }
    }
    return { blocked, total, free, at };
  }
}
/** Does the outline turn inward at its corner i? */
const hollow = (loop, i) => { const n = loop.length, [p, q, r] = [loop[(i + n - 1) % n], loop[i], loop[(i + 1) % n]], turn = (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]); let area = 0; loop.forEach((a, k) => { const b = loop[(k + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }); return turn * area < 0; };
/** Which of the list before it has its id: the pieces of one rolled member count as one. */
const same = (list, i) => { const k = list.findIndex((q) => q.id === list[i].id); return k < i ? '=' + k : ''; };
const FINE = 5;
const b2grip = (b) => b.grip + 0;
