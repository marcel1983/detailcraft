/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-embed.js — a beam or a bracket held by a plate cast into concrete (kind 'embed'): the plate with its headed studs and its holes for the nails of the forms, and on it a
 * shear tab the beam is bolted to, or the member itself welded on. No DOM. mm.
 *
 * { type 'embed', beam, end, params }. The concrete is not a part of the model: its face is upright and square to the beam in plan, `emOff` past the end of the beam's line
 * (0: at it). The plate is flush with that face; its middle is at the middle of the tab's bolts, or of the member, `emUp` above it.
 *
 *   emT, emW, emL      the plate: thickness, across, up             emGrade   its steel
 *   emD, emLen         the studs: shank, height after welding       emRows, emPitch, emCols, emGage   rows one above another, and side by side
 *   emHole, emHoleE    holes near the four corners for the nails, and how far from both edges (0: none)
 *   emJoin             0 a shear tab on it, with the settings of a shear tab (connections.js buildShearTab makes it); 1 the member welded to it all round (emWeld)
 *
 * The plate stands by itself (attachTo null): the shop makes it with its studs and its tab as one piece, which goes to who pours the concrete. The studs are in built.studs under
 * the plate's id, as a floor beam's are under the beam's, so every list and every file has them (studs.js, embedStuds).
 */
import { mirrorDesign } from './anchor/rec.js';
import { t } from './i18n.js';
import { add, sub, mul, dot, len, norm, frame } from './geom.js';
import { STUD_HEADS, STUD_SIZES } from './studs.js';
import { SHEARTAB_DEFAULTS, buildShearTab, defineParams, beamEnd, numText as num, findBeamEnds } from './connections.js';
import { takenBeamEnds, allParams } from './conn-kinds.js';
import { whereAt } from './sheet-lang.js';

const TAB = ['tp', 'width', 'boltD', 'hole', 'grade', 'rows', 'pitch', 'edge', 'ev', 'gap', 'eh', 'allowance', 'weld', 'plateGrade', 'flip', 'boltL', 'slot'];
export const EMBED_DEFAULTS = Object.freeze({
  emJoin: 0, emT: 16, emW: 200, emL: 300, emGrade: 'A36', emD: 19, emLen: 150, emRows: 2, emPitch: 200, emCols: 2, emGage: 120, emUp: 0, emOff: 0, emHole: 14, emHoleE: 20, emWeld: 8,
  ...Object.fromEntries(TAB.map((k) => [k, SHEARTAB_DEFAULTS[k]])), weld: 7,   // five eighths of the tab's thickness
});
const Z = [0, 0, 1], whole = (v, hi) => Math.max(1, Math.min(hi, Math.round(v) || 1));

/** The studs' places on the plate: [{ x (up from its lower edge), u (across from its middle) }]. */
export function embedPlaces(p) {
  const n = whole(p.emRows, 12), m = whole(p.emCols, 6), out = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) out.push({ x: p.emL / 2 + (i - (n - 1) / 2) * p.emPitch, u: (k - (m - 1) / 2) * p.emGage });
  return out;
}
/** The shank the studs are made with: one of the sizes there are, or null. */
export const studSizeOf = (d) => STUD_SIZES.find((x) => Math.abs(x - d) <= 0.5) || null;

