/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-capplate.js — a beam that runs over the top of a column, on a plate that closes the column (kind 'capplate'). No DOM. mm.
 *
 * { column, beam }: the column's upper end is under the beam. The column is cut under the plate, so its line may go up to the beam's top. The plate is welded to the
 * column in the shop and bolted to the beam's bottom flange on site: cpRows rows across on each side of the column, two bolts in each. On a beam that slopes, the plate
 * lies along it and the column's end is cut to the slope.
 *   cpStiff   plates between the beam's flanges over the column: 0 none, 1 one line over its middle, 2 two lines, over its flanges or walls
 * No strength is worked out, nor what keeps the beam from tipping over the column: its bottom flange is pressed there. The help says so.
 */
import { add, sub, mul, dot, norm, frame, voffFor } from './geom.js';
import { defineParams, isVertical, ceil5, num, plName, stiffFull, maxStiffClip } from './connections.js';
import { getProfile } from './profiles.js';
import { defineKind } from './conn-kinds.js';
import { enMin } from './bolt-code.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';

export const CAPPLATE_DEFAULTS = Object.freeze({
  cpT: 20, cpL: 350, cpW: 200, boltD: 20, hole: 22, grade: 'A325', cpRows: 1, pitch: 75, cpS: 270, gauge: 100, allowance: 30, weld: 8,
  cpStiff: 2, cpStT: 10, cpStClip: 20, cpStWeld: 6, plateGrade: 'A36', boltL: 0,
});
const TOL = 1, COLUMNS = ['I', 'RHS', 'CHS', 'C'], WASHER = 1.1;   // half a washer's width over the bolt's diameter
const top = (m) => (m.start[2] > m.end[2] ? 'start' : 'end');

/** Where the column's line meets the underside of the beam: { end, N (its middle at the upper end), P, s (along the beam), e (beside its middle), up } or null. C, B: { m, frame, voff, profile } */
function over(C, B) {
  const x = B.frame.x, v = B.frame.v, up = v[2] < 0 ? mul(v, -1) : v; if (up[2] < 0.7) return null;
  const end = top(C.m), N = add(C.m[end], mul(C.frame.v, C.voff)), low = add(add(B.m.start, mul(v, B.voff)), mul(up, -B.profile.depth / 2));
  const P = [N[0], N[1], N[2] + dot(sub(low, N), up) / up[2]], rel = sub(P, low);
  return { end, N, P, x, up, s: dot(rel, x), e: dot(rel, B.frame.u) };
}
/** How far the column reaches along the beam and across it. */
function reach(C, x, u) {
  const pts = C.profile.loops[0] || [], at = pts.map(([a, b]) => add(mul(C.frame.u, a), mul(C.frame.v, b))), r = (d) => { const l = at.map((p) => dot(p, d)); return [Math.min(...l), Math.max(...l)]; };
  return pts.length ? { x: r(x), u: r(u) } : null;
}
const flat = (d) => norm([d[0], d[1], 0]);
/** Sizes that suit the two: the bolts clear of the column, the plate as wide as the beam's flange or the column. */
export function capSizes(C, B) {
  const x = flat(B.frame.x), u = B.frame.u, r = reach(C, x, u), b = B.profile, D = CAPPLATE_DEFAULTS; if (!r || b.kind !== 'I') return {};
  const web = b.tw / 2 + (b.r || 0) + 0.9 * D.boltD, edge = 32, g = Math.max(2 * web, Math.min(140, b.bf - 2 * edge)), S = ceil5(r.x[1] - r.x[0] + 2 * (D.weld + 1.25 * D.boltD + 5));
  const I = C.profile.kind === 'I', inLine = I && Math.abs(dot(C.frame.v, x)) > 0.99;
  return { gauge: Math.floor(g / 5) * 5 || D.gauge, cpS: S, cpL: S + 80, cpW: ceil5(Math.max(b.bf, r.u[1] - r.u[0] + 2 * D.weld + 4)), cpStiff: inLine || C.profile.kind === 'RHS' ? 2 : 1 };
}

