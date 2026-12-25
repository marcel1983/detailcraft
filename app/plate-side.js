/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plate-side.js — on which side of a beam's web its end is held when a single plate, angle or tee holds it there, and the sign of it on a plan (the word 'side' of sheet-says.js). No DOM.
 * The erector swings the beam in from the other side, so the side is read from the steel in the model, never from the settings of a joint: the plies a bolt goes through, and what is welded flat
 * on the web. Plates on both sides, and joints that hold a beam some other way, have none. A plate put in by hand near an end holds it only where no joint of the program does, and only when what it
 * belongs to reaches over the line of the web, as a column or a girder does: a brace or a beam that stands off one side of the web is carried by it.
 *
 *   webSides({ state, built, marks }) → Map(beam part id → [SIDE])     SIDE: { end: 'start' | 'end', kind: 'PL' | 'L' | 'T' (a bent plate counts as an angle), dir: [x, y, z] from the web to the plate }
 *                                       Joints made with a connection, by a generator and by hand. What only stiffens the web (it holds nothing else) and packs do not count
 *   sideSigns(S, X, prims, view, M, clear) → null when no beam of the plan has such an end, or { n, out: [marks] } how many signs were drawn, and the beams of those that were not: no place for it clear of the
 *                                       words and the lines of the plan, or the web lies flat so that the plate is over or under it
 *                                       clear(corners, box): is there nothing drawn in that rectangle of the paper
 *   sideNotes(q)                      → [text] what the sign means, and which are not there
 * The sign stands beside the end of the beam, along it: a short line, with a foot toward the support for an angle and a bar across it for a tee.
 */
import { dot, sub, toWorld, norm } from './geom.js';
import { formed, turnAt } from './bend.js';
import { rolledPoint, stations } from './curve.js';
import { boltedHoles, FILL } from './bolt-limits.js';
import { endAt, kindAsk, takenBeamEnds } from './conn-kinds.js';
import { worldCorners } from './plate.js';
import { isBeam } from './plan-says.js';
import { azimuth } from './sheet-dir.js';
import { t } from './i18n.js';

const PLATE = new Set(['PL', 'L', 'T']), RANK = { T: 3, L: 2, PL: 1 }, DONE = new WeakMap(), PACKED = 30, SHOWN = 8;   // PACKED: the most a pack holds a welded plate off the web, mm
const kindOf = (p) => (p.profile.kind === 'PL' && p.bends ? 'L' : p.profile.kind);
/** Is it a piece that holds a beam: not a beam or a column that crosses it, nor a pack or a washer. */
const holds = (p) => !!p && PLATE.has(p.profile.kind) && !p.washer && !p.shell && !FILL.test(p.id) && !['beam', 'column', 'brace'].includes(p.type) && !p.asmAs;

/** The flat pieces a plate, an angle or a tee is made of: [{ c: a place in the middle of it, n: square to it, t }]. A tee's flange is not one: it goes on the support. */
function flats(p) {
  const k = p.profile, at = (x, u, v) => toWorld(p.frame, x, u, v, p.voff || 0), L = p.length, w = k.width / 2, d = k.depth / 2;
  if (k.kind === 'T') return [{ c: at(L / 2, 0, 0), n: p.frame.u, t: k.tw }];
  if (k.kind === 'L') return [{ c: at(L / 2, -w + k.t / 2, 0), n: p.frame.u, t: k.t }, { c: at(L / 2, 0, -d + k.t / 2), n: p.frame.v, t: k.t }];
  if (!p.bends) return [{ c: at(L / 2, 0, 0), n: p.frame.v, t: k.t }];
  const cuts = [0, ...p.bends.bends.flatMap((q) => [q.s0, q.s1]), L], out = [];
  for (let i = 0; i + 1 < cuts.length; i += 2) { const s = (cuts[i] + cuts[i + 1]) / 2, [v, x] = formed(p.bends, 0, s), a = turnAt(p.bends, s), c = Math.cos(a), sn = Math.sin(a); out.push({ c: at(x, 0, v), n: p.frame.v.map((q, j) => q * c - p.frame.x[j] * sn), t: k.t }); }
  return out;
}

/** Has a piece steel on both sides of a plane, more than a millimeter on each? */
function crosses(p, at, n) {
  const pts = p.curve ? stations(p.curve, 0, p.length).flatMap((x) => corners(p).map(([u, v]) => rolledPoint(p, x, u, v))) : p.outline ? worldCorners(p) : [0, p.length].flatMap((x) => corners(p).map(([u, v]) => toWorld(p.frame, x, u, v, p.voff || 0)));
  const d = pts.map((q) => dot(sub(q, at), n)); return Math.min(...d) < -1 && Math.max(...d) > 1;
}
const corners = ({ profile: { width: w, depth: d } }) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];

