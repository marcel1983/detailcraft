/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-portal-cross.js — the other way round of gen-portal-joist.js (jrun 'across'): beams along the building, one over each line of columns, and joists across it that give the roof its slope. No DOM. Millimeters.
 *
 * The beams are level, bolted to the plate that closes each column (conn-capplate.js), and spliced `jsp` past a frame where a piece would be longer than a bar. The joists go from line to line, their
 * seats level on the beams (conn-joistseat.js), one at each frame; the ridge has to be over a line of columns. A canopy is the top chord that goes on past the wall.
 * There is no beam across the building: end walls, roof bracing and what else needs one are left out, and that is said.
 *
 *   crossPlan(B) → what the columns need of it, or null      crossSteel(B, plan)      both as in gen-portal-joist.js
 */
import { frame } from './geom.js';
import { r3, mm, ceil5 } from './gen-kit.js';
import { capSizes } from './conn-capplate.js';
import { seatAngle } from './conn-joistseat.js';
import { bridging } from './gen-joist-bridge.js';
import { joistOf, oneJoist, sayJoists, bearingOf, spliceFit, stabT, webRun, SPLICE_HALF, PLUMB, TORCH, BELOW, PLATE, LONGEST, FAR } from './gen-portal-joist.js';

export function crossPlan(B) {
  const { rec, K, P, cols, pieces, Z, Y } = B, base = joistOf(B); if (!base) return null;
  const { deep, top, bot } = base, raf = P.raf, spans = [];
  for (let s = 0; s < cols.length - 1; s++) {
    const l = pieces.filter((q) => q.s === s); if (l.length !== 1) { K.say('joist-ridge', {}, true); return null; }
    const [q] = l; spans.push({ s, A: cols[s], C: cols[s + 1], d: q.d, up: q.up, m: q.d[1] / q.d[0], len: (cols[s + 1].x - cols[s].x) / q.d[0] });
  }
  const m = Math.max(...spans.map((q) => Math.abs(q.m))), K1 = Math.hypot(1, m); if (m > 0.36) { K.say('joist-steep', {}, true); return null; }
  const seat = seatOf(base, raf, spans, Math.max(10, rec.pgap)); if (!seat) { K.say('joist-seat-steep', {}, true); return null; } if (seat > base.seat) K.say('joist-seat-deep', { seat: mm(seat), was: mm(base.seat) });
  if (spans.some((q) => q.len < 4 * deep || q.len < 1500)) { K.say('joist-short-across', {}, true); return null; }
  const cap = new Map(), F = frame([0, 0, 0], [0, 0, 1], 0);
  for (const C of cols) { const s = capSizes({ profile: C.p, frame: { ...F, v: [1, 0, 0], u: [0, 1, 0] } }, { profile: raf, frame: { x: [0, 1, 0], u: [1, 0, 0] } }); if (!s.cpL) { K.say('joist-cap', { name: C.p.name }, true); return null; } cap.set(C, s); }
  const J = { ...base, seat, spans, cap, across: true };
  J.under = (C) => Z(C.x) - raf.d;
  J.topOf = (C) => r3(J.under(C) + 2);
  J.out = (C) => Math.max(raf.bf / 2, cap.get(C).cpW / 2, C.p.d / 2 + TORCH - 10);
  J.gone = (q, way) => (q.m * way < 0 ? Math.abs(q.m) * deep : 0);   // how much nearer the beam the bottom of a joist comes at its upper end than its top
  J.tab = (C, q, way) => {   // the plate that holds the bottom chord's end, on that side of the column
    const x0 = J.out(C) + 15, reach = Math.max(x0 + 90, C.p.d / 2 + PLATE), low = (x) => Z(C.x) + (seat - deep) * Math.hypot(1, q.m) + q.m * way * x, high = (x) => low(x) + bot.depth * Math.hypot(1, q.m) - 5, foot = (x) => low(x) - BELOW, under = J.under(C) - rec.jct - TORCH;
    const up = Math.min(foot(0), foot(reach)) > J.under(C) + raf.tf + 10, top = up ? Infinity : under; return { up, x0, reach, high, top, foot: (x) => (up ? foot(x) : Math.min(foot(x), top - PLATE)) };
  };
  J.held = (C) => rec.jstab && cap.get(C).cpStiff === 1 && sides(C).some(([q, way]) => J.tab(C, q, way).up);   // the plates that hold the joists are on the beam's web over the column: they stiffen it too
  const sides = (C) => spans.flatMap((q) => (q.A === C ? [[q, 1]] : q.C === C ? [[q, -1]] : []));
  J.sides = sides;
  J.low = (C) => Math.min(J.under(C) - rec.jct, ...sides(C).map(([q]) => Z(C.x) + (seat - deep) * Math.hypot(1, q.m) - Math.abs(q.m) * 120), ...(rec.jstab ? sides(C).flatMap(([q, way]) => { const t = J.tab(C, q, way); return [t.foot(0), t.foot(t.reach)]; }) : [])) - 20;
  J.clear = Math.min(...cols.map((C) => J.under(C) - rec.jct), ...spans.map((q) => Math.min(Z(q.A.x), Z(q.C.x)) + (seat - deep) * Math.hypot(1, q.m)));
  J.eave = (w) => J.under(w === 'L' ? cols[0] : cols[cols.length - 1]);
  if (J.clear < 500) { K.say('low-eave', { h: mm(rec.h) }, true); return null; }
  if (Y.slice(1).some((y, i) => y - Y[i] < 1000)) { K.say('joist-bay', {}, true); return null; }
  return J;
}