export function buildEmbed(conn, ctx) {
  const B = ctx.parts.get(conn.beam), p = allParams(conn), no = (k, f) => ({ problems: [t(k, f)] }), tab = p.emJoin !== 1; if (!B) return no('conn.err.part-missing');
  if (!['I', 'C', 'RHS', 'CHS', 'L'].includes(B.profile.kind)) return no('embed.err.section');
  const N0 = B.m[conn.end], dir = norm(sub(conn.end === 'start' ? B.m.end : B.m.start, N0));
  if (Math.abs(dir[2]) > 1e-3) return no('embed.err.level');
  const n = norm([dir[0], dir[1], 0]), face = p.emOff, T = p.emT, d = studSizeOf(p.emD), key = conn.id + '.embed', problems = [], say = (k, f) => problems.push(t(k, f));
  if (!(T > 0) || !(p.emW > 0) || !(p.emL > 0)) return no('embed.err.size');
  if (!d) return no('embed.err.stud', { d: num(p.emD), list: STUD_SIZES.join(', ') });
  if (!(p.emLen > STUD_HEADS[d].T)) return no('embed.err.stud-len');
  // the plate is flush with the concrete: its outer face is the concrete's
  const zc = N0[2] + B.voff * B.frame.v[2] + (tab ? p.ev : 0) + p.emUp, C = [N0[0] + n[0] * (face - T / 2), N0[1] + n[1] * (face - T / 2), zc], c0 = add(C, mul(Z, -p.emL / 2)), c1 = add(C, mul(Z, p.emL / 2));
  const f0 = frame(c0, c1, 0), into = mul(n, -1), rot = Math.atan2(-dot(into, f0.u), dot(into, f0.v)) * 180 / Math.PI, f = frame(c0, c1, rot);   // the studs stand on the side v looks to
  const places = embedPlaces(p), plate = { key, role: t('embed.role'), profileName: 'PL' + num2(T) + 'x' + num2(p.emW), material: p.emGrade || 'A36', start: c0, end: c1, rotation: rot, position: 'middle', attachTo: null, phaseOf: conn.beam, embed: { spec: { d, length: p.emLen, rows: whole(p.emCols, 6), gage: whole(p.emCols, 6) > 1 ? p.emGage : 0, mode: 'uniform', where: 'shop', slab: 'solid' }, side: 1, at: places } };
  const out = { setbacks: [], plates: [plate], holes: [], bolts: [], welds: [], problems };
  let on = [];   // what is welded on the outside: where it touches the plate, in the plate's own x and u
  if (tab) {
    // the tab stands on the plate as on the wall of a tube: the same generator, with a wall that is this plate
    const P0 = add(N0, mul(n, face)), wall = { m: { id: key, type: 'column', material: '', start: add(P0, mul(Z, -1e5)), end: add(P0, mul(Z, 1e5)) }, voff: 0, frame: { o: add(P0, mul(Z, -1e5)), x: Z, v: n, u: [n[1], -n[0], 0], len: 2e5 }, profile: { kind: 'RHS', depth: 0, width: p.emW, h: 1e4, b: p.emW, t: T, ro: 0 } };
    const made = buildShearTab({ ...conn, type: 'sheartab', column: key, params: { ...SHEARTAB_DEFAULTS, ...Object.fromEntries(TAB.map((k) => [k, p[k]])), tubeWay: 1 }, extra: undefined }, { parts: new Map([[conn.beam, { ...B, m: { ...B.m, [conn.end]: P0 } }], [key, wall]]), conns: [] });
    if (!made.plates) return made;
    for (const q of made.setbacks) q.by += face; for (const w of made.welds) Object.assign(w, whereAt('embed.weld.tab')); problems.push(...made.problems); for (const k of ['setbacks', 'holes', 'bolts', 'welds']) out[k].push(...made[k]);
    const q = made.plates[0]; out.plates.push(q); const a = sub(q.start, c0), u = dot(a, f.u), h = p.tp / 2 + p.weld; on = [[dot(a, f.x), dot(sub(q.end, c0), f.x), u - h, u + h]];
  } else {
    const s = B.profile, v = B.voff * B.frame.v[2] + N0[2] - c0[2], up = Math.abs(B.frame.v[2]) > 0.7, H = (up ? s.depth : s.width) / 2, W = (up ? s.width : s.depth) / 2;
    out.setbacks.push({ member: conn.beam, end: conn.end, by: face });
    out.welds.push({ conn: conn.id, kind: 'fillet', size: p.emWeld, between: [conn.beam, key], length: s.perimeter, ...whereAt('embed.weld'), allRound: true, field: true });
    on = [[v - H - p.emWeld, v + H + p.emWeld, -W - p.emWeld, W + p.emWeld]];
  }
  if (out.setbacks.some((q) => q.by < -0.05)) say('embed.err.reach', { d: num(-Math.min(...out.setbacks.map((q) => q.by))) });   // no beam goes past the end of its line
  if (p.emHole > 0) for (const x of [p.emHoleE, p.emL - p.emHoleE]) for (const u of [-1, 1]) out.holes.push({ target: key, world: add(c0, add(mul(f.x, x), mul(f.u, u * (p.emW / 2 - p.emHoleE)))), face: 'plate', d: p.emHole });
  // what can be seen to be wrong
  const xs = places.map((q) => q.x), us = places.map((q) => q.u), edge = Math.min(Math.min(...xs), p.emL - Math.max(...xs), p.emW / 2 - Math.max(...us)), head = STUD_HEADS[d];
  if (edge < d / 2) say('embed.err.off', {}); else if (edge - d / 2 < d) say('embed.warn.edge', { e: num(edge - d / 2), min: num(d) });
  const near = Math.min(places.length > 1 && whole(p.emRows, 12) > 1 ? p.emPitch : Infinity, whole(p.emCols, 6) > 1 ? p.emGage : Infinity);
  if (near < head.D + 1) say('embed.err.heads', { s: num(near), min: num(head.D) });
  if (T < d / 3 - 1e-6) say('embed.warn.thin', { t: num(T), min: num(d / 3), d: num(d) });
  if (on.some(([a, b, l, r]) => a < -0.05 || b > p.emL + 0.05 || l < -p.emW / 2 - 0.05 || r > p.emW / 2 + 0.05)) say('embed.err.small', {});
  if (p.emHole > 0) {
    if (p.emHoleE < p.emHole) say('embed.warn.hole-edge', { e: num(p.emHoleE), min: num(p.emHole) });
    const H = [p.emHoleE, p.emL - p.emHoleE].flatMap((x) => [-1, 1].map((k) => [x, k * (p.emW / 2 - p.emHoleE)]));
    if (H.some(([x, u]) => places.some((q) => Math.hypot(q.x - x, q.u - u) < p.emHole / 2 + d / 2 + 3))) say('embed.err.hole-stud', {});
    if (H.some(([x, u]) => on.some(([a, b, l, r]) => x + p.emHole / 2 > a && x - p.emHole / 2 < b && u + p.emHole / 2 > l && u - p.emHole / 2 < r))) say('embed.err.hole-tab', {});
  }
  out.problems = [...new Set(problems)]; out.info = { embed: { at: add(c0, mul(Z, p.emL / 2)), n } };
  return out;
}
const num2 = (v) => String(Math.round(v * 1000) / 1000);

