/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-tierod.js — a round bar in tension with bought ends: a clevis on a gusset (another way to make a gusset, `clevis` 1) and a turnbuckle where two bars meet (kind
 * 'turnbuckle'). No DOM. mm.
 *
 * The clevis: the gusset goes in between its two jaws, one bolt or pin (boltD) through the three, and the bar screwed into its body. clNo: its number, 0 = the smallest that takes the
 * bar and the pin. Its grip is the gusset and 1/4 in.
 * The turnbuckle { a, aEnd, b, bEnd }: two bars of one size in line, their ends as tbGap apart in its opening, so it can still pull. One end has a left hand thread.
 * CLEVISES, TURNBUCKLES: sizes and weights from the AISC Steel Construction Manual, 15th ed., Tables 15-4 and 15-6, in inches and pounds; what a maker sells is alike, not the same.
 * They are bought, not made: `bought` parts, their jaws and sides counted with the body they belong to (`within`, build.js). They go to the site loose with the bar.
 * No strength is worked out here (the tables' strengths are of the maker's product, with its largest pin).
 */
import { add, sub, mul, dot, norm, cross, len, frame } from './geom.js';
import { getProfile, cleanCustom, plateName } from './profiles.js';
import { buildGusset, defineParams, ceil5, num, freeSplices, freeBraceEnds } from './connections.js';
import { defineKind, extendKind, allParams, setting, rowOf, newOne } from './conn-kinds.js';
import { t } from './i18n.js';
import { rodName, rodSection } from './rod-section.js';
import { splitMembers } from './edit-members.js';

const IN = 25.4, LB = 0.45359237, GRIP = 6.35, mm = (v) => Math.round(v * IN * 5) / 5;   // to 0.2 mm: a forging is no truer
// number, largest bar D and pin p, eye b, body n, a (body to pin), neck w, jaw t, weight
const CV = [[2, 5 / 8, 3 / 4, 1 + 7 / 16, 5 / 8, 3 + 9 / 16, 1 + 1 / 16, 5 / 16, 1], [2.5, 7 / 8, 1.5, 2.5, 1, 4, 1.25, 5 / 16, 2.5], [3, 1 + 3 / 8, 1.75, 3, 1.25, 5 + 1 / 16, 1.5, 0.5, 4], [3.5, 1.5, 2, 3.5, 1.5, 6, 1.75, 0.5, 6], [4, 1.75, 2.25, 4, 1.75, 5 + 15 / 16, 2, 0.5, 9],
  [5, 2 + 1 / 8, 2.5, 5, 2.25, 7, 2.5, 5 / 8, 16], [6, 2.5, 3, 6, 2.75, 8, 3, 0.75, 26], [7, 3, 3.75, 7, 3, 9, 3.5, 7 / 8, 36], [8, 4, 4.25, 8, 4, 10 + 1 / 8, 4, 1.5, 90]];
// bar D, end n, opening's width e, height g over all, weight; the opening is 6 in. long
const TB = [[3 / 8, 9 / 16, 9 / 16, 1 + 1 / 32, 0.42], [0.5, 25 / 32, 11 / 16, 1 + 5 / 16, 0.65], [5 / 8, 15 / 16, 13 / 16, 1.5, 0.98], [0.75, 1 + 1 / 16, 15 / 16, 1 + 23 / 32, 1.45], [7 / 8, 1 + 5 / 16, 1 + 3 / 32, 1 + 7 / 8, 1.85], [1, 1 + 7 / 16, 1 + 9 / 32, 2 + 1 / 32, 2.6],
  [1.125, 1 + 9 / 16, 1 + 13 / 32, 2 + 9 / 32, 4.06], [1.25, 1 + 9 / 16, 1 + 9 / 16, 2 + 17 / 32, 4], [1.375, 1 + 13 / 16, 1 + 11 / 16, 2.75, 6.15], [1.5, 1 + 7 / 8, 1 + 27 / 32, 3 + 1 / 32, 6.15], [1.75, 2.5, 2 + 1 / 8, 3 + 9 / 16, 9.8], [2, 2 + 13 / 16, 2 + 3 / 8, 4, 14]];