/** The middle of a beam's web beside a place, which way is square to it there, and how far along. Of one rolled to an arc: the straight line its joints are made to, then the arc itself where it is nearest. */
function websAt(b, pl, u, c) {
  const out = [{ n: pl ? b.frame.v : b.frame.u, mid: toWorld(b.frame, 0, u, 0, b.voff || 0), x: dot(sub(c, b.frame.o), b.frame.x) }]; if (!b.curve) return out;
  let x = 0, far = Infinity; for (let i = 0; i <= 400; i++) { const l = Math.hypot(...sub(rolledPoint(b, b.length * i / 400, u, 0), c)); if (l < far) { far = l; x = b.length * i / 400; } }
  const mid = rolledPoint(b, x, u, 0); return [...out, { n: norm(sub(pl ? rolledPoint(b, x, u, 1) : rolledPoint(b, x, u + 1, 0), mid)), mid, x }];
}

export function webSides(X) {
  const { state, built, marks } = X; let done = DONE.get(built); if (done) return done; DONE.set(built, done = new Map());
  const conns = new Map(state.connections.map((c) => [c.id, c])), asm = (p) => marks.asmOf.get(p.id) || p.id, beam = (p) => isBeam(X, p);
  // what each piece is joined to: by a bolt, all its plies; by a weld
  const plies = new Map(), links = new Map(), link = (p, q, by) => { const l = links.get(p.id); if (l) l.push({ q, by }); else links.set(p.id, [{ q, by }]); };
  for (const h of boltedHoles(built, (b) => b.kind !== 'ANCHORBOLT')) { const l = plies.get(h.bolt); if (l) l.push(h); else plies.set(h.bolt, [h]); }
  for (const [b, l] of plies) for (const p of l) for (const q of l) if (q.part !== p.part) link(p.part, q.part, b);
  const welds = built.welds.map((w) => [w, ...w.between.map((id) => built.byId.get(id))]).filter(([, p, q]) => p && q && p !== q);
  for (const [w, p, q] of welds) { link(p, q, w); link(q, p, w); }
  /** Does it hold the beam to something else: it ships with another piece, or is joined to one by something that does not go through the beam. */
  const carries = (p, b) => asm(p) !== asm(b) || (links.get(p.id) || []).some(({ q, by }) => asm(q) !== asm(b) && !(plies.get(by) || []).some((h) => h.part === b));
  const taken = new Set([...takenBeamEnds(state.connections), ...state.connections.filter((c) => c.type === 'splice' || c.type === 'mitre').flatMap((c) => (kindAsk(c, 'holds', state, c) || []).map((q) => q.join(':')))]), ships = new Map(); for (const p of built.parts) { const l = ships.get(asm(p)); if (l) l.push(p); else ships.set(asm(p), [p]); }
  /** Does what a plate belongs to, or is joined to by something that does not go through the beam, reach over the line of the beam's web (a place on it, square to it). */
  const heldBy = (p, b, at, n) => [...(asm(p) === asm(b) ? [] : ships.get(asm(p))), ...(links.get(p.id) || []).filter(({ q, by }) => asm(q) !== asm(b) && asm(q) !== asm(p) && !(plies.get(by) || []).some((h) => h.part === b)).flatMap(({ q }) => ships.get(asm(q)))].some((q) => q !== p && crosses(q, at, n));
  const endOf = (b, connId, x, hand) => {
    const c = connId && conns.get(connId); if (c) return endAt(state, c, b.member ?? b.id);   // along it: what it carries there, not what holds it
    const near = Math.max(300, b.profile.depth), end = x <= near && x <= b.length - x ? 'start' : b.length - x <= near ? 'end' : null;
    return end && !taken.has((b.member ?? b.id) + ':' + end) && hand() ? end : null;
  };
  const found = new Map(), put = (b, end, p, dir) => { if (!end || !(Math.hypot(...dir) > 0.5)) return; const m = found.get(b) || found.set(b, { start: [], end: [] }).get(b); m[end].push({ kind: kindOf(p), dir: norm(dir) }); };
  for (const [bolt, l] of plies) for (const h of l) {
    const b = h.part; if (!beam(b) || (b.profile.kind !== 'PL' && h.h.face !== 'web')) continue;
    for (const q of l) if (q.part !== b && holds(q.part) && Math.abs(q.along - h.along) > 0.5 && carries(q.part, b)) put(b, endOf(b, bolt.conn || q.part.conn, h.h.x, () => heldBy(q.part, b, h.at, bolt.axis)), q.part, bolt.axis.map((v) => v * Math.sign(q.along - h.along)));
  }
  for (const [w, p, q] of welds) for (const [b, r] of [[p, q], [q, p]]) {
    if (!beam(b) || !holds(r) || !['I', 'C', 'PL'].includes(b.profile.kind)) continue;
    const k = b.profile, pl = k.kind === 'PL', half = (pl ? k.t : k.tw) / 2, u0 = k.kind === 'C' ? -k.width / 2 + half : 0;
    for (const f of flats(r)) for (const { n, mid, x } of websAt(b, pl, u0, f.c)) {
      const off = dot(sub(f.c, mid), n), gap = Math.abs(off) - half - f.t / 2; if (Math.abs(dot(f.n, n)) < 0.99 || gap < (b.curve ? -2 : -0.5) || gap > PACKED || !carries(r, b)) continue;
      put(b, endOf(b, w.conn || r.conn, x, () => heldBy(r, b, mid, n)), r, n.map((v) => v * Math.sign(off))); break;
    }
  }
  for (const [b, m] of found) {
    const out = []; for (const end of ['start', 'end']) { const l = m[end]; if (l.length && l.every((q) => dot(q.dir, l[0].dir) > 0.9)) out.push({ end, kind: l.reduce((a, q) => (RANK[q.kind] > RANK[a] ? q.kind : a), 'PL'), dir: l[0].dir }); }
    if (out.length) done.set(b.id, out);
  }
  return done;
}