/** Ends of level beams that nothing holds and that meet no other steel: where a plate in the concrete can go. */
export function freeEmbeds(state, ids = null) {
  const taken = takenBeamEnds(state.connections), met = new Set(findBeamEnds(state, null).map((j) => j.beam + ':' + j.end)), out = [], places = new Map(), k = (q) => q.map((v) => Math.round(v)).join();
  for (const m of state.members) for (const e of ['start', 'end']) places.set(k(m[e]), (places.get(k(m[e])) || 0) + 1);
  for (const m of state.members) {
    if (m.type !== 'beam' || m.attach || m.curve || (ids && !ids.includes(m.id)) || Math.abs(m.start[2] - m.end[2]) > 1e-3 * len(sub(m.start, m.end))) continue;
    for (const end of ['start', 'end']) if (!taken.has(m.id + ':' + end) && !met.has(m.id + ':' + end) && places.get(k(m[end])) === 1) out.push({ beam: m.id, end });
  }
  return out;
}

beamEnd('embed', {
  ids: ['beam'], members: (c) => [c.beam], place: (raw) => ({ beam: raw.beam, end: raw.end === 'start' ? 'start' : 'end' }), carried: () => [], fits: (c, member) => !!member(c.beam), defaults: EMBED_DEFAULTS, build: buildEmbed, breaks: 1,
  analysis: 'pinned', weldsEnd: (c) => c.params?.emJoin === 1,
  free: (state, ids) => freeEmbeds(state, ids).map((j) => ({ type: 'embed', ...j })),
  similar(state, c) { const of = (id) => state.members.find((m) => m.id === id)?.profile.toUpperCase(), k = of(c.beam); return this.free(state, null).filter((j) => of(j.beam) === k); },
  hides: (p, k) => (p.emJoin === 1 ? TAB.includes(k) : k === 'emWeld') || (k === 'emHoleE' && !(p.emHole > 0)) || (k === 'emPitch' && !(p.emRows > 1)) || (k === 'emGage' && !(p.emCols > 1)),
  mirrored: (c, { moved }) => { const design = moved.has(c.beam) && mirrorDesign(c.design, [[-1, 0], [0, 1]]); return design ? { design } : null; },   // left and right as one looks at the concrete
  rows: (c) => [['app.k.beam', { member: c.beam }], ['app.k.end', { end: c.end }]],
  texts: { undo: 'embed.undo', none: 'embed.none', added: 'embed.added' },
  offer: { icon: 'bi-layout-sidebar-inset', words: ['EMBED', 'EP'], help: 'a steel plate cast into a concrete wall, beam or footing at a free end of a level beam, with headed studs, and a shear tab on it (or the member welded to it).' },
});
const yes = () => true;
defineParams({
  emJoin: { label: 'embed.p.join', choices: [0, 1] }, emT: { label: 'embed.p.t', must: yes }, emW: { label: 'embed.p.w', must: yes }, emL: { label: 'embed.p.l', must: yes }, emGrade: { label: 'embed.p.grade' },
  emD: { label: 'embed.p.d', must: yes }, emLen: { label: 'embed.p.len', must: yes }, emRows: { label: 'embed.p.rows', must: yes }, emPitch: { label: 'embed.p.pitch' }, emCols: { label: 'embed.p.cols', must: yes }, emGage: { label: 'embed.p.gage' },
  emUp: { label: 'embed.p.up', help: 'embed.h.up', signed: true }, emOff: { label: 'embed.p.off', help: 'embed.h.off', signed: true }, emHole: { label: 'embed.p.hole', help: 'embed.h.hole' }, emHoleE: { label: 'embed.p.hole-e' }, emWeld: { label: 'embed.p.weld', must: (p) => p.emJoin === 1 },
});