export const CLEVISES = CV.map(([no, D, p, b, n, a, w, th, lb]) => ({ no, D: D * IN, p: p * IN, b: mm(b), n: mm(n), a: mm(a), w: mm(w), t: mm(th), kg: lb * LB }));
export const TURNBUCKLES = TB.map(([D, n, e, g, lb]) => ({ D: D * IN, n: mm(n), a: 152.4, e: mm(e), g: mm(g), kg: lb * LB }));
const FIT = 0.35;   // mm: M16 goes where 5/8 in. goes
export const clevisFor = (D, pin) => CLEVISES.find((c) => D <= c.D + FIT && pin <= c.p + FIT) || null;
export const turnbuckleFor = (D) => TURNBUCKLES.find((q) => D <= q.D + FIT) || null;
const noText = (n) => (n % 1 ? Math.floor(n) + '-1/2' : String(n));
/** A bar's diameter as the shop says it: 3/4 for a bar of whole sixteenths of an inch, else millimeters. */
export function barText(D) {
  const n = Math.round(D / IN * 16); if (Math.abs(D - n * IN / 16) > 0.06 || Math.abs(D - Math.round(D)) < 0.01) return num(D) + ' mm'; const w = Math.floor(n / 16); let r = n % 16, d = 16; while (r && r % 2 === 0) { r /= 2; d /= 2; } return (r ? (w ? w + '-' : '') + r + '/' + d : String(w)) + ' in';
}
/** Is this section a solid round bar? (rod-section.js) */
export const isRod = (p) => p?.kind === 'CHS' && p.t >= p.D / 2 - 0.2;
const ring = (name, D, bore) => getProfile(name, [cleanCustom({ name, kind: 'CHS', D: Math.round(D * 100) / 100, t: Math.round((D - bore) / 2 * 100) / 100 }).profile]);
const turnTo = (a, b, v) => { const f = frame(a, b, 0); return Math.atan2(-dot(v, f.u), dot(v, f.v)) * 180 / Math.PI; };
const r2 = (v) => Math.round(v * 100) / 100;

/** The clevis's parts: o the pin's middle, d from it to the bar, n square to the gusset. */
function clevis(id, cl, o, d, n, D, grip, on) {
  const at = (x, h) => add(o, add(mul(d, x), mul(n, h))), name = 'CLEVIS ' + noText(cl.no), body = id + '.clevis', role = t('tierod.role.clevis'), R = cl.b / 2, h = cl.w / 2, neck = Math.sqrt(Math.max(0, R * R - h * h));
  const half = Math.PI - Math.asin(Math.min(1, h / R)), k = r2(Math.tan(half / 4) * 1e4) / 1e4, L = R + cl.a, pts = [[R + neck, -h], [L, -h], [L, h], [R + neck, h, k], [0, 0, k]];   // the eye in two arcs, round its far end
  return [{ key: body, type: 'plate', ifc: 'IfcMember', section: ring(name, Math.max(grip + 2 * cl.t, D + 6), D), profileName: name, start: at(cl.a, 0), end: at(cl.a + cl.n, 0), rotation: 0, kg: cl.kg },
    ...[1, -1].map((s, i) => { const a = at(-R, s * (grip + cl.t) / 2), b = at(cl.a, s * (grip + cl.t) / 2); return { key: body + '.j' + (i + 1), within: body, profileName: plateName(r2(cl.t), r2(cl.b)), start: a, end: b, rotation: turnTo(a, b, n), outline: { pts }, kg: 0 }; })]
    .map((p) => ({ role, material: 'A668', position: 'middle', attachTo: on, loose: true, bought: true, ...p }));
}

