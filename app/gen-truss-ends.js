/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-truss-ends.js — the ends of a truss joined to the columns that stand there (gen-truss.js, ends 'auto'). No DOM. Millimeters.
 *
 * A fin is welded to the column's face and each chord is bolted to it: a wide flange, channel or tee through its web or stem, two angles through a
 * plate welded between them, and a tube through a tongue on a cap that closes its end. The end panel points stand clear of all that, inside the span; the columns stay on the lines the span is measured to.
 *   buildOpts(state, rec, profileOf) → { profileOf, cols? } for buildGen: what stands at the ends in this model
 *   columnsAt(state, rec) → [per truss of the row][start, end] → { id, face, tip, dy, wide, lo, hi } | { why, name } | null      face, tip: from the line of the span to where the fin
 *       starts and to where the column ends, into the span
 *   endPlan(ctx) → { xe: [start, end], post: [start, end] } or null      where the chords stop (null: that end is not joined) and where the end panel points stand
 *   joinEnds(ctx, ti, pre, y0, attachOf)  the plates, bolts and welds of one truss
 */
import { r3, mm, places, spacings, middleOfArea } from './gen-kit.js';
import { frame, dot, sub } from './geom.js';
import { getProfile } from './profiles.js';

const SET = 12, up5 = (v) => Math.ceil(v / 5 - 1e-9) * 5;
export function buildOpts(state, rec, profileOf = null) {
  const secs = profileOf || ((n) => getProfile(n, state.profiles)); return { profileOf: secs, ...(rec?.kind === 'truss' && rec.ends === 'auto' ? { cols: columnsAt(state, rec) } : {}) };
}
export function columnsAt(state, rec) {
  const a = rec.angle * Math.PI / 180, X = [Math.cos(a), Math.sin(a), 0], Y = [-X[1], X[0], 0], rows = places((rec.rows && spacings(rec.rows)) || []), posts = state.members.filter((m) => m.type === 'column');
  const at = (x, y) => [rec.origin[0] + X[0] * x + Y[0] * y, rec.origin[1] + X[1] * x + Y[1] * y, rec.origin[2]];
  return rows.map((y) => [0, rec.span].map((x, e) => {
    const E = at(x, y), s = e ? -1 : 1; let best = null;
    for (const m of posts) {
      const p = getProfile(m.profile, state.profiles), f = frame(m.start, m.end, m.rotation); if (!p || Math.abs(f.x[2]) < 0.9998) continue;
      const d = sub(m.start, E), far = Math.hypot(d[0], d[1]); if (far > Math.hypot(p.width, p.depth) / 2 + 1 || (best && far >= best.far)) continue;
      best = { m, p, f, d, far };
    }
    if (!best) return null;
    const { m, p, f, d } = best, lo = Math.min(m.start[2], m.end[2]) - rec.origin[2], hi = Math.max(m.start[2], m.end[2]) - rec.origin[2], along = s * dot(d, X), name = p.name;
    if (!['I', 'RHS'].includes(p.kind)) return { why: 'end-kind', name };
    const v = Math.abs(dot(f.v, X)), web = v < 0.0175; if (!web && v < 0.99985) return { why: 'end-askew', name };
    const tip = along + (web ? p.width : p.depth) / 2, face = web && p.kind === 'I' ? along + p.tw / 2 : tip, wide = p.kind === 'I' ? (web ? p.d - 2 * (p.tf + p.r) : p.bf) : (web ? p.depth : p.width) - 2 * (p.ro || p.t);
    return { id: m.id, name, face: r3(face), tip: r3(tip), dy: r3(dot(d, Y)), wide, lo, hi };
  }));
}