const LONG = 3.2, OFF = 1, FOOT = 1.5;   // mm on the paper
export function sideSigns(S, X, prims, view, M, clear) {
  const sides = webSides(X), seen = new Set(), out = []; let n = 0, any = 0;
  for (const pr of prims) {
    const p = pr.part; if (!pr.tag || !p || pr.section || seen.has(p.id) || !sides.has(p.id)) continue; seen.add(p.id);
    const P = (x) => { const w = p.curve ? rolledPoint(p, x, 0, 0) : toWorld(p.frame, x, 0, 0, p.voff || 0); return M([dot(w, view.R), dot(w, view.U)]); };
    const ends = [P(0), P(p.length)], long = Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]);
    for (const { end, kind, dir } of sides.get(p.id)) {
      any++;
      const a = ends[end === 'start' ? 0 : 1], k = p.length / long, b = P(end === 'start' ? Math.min(6 * k, p.length) : Math.max(p.length - 6 * k, 0)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];   // from the end inward, along the piece as it is there
      const s = [dot(dir, view.R), dot(dir, view.U)], c = -s[0] * d[1] + s[1] * d[0], sg = Math.sign(c), nn = [-d[1] * sg, d[0] * sg]; let put = null;
      if (long >= LONG * 2 && Math.abs(c) > 0.7) {
        const half = p.curve ? Math.max(0.3, p.profile.width / 2 / k) : Math.max(0.3, ...prims.filter((q) => q.part === p && !q.arc).flatMap((q) => q.pts.map(M)).map((q) => (q[0] - a[0]) * nn[0] + (q[1] - a[1]) * nn[1])), at = (x, y) => [a[0] + d[0] * x + nn[0] * (half + y), a[1] + d[1] * x + nn[1] * (half + y)];
        const room = (x) => { const c4 = [at(x - 0.6, 0.35), at(x + LONG + 0.6, 0.35), at(x + LONG + 0.6, OFF + FOOT + 0.5), at(x - 0.6, OFF + FOOT + 0.5)], xs = c4.map((q) => q[0]), ys = c4.map((q) => q[1]), box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; return clear(c4, box) ? box : null; };
        for (let x = 0.8; x <= Math.min(9, long * 0.5 - LONG - 0.6) && !put; x += 0.4) { const box = room(x); if (box) put = { x, box }; }
        if (put) {
          const from = S.items.length, x = put.x, o = { w: 0.5 }; S.P([at(x, OFF), at(x + LONG, OFF)], o);
          if (kind === 'L') S.P([at(x, OFF), at(x, OFF + FOOT)], o); if (kind === 'T') S.P([at(x, OFF - 0.5), at(x, OFF + FOOT)], o);
          S.taken.push(put.box); n++; S.says('side_' + p.id.replace(/\W/g, '_') + '_' + end, [kind, Math.round(azimuth(dir) / 5)], from);   // a cloud when the plate changes sides
        }
      }
      if (!put) out.push(pr.tag);
    }
  }
  return any ? { n, out } : null;
}
export function sideNotes(q) {
  const l = q.n ? [t('sheet.side.legend')] : [], marks = [...new Set(q.out)];
  if (q.out.length) l.push(t('sheet.side.out', { n: q.out.length, list: marks.slice(0, SHOWN).join(', ') + (marks.length > SHOWN ? ' …' : '') }));
  return l;
}