const CLEVIS = { clevis: 0, clNo: 0 };
export const clevisOn = (c) => setting(c, 'clevis') === 1;
function buildClevis(c, ctx) {
  const B = ctx.parts.get(c.brace), S = ctx.parts.get(c.support), p = allParams(c), no = (k, v) => ({ problems: [t(k, v)] }); if (!B || !S) return no('conn.err.part-missing');
  if (!isRod(B.profile)) return no('tierod.err.bar'); if (S.profile.kind === 'PL') return no('tierod.err.plate');
  const D = B.profile.D, fits = clevisFor(D, p.boltD), cl = p.clNo > 0 ? CLEVISES.find((q) => Math.round(q.no * 10) === p.clNo) : fits; if (!fits || !cl) return no('tierod.err.size', { d: num(D), pin: num(p.boltD) });
  const d = norm(sub(c.end === 'start' ? B.m.end : B.m.start, B.m[c.end])), n = norm(cross(d, S.frame.x)); if (!(len(n) > 0.5)) return no('conn.err.gu-along'); if (Math.abs(B.voff) > 0.5) return no('tierod.err.middle');
  // the gusset is that of a flat bar as wide as the eye with one bolt, moved so that the plate comes to the bar's own line
  const f = 1, x = B.frame.x, seen = { ...B, voff: (f + p.tp) / 2, frame: { ...B.frame, v: n, u: cross(n, x) }, profile: { name: B.profile.name, kind: 'PL', t: f, width: cl.b, depth: f, loops: [] } };
  const edge = Math.max(p.braceEdge, 0), made = buildGusset({ ...c, params: { ...p, bolts: 1, tube: 0, braceGauge: 0, braceGap: p.braceGap + Math.max(0, cl.b / 2 - edge), slotCut: 0 } }, { ...ctx, parts: new Map(ctx.parts).set(c.brace, seen) }); if (!made.plates) return made;
  const gu = made.plates[0], hole = made.holes.find((h) => h.target === gu.key), pin = hole.world, by = dot(sub(pin, B.m[c.end]), d), grip = p.tp + GRIP, all = grip + 2 * cl.t, problems = [...made.problems], say = (k, v) => problems.push(t(k, v));
  if (cl !== fits && (D > cl.D + FIT || p.boltD > cl.p + FIT)) say('tierod.warn.number', { no: noText(cl.no), d: num(cl.D), pin: num(cl.p), better: noText(fits.no) });
  if (p.hole > p.boltD + 2.1) say('tierod.warn.hole', { hole: num(p.hole), pin: num(p.boltD) });
  const parts = clevis(c.id, cl, pin, d, n, D, grip, c.brace), long = p.boltL || ceil5(all + p.allowance);
  return { ...made, setbacks: [{ member: c.brace, end: c.end, by: by + cl.a }], plates: [...made.plates, ...parts], welds: made.welds.filter((w) => !w.between.includes(c.brace)), cuts: [],
    holes: [hole, ...parts.slice(1).map((q) => ({ target: q.key, world: add(pin, mul(n, dot(sub(q.start, pin), n))), face: 'plate', d: p.hole }))],
    bolts: [{ conn: c.id, d: p.boltD, length: long, grip: all, grade: p.grade, head: add(pin, mul(n, all / 2)), axis: mul(n, -1), kind: 'BOLT' }], problems: [...new Set(problems)], threads: [{ member: c.brace, end: c.end, len: ceil5(cl.n + D) }], info: { ...made.info, clevis: cl.no, take: cl.n } };
}
const KEEP = new Set(['clevis', 'clNo', 'tp', 'braceGap', 'boltD', 'hole', 'grade', 'braceEdge', 'allowance', 'boltL', 'weld', 'plateGrade']);
extendKind('gusset', {
  params: CLEVIS, methods: [{ when: clevisOn, build: buildClevis }],
  hides: (p, k, x) => (k === 'clevis' ? !isRod(x.profile(x.c.brace)) : k === 'clNo' ? p.clevis !== 1 : p.clevis === 1 && !KEEP.has(k)),
});