/** How deep the seats have to be for angles level on the beam to hold a chord that slopes: as asked, or the least more that serves at both ends of every joist. */
function seatOf({ seat, top }, raf, spans, gap) {
  const beam = { profile: raf, frame: frame([0, -500, 0], [0, 500, 0], 0), voff: 0 }, S = { ...beam, frame: { ...beam.frame, v: [0, 0, 1], u: [1, 0, 0] } };
  const fits = (T) => spans.every((q) => [[gap / 2, 3000], [-raf.bf / 2, 3000]].every(([a, b]) => [1, -1].every((way) => {   // it begins on its half of the beam, or goes over all of it; from there up the slope or down
    const h = T - top.depth / 2, p = (s) => [q.up[0] * h + q.d[0] * s, 0, raf.d / 2 + q.up[1] * h + q.d[1] * s], [m, n] = way > 0 ? [p(a / q.d[0]), p(b)] : [p(-b), p(-a / q.d[0])], f = frame(m, n, 0); return seatAngle({ profile: top, frame: { ...f, v: [-q.up[0], 0, -q.up[1]], u: [0, -1, 0] }, voff: 0 }, S);
  })));
  for (let T = seat; T <= seat + 80; T += 5) if (fits(T)) return T; return null;
}

/** Where the joists stand along the building: one at each frame, the rest no farther apart than asked. */
function rowsOf(B, J) {
  const { rec, Y } = B, half = J.top.width / 2 + 60, out = [], marks = Y.map((y, f) => ({ y, f })), end = Y[Y.length - 1];
  if (rec.over > 300) { marks.unshift({ y: Y[0] - rec.over + half }); marks.push({ y: end + rec.over - half }); }
  marks.forEach((k, i) => { out.push(k); const next = marks[i + 1]; if (!next) return; const gap = next.y - k.y, n = Math.ceil(gap / rec.jstep - 1e-6); for (let j = 1; j < n; j++) out.push({ y: r3(k.y + gap * j / n) }); });
  return out.some((k, i) => i && k.y - out[i - 1].y < J.top.width + 40) ? null : out;
}

