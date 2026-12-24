// SPDX-License-Identifier: Apache-2.0
/**
 * stair-path.js: where the flights and landings of a stair go: risers, going, turns, storeys. Arithmetic only; stair-make.js makes the steel. Host-free. Millimetres.
 *
 *   solve2(rec, sizes)  → { flights, landings, storeys, going, pitch, k, half, problems, top }     sizes = { sw, sd } of the stringer (stair-kit.js sizesOf)
 *     flight  = { id, n, storey, q (quarter turns from rec.dir, 0 to 3), foot: [a, b], risers, treads, riser, z0, z1 (the walking surface below and above), s0 (the steel or slab it stands on),
 *                 lo, hi (from the first nosing back to what carries it, from the last nosing on to it), below, above (landing ids, or null: a floor) }
 *     landing = { id, n, kind ('mid' | 'floor' | 'top'), storey, turn ('on' | 'quarter' | 'half' | null), s (1 left, -1 right), q, o: [a, b], D, v0, v1, z, after, before (flight ids), walk, fin (the finish on it) }
 *               o = where the middle of the arriving flight meets the landing's near edge; the landing runs D along that flight's climb and from v0 to v1 to its left
 *   Axes: a along the climb of the first flight, b to its left, from the stair's foot (the first nosing). z over the stair's foot (rec.z = the slab or steel there).
 *   lane(f, along, across) → [a, b];  spot(l, u, v) → [a, b]
 *
 * Every tread's nosing, the edge of every landing and the edge of the upper floor are one going apart along the walking line, and every riser of a storey is alike, both on the
 * finished surfaces (rec.fin). So the going is measured from nosing to nosing, and a tread reaches `nosing` further back, under the next one.
 */
import { rule, COMFORT } from './steelstair.js';
import { moreRule } from './stair-rules.js';

export const DIRS = Object.freeze([[1, 0], [0, 1], [-1, 0], [0, -1]]);
const R = Math.PI / 180, r1 = (v) => Math.round(v * 10) / 10;
export const lane = (f, along, across) => { const [x, y] = DIRS[f.q]; return [f.foot[0] + x * along - y * across, f.foot[1] + y * along + x * across]; };
export const spot = (l, u, v) => { const [x, y] = DIRS[l.q]; return [l.o[0] + x * u - y * v, l.o[1] + y * u + x * v]; };

const between = (v, rg) => !rg || ((rg.min == null || v >= rg.min - 1e-6) && (rg.max == null || v <= rg.max + 1e-6));
const miss = (v, rg) => (!rg ? 0 : v < (rg.min ?? -Infinity) ? rg.min - v : v > (rg.max ?? Infinity) ? v - rg.max : 0);

/** How many risers a storey of height H gets by the rule set, and the going that goes with them: the count steelstair.js would take, for `F` flights. */
function count(ru, H, F, going) {
  const rmin = ru.riser.min ?? 100, rmax = ru.riser.max ?? 300, gmin = ru.going.min ?? 150, gmax = ru.going.max ?? 600, bl = ru.blondel || COMFORT, mid = (bl.min + bl.max) / 2;
  const lo = Math.max(2 * F, Math.ceil(H / rmax - 1e-9)), hi = Math.max(lo, Math.floor(H / rmin + 1e-9));
  let best = null;
  for (let n = lo; n <= hi + 2; n++) {
    const r = H / n, g = going || Math.min(gmax, Math.max(gmin, mid - 2 * r)), b = 2 * r + g;
    const pen = miss(r, ru.riser) * 10 + miss(g, ru.going) * 10 + miss(b, bl) * (ru.blondel ? 10 : 1) + miss(Math.atan2(r, g) / R, ru.pitch) * 20 + Math.abs(b - mid) * 0.01;
    if (!best || pen < best.pen - 1e-9) best = { n, g, pen };
  }
  return best;
}