export const TURNBUCKLE_DEFAULTS = Object.freeze({ tbGap: 75 });
function buildTurnbuckle(c, ctx) {
  const A = ctx.parts.get(c.a), B = ctx.parts.get(c.b), p = c.params, no = (k, v) => ({ problems: [t(k, v)] }); if (!A || !B) return no('conn.err.part-missing');
  if (!isRod(A.profile) || !isRod(B.profile)) return no('tierod.err.bars'); if (Math.abs(A.profile.D - B.profile.D) > 0.1) return no('tierod.err.two', { a: num(A.profile.D), b: num(B.profile.D) });
  const J = A.m[c.aEnd], K = B.m[c.bEnd], x = norm(sub(J, A.m[c.aEnd === 'end' ? 'start' : 'end'])), y = norm(sub(B.m[c.bEnd === 'end' ? 'start' : 'end'], K)), d = sub(K, J), apart = dot(d, x);
  if (dot(x, y) < 0.9999 || len(sub(d, mul(x, apart))) > 1 || apart < -1 || apart > 50) return no('tierod.err.line');
  const D = A.profile.D, q = turnbuckleFor(D); if (!q) return no('tierod.err.big', { d: num(D), most: num(TURNBUCKLES.at(-1).D) });
  const gap = Math.max(p.tbGap, apart), mid = add(J, mul(x, apart / 2)), problems = [], say = (k, v) => problems.push(t(k, v)); if (gap > q.a - 10) say('tierod.warn.gap', { gap: num(gap), most: num(q.a) });
  if (gap < 15) say('tierod.warn.no-take', { gap: num(gap) });
  const id = c.id + '.tb', name = 'TURNBUCKLE ' + barText(q.D).toUpperCase(), role = t('tierod.role.turnbuckle'), u = Math.abs(x[2]) > 0.9 ? A.frame.u : norm(cross(x, [0, 0, 1])), v = norm(cross(u, x)), at = (s, h) => add(mid, add(mul(x, s), mul(v, h))), th = r2((q.g - q.e) / 2), h = (q.e + q.g) / 4;
  const parts = [{ key: id, section: ring(name, q.g, D), profileName: name, start: at(-q.a / 2 - q.n, 0), end: at(-q.a / 2, 0), rotation: 0, kg: q.kg }, { key: id + '.e', within: id, section: ring(name, q.g, D), profileName: name, start: at(q.a / 2, 0), end: at(q.a / 2 + q.n, 0), rotation: 0, kg: 0 },
    ...[1, -1].map((s, i) => { const a = at(-q.a / 2, s * h), b = at(q.a / 2, s * h); return { key: id + '.s' + (i + 1), within: id, profileName: plateName(th, r2(q.D)), start: a, end: b, rotation: turnTo(a, b, v), kg: 0 }; })]
    .map((w) => ({ type: 'plate', ...(w.section ? { ifc: 'IfcMember' } : {}), role, material: 'A668', position: 'middle', attachTo: c.a, loose: true, bought: true, ...w }));
  return { setbacks: [{ member: c.a, end: c.aEnd, by: (gap - apart) / 2 }, { member: c.b, end: c.bEnd, by: (gap - apart) / 2 }], plates: parts, holes: [], bolts: [], welds: [], problems, info: { size: q.D, take: q.a - gap, gap },
    threads: [{ member: c.a, end: c.aEnd, len: ceil5(q.n + q.a / 2) }, { member: c.b, end: c.bEnd, len: ceil5(q.n + q.a / 2), left: true }] };   // threaded so far that the turnbuckle can be closed
}
const place = (c) => ({ a: c.a, aEnd: c.aEnd === 'start' ? 'start' : 'end', b: c.b, bEnd: c.bEnd === 'start' ? 'start' : 'end' });
const rodOf = (state, id) => { const m = state.members.find((q) => q.id === id), p = m && getProfile(m.profile, state.profiles); return isRod(p) ? p : null; };
const free = (state, ids) => {
  const taken = new Set(state.connections.filter((c) => c.type === 'turnbuckle').flatMap((c) => [c.a + ':' + c.aEnd, c.b + ':' + c.bEnd]));
  return freeSplices(state, ids).filter((j) => rodOf(state, j.a) && rodOf(state, j.b) && !taken.has(j.a + ':' + j.aEnd) && !taken.has(j.b + ':' + j.bEnd)).map((j) => rowOf('turnbuckle', j));
};
defineKind('turnbuckle', {
  defaults: TURNBUCKLE_DEFAULTS, ids: ['a', 'b'], endKeys: { a: 'aEnd', b: 'bEnd' }, place, build: buildTurnbuckle, joins: true, turns: true,
  takes: (c) => ['tb:' + c.a + ':' + c.aEnd, 'tb:' + c.b + ':' + c.bEnd], taken: 'tierod.err.taken', free, similar(state, c) { const D = rodOf(state, c.a)?.D; return free(state, null).filter((j) => rodOf(state, j.a)?.D === D); },
  rows: (c, x) => [['app.k.piece-a', { member: c.a }], ['app.k.piece-b', { member: c.b }], ...(x.info?.take ? [['tierod.k.take', { text: num(x.info.take) + ' mm' }]] : [])], note: () => t('tierod.note'), weldLines: () => 0,
  texts: { undo: 'tierod.undo', none: 'tierod.none', added: 'tierod.added' },
  offer: { icon: 'bi-arrows-collapse-vertical', words: ['TURNBUCKLE', 'TB'], help: 'a turnbuckle where two round bars of one size meet in line.' },
});
defineParams({
  clevis: { label: 'tierod.param.clevis', help: 'tierod.help.clevis', choices: [0, 1] }, clNo: { label: 'tierod.param.no', help: 'tierod.help.no', choices: [0, ...CLEVISES.map((c) => Math.round(c.no * 10))] },
  tbGap: { label: 'tierod.param.gap', help: 'tierod.help.gap' },
});