function build(c, ctx) {
  const C = ctx.parts.get(c.column), B = ctx.parts.get(c.beam), p = c.params, no = (k, v) => ({ problems: [t(k, v)] });
  if (!C || !B) return no('conn.err.part-missing');
  if (B.profile.kind !== 'I') return no('capplate.err.beam');
  if (!COLUMNS.includes(C.profile.kind)) return no('capplate.err.column', { profile: C.profile.name });
  if (!isVertical(C.m)) return no('capplate.err.vertical');
  const q = over(C, B), bp = B.profile; if (!q || Math.abs(B.frame.u[2]) > 1e-3) return no('capplate.err.turned');
  const { end, N, P, x, up, s, e } = q, L = B.frame.len, T = p.cpT, level = Math.abs(x[2]) < 1e-4;
  if (s < -TOL || s > L + TOL || Math.abs(e) > TOL) return no('capplate.err.off', { d: num(Math.max(Math.abs(e), -s, s - L)) });
  const low = P[2] - T / up[2], by = N[2] - low, R = reach(C, x, B.frame.u); if (!R) return no('capplate.err.column', { profile: C.profile.name });
  const need = level ? 0 : Math.max(Math.abs(R.x[0]), R.x[1]) * Math.abs(x[2]) / up[2];
  if (by < need - 0.5) return no('capplate.err.short', { d: num(need - by) });
  if (by > bp.depth / up[2] + T + 50) return no('capplate.err.through', { d: num(by) });
  const problems = [], plates = [], holes = [], bolts = [], welds = [], say = (k, v) => problems.push(t(k, v)), key = c.id + '.plate', u = B.frame.u;
  const at = (a, b, h) => add(P, add(add(mul(x, a), mul(u, b)), mul(up, h))), turnTo = (a, b, v) => { const f = frame(a, b, 0); return Math.atan2(-dot(v, f.u), dot(v, f.v)) * 180 / Math.PI; };
  const a0 = at(-p.cpL / 2, 0, -T / 2), a1 = at(p.cpL / 2, 0, -T / 2);
  plates.push({ key, role: t('capplate.role.plate'), profileName: plName(T, p.cpW), material: p.plateGrade || 'A36', start: a0, end: a1, rotation: turnTo(a0, a1, up), position: 'middle', attachTo: c.column });
  welds.push({ conn: c.id, kind: 'fillet', size: p.weld, between: [c.column, key], length: C.profile.perimeter, ...whereAt('capplate.weld.column'), allRound: true });

  // the bolts, from under the plate
  const rows = Math.max(1, Math.min(6, Math.round(p.cpRows))), grip = T + bp.tf, length = p.boltL || ceil5(grip + p.allowance), face = dot(B.frame.v, up) > 0 ? 'bottom' : 'top', spots = [];
  for (const sg of [-1, 1]) for (let i = 0; i < rows; i++) for (const w of [-1, 1]) spots.push([sg * (p.cpS / 2 + i * p.pitch), w * p.gauge / 2]);
  for (const [a, b] of spots) {
    holes.push({ target: key, world: at(a, b, -T / 2), face: 'plate', d: p.hole }, { target: c.beam, world: at(a, b, bp.tf / 2), face, d: p.hole });
    bolts.push({ conn: c.id, d: p.boltD, length, grip, grade: p.grade, head: at(a, b, -T), axis: up, kind: 'BOLT' });
  }
  // room: a bolt's washer clear of the column and its weld, of the fillet of the beam's web, and of the edges
  const outline = C.profile.loops[0].map(([a, b]) => { const d = add(mul(C.frame.u, a), mul(C.frame.v, b)); return [dot(d, x), dot(d, u)]; }), room = WASHER * p.boltD + p.weld, hits = spots.map((z) => toLoop(z, outline)), near = Math.min(...hits);
  if (near < room - 0.05) say('capplate.warn.column', { d: num(Math.max(0, near)), need: num(room), s: num(ceil5(R.x[1] - R.x[0] + 2 * room)) });
  const d0 = p.hole, last = p.cpS / 2 + (rows - 1) * p.pitch, least = (v, k) => { if (v < enMin(1.2, d0) || v < d0 / 2) say(k, { e: num(v), min: num(Math.max(d0 / 2, enMin(1.2, d0))) }); };
  least(p.cpL / 2 - last, 'capplate.warn.end'); least((p.cpW - p.gauge) / 2, 'capplate.warn.side'); least((bp.bf - p.gauge) / 2, 'capplate.warn.flange'); least(Math.min(s, L - s) - last, 'capplate.warn.beam-end');
  if (rows > 1 && p.pitch < enMin(2.2, d0)) say('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) });
  if (p.gauge / 2 - 0.85 * p.boltD < bp.tw / 2 + (bp.r || 0)) say('capplate.warn.web', { g: num(p.gauge), min: num(ceil5(bp.tw + 2 * (bp.r || 0) + 1.7 * p.boltD)) });
  if (p.cpL < R.x[1] - R.x[0] + 2 * p.weld - 0.05 || p.cpW < R.u[1] - R.u[0] + 2 * p.weld - 0.05) say('capplate.warn.small', { l: num(R.x[1] - R.x[0] + 2 * p.weld), w: num(R.u[1] - R.u[0] + 2 * p.weld) });

  // plates between the beam's flanges, where the column pushes
  if (p.cpStiff) {
    const k = C.profile.kind, two = p.cpStiff === 2, inLine = k === 'I' && Math.abs(dot(C.frame.v, flat(x))) > 0.99, off = two ? (R.x[1] - R.x[0] - (inLine ? C.profile.tf : k === 'I' || k === 'C' ? 0 : C.profile.t || 0)) / 2 : 0, mid = (R.x[0] + R.x[1]) / 2;
    if (two && k === 'I' && !inLine) say('capplate.warn.stiff-lines');
    const w = stiffFull(bp), H = bp.d - 2 * bp.tf, most = maxStiffClip(w, H); let clip = p.cpStClip;
    if (!(w > 10)) say('capplate.warn.st-small');
    else {
      if (clip > most + 1e-6) { say('capplate.warn.clip-max', { from: num(clip), to: num(most) }); clip = most; } else if (clip > 0 && clip < (bp.r || 0) - 1e-6) { say('capplate.warn.clip-min', { from: num(clip), to: num(Math.min(bp.r, most)), r: num(bp.r) }); clip = Math.min(bp.r, most); }
      if (p.cpStWeld > p.cpStT + 1e-6) say('capplate.warn.st-weld', { weld: num(p.cpStWeld), t: num(p.cpStT) });
      (two ? [-off, off] : [0]).forEach((o, i) => { const xs = mid + o; [1, -1].forEach((sg, j) => {
        if (s + xs - p.cpStT / 2 < 0 || s + xs + p.cpStT / 2 > L) { if (j) say('capplate.warn.stiff-end'); return; }
        const m = sg * (bp.tw + w) / 2, st = at(xs, m, bp.tf), en = at(xs, m, bp.tf + H), rot = turnTo(st, en, x), web = dot(frame(st, en, rot).u, u) * sg > 0 ? -1 : 1, hw = w / 2, id = c.id + '.st' + (2 * i + j + 1);
        const loop = clip > 1e-6 ? [[0, web * (hw - clip)], [clip, web * hw], [H - clip, web * hw], [H, web * (hw - clip)], [H, -web * hw], [0, -web * hw]] : null;
        plates.push({ key: id, role: t('capplate.role.stiffener'), profileName: plName(p.cpStT, w), material: p.plateGrade || 'A36', start: st, end: en, rotation: rot, position: 'middle', attachTo: c.beam, ...(loop ? { outline: { pts: web < 0 ? loop : loop.reverse() } } : {}) });
        welds.push({ conn: c.id, kind: 'fillet', size: p.cpStWeld, between: [c.beam, id], length: 2 * (H - 2 * clip) + 4 * (w - clip), ...whereAt('capplate.weld.stiffener'), both: true });
        if (spots.some(([a, b]) => Math.abs(a - xs) < WASHER * p.boltD + p.cpStT / 2 && b * sg > 0)) say('capplate.warn.stiff-bolt');
      }); });
    }
  }
  const cut = level ? { setbacks: [{ member: c.column, end, by }] } : { setbacks: [], planes: [{ member: c.column, end, p: at(0, 0, -T), n: up }] };
  return { ...cut, plates, holes, bolts, welds, problems: [...new Set(problems)], info: { cut: by } };
}
/** How far a point is from a closed line; under 0 inside it. */
export function offLoop([x, y], pts) {
  let inside = false, d = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], [bx, by] = pts[i], l = (bx - ax) ** 2 + (by - ay) ** 2, k = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0;
    d = Math.min(d, Math.hypot(ax + k * (bx - ax) - x, ay + k * (by - ay) - y)); if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside ? -d : d;
}
/** The same, 0 inside it, for a bolt there cannot be reached (a tube) or is in the steel. */
const toLoop = (z, pts) => Math.max(0, offLoop(z, pts));