/** How a chord is bolted: { how, nx, nz, lap, h, off } — rows along and up, the length over the bolts, the plate's height, its middle from the chord's line (up); or null when no bolt fits. */
function bolting(rec, p, slope, up) {
  const d = rec.endD, edge = up5(1.75 * d), pitch = 3 * d, how = p.kind === 'RHS' || p.kind === 'CHS' ? 'tongue' : p.kind === '2L' ? 'gap' : 'side', cen = middleOfArea(p)[1];
  const lo = how === 'tongue' ? -p.depth / 2 : p.kind === 'T' || p.kind === '2L' ? null : -(p.depth / 2 - p.tf - (p.r || 0) - 5);
  let band = lo === null ? null : [lo, -lo];
  if (p.kind === 'T') band = [-p.depth / 2 + 5 - cen, p.depth / 2 - p.tf - (p.r || 0) - 5 - cen]; if (p.kind === '2L') band = [-p.depth / 2 + 10 - cen, p.depth / 2 - 10 - cen];
  if (up < 0) band = [-band[1], -band[0]];
  for (let nz = rec.endN; nz >= 1; nz--) {
    const nx = Math.ceil(rec.endN / nz), lap = 2 * edge + (nx - 1) * pitch, h = 2 * edge + (nz - 1) * pitch;
    if (nz === 1 ? band[1] - band[0] >= 2.5 * d + slope * lap : band[1] - band[0] >= h + slope * lap) return { how, nx, nz, lap, h, edge, pitch, off: r3((band[0] + band[1]) / 2) };
  }
  return null;
}
const upOf = (kind, ck) => (kind === 'T' ? (ck === 'T' ? 1 : -1) : kind === '2L' ? (ck === 'T' ? -1 : 1) : 1);   // which way the section's v points, seen from the ground (gen-truss.js upV)

export function endPlan({ K, rec, P, W, mode, cols, slopes }) {
  if (!cols) return null;
  const seen = [0, 1].map((e) => cols.map((c) => c[e])), fine = seen.map((l) => l.filter((c) => c && !c.why)), names = new Set();
  const spot = (ti, e) => { const y = places((rec.rows && spacings(rec.rows)) || [])[ti], q = K.W([e ? rec.span : 0, y, 0]); return mm(Math.round(q[0])) + ', ' + mm(Math.round(q[1])); };
  seen.forEach((l, e) => l.forEach((c, ti) => { if (!c) K.note('end-none', { at: spot(ti, e) }); else if (c.why && !names.has(c.why + c.name)) { names.add(c.why + c.name); K.note(c.why, { col: c.name }); } }));
  if (!fine.some((l) => l.length)) return null;
  const B = { T: bolting(rec, P.T, slopes.T, upOf(P.T.kind, 'T')), B: bolting(rec, P.B, slopes.B, upOf(P.B.kind, 'B')) };
  for (const ck of ['T', 'B']) if (!B[ck]) { K.say('end-bolts', { chord: P[ck].name }, true); return null; }
  const from = (q) => (q.how === 'tongue' ? SET + q.lap + rec.endT : q.how === 'gap' ? SET + q.lap : SET), held = (q) => (q.how === 'tongue' ? 0 : q.how === 'gap' ? Math.max(rec.lap, 60) : q.lap), out = { B, xe: [null, null], post: [0, 0], tip: [0, 0] };
  fine.forEach((l, e) => {
    if (!l.length) return; const tip = Math.max(...l.map((c) => c.tip)); out.tip[e] = tip; out.xe[e] = { T: up5(tip + from(B.T)), B: up5(tip + from(B.B)) };
    out.post[e] = up5(Math.max(...['T', 'B'].map((ck) => out.xe[e][ck] + held(B[ck]))) + W.E.p.depth / 2 + (mode === 'gusset' ? 70 : mode === 'lap' ? 40 : 20));
  });
  K.say('end-moment', { e: mm(Math.max(...out.post)) });
  return out;
}