// ---- a brace made a round bar with all of its ends, in one go (conn-tierod-ui.js) ----
/** The bars of the list, mm: 1/2 in. to 2 in., and M12 to M48. */
export const ROD_SIZES = Object.freeze({ in: [8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32].map((n) => n * IN / 16), mm: [12, 16, 20, 24, 27, 30, 36, 42, 48] });
/** What a gusset gets for a bar and a pin; the hole is 1/16 in. larger, or 1/8 in. from 1 in. on (2 or 3 mm for metric pins). */
export function rodParams(D, pin) {
  const inch = Math.abs(pin / IN * 16 - Math.round(pin / IN * 16)) < 0.01, hole = Math.round((pin + (inch ? (pin < 25 ? IN / 16 : IN / 8) : pin < 24 ? 2 : 3)) * 10) / 10;
  return { clevis: 1, boltD: Math.round(pin * 100) / 100, hole, braceEdge: Math.max(40, ceil5(1.75 * pin)), tp: pin > 30 ? 20 : pin > 23 ? 16 : 12 };
}
/** Can this member be a tie rod? A straight brace that no form made; never a beam, which one could have picked by mistake. */
export const canBeRod = (m) => !!m && m.type === 'brace' && !m.curve && !m.outline && !m.gen && !m.builtup;
/**
 * Makes each member a bar D with clevises where its ends land on a column or a beam, and a turnbuckle `at` mm from its lower end when that is over 0 (in the middle of a bar too short for it).
 * Throws when a member has a joint that is not a gusset. → { conns: [ids], bars, clevises, turnbuckles, open (ends that land on nothing) }
 */
export function makeTieRods(tx, ids, { D, pin, at }) {
  const q = rodSection(rodName(D).name), out = { conns: [], bars: 0, clevises: 0, turnbuckles: 0, open: 0 }, params = rodParams(D, pin);
  if (!tx.s.profiles.some((x) => x.name.toUpperCase() === q.name.toUpperCase())) tx.addProfile(q);
  for (const id of ids) {
    const was = tx.s.members.find((m) => m.id === id), had = tx.s.connections.filter((c) => Object.values(c).includes(id)), other = had.find((c) => !(c.type === 'gusset' && c.brace === id)); if (other) throw new Error(t('tierod.ui.err.joint', { id: was.name || id }));
    tx.updateMember(id, { profile: q.name, rotation: 0, position: 'middle', ...(isRod(getProfile(was.profile, tx.s.profiles)) ? {} : { material: 'A36' }) }); out.bars++;
    for (const c of had) { tx.updateConnection(c.id, params); out.conns.push(c.id); out.clevises++; }
    const ends = freeBraceEnds(tx.s, [id]); for (const j of ends) { out.conns.push(tx.addConnection(newOne(tx.s, { type: 'gusset', brace: id, end: j.end, support: j.support, params }))); out.clevises++; }
    out.open += Math.max(0, 2 - had.length - ends.length);
    if (!(at > 0)) continue;
    const m = tx.s.members.find((x) => x.id === id), L = len(sub(m.end, m.start)), low = m.start[2] <= m.end[2] ? 'start' : 'end', x = L < 2 * at ? L / 2 : at; splitMembers(tx, [id], { kind: 'distance', x, from: low });
    const j = free(tx.s, [id])[0]; if (j) { out.conns.push(tx.addConnection(newOne(tx.s, j))); out.turnbuckles++; }
  }
  return out;
}