export function crossSteel(B, J) {
  const { rec, K, P, cols, Y, hosts, Z } = B, raf = P.raf, d = rec.boltD, n = Y.length - 1, rows = rowsOf(B, J), lens = J.spans.map((q) => q.len), bolted = rec.jfix === 'bolt' || Math.max(...lens) >= FAR - 1;
  if (!rows) { K.say('joist-near-across', {}, true); return null; }
  // ---- the beams: one row of pieces over each line of columns, all cut at the same places ----
  const capL = Math.max(...cols.map((C) => J.cap.get(C).cpL)), out = ceil5(Math.max(rec.over || 0, capL / 2 + 10)), y0 = Y[0] - out, y1 = Y[n] + out, cuts = [], ys = rows.map((q) => q.y), mids = ys.slice(1).map((y, i) => ({ y: (y + ys[i]) / 2, room: (y - ys[i]) / 2 })).filter((q) => q.room > SPLICE_HALF + 90 && Y.every((o) => Math.abs(o - q.y) > capL / 2 + SPLICE_HALF + 30));
  for (let from = y0; rec.jsp > 0 && y1 - from > LONGEST; from = cuts[cuts.length - 1]) {
    const best = Y.slice(1, -1).map((y) => { const want = y + rec.jsp, q = mids.filter((p) => p.y > y && p.y < y + (Y[Y.indexOf(y) + 1] - y) / 2 + 1).sort((a, b) => Math.abs(a.y - want) - Math.abs(b.y - want) || b.y - a.y)[0]; return q && { y: q.y, by: q.y - y, want }; }).filter((q) => q && q.y > from + 1000 && q.y - from <= LONGEST).pop();
    if (!best) { if (mids.length) break; K.say('joist-splice', { l: mm(rec.jstep) }, true); return null; }
    cuts.push(r3(best.y)); if (Math.abs(best.y - best.want) > 50) K.say('joist-splice-at', { l: mm(best.by) });
  }
  const marks = [y0, ...cuts, y1], longest = Math.max(...marks.slice(1).map((y, i) => y - marks[i])); if (longest > LONGEST) K.say('joist-beam-long-across', { l: mm(longest) });
  const pieceNo = (y) => { let i = 1; while (i < marks.length - 1 && y > marks[i]) i++; return i; }, keyAt = (C, y) => 'N' + (C.c + 1) + '.' + pieceNo(y); J.pieceNo = pieceNo;
  for (const C of cols) {
    const z = Z(C.x) - raf.d / 2, own = J.held(C) ? { cpStiff: 0 } : {};
    marks.slice(1).forEach((b, i) => { const key = 'N' + (C.c + 1) + '.' + (i + 1); K.bar(key, { profile: rec.raf, material: rec.material, a: [C.x, marks[i], z], b: [C.x, b, z], v: [0, 0, 1], name: 'gen.name.girder' }); if (i) K.conn(key + '.s', { type: 'splice', a: '#N' + (C.c + 1) + '.' + i, aEnd: 'end', b: '#' + key, params: spliceFit(raf) }); });
    Y.forEach((y, f) => K.conn('f' + (f + 1) + '.' + C.key + '.cap', { type: 'capplate', column: '#' + hosts[f].col[C.c].main, beam: '#' + keyAt(C, y), params: { ...J.cap.get(C), ...own, cpT: rec.jct, boltD: d, hole: d + 2, weld: rec.weld } }));
  }
  // ---- the joists ----
  const T = J.seat, g0 = Math.max(10, rec.pgap), edge = raf.bf / 2, some = rec.jbk !== 'own' || rec.jbr > 0, bridge = some ? K.sec(rec.jbs) : null, bridged = []; if (some && !bridge) return null;
  if (bridge && bridge.kind !== 'L') { K.say('joist-bridge', { name: bridge.name }, true); return null; }
  bearingOf(B, J, g0);
  const beyond = (w, C) => Math.max(edge, rec.can > 0 && (rec.cans === 'both' || rec.cans === w) ? rec.can + C.p.d / 2 : 0); let count = 0;
  J.spans.forEach((q) => {
    const c = q.d[0], O = [q.A.x + q.up[0] * T, Z(q.A.x) + q.up[1] * T], a0 = (q.A.inside ? g0 / 2 : -beyond('left', q.A)) / c, a1 = q.len + (q.C.inside ? -g0 / 2 : beyond('right', q.C)) / c, len = a1 - a0, up = [q.up[0], 0, q.up[1]], v = [-q.up[0], 0, -q.up[1]];
    const list = [], drift = (h) => (h - T) * q.d[1], ends = [(edge + rec.jw / 2 + 20) / c + J.gone(q, 1) - a0, q.len - (edge + rec.jw / 2 + 20) / c - J.gone(q, -1) - a0];
    const past = (C, way) => [...(rec.jstab ? [{ x: J.tab(C, q, way).reach, h: J.deep - J.bot.depth }] : []), ...[[J.cap.get(C).cpW / 2, raf.d], [C.p.d / 2, raf.d + rec.jct]].map(([x, z]) => ({ x, h: T + c * (z + q.m * way * x) }))].map((k) => ({ h: k.h, s: (way > 0 ? k.x / c : q.len - k.x / c) - drift(k.h) / c - a0 }));
    const run = webRun(B, J, ...ends, past(q.A, 1), past(q.C, -1)); if (!run) return; const { from, to, L } = run;   // those between the frames are the same: the bridging goes from panel point to panel point
    const p = (y) => (s, h) => { const a = s + a0; return [O[0] + q.d[0] * a - q.up[0] * h, y, O[1] + q.d[1] * a - q.up[1] * h]; };
    rows.forEach((row, i) => {
      const key = 'J' + (q.s + 1) + '.' + (i + 1), stab = row.f !== undefined && rec.jstab, at = p(row.y), b0 = stab ? (J.out(q.A) + 15 - drift(J.deep)) / c - a0 : L.bots[0] - 80, b1 = stab ? q.len - (J.out(q.C) + 15 + drift(J.deep)) / c - a0 : L.bots[L.bots.length - 1] + 80;
      oneJoist(B, J, key, { at, len, v, up, from, to, b0, b1, L }); count++;
      for (const [C, e] of [[q.A, '.s'], [q.C, '.e']]) K.conn(key + e, { type: 'joistseat', joist: '#' + key, support: '#' + keyAt(C, row.y), params: bolted || row.f !== undefined ? { jsJoin: 0 } : { jsJoin: 1 } });
      list.push({ key, L, no: i + 1, at: row.y, p: at });
    });
    if (bridge) bridged.push({ q: q.s, rows: bridging(B, J, bridge, 'B' + (q.s + 1), list, { len: q.len, from: -a0, along: [0, 1, 0], up }) });
  });
  if (K.problems.some((p) => p.hard)) return null; if (rec.jstab) stabs(B, J);
  if (rec.ends) K.say('joist-ends', {}); if (rec.rb || rec.strut) K.say('joist-no-rafter', {});
  if (beyond('left', cols[0]) > edge || beyond('right', cols[cols.length - 1]) > edge) K.say('joist-ext', {});
  sayJoists(B, J, { bays: lens, bolted }); K.say('joist-side', {});
  return { rows: [], lines: rows.map((q) => q.y), bridged, count };
}