export function joinEnds({ K, rec, P, cols, plan, line, chords, L }, ti, pre, y0, attachOf) {
  for (const e of [0, 1]) for (const ck of ['T', 'B']) {
    const c = cols[ti][e]; if (!c || c.why || !plan.xe[e]) continue;
    const q = plan.B[ck], p = P[ck], s = e ? -1 : 1, X = (x) => (e ? L - x : x), piece = e ? chords[ck][chords[ck].length - 1] : chords[ck][0], key = pre + 'X' + (e + 1) + ck, t = rec.endT;
    const x0 = plan.xe[e][ck], bx = q.how === 'tongue' ? x0 - rec.endT - q.lap : q.how === 'gap' ? x0 - q.lap : x0, mid = bx + q.lap / 2, zc = line[ck](X(mid))[2] + q.off, chord = pre + piece.key, m = K.by.get(chord);
    if (zc - q.h / 2 - 5 < c.lo || zc + q.h / 2 + 5 > c.hi) { K.note('end-short', { col: c.name, chord: p.name }); continue; }
    // what the fin lies against: across the truss, from its line
    let web = 0, tw = p.tw || 0; if (p.kind === 'C') { const f = frame(m.start, m.end, m.rotation), Y = K.D([0, 1, 0]); web = Math.sign(middleOfArea(p)[0]) * dot(f.u, Y) * (p.width / 2 - tw / 2); }
    const side = p.kind === 'C' && web > 0 ? 1 : -1, yf = q.how === 'gap' ? -(p.gap + t) / 2 : q.how === 'tongue' ? -rec.endT : web + side * (tw + t) / 2;
    if (Math.abs(yf - c.dy) + t / 2 + rec.weld > c.wide / 2) { K.note('end-off', { col: c.name }); continue; }
    const at = (x, y, z) => [X(x), y0 + y, z], bolts = []; for (let i = 0; i < q.nx; i++) for (let j = 0; j < q.nz; j++) bolts.push([bx + q.edge + i * q.pitch, zc + (j - (q.nz - 1) / 2) * q.pitch]);
    const end = bx + q.lap - (q.how === 'side' ? 0 : 5);
    const fin = K.rect(key + '.fin', { c: at((c.face + end) / 2, yf, zc), x: [1, 0, 0], y: [0, 0, 1], l: end - c.face, w: q.h, t, material: 'A36', name: 'gen.name.fin', attach: '@' + c.id }); if (!fin) continue;
    K.weld('end.' + key, '@' + c.id, fin.key, { size: rec.weld, most: 2 });
    let on = chord, grip = t, head = 0, ax = 1;
    if (q.how === 'tongue') {
      const hc = up5(Math.max(p.depth * Math.hypot(1, piece.d[2] / piece.d[0]), q.h) + 2 * (rec.weld + 2)), cap = K.rect(key + '.cap', { c: at(x0 - rec.endT / 2, 0, line[ck](X(x0))[2]), x: [0, 1, 0], y: [0, 0, 1], l: up5(p.width + 2 * (rec.weld + 2)), w: hc, t: rec.endT, material: 'A36', name: 'gen.name.cap', attach: attachOf(piece) });
      const tongue = K.rect(key + '.tongue', { c: at(bx + q.lap / 2, 0, zc), x: [1, 0, 0], y: [0, 0, 1], l: q.lap, w: q.h, t: rec.endT, material: 'A36', name: 'gen.name.tongue', attach: attachOf(piece) });
      if (!cap || !tongue) continue; K.weld(cap.key, chord, cap.key, { size: rec.weld, whole: true }); K.weld(tongue.key, cap.key, tongue.key, { size: rec.weld, most: 2 });
      on = tongue.key; grip = 2 * rec.endT; head = -1.5 * rec.endT;
    } else if (q.how === 'gap') {   // welded between the angles past their end, bolted to the fin beside it
      const g = Math.round(p.gap * 100) / 100, l = q.lap + Math.max(rec.lap, 60), d = [piece.d[0], 0, piece.d[2]], u = [-d[2], 0, d[0]], z0 = line[ck](X(bx + l / 2))[2] + q.off, tongue = K.rect(key + '.tongue', { c: at(bx + l / 2, 0, z0), x: d, y: u, l, w: Math.max(q.h, p.depth - 20), t: g, material: 'A36', name: 'gen.name.tongue', attach: attachOf(piece) });
      if (!tongue) continue; K.weld(tongue.key, chord, tongue.key, { size: rec.weld, most: 2 }); on = tongue.key; grip = t + g; head = yf - t / 2;
    } else { grip = t + tw; ax = -side; head = yf + side * t / 2; }
    bolts.forEach(([x, z], i) => K.through(key + '.b' + (i + 1), { at: at(x, head, z), axis: [0, ax, 0], grip, d: rec.endD, hole: rec.endD + 2, on: [fin.key, on] }));
  }
}
/** The end of a chord that is joined: its line starts at the plan's place, cut plumb. Returns the point, or null when that end is not joined. */
export const chordEnd = (plan, ck, e, line, L) => (plan?.xe[e] ? line[ck](e ? L - plan.xe[e][ck] : plan.xe[e][ck]) : null);