export function solve2(rec, { sw, sd }) {
  const ru = rule(rec.rule), mo = moreRule(rec.rule), problems = [], W = rec.width, two = rec.sides === 2, half = two ? W / 2 + sw : W / 2, finF = rec.fin.floor;
  const say = (code, fills = {}, hard = false) => { if (!problems.some((p) => p.code === code && p.fills.at === fills.at && p.fills.v === fills.v)) problems.push({ code, fills, ...(hard ? { hard } : {}) }); };
  // ---- the risers of each storey ----
  let under = 0, finB = finF;
  const S = rec.storeys.map((s, i) => {
    const finT = s.fin ?? finF, H = s.rise + finT - finB, shape = s.shape || rec.shape, step = shape === 'half' ? 2 : 1;
    const o = { n: i + 1, shape, hand: s.hand || rec.hand, H, z0: under + finB, z1: under + s.rise + finT, s0: under, s1: under + s.rise, typed: !!s.risers, fin: finT };
    under += s.rise; finB = finT;
    if (s.risers) return { ...o, risers: s.risers.slice(), N: s.risers.reduce((a, b) => a + b, 0) };
    let F = s.flights || (shape === 'straight' ? 1 : 2), c = count(ru, H, F, rec.going);
    if (!s.flights && ru.maxFlightRise) while (F < 12 && Math.ceil(c.n / F) * H / c.n > ru.maxFlightRise + 1e-6) { F += step; c = count(ru, H, F, rec.going); }
    return { ...o, N: c.n, risers: Array.from({ length: F }, (_, k) => Math.floor(c.n / F) + (k < c.n % F ? 1 : 0)), g: c.g };
  });
  const rMax = Math.max(...S.map((s) => s.H / s.N)), gmin = ru.going.min ?? 150, gmax = ru.going.max ?? 600, bl = ru.blondel || COMFORT;
  // one going for the whole stair, so that the storeys stand over each other; a whole 5 mm unless it is typed
  let g = rec.going || Math.min(gmax, Math.max(gmin, Math.ceil(((bl.min + bl.max) / 2 - 2 * rMax) / 5 - 1e-9) * 5));
  if (!rec.going && g < gmin + 1e-6) g = Math.min(gmax, Math.ceil(gmin / 5 - 1e-9) * 5);
  for (const s of S) {
    s.riser = s.H / s.N;
    const at = S.length > 1 ? s.n : null, b = 2 * s.riser + g;
    if (!(s.riser > 1)) { say('height', { at }, true); s.bad = true; }
    if (!between(s.riser, ru.riser)) say('riser', { v: r1(s.riser), min: ru.riser.min == null ? null : r1(ru.riser.min), max: ru.riser.max == null ? null : r1(ru.riser.max), at });
    if (ru.blondel ? !between(b, ru.blondel) : !between(b, COMFORT)) say(ru.blondel ? 'blondel' : 'comfort', { v: r1(b), min: bl.min, max: bl.max, at });
    if (ru.pitch && !between(Math.atan2(s.riser, g) / R, ru.pitch)) say('pitch', { v: r1(Math.atan2(s.riser, g) / R), min: ru.pitch.min, max: ru.pitch.max, at });
    if (ru.maxFlightRise && s.risers.some((n) => n * s.riser > ru.maxFlightRise + 1e-6)) say('flight', { max: r1(ru.maxFlightRise), at });
    if (s.risers.length === 1 && s.shape !== 'straight') say('one-flight', { at });
  }
  if (!between(g, ru.going)) say('going', { v: r1(g), min: ru.going.min == null ? null : r1(ru.going.min), max: ru.going.max == null ? null : r1(ru.going.max) });
  if (mo.width ? W < mo.width - 1e-6 : ru.minWidth && W < ru.minWidth - 1e-6) say('width', { v: W, min: r1(mo.width || ru.minWidth) });
  const out = { going: g, half, storeys: S, flights: [], landings: [], problems, rule: ru.id };
  if (S.some((s) => s.bad)) return { ...out, pitch: 0, k: 0, top: null };
  const steep = Math.max(...S.map((s) => s.riser)), k = steep / g;
  // ---- the way up ----
  const run = rec.bend === 'run' && two, flights = out.flights, landings = out.landings, name = (s, what) => (s > 1 ? 'S' + s : '') + what;
  const deckT = deckOf(rec.land, rec.tread).t;
  /** Where the middle of a stringer bends, from the nosing at the end of the slope: over the last one, and (a going further) under the first one. */
  const kink = (s, at, fin) => { const kk = s.riser / g, c = Math.cos(Math.atan(kk)), y = at === 'under' ? -(fin + deckT) : rec.up; return rec.joint === 'butt' ? (y - rec.up / c) / kk : (y - sd / 2 + (sd / 2 - rec.up) / c) / kk; };
  // a central stringer lies under the treads: it meets a landing's beam best right under the first nosing …
  const autoLo = (s, turn, fin) => (rec.lo >= 0 ? rec.lo : !two ? 0 : run && turn !== 'quarter' ? Math.max(g, Math.ceil((g - kink(s, turn === 'on' ? 'over' : 'under', fin) + (rec.joint === 'miter' ? sd / 2 * Math.tan(Math.atan(s.riser / g) / 2) : 0) + 5) / 10) * 10) : g);
  // … and a going past the last one, where it has climbed up to it
  const autoHi = (s, turn, fin) => Math.max(rec.hi, !two ? (rec.hi ? 0 : g) : 0, run && turn !== 'quarter' ? Math.max(0, Math.ceil((kink(s, turn === 'on' ? 'over' : 'under', fin) + 5) / 10) * 10) : 0);
  const deep = (turn, hi, lo) => {
    const asked = rec.depth, least = turn === 'on' ? mo.landing ?? ru.landing.min ?? 0 : Math.max(ru.landing.min || 0, 0);
    if (turn === 'on') { const walk = asked || Math.max(Math.min(W, mo.landing || W), least); return { D: Math.max(walk - hi - lo, 2 * sw + 100), walk }; }
    const need = turn === 'quarter' ? 2 * half : 0, D = Math.max(asked || Math.max(W, least) + (two ? sw : 60), need);
    if (asked && D > asked + 1e-6) say('land-turn', { v: r1(asked), min: r1(need) });
    return { D, walk: D };
  };
  let foot = [0, 0], q = 0, on = null, lo = 0, no = 0, ln = 0;
  const firsts = [];
  S.forEach((s, si) => {
    firsts.push({ foot: foot.slice(), q });
    s.risers.forEach((risers, i) => {
      const last = i === s.risers.length - 1, z0 = s.z0 + s.risers.slice(0, i).reduce((a, b) => a + b, 0) * s.riser;
      const f = { id: name(s.n, 'f' + (i + 1)), n: ++no, storey: s.n, q, foot: foot.slice(), risers, treads: risers - 1, riser: s.riser, z0, z1: z0 + risers * s.riser, s0: i || on ? null : s.s0, lo, hi: 0, below: on, above: null, floor1: last ? s.s1 : null };
      flights.push(f);
      const E = lane(f, (risers - 1) * g, 0);   // the last nosing: the edge of the landing or of the floor
      const next = last ? S[si + 1] : s;
      // the turn after this flight, and the storey's own foot when the next one stands over it
      let turn = last ? (next || rec.top ? rec.next : null) : s.shape === 'straight' ? 'on' : s.shape, target = null;
      const steel = last ? (next ? rec.floors : rec.top) : true, fin = last ? s.fin : rec.fin.landing; let hand = s.hand;
      if (last && !next) { if (steel && rec.floors && rec.next === 'stack' && s.shape === 'half') target = firsts[si]; turn = null; }   // the landing at the top stands over the ones below it
      if (last && next && turn === 'stack') {
        target = firsts[si];
        if (rec.floors) {   // a landing of the stair's own between the storeys: it has to join the two
          const back = (target.q - f.q + 4) % 4, off = [target.foot[0] - E[0], target.foot[1] - E[1]], [hx, hy] = DIRS[f.q], u = off[0] * hx + off[1] * hy, v = -off[0] * hy + off[1] * hx;
          if (back === 2 && Math.abs(Math.abs(v) - (2 * half + rec.gap)) < 1) { turn = 'half'; hand = Math.sign(v); }
          else { say('stack-floor', { at: s.n }); turn = s.shape === 'straight' ? 'on' : s.shape; target = null; }
        }
      }
      if (!steel && !next) { f.hi = rec.hi; return; }
      const [hx, hy] = DIRS[q], lx = -hy, ly = hx, kind = last ? (next ? 'floor' : 'top') : 'mid', t = turn === 'stack' ? null : turn;
      let hi = steel ? autoHi(s, t, fin) : rec.hi, l1 = steel ? autoLo(next || s, t, fin) : 0;
      if (target && (t === 'half' || !next)) {   // the next storey keeps its foot over the first one's: the shorter side gets the longer level piece
        const u = (target.foot[0] - E[0]) * hx + (target.foot[1] - E[1]) * hy;
        if (u > hi - l1) hi = u + l1; else l1 = hi - u;
        if (Math.max(hi, l1 - g) > 1.5 * g + 1e-6) say('drift', { at: s.n, v: r1(Math.max(hi, l1 - g)) });
      }
      const { D, walk } = deep(t || (s.shape === 'half' ? 'half' : 'on'), hi, l1);
      f.hi = hi;
      const L = { id: last ? 'T' + s.n : name(s.n, 'l' + (i + 1)), kind, storey: s.n, turn: t, s: hand, q, o: [E[0] + hx * hi, E[1] + hy * hi], D, v0: -half, v1: half, z: f.z1, fin, walk, after: f.id, before: null, slab: last ? s.s1 : null };
      if (t === 'half' || (kind === 'top' && s.shape === 'half')) { if (hand > 0) L.v1 = 3 * half + rec.gap; else L.v0 = -3 * half - rec.gap; }
      if (steel) { L.n = ++ln; landings.push(L); f.above = L.id; if (kind === 'mid' && t !== 'on' && L.D < Math.max(W, ru.landing.min || 0) - 1e-6) say('land-short', { v: r1(L.D), min: r1(Math.max(W, ru.landing.min || 0)) }); if (t === 'on' && L.walk < Math.min(W, mo.landing || W) - 1e-6) say('land-short', { v: r1(L.walk), min: r1(Math.min(W, mo.landing || W)) }); if (mo.landing && ru.id === 'us-osha-1910' && L.walk < mo.landing - 1e-6) say('land-short', { v: r1(L.walk), min: r1(mo.landing) }); }
      if (!next) return;
      const walkOn = steel ? 0 : Math.max(L.D, W);   // over the building's own floor
      if (target && t !== 'half') { foot = target.foot.slice(); q = target.q; }
      else if (t === 'on') foot = [E[0] + hx * (hi + (steel ? D : walkOn) + l1), E[1] + hy * (hi + (steel ? D : walkOn) + l1)];
      else if (t === 'half') { const v = hand * (2 * half + rec.gap), u = hi - l1; foot = [E[0] + hx * u + lx * v, E[1] + hy * u + ly * v]; q = (q + 2) % 4; }
      else { const u = hi + D - half, v = hand * (half + l1); foot = [E[0] + hx * u + lx * v, E[1] + hy * u + ly * v]; q = (q + (hand > 0 ? 1 : 3)) % 4; }
      on = steel ? L.id : null; lo = steel ? l1 : 0;
    });
  });
  // storeys of different heights over each other: their landings between the floors end at the same line, and what holds them stands in one line too (`back`: how far a landing begins before the shortest one)
  if (rec.next === 'stack' && S.length > 1 && !rec.depth) for (const l of landings) {
    if (l.kind !== 'mid' || l.turn !== 'half') continue;
    const same = landings.filter((o) => o.kind === 'mid' && o.turn === 'half' && o.q === l.q && Math.abs((o.o[0] - l.o[0]) * DIRS[l.q][1] - (o.o[1] - l.o[1]) * DIRS[l.q][0]) < 1), along = (o) => (o.o[0] - l.o[0]) * DIRS[l.q][0] + (o.o[1] - l.o[1]) * DIRS[l.q][1], far = Math.max(...same.map((o) => along(o) + (o.D0 ?? o.D))), near = Math.max(...same.map(along));
    l.D0 = l.D; if (far - l.D <= 3 * g + 1e-6) { l.D = l.walk = far; } if (near > 0.5 && near < l.D / 2) l.back = near;
  }
  for (const l of landings) l.before = flights.find((f) => f.below === l.id)?.id || null;
  return { ...out, k, pitch: Math.atan(k) / R, top: S[S.length - 1].z1, deckT };
}

/** How thick a landing's deck is, and the strip's in front of it: { t (from the walking steel to what carries it), plate (as a solid plate) }. */
export function deckOf(land, tread) {
  const bar = tread.barDepth, eq = Math.round((bar * tread.barT / tread.barPitch) * 100) / 100;
  return land.deck === 'grating' ? { t: bar, plate: eq } : land.deck === 'pan' ? { t: land.fill + land.t, plate: land.t } : { t: land.t, plate: land.t };
}