/** The plates on a column's flanges, or on the beam's web where the chord is up there, that hold the bottom chords of the joists at its frame. */
function stabs(B, J) {
  const { rec, K, P, Y, hosts, cols } = B, t = stabT(rec), raf = P.raf; if (t > rec.jw - 2) { K.say('joist-stab-gap', { w: mm(rec.jw) }, true); return; }
  const w0 = raf.tw / 2, w1 = raf.bf / 2, clip = Math.max(20, raf.r || 0);   // a stiffener's outline between the flanges
  for (const C of cols) for (const way of J.held(C) ? [1, -1] : []) { const side = J.sides(C).find((s) => s[1] === way); if (side && J.tab(C, ...side).up) continue;
    Y.forEach((y, f) => { const zb = J.under(C) + raf.tf, zt = zb + raf.d - 2 * raf.tf, key = 'f' + (f + 1) + '.' + C.key + '.t' + (way > 0 ? 1 : 2) + 's', host = 'N' + (C.c + 1) + '.' + J.pieceNo(y), p = (x, z) => [C.x + way * x, y, z]; K.plate(key, { loop: [p(w0, zb + clip), p(w0 + clip, zb), p(w1, zb), p(w1, zt), p(w0 + clip, zt), p(w0, zt - clip)], n: [0, 1, 0], t, material: 'A36', name: 'gen.name.stiffener', attach: host }); K.weld(key + 'w', key, host, { size: Math.min(rec.weld, 6), most: 6 }); });
  }
  for (const C of cols) for (const [q, way] of J.sides(C)) {
    const { up, x0, reach, high, top, foot } = J.tab(C, q, way), in0 = (up ? P.raf.tw : C.p.d) / 2;
    Y.forEach((y, f) => {
      const key = 'f' + (f + 1) + '.' + C.key + '.t' + (way > 0 ? 1 : 2), host = up ? 'N' + (C.c + 1) + '.' + J.pieceNo(y) : hosts[f].col[C.c].main, p = (x, z) => [C.x + way * x, y, z], side = x0 - 7;
      const zb = J.under(C) + raf.tf, zt = zb + raf.d - 2 * raf.tf, full = up && J.held(C), loop = full ? [p(w0, zb + clip), p(w0 + clip, zb), p(w1, zb), p(w1, foot(w1)), p(reach, foot(reach)), p(reach, high(reach)), p(w1, high(w1)), p(w1, zt), p(w0 + clip, zt), p(w0, zt - clip)] : high(in0) <= top + 1 && high(side) <= top + 1 ? [p(in0, foot(in0)), p(reach, foot(reach)), p(reach, high(reach)), p(in0, high(in0))] : [p(in0, foot(in0)), p(reach, foot(reach)), p(reach, high(reach)), p(side, high(side)), p(side, top), p(in0, top)];
      K.plate(key, { loop, n: [0, 1, 0], t, material: 'A36', name: 'gen.name.stab', attach: host, holes: [{ at: p(reach - 35, foot(reach) + 35 + Math.abs(q.m) * 35), d: PLUMB }] }); K.weld(key + 'w', key, host, { size: Math.min(rec.weld, 6), most: full ? 6 : 2 });
    });
  }
}