const PAST = 60;   // a beam that goes on past the column's face by less than this is taken to end at it, unless both are picked
/** Columns whose upper end is under a beam that goes over them: [{ column, beam }]. */
export function freeCaps(state, ids = null) {
  const draft = (m) => { const profile = getProfile(m.profile, state.profiles); return profile && { m, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth) }; }, out = [];
  const taken = new Set(state.connections.filter((c) => c.type === 'capplate' || c.type === 'hatplate').map((c) => c.column)), ended = new Set(state.connections.flatMap((c) => (c.beam && c.column ? [c.beam + '|' + c.column] : []))), beams = state.members.filter((m) => m.type === 'beam' && !m.curve?.kind);
  for (const m of state.members) {
    if (m.type !== 'column' || taken.has(m.id) || !isVertical(m) || (ids && !ids.includes(m.id) && !ids.some((id) => beams.some((b) => b.id === id)))) continue;
    const C = draft(m); if (!C || !COLUMNS.includes(C.profile.kind)) continue; const T0 = m[top(m)];
    let best = null;
    for (const b of beams) {
      if (ended.has(b.id + '|' + m.id) || (ids && !ids.includes(m.id) && !ids.includes(b.id)) || Math.min(b.start[0], b.end[0]) > T0[0] + 5 || Math.max(b.start[0], b.end[0]) < T0[0] - 5 || Math.min(b.start[1], b.end[1]) > T0[1] + 5 || Math.max(b.start[1], b.end[1]) < T0[1] - 5) continue;
      const B = draft(b); if (!B || B.profile.kind !== 'I' || Math.abs(B.frame.u[2]) > 1e-3) continue;
      const q = over(C, B); if (!q || Math.abs(q.e) > TOL) continue;
      const r = reach(C, q.x, B.frame.u), both = ids?.includes(m.id) && ids.includes(b.id), past = both ? 0 : PAST, h = q.N[2] - q.P[2];
      if (!r || q.s + r.x[0] < past || B.frame.len - q.s - r.x[1] < past || h < -TOL || h > B.profile.depth / q.up[2] + 10) continue;
      if (!best || h < best.h) best = { h, column: m.id, beam: b.id };
    }
    if (best) out.push({ column: best.column, beam: best.beam });
  }
  return out;
}
const row = (j) => ({ type: 'capplate', column: j.column, beam: j.beam });
defineKind('capplate', {
  defaults: CAPPLATE_DEFAULTS, ids: ['column', 'beam'], main: 'column', build, weldsEnd: () => true, closes: true, turns: true,
  endAt: (state, c, id) => { const m = c.column === id && state.members.find((q) => q.id === id); return m ? top(m) : null; },
  guests: (c, id) => (id === c.beam ? [{ id: c.column, end: null }] : [{ id: c.beam, end: null }]), carried: (state, c) => [[c.beam, c.column]],
  takes: (c) => ['cap:' + c.column], taken: 'capplate.err.taken',
  free: (state, ids) => freeCaps(state, ids).map(row),
  similar(state, c) { const pr = (id) => state.members.find((m) => m.id === id)?.profile.toUpperCase(), k = pr(c.column) + '|' + pr(c.beam); return freeCaps(state).filter((j) => pr(j.column) + '|' + pr(j.beam) === k).map(row); },
  starts(state, c) { const d = (id) => { const m = state.members.find((q) => q.id === id), profile = m && getProfile(m.profile, state.profiles); return profile && { m, profile, frame: frame(m.start, m.end, m.rotation) }; }, C = d(c.column), B = d(c.beam); return C && B ? capSizes(C, B) : {}; },
  hides: (p, k) => (['cpStT', 'cpStClip', 'cpStWeld'].includes(k) && !p.cpStiff) || (k === 'pitch' && p.cpRows <= 1),
  rows: (c) => [['app.k.column', { member: c.column }], ['app.k.beam', { member: c.beam }]], note: () => t('capplate.note'), weldLines: () => 2,
  texts: { undo: 'capplate.undo', none: 'capplate.none', added: 'capplate.added' },
  offer: { icon: 'bi-align-top', words: ['CAPPLATE'], help: 'a cap plate on top of a column, bolted to the bottom flange of a beam that runs over it, with stiffeners in the beam.' },
});
defineParams({
  cpT: { label: 'capplate.param.t' }, cpL: { label: 'capplate.param.l' }, cpW: { label: 'capplate.param.w' }, cpRows: { label: 'capplate.param.rows' }, cpS: { label: 'capplate.param.s', help: 'capplate.help.s' },
  cpStiff: { label: 'capplate.param.stiff', help: 'capplate.help.stiff', choices: [0, 1, 2] }, cpStT: { label: 'capplate.param.st-t' }, cpStClip: { label: 'capplate.param.st-clip' }, cpStWeld: { label: 'capplate.param.st-weld' },
});
