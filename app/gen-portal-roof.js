/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-portal-roof.js — what stands on the portal frames (gen-portal.js): purlins and girts with their cleats, doors and windows, sag rods, fly braces, eave struts
 * and the crossed bracing of roof and walls. No DOM. Millimeters.
 *
 * A row (a purlin or a girt) runs along y with its back (a channel's web, a Z's bare side) to the side its cleat is on. `out` is away from the frame.
 *   gap      one piece from frame to frame       through   one piece over all of them       lap   past the frame: channels back to back, on either side of the cleat; Zs one in the other, all on one side of it, every other piece a thickness up and out
 *   clip     weld: a plate the shop welds to the frame    bolt: an angle bolted to its flange        hold   how the row is held to it: bolt | weld
 * A window is an opening of the same text with its sill after a plus: 'L2 1500x1200 +1000'. Its frame: a head girt as over a door, a sill girt with its toes down, and two jambs between their flat sides.
 *   readDoors('L2 3000x3000 1500; R1 900x2100', bays) → [{ wall, bay, w, h, at, sill? }] or null      h: the top of the opening, of a window its sill and its height      bayList('1 4', n) → [0, 3] or null
 */
import { add, sub, mul, dot, cross, norm, len, r3, mm, spacings, places } from './gen-kit.js';
import { convex, roundOut } from './gusset-outline.js';
import { footPlate } from './gen-portal-joints.js';
import { rodName } from './rod-section.js';
import { sagTail, sagThread, skewTail } from './gen-shop.js';
import { strutLines, roofStruts, besideStrut, rods, momentFrames, canopies } from './gen-portal-long.js';

const ceil5 = (v) => Math.ceil(v / 5 - 1e-9) * 5, UP = [0, 0, 1], NORTH = [0, 1, 0], COLD = ['C', 'LC', 'Z', 'RHS'];
export function bayList(text, n) {
  const l = String(text || '').split(/[\s,;]+/).filter(Boolean).map(Number);
  return l.some((b) => !Number.isInteger(b) || b < 1 || b > n) || new Set(l).size < l.length ? null : l.map((b) => b - 1);
}
const WINDOW = /^([LR])\s*(\d{1,2})\s+(\d+(?:\.\d+)?)\s*[x*×]\s*(\d+(?:\.\d+)?)(?:\s+(\d+(?:\.\d+)?))?\s*\+\s*(\d+(?:\.\d+)?)(?:\s+(\d+(?:\.\d+)?))?$/i;   // its distance before the sill or after it
export function readDoors(text, bays) {
  const out = [];
  for (const w of String(text || '').split(/[;\n]+/).map((q) => q.trim()).filter(Boolean)) {
    const m = /^([LR])\s*(\d{1,2})\s+(\d+(?:\.\d+)?)\s*[x*×]\s*(\d+(?:\.\d+)?)(?:\s+(\d+(?:\.\d+)?))?$/i.exec(w) || WINDOW.exec(w); if (!m || out.length >= 60 || (m[5] && m[7])) return null;
    const bay = Number(m[2]) - 1, wide = Number(m[3]), h = Number(m[4]), at = m[5] ?? m[7]; if (!(bay >= 0 && bay < bays.length) || !(wide > 0) || !(h > 0)) return null;
    out.push({ wall: m[1].toUpperCase(), bay, w: wide, h, at: at === undefined ? r3((bays[bay] - wide) / 2) : Number(at), ...(m[6] === undefined ? {} : { h: r3(Number(m[6]) + h), sill: Number(m[6]) }) });
  }
  return out;
}

export function roofAndWalls(B) {
  const { rec, K, P, Y, hosts, tapered, pieces, cols } = B, out = { purlins: 0, girts: 0, layout: { rows: [], sag: [], girts: { L: [], R: [] }, braced: [], doors: [] } }, nf = Y.length, bays = Y.slice(1).map((y, i) => y - Y[i]);
  const doors = readDoors(rec.doors, bays); if (!doors) { K.say('doors', { n: nf - 1 }, true); return out; }
  for (const [k, p] of [['purlin', P.purlin], ['girt', P.girt]]) if (p && !COLD.includes(p.kind)) { K.say('cold-kind', { name: p.name }, true); return out; }
  if (rec.run === 'lap') for (const p of [P.purlin, P.girt]) if (p && !['C', 'LC', 'Z'].includes(p.kind)) { K.say('lap-kind', { name: p.name }, true); return out; }
  if (rec.run === 'lap' && bays.some((b) => b < 2 * rec.lap)) { K.say('lap-long', {}, true); return out; }
  const both = [P.purlin, P.girt].filter(Boolean), nested = rec.run === 'lap' ? both.filter((p) => p.kind === 'Z') : [], backs = rec.run === 'lap' ? both.filter((p) => p.kind !== 'Z') : [];
  if (nested.length && rec.hold === 'weld') { K.say('lap-hold', {}, true); return out; }
  if (backs.includes(P.purlin) && rec.fly) { K.say('lap-fly', {}, true); return out; }
  if (rec.run === 'lap') for (const [p, n] of [[P.purlin, rec.sag], [P.girt, rec.sagW]]) if (p && n && Math.min(...bays) / (n + 1) < rec.lap / 2 + 100) { K.say('lap-sag', {}, true); return out; }   // a rod there would have to go through two webs
  if (rec.clip === 'bolt') {
    if (backs.length) { K.say('clip-lap', {}, true); return out; }
    const A = K.sec(rec.clipSec); if (!A) return out; if (A.kind !== 'L') { K.say('clip-angle', { name: A.name }, true); return out; } B.clip = A;
  }
  if (rec.hold === 'weld' && (P.purlin || P.girt)) K.say('hold-weld', {});
  if (backs.length) K.say('lap-spacer', { t: mm(rec.ct) });
  if (nested.length) K.say('lap-nest', { t: String(Math.round(Math.max(...nested.map(webOf)) * 10) / 10) });
  if (both.length && rec.run === 'lap' && bays.length > 1) { const least = Math.max(...both.map((p) => 3 * p.depth)); if (rec.lap < least - 0.5) K.say('lap-short', { l: mm(Math.ceil(least / 10) * 10) }); }
  if (rec.run === 'through' && Y[nf - 1] + 2 * rec.over > 12200) K.say('long', { l: mm(Y[nf - 1] + 2 * rec.over) });

  // ---- purlins ----
  const rows = [];
  if (P.purlin) for (const [qi, q] of pieces.entries()) {
    const L = (q.x1 - q.x0) / q.d[0], low = q.d[1] >= -1e-9, aside = rec.run === 'lap' ? P.purlin.width : 0, C = q.ends[low ? 0 : 1], rise = low ? q.d : mul2(q.d, -1), foot = low ? q.top : add2(q.top, mul2(q.d, L)), half = C === 'ridge' ? 0 : C.free ? C.half : C.tapered ? rec.cd1 : (C.inside ? C.p.d / 2 : C.p.d) + (C.past ? C.past + aside : 0); const steep = B.truss ? (v) => v / q.d[0] + (P.raf.d + 20) * Math.abs(q.d[1]) : (v) => v;
    const p = P.purlin, least = ceil5((C.free || C === 'ridge' ? half : steep(half)) + rec.tp + p.width / 2 + 5), first = Math.max(rec.pe, least), end = q.ends[low ? 1 : 0], last = end === 'ridge' ? rec.pr : end.free ? Math.max(rec.pr, end.half + p.width) : steep(end.tapered ? rec.cd1  : (end.inside ? end.p.d / 2 : end.p.d) + (end.past ? end.past + aside : 0)) + rec.tp + p.width, room = L - first - last;
    if (first > rec.pe) K.say('eave-purlin', { min: mm(least), was: mm(rec.pe) });
    const nodes = B.truss && rec.tnode ? B.truss.nodes[qi].map((x) => (x - foot[0]) / rise[0]).filter((s) => s > first + 300 && s < L - last - 300).sort((a, b) => a - b) : null;   // over the panel points of a truss
    const one = nodes ? 1000 : /^\s*\d+(\.\d+)?\s*$/.test(rec.pstep) ? Number(rec.pstep) : 0, list = one ? null : spacings(rec.pstep, 100);
    if (!(room > 200) || (!one && !list) || (one && (one < 300 || room / one > 100))) { K.say('pstep', {}, true); return out; }
    const at = nodes ? [first, ...nodes, L - last] : one ? Array.from({ length: Math.ceil(room / one - 1e-6) + 1 }, (_, i, a) => first + room * i / Math.ceil(room / one - 1e-6)) : places(list).map((s) => first + s);
    if (at[at.length - 1] > L - Math.min(last, 60)) { K.say('pstep-long', { l: mm(at[at.length - 1]), room: mm(L) }, true); return out; }
    at.forEach((s, i) => rows.push({ key: 'P' + (qi + 1) + '.' + (i + 1), q: qi, i, s, last: i === at.length - 1, p, profile: rec.purlin, at: [foot[0] + rise[0] * s, foot[1] + rise[1] * s], out: [q.up[0], 0, q.up[1]], toes: [rise[0], 0, rise[1]], host: (f) => (B.hostAt ? B.hostAt(f, qi, foot[0] + rise[0] * (s - backOf(p) - rec.ct / 2)) : { key: hosts[f].raf[qi].top, main: hosts[f].raf[qi].main, t: tapered ? rec.tf : P.raf.tf, bar: !tapered }) }));
  }
  if (B.truss) for (const r of rows) if (B.truss.spliceNear(r.q, r.at[0], P.purlin.width + 20)) { K.say('splice-purlin', { x: mm(r.at[0]) }); break; }
  const eaves = canopies(B, Object.fromEntries([['L', cols[0]], ['R', cols[cols.length - 1]]].map(([w, C]) => { const qi = pieces.findIndex((q) => q.ends?.includes(C)), l = rows.filter((r) => r.q === qi), X = w === 'L' ? B.xL : B.xR; return [w, l.length ? Math.min(...l.map((r) => Math.hypot(r.at[0] - X, r.at[1] - B.Z(X)))) : 0]; })));
  out.layout.rows = rows.map((r) => ({ q: r.q, s: r3(r.s), x: r3(r.at[0]), z: r3(r.at[1]) }));
  for (const r of rows) { runRow(B, r, [Y.map((y, i) => ({ y, frame: i }))]); out.purlins++; }
  for (const r of eaves.rows) { runRow(B, r, [Y.map((y, i) => ({ y, frame: i }))]); out.purlins++; }
  if (rec.can) out.layout.eaves = eaves.rows.map((r) => ({ x: r3(r.at[0]), z: r3(r.at[1]) }));

  // ---- girts and doors ----
  const wallRows = [], girtRows = [];
  for (const w of ['L', 'R']) {
    const W = B.names?.[w] || w, C = w === 'L' ? cols[0] : cols[cols.length - 1], s = w === 'L' ? -1 : 1, here = doors.filter((d) => d.wall === w), on = P.girt && (!B.has || B.has[w]) && (rec.walls === 'both' || rec.walls === (w === 'L' ? 'left' : 'right'));
    if (here.length && !on) { K.say(here.every(isWin) ? 'win-wall' : 'door-wall', {}, true); return out; }
    if (!on) continue;
    const list = spacings(rec.girts, 40); if (!list) { K.say('girts', {}, true); return out; }
    const p = P.girt, eave = B.Z(w === 'L' ? B.xL : B.xR), zs = [...places(list).slice(1), ...(B.rowsUp || [])], x = w === 'L' ? B.xL : B.xR; if (zs[zs.length - 1] > eave - p.width) { K.say('girts-high', { h: mm(zs[zs.length - 1]), eave: mm(eave) }, true); return out; }
    if (B.joist && zs[zs.length - 1] + p.width / 2 + 10 > B.joist.eave(w)) { K.say('joist-girt', { h: mm(zs[zs.length - 1]), most: mm(Math.floor(B.joist.eave(w) - p.width / 2 - 10)) }, true); return out; }
    if (eaves.low[w] && zs[zs.length - 1] + p.width / 2 + 10 > eaves.low[w]) { K.say('can-girt', { h: mm(zs[zs.length - 1]), most: mm(Math.floor(eaves.low[w] - p.width / 2 - 10)) }, true); return out; }
    const jamb = here.length ? K.sec(rec.jamb) : null; if (here.length && !jamb) return out; if (jamb && !['C', 'LC', 'RHS'].includes(jamb.kind)) { K.say('jamb', { name: jamb.name }, true); return out; }
    const host = (f, z) => (B.colAt ? B.colAt(f, w, z) : { key: hosts[f].col[C.c].out, main: hosts[f].col[C.c].main, t: C.tapered ? rec.tf : C.p.tf, bf: C.tapered ? rec.bf : C.p.bf }), mk = (key, z) => ({ key, p, profile: rec.girt, girt: true, at: [x, z], out: [s, 0, 0], toes: UP, host: (f) => host(f, z) });
    const bf = C.tapered ? rec.bf : C.p.bf, half = bf / 2 + 20;
    for (const [n, d] of here.entries()) {
      d.a = Y[d.bay] + d.at; d.b = d.a + d.w; d.key = 'D' + W + (n + 1);
      const win = isWin(d), where = { wall: W, bay: d.bay + 1 }, no = (code, fills = where) => { K.say(code, fills, true); return out; }, least = Math.ceil(Math.max(300, B.clip ? 2 * B.clip.width + 10 : 0));   // the angles of head and sill both stand in the opening
      if (win && d.sill < p.width + 100) return no('win-low', { ...where, min: mm(Math.ceil(p.width + 100)) });
      if (win && d.h - d.sill < least - 1e-6) return no('win-small', { ...where, min: mm(least) });
      if (win && d.w > bays[d.bay]) return no('win-wide');
      if (d.a - jamb.width - 100 < Y[d.bay] + half || d.b + jamb.width + 100 > Y[d.bay + 1] - half) return no(win ? 'win-room' : 'door-room');
      const two = here.find((o, k) => k < n && o.bay === d.bay); if (two) return no(win || isWin(two) ? 'win-two' : 'door-two');
      if (d.h + p.width + 100 > (B.lid ? B.lid(d.bay) : eave)) return no(win ? 'win-high' : 'door-high', { h: mm(d.h) });
      if (win) (B.wins ||= []).push({ wall: W, bay: d.bay, z0: d.sill - p.width, z1: d.h + p.width });
    }
    out.layout.girts[w] = zs; const wall = []; out.layout.doors.push(...here.map((d) => ({ wall: w, bay: d.bay, a: r3(d.a), b: r3(d.b), h: d.h, ...(isWin(d) ? { sill: d.sill } : {}) })));
    zs.forEach((z, k) => {
      const r = { ...mk('G' + W + (k + 1), z), q: W, i: k }, stops = [[{ y: Y[0], frame: 0 }]];   // a door cuts the row at its jambs; one level with the header, or with the sill of a window, is left out in that bay
      bays.forEach((_, b) => {
        const d = here.find((o) => o.bay === b), end = { y: Y[b + 1], frame: b + 1 };
        if (B.reach && !B.reach(b, z)) stops.push([end]);   // the roof comes down there
        else if (!d || z - p.width / 2 > d.h + p.width + 120 || (isWin(d) && z + p.width / 2 < d.sill - p.width - 120)) stops[stops.length - 1].push(end);
        else if (z + p.width / 2 > d.h - 60 || (isWin(d) && z - p.width / 2 < d.sill + 60)) { K.say(isWin(d) ? 'girt-out-win' : 'girt-out', { z: mm(z), wall: W, bay: b + 1 }); stops.push([end]); }
        else { stops[stops.length - 1].push({ y: d.a - jamb.width, jamb: d.key + '.1', side: 1 }); stops.push([{ y: d.b + jamb.width, jamb: d.key + '.2', side: -1 }, end]); }
      });
      wallRows.push({ r, stops, jamb }); wall.push(r);
    });
    girtRows.push(...wall);
    if (B.clip && here.length) for (const d of here) {   // an angle lies on the whole flange: that of the header and that of a row which stops at the same column need room for both
      const zh = d.h + p.width / 2, need = p.width + B.clip.width, meets = (q) => q.r.girt && q.r.q === W && !q.header && q.stops.some((l) => l.length > 1 && l.some((s) => s.frame === d.bay || s.frame === d.bay + 1)), r = wallRows.find((q) => Math.abs(q.r.at[1] - zh) < need && meets(q));
      if (r) K.say('door-clip', { z: mm(r.r.at[1]), wall: W, bay: d.bay + 1, h: mm(d.h), low: mm(Math.floor(zh - need)), high: mm(Math.ceil(zh + need)) }, true);
      if (isWin(d)) sillClips(B, p, W, d, here, wallRows.filter(meets).map((q) => q.r.at[1]));
    }
    for (const d of here) wallRows.push({ r: { ...mk(d.key + '.h', d.h + p.width / 2), header: true, ...(isWin(d) ? { win: true, name: 'gen.name.win-head' } : {}) }, stops: [[{ y: Y[d.bay], frame: d.bay }, { y: Y[d.bay + 1], frame: d.bay + 1 }]], jamb, header: true });
    for (const d of here) if (isWin(d)) wallRows.push({ r: { ...mk(d.key + '.s', d.sill - p.width / 2), toes: mul(UP, -1), header: true, win: true, name: 'gen.name.win-sill' }, stops: [[{ y: Y[d.bay], frame: d.bay }, { y: Y[d.bay + 1], frame: d.bay + 1 }]], jamb, header: true });
    for (const d of here) [[d.a - jamb.width / 2, 1], [d.b + jamb.width / 2, -1]].forEach(([y, way], k) => {
      const key = d.key + '.' + (k + 1), xc = x + s * p.depth / 2, cap = 8, win = isWin(d), z0 = win ? d.sill + cap : rec.base ? 10 : 0;
      K.bar(key, { type: win ? 'brace' : 'column', profile: rec.jamb, material: jamb.kind === 'LC' ? rec.coldMat : 'A36', a: [xc, y, z0], b: [xc, y, d.h - cap], u: [0, way, 0], name: win ? 'gen.name.win-jamb' : 'gen.name.jamb' });   // that of a window stands on no ground: no column, as the uprights of a truss
      K.rect(key + '.t', { c: [xc, y, d.h - cap / 2], x: [1, 0, 0], y: NORTH, l: jamb.depth, w: jamb.width, t: cap, material: 'A36', name: 'gen.name.cap', attach: key });
      K.weld(key + '.tw', key, key + '.t', { size: Math.min(rec.weld, 5), whole: true });
      if (win) { K.rect(key + '.b', { c: [xc, y, d.sill + cap / 2], x: [1, 0, 0], y: NORTH, l: jamb.depth, w: jamb.width, t: cap, material: 'A36', name: 'gen.name.cap', attach: key }); K.weld(key + '.bw', key, key + '.b', { size: Math.min(rec.weld, 5), whole: true }); }
      const web = webOf(p), dx = Math.min(Math.min(jamb.depth, p.depth) / 4, Math.max(1.5 * rec.cb, 12 * web));
      for (const j of [-1, 1]) K.through(key + '.t' + (j > 0 ? 'b' : 'a'), { at: [xc + j * dx, y + way * jamb.width / 8, d.h - cap], axis: UP, grip: cap + web, d: rec.cb, hole: rec.cb + 2, on: [key + '.t', d.key + '.h.1'] });
      if (win) for (const j of [-1, 1]) K.through(key + '.b' + (j > 0 ? 'b' : 'a'), { at: [xc + j * dx, y + way * jamb.width / 8, d.sill + cap], axis: mul(UP, -1), grip: cap + web, d: rec.cb, hole: rec.cb + 2, on: [key + '.b', d.key + '.s.1'] });
      if (rec.base && !win) footPlate({ ...B, y, at: ([a, z]) => [a, y, z] }, key, [xc, 0], [key], { l: ceil5(jamb.depth + 150), w: ceil5(jamb.width + 40), t: 10, sx: jamb.depth + 90, sy: 0, d: 16, embed: 150, two: true });
    });
    if (jamb && here.length && p.kind === 'Z') K.say('door-z', {}, true);
  }
  for (const w of wallRows) { runRow(B, w.r, w.stops.filter((l) => l.length > 1), w.jamb); if (!w.header) out.girts++; }

  sagRods(B, rows, rec.sag, P.purlin); sagRods(B, girtRows, rec.sagW, P.girt); if (rec.sagDiag) diagonals(B, rows, girtRows); else if (B.sagged?.some((q) => q.wall)) K.say('sag-wall', {}); if (rec.sag && rec.sagRidge) ridgeRods(B, rows); flyBraces(B, rows); struts(B); const lines = strutLines(B); roofStruts(B, lines); bracing(B, lines);
  out.layout.sag = B.sagged || [];
  if (rec.rb) out.layout.braced = (bayList(rec.rb, nf - 1) || []).map((bay) => ({ bay, n: rec.rs || rec.rbn, ...(rec.rs && rec.rbp ? { only: bayList(rec.rbp, rec.rs) || [] } : {}) }));
  if (lines) out.layout.struts = lines.flatMap((l, i) => l.map((s) => ({ q: i, x: r3(pieces[i].x0 + s * pieces[i].d[0]) })));
  return out;
}
const mul2 = (a, k) => [a[0] * k, a[1] * k], add2 = (a, b) => [a[0] + b[0], a[1] + b[1]];
const webOf = (p) => p.tw ?? p.t, backOf = (p) => (p.kind === 'Z' ? p.tw / 2 : p.width / 2), flatOf = (p) => (p.kind === 'RHS' ? p.ro || 2 * p.t : p.tf + (p.ri ?? p.r ?? 0));

const isWin = (d) => d.sill !== undefined;
/**
 * Bolted supports at the sill of a window: its angle stands over it, that of a girt or a header under that one, and each lies on the whole flange. `zs`: the girts that come to one of its two columns.
 * The openings of the next bays are on the same columns; where two heads or two sills are level they share one angle (runRow). 'win-clip-up': under it there would be room only where no sill may be ('win-low').
 */
function sillClips(B, p, W, d, here, zs) {
  const { K } = B, a = B.clip.width, half = p.width / 2, need = p.width + a, n = here.indexOf(d), where = { wall: W, bay: d.bay + 1 }, near = here.filter((o) => Math.abs(o.bay - d.bay) === 1), apart = (v, w) => Math.abs(v - w) > 5e-4 && Math.abs(v - w) < need - 1e-6, no = (at, low, high) => K.say(Math.floor(low) < p.width + 100 ? 'win-clip-up' : 'win-clip', { ...where, z: mm(at), low: mm(Math.floor(low)), high: mm(Math.ceil(high)) }, true);
  const z = [...zs, ...near.map((o) => o.h + half)].find((v) => v > d.sill - half + 1e-6 && v < d.sill + half + 2 * a - 1e-6);
  if (z !== undefined) no(z, z - half - 2 * a, z + half);
  for (const o of near) {
    if (isWin(o) && here.indexOf(o) > n) continue;   // told from the other one
    if (apart(o.h, d.h)) K.say('door-clip', { ...where, z: mm(o.h + half), h: mm(d.h), low: mm(Math.floor(d.h + half - need)), high: mm(Math.ceil(d.h + half + need)) }, true);
    if (isWin(o) && apart(o.sill, d.sill)) no(o.sill - half, o.sill - need, o.sill + need);
  }
}

/** One purlin or girt with its cleats. stops: the stretches it runs over, each [{ y, frame } | { y, jamb, side }, …]. */
function runRow(B, r, stretches, jamb) {
  const { rec, K, Y } = B, { p, out, toes } = r, base = (y) => [r.at[0], y, r.at[1]], d = rec.cb, hole = d + 2, e = Math.max(25, ceil5(1.75 * d)), lapped = rec.run === 'lap' && !r.header, nest = lapped && p.kind === 'Z', through = rec.run === 'through', w = webOf(p), tube = p.kind === 'RHS';
  const A = B.clip, ct = A ? A.t : rec.ct, tall = Math.floor((p.depth - flatOf(p) - 8) / 5) * 5, hc = A ? A.depth : tall, lo = Math.max(e, ceil5((A ? Math.max(flatOf(p), A.t + (A.ri ?? A.r ?? A.t)) : flatOf(p)) + d)), hi = hc - e, apart = Math.min(hi - lo, Math.max(3 * d, Math.floor(24 * Math.min(w, ct) / 5) * 5)), mid = Math.round((lo + hi) / 2), highs = hi - lo >= 3 * d ? [Math.round(mid - apart / 2), Math.round(mid - apart / 2) + apart] : [mid];   // no further apart than 24 times the thinner part
  if (hc < lo + e - 1 && (rec.hold !== 'weld' || jamb)) { K.say('row-shallow', { name: (A || p).name }, true); return; }
  if (A && hc > tall) { K.say('clip-tall', { name: A.name, h: mm(tall) }, true); return; }
  const ends = [Y[0], Y[Y.length - 1]], cold = p.kind === 'C' || tube ? (p.kind === 'C' ? 'A36' : 'A500 Gr B') : rec.coldMat, cols = new Map(); let n = 0;
  const col = (y, frame, at, key, side, gripIn = null) => { const l = cols.get(frame) || []; l.push({ at, key, side, y, gripIn }); cols.set(frame, l); };
  if (tube) (K.oneWall ||= new Set());
  for (const line of stretches) {
    const parts = through ? [line] : line.slice(1).map((b, i) => [line[i], b]);
    for (const part of parts) {
      const a = part[0], b = part[part.length - 1], cut = (s) => lapped && s.frame !== undefined && !ends.includes(s.y) && (s === line[0] || s === line[line.length - 1]),   // the row stops at this frame for a door: nothing to lap with
        key = r.key + '.' + (++n), odd = lapped && a.frame !== undefined ? a.frame % 2 : lapped && b.frame % 2 === 0 ? 1 : 0, side = lapped && odd && !nest ? -1 : 1, up = nest && odd ? w : 0;
      const past = (s, way) => (s.jamb ? -10 * 1 : ends.includes(s.y) ? rec.over : lapped && !cut(s) ? rec.lap / 2 : -rec.pgap / 2);
      const y0 = a.y - past(a, -1), y1 = b.y + past(b, 1); if (y1 - y0 < 4 * e) { K.say('row-short', { l: mm(y1 - y0) }, true); return; }
      // its box: on the line, or in a lap its back against a cleat on the line
      const u = mul(toes, side), off = nest ? up : lapped ? side * (rec.ct / 2 + backOf(p)) : 0, c = (y) => add(add(base(y), mul(out, p.depth / 2 + up)), mul(toes, off)), flip = dot(cross(out, NORTH), u) < 0;   // u = v × x
      K.bar(key, { profile: r.profile, material: cold, a: c(flip ? y1 : y0), b: c(flip ? y0 : y1), v: out, name: r.name || (r.girt ? 'gen.name.girt' : 'gen.name.purlin') });
      if (tube) K.oneWall.add(key);
      const g = rec.pgap / 2 + e;
      part.forEach((s, i) => {
        if (s.jamb) { jambCleat(B, r, key, s, c(s.y), { k: key + (i && a.jamb ? '.jb' : '.j'), e, d, hole, hc: tall, highs, w, jamb }); return; }
        const inner = i > 0 && i < part.length - 1, end = ends.includes(s.y), way = i === 0 ? 1 : -1;
        if (inner || (lapped && !cut(s))) { col(s.y, s.frame, way * g, key, side); if (inner || !end || rec.over >= g + e) col(s.y, s.frame, -way * g, key, side); } else { col(s.y, s.frame, way * g, key, side); if (end && rec.over >= g + e) col(s.y, s.frame, -way * g, key, side); }
      });
    }
  }
  const program = through && !r.girt && !B.tapered && !B.hostAt && !A && rec.hold !== 'weld';
  for (const [f, list] of cols) {
    const host = r.host(f), y = Y[f]; if (!host) return; const id = 'f' + (f + 1) + '.' + r.key, spot = A && r.header ? [f, ...r.at.map(r3), toes[2]].join() : '', had = spot && (B.spots ||= new Map()).get(spot), k = had && (had.win || r.win) ? had.k : id, off = lapped && !nest ? 0 : backOf(p) + ct / 2, at = (s, h) => add(add([r.at[0], y + s, r.at[1]], mul(out, h)), mul(toes, -off)), g1 = Math.max(...list.map((q) => q.at)), g0 = Math.min(...list.map((q) => q.at)), alone = !A && g0 * g1 > 0 && f > 0 && f < Y.length - 1, l = alone ? g1 - g0 + 2 * e : 2 * (Math.max(g1, -g0) + e), yc = alone ? (g0 + g1) / 2 : 0;   // where only one side of an inside frame has a row, its plate stays on that side
    if (program && list.length > 1) { K.conn(k, { type: 'purlin', purlin: '#' + list[0].key, support: '#' + host.key, params: { tp: rec.ct, width: l, height: hc, boltD: d, hole, rows: highs.length, pitch: highs.length > 1 ? highs[1] - highs[0] : 50, cols: 2, gauge: 2 * Math.abs(list[0].at), edge: highs[0], weld: Math.min(rec.weld, 5), walls: 0 } }); continue; }
    if (spot && k === id) B.spots.set(spot, { k, win: r.win });
    if (k !== id) { /* the head or sill of the window in the next bay is level with it: one angle for both */ } else if (A && !host.deep) { if (!boltedClip(B, r, k, host, { y, l, e, d, hole })) return; } else {
      const deep = host.deep || 0; if (deep && Math.abs(yc) + l / 2 > host.room) { K.say('corner-room', { l: mm(l) }, true); return; }   // past flange tips, in to the web
      K.rect(k, { c: at(yc, (hc - deep) / 2), x: NORTH, y: out, l, w: hc + deep, t: ct, material: 'A36', name: 'gen.name.cleat', attach: host.main });
      K.weld(k, k, host.key, { size: Math.min(rec.weld, 5), most: 2 });
      if (deep > 150) {   // a level plate that far out from the web would bend: a plate stands under it
        const q = (h, dn) => add(at(yc, h), mul(toes, -(ct / 2 + dn))), far = Math.min(120, 30 + Math.round(deep / 5)), t = Math.max(6, ct); K.plate(k + 'g', { loop: [q(-deep, 0), q(-20, 0), q(-20, 25), q(-deep, far)], n: NORTH, t, material: 'A36', name: 'gen.name.stiffener', attach: host.main });
        K.weld(k + 'gw', k + 'g', host.key, { size: Math.min(rec.weld, 5), most: 2 }); K.weld(k + 'gc', k + 'g', k, { size: Math.min(rec.weld, 5), most: 2 });
      }
      if (host.near) for (const z of host.near) { const by = Math.abs(at(0, 0)[2] - z); if (by < 60) K.say('corner-stiff', { z: mm(r.at[1]), by: mm(by) }); }
    }
    if (rec.hold === 'weld') { [...new Set(list.map((q) => q.key))].forEach((q, i) => K.weld(id + 'h' + (i + 1), k, q, { size: Math.max(2, Math.min(rec.weld, Math.round(w))), most: 2, field: true })); continue; }
    for (const s of [...new Set(list.map((q) => q.at))]) { const on = list.filter((q) => q.at === s), front = lapped && on.length === 1 ? on[0].side : 1, deep = !nest && on.length > 1 ? w : 0; highs.forEach((h, i) => K.through(id + (s > 0 ? 'b' : 'a') + (i + 1), { at: add(at(s, h), mul(toes, -(ct / 2 + deep) * front)), axis: mul(toes, front), grip: ct + w * on.length, d, hole, on: [k, ...on.map((q) => q.key)] })); }
    if (lapped && list.length > 2) for (const s of [-1, 1]) highs.forEach((h, i) => { const on = [...new Set(list.map((q) => q.key))]; K.through(k + 'l' + (s > 0 ? 'b' : 'a') + (i + 1), { at: add(at(s * (rec.lap / 2 - e), h), mul(toes, nest ? ct / 2 : -(ct / 2 + w))), axis: toes, grip: nest ? 2 * w : ct + 2 * w, d, hole, on }); });
  }
}
/** An angle on a frame's flange, its standing leg on the back of the row and its other leg away from it, two bolts through the flange, one on each side of the frame's web. */
function boltedClip(B, r, k, host, { y, l, e, d, hole }) {
  const { rec, K } = B, A = B.clip, { p, out, toes } = r, back = mul(toes, -1), bf = host.bf ?? B.bf, g = Math.max(80, 3 * d, Math.round(0.55 * bf / 5) * 5), long = ceil5(Math.max(l, g + 2 * e)), s = backOf(p) + Math.max(Math.round(0.6 * A.width / 5) * 5, A.t + (A.ri ?? A.r ?? A.t) + d);
  if (g / 2 + 1.25 * d > bf / 2 || s + 1.25 * d > backOf(p) + A.width) { K.say('clip-flange', { name: A.name }, true); return false; }
  const c = add(add([r.at[0], y, r.at[1]], mul(back, backOf(p) + A.width / 2)), mul(out, A.depth / 2)), end = (h) => add(c, mul(NORTH, h * long / 2)), way = dot(cross(out, NORTH), back) < 0 ? 1 : -1;   // u = v × x goes away from the row
  K.bar(k, { type: 'brace', profile: A.name, material: 'A36', a: end(way), b: end(-way), v: out, name: 'gen.name.cleat', attach: host.main });
  for (const h of [-1, 1]) K.through(k + (h > 0 ? 'n' : 'm'), { at: add(add([r.at[0], y + h * g / 2, r.at[1]], mul(back, s)), mul(out, A.t)), axis: mul(out, -1), grip: A.t + host.t, d, hole, on: [k, host.key] });
  return true;
}
/** A girt's end at a door jamb: a plate on the jamb's back, under the girt's. k: its key; a girt in one length between two openings has one at each end. */
function jambCleat(B, r, key, s, c, { k, e, d, hole, highs, w, hc }) {
  const { rec, K } = B, { p, out, toes } = r, l = 10 + 2 * e, mid = add(add(c, mul(toes, -(backOf(p) + rec.ct / 2))), mul(NORTH, -s.side * l / 2)), low = mul(out, -p.depth / 2);
  K.rect(k, { c: add(mid, add(low, mul(out, hc / 2))), x: NORTH, y: out, l, w: hc, t: rec.ct, material: 'A36', name: 'gen.name.cleat', attach: s.jamb });
  K.weld(k, k, s.jamb, { size: Math.min(rec.weld, 5), most: 2 });
  highs.forEach((h, i) => K.through(k + (i + 1), { at: add(add(add(c, low), mul(out, h)), add(mul(toes, -(backOf(p) + rec.ct)), mul(NORTH, -s.side * (10 + e)))), axis: toes, grip: rec.ct + w, d, hole, on: [k, key] }));
}

// ---- sag rods, fly braces, eave struts ----
/** Would a rod of a wall from z0 to z1 in this bay go through the head or the sill of a window? */
const pastWindow = (B, r, b, z0, z1) => { if (!r.girt || !B.wins?.some((q) => q.wall === r.q && q.bay === b && q.z0 < z1 && q.z1 > z0)) return false; B.K.say('win-sag', {}); return true; };
/** Lines of rods between the rows of a slope or a wall: `count` in each bay. A rod goes through a web on both sides of the point that divides the bay, so there is room for the nuts. */
function sagRods(B, rows, count, p) {
  const { rec, K, Y } = B; if (!count || !rows.length || !rodFits(B, p)) return;
  for (const r of rows) {
    const nx = rows.find((o) => o.q === r.q && o.i === r.i + 1); if (!nx) continue;
    Y.slice(1).forEach((y1, b) => { if (pastWindow(B, r, b, r.at[1], nx.at[1])) return; for (let j = 1; j <= count; j++) {
      const y = Y[b] + (y1 - Y[b]) * j / (count + 1) + (r.i % 2 ? 30 : -30), a = rodAt(r, y), c = rodAt(nx, y), on = [r, nx].map((o) => rowAt(K, o, rodAt(o, y))), tail = sagTail(rec.sagD); if (on.some((m) => !m)) continue;   // a door cuts the row there
      K.bar('S' + (r.girt ? r.q : '') + (r.girt ? r.i + 1 : r.key.slice(1)) + '.' + (b + 1) + '.' + j, { profile: B.rod.name, material: 'A36', a: sub(a, mul(r.toes, tail)), b: add(c, mul(r.toes, tail)), v: r.out, name: 'gen.name.sag' });
      K.drill(on[0].key, a, r.toes, rec.sagD + 2); K.drill(on[1].key, c, r.toes, rec.sagD + 2); (B.sagged ||= []).push(r.girt ? { wall: r.q, y: r3(y), z0: r3(r.at[1]), z1: r3(nx.at[1]) } : { y: r3(y), x0: r3(r.at[0]), x1: r3(nx.at[0]) });
    } });
  }
}
function rodFits(B, p) {
  const { rec, K, rod } = B, no = p.kind === 'RHS' ? 'sag-tube' : rec.sagD + 60 > p.depth ? 'sag-big' : ''; if (no) { K.say(no, {}, true); return false; }
  if (!B.profiles.includes(rod.p)) { B.profiles.push(rod.p); K.say('sag-nuts', { l: mm(sagTail(rec.sagD)), th: mm(sagThread(rec.sagD)) }); }
  return true;
}
/** The middle of a row's web at y, and the piece of the row that is there, 60 or more from its end. */
const rodAt = (o, y) => add(add([o.at[0], y, o.at[1]], mul(o.out, o.p.depth / 2)), mul(o.toes, -backOf(o.p) + webOf(o.p) / 2));
const rowAt = (K, o, at) => K.members.find((m) => { if (!m.key.startsWith(o.key + '.') || !/^\d+$/.test(m.key.slice(o.key.length + 1))) return false; const d = sub(m.end, m.start), t = dot(sub(K.W(at), m.start), norm(d)); return t > 60 && t < len(d) - 60; });
/**
 * What the lines of rods pull, brought to the frames: from each line, a rod up askew to the highest row beside the next frame. One line: to both frames; two: each to its own.
 * It goes up over as few rows as leave it at 45 degrees or less from square to the webs, which is what hillside washers are made for, and through the webs between.
 */
const ASKEW = 45;
function diagonals(B, rows, girts) {
  const { rec, K, Y, P } = B, lap = rec.run === 'lap' ? rec.lap / 2 : 0, clear = Math.max(150, lap + 80); let most = 0;
  for (const [list, count, p] of [[rows, rec.sag, P.purlin], [girts, rec.sagW, P.girt]]) {
    if (!count || !list.length || K.problems.some((q) => q.hard)) continue; if (count > 2) { K.say('diag-three', {}, true); return; }
    for (const side of new Set(list.map((r) => r.q))) {
      const up = list.filter((r) => r.q === side).sort((a, b) => a.i - b.i), top = up[up.length - 1]; if (up.length < 2) continue;
      for (let b = 0; b < Y.length - 1; b++) for (const [j, s] of count === 1 ? [[1, -1], [1, 1]] : [[1, -1], [2, 1]]) {
        const f = s < 0 ? b : b + 1, y0 = Y[b] + (Y[b + 1] - Y[b]) * j / (count + 1) + s * 90, y1 = Y[f] - s * clear, run = (y1 - y0) * s; if (run < 100) { K.say('diag-short', {}, true); return; }
        const angle = (o) => Math.atan(run / len(sub(rodAt(top, 0), rodAt(o, 0)))) * 180 / Math.PI, from = [...up].reverse().find((o) => o !== top && angle(o) <= ASKEW + 0.01);
        if (!from) { K.say('diag-flat', { a: mm(angle(up[0])) }, true); return; }
        if (pastWindow(B, top, b, from.at[1], top.at[1])) continue;
        const over = up.filter((o) => o.i >= from.i), a = rodAt(from, y0), c = rodAt(top, y1), d = sub(c, a), dir = norm(d), whole = dot(d, top.toes), on = over.map((o) => { const at = add(a, mul(d, dot(sub(rodAt(o, 0), rodAt(from, 0)), top.toes) / whole)); return { at, m: rowAt(K, o, at), o }; });
        if (on.some((q) => !q.m)) continue;   // a door cuts the row there
        if (!top.girt && rec.fly && (bayList(rec.fly, 1e3) || []).some((i) => i > from.i)) { K.say('diag-fly', {}, true); return; }
        const cos = Math.abs(dot(dir, top.toes)), tail = skewTail(rec.sagD), hole = Math.ceil(rec.sagD / cos + webOf(p) * Math.sqrt(1 - cos * cos) / cos + 2); most = Math.max(most, angle(from));
        if (hole + 40 > p.depth) { K.say('sag-big', {}, true); return; }
        K.bar('SD' + side + '.' + (b + 1) + '.' + (s < 0 ? 1 : 2), { profile: B.rod.name, material: 'A36', a: sub(a, mul(dir, tail)), b: add(c, mul(dir, tail)), v: top.out, name: 'gen.name.sag' });
        for (const q of on) K.drill(q.m.key, q.at, top.toes, hole);
        (B.sagged ||= []).push(top.girt ? { wall: side, y: r3(y0), y1: r3(y1), z0: r3(from.at[1]), z1: r3(top.at[1]), diag: true } : { y: r3(y0), y1: r3(y1), x0: r3(from.at[0]), x1: r3(top.at[0]), diag: true });
      }
    }
  }
  if (most) K.say('sag-diag', { a: mm(Math.ceil(most)) });
}
/** Over a ridge: a rod from the last purlin of one slope to that of the other, so that the pull of both slopes meets. It leaves the webs askew by the slope. */
function ridgeRods(B, rows) {
  const { rec, K, P, Y, pieces } = B; if (!rows.length || !rodFits(B, P.purlin)) return; let made = false;
  pieces.forEach((q, i) => {
    if (q.ends[1] !== 'ridge' || pieces[i + 1]?.ends[0] !== 'ridge') return;
    const r = rows.find((o) => o.q === i && o.last), n = rows.find((o) => o.q === i + 1 && o.last); if (!r || !n) return;
    const used = [r, n].map((o) => (o.i % 2 ? -30 : 30)), off = used[0] === used[1] ? -used[0] : 90;   // clear of the rod that comes up to each of them
    Y.slice(1).forEach((y1, b) => { for (let j = 1; j <= rec.sag; j++) {
      const y = Y[b] + (y1 - Y[b]) * j / (rec.sag + 1) + off, a = rodAt(r, y), c = rodAt(n, y), dir = norm(sub(c, a)), tail = sagTail(rec.sagD), on = [r, n].map((o) => rowAt(K, o, rodAt(o, y))); if (on.some((m) => !m)) continue;
      K.bar('ST' + (i + 1) + '.' + (b + 1) + '.' + j, { profile: B.rod.name, material: 'A36', a: sub(a, mul(dir, tail)), b: add(c, mul(dir, tail)), v: UP, name: 'gen.name.sag' });
      [[r, a], [n, c]].forEach(([o, at], k) => { const cos = Math.abs(dot(dir, o.toes)); K.drill(on[k].key, at, o.toes, Math.ceil(rec.sagD / cos + webOf(o.p) * Math.sqrt(1 - cos * cos) / cos + 2)); });
      (B.sagged ||= []).push({ y: r3(y), x0: r3(r.at[0]), x1: r3(n.at[0]) }); made = true;
    } });
  });
  if (made) K.say('sag-ridge', { a: mm(Math.atan(rec.slope / 100) * 180 / Math.PI) });
}
/** An angle with one leg flat on a plate and on a web: its line, `n` away from the plane they share. */
const flatAngle = (K, key, sec, o) => K.bar(key, { type: 'brace', profile: sec.name, material: 'A36', a: add(o.a, mul(o.n, sec.width / 2)), b: add(o.b, mul(o.n, sec.width / 2)), u: o.n, name: o.name, ...(o.attach ? { attach: o.attach } : {}) });

function flyBraces(B, rows) {
  const { rec, K, P, Y, hosts, tapered, pieces } = B; if (!rec.fly) return;
  if (!rows.length || P.purlin.kind === 'RHS') { K.say('fly-purlin', {}, true); return; }
  const A = K.sec(rec.flySec), count = Math.max(...rows.map((r) => r.i)) + 1, want = bayList(rec.fly, count); if (!A) return;
  if (A.kind !== 'L') { K.say('fly-angle', { name: A.name }, true); return; } if (!want) { K.say('fly', { n: count }, true); return; }
  const p = P.purlin, d = rec.cb, e = ceil5(1.75 * d), t = 8;
  for (const r of rows) if (want.includes(r.i)) hosts.forEach((H, f) => {
    const q = pieces[r.q], frac = (r.at[0] - q.x0) / (q.x1 - q.x0), deep = q.depth[0] + (q.depth[1] - q.depth[0]) * frac, raf = B.hostAt ? B.hostAt(f, r.q, r.at[0]) : H.raf[r.q]; if (!raf) return; const { bf, tf, tw, d: depth } = B.hostAt ? raf : { bf: B.bf, tf: tapered ? rec.tf : P.raf.tf, tw: tapered ? rec.tw : P.raf.tw, d: deep };
    const back = add([r.at[0], Y[f], r.at[1]], mul(r.toes, -backOf(p))), at = (y, h) => add(back, add([0, y, 0], mul(r.out, h)));   // on the plane of the purlin's back
    for (const s of [-1, 1]) {
      if ((s < 0 && f === 0) || (s > 0 && f === Y.length - 1)) continue;
      const lug = [s * (bf / 2 - 5), -(depth - tf) + 5], h0 = -(depth - tf) + 5 + A.depth, low = [s * (bf / 2 + e), h0 - A.depth / 2 + 10], high = [low[0] + s * (p.depth * 0.45 - low[1]), p.depth * 0.45], k = 'f' + (f + 1) + '.F' + r.key.slice(1) + (s > 0 ? 'b' : 'a'), dir = norm([0, high[0] - low[0], high[1] - low[1]]);
      const there = K.members.filter((m) => m.key.startsWith(r.key + '.') && /^\d+$/.test(m.key.slice(r.key.length + 1)) && (() => { const g = K.W(at(high[0], high[1])), x = norm(sub(m.end, m.start)), w = dot(sub(g, m.start), x); return w > 0 && w < len(sub(m.end, m.start)); })());
      if (!there.length) { K.say('fly-end', {}); continue; }
      const top = low[1] + e + 5, un = (y, h) => add(at(y, h), mul(r.toes, t / 2));
      K.plate(k + 'p', { loop: [un(s * tw / 2, -(depth - tf)), un(low[0] - s * e, -(depth - tf)), un(low[0] + s * e, low[1] - e), un(low[0] + s * e, top), un(s * tw / 2, top)], n: r.toes, t, material: 'A36', name: 'gen.name.lug', attach: raf.main });
      K.weld(k + 'w', k + 'p', raf.web, { size: Math.min(rec.weld, 5), most: 2 }); K.weld(k + 'v', k + 'p', raf.bottom, { size: Math.min(rec.weld, 5), most: 2, maybe: true });
      const D3 = add([0, dir[1], 0], mul(r.out, dir[2])), a = sub(at(...low), mul(D3, e)), b = add(at(...high), mul(D3, e));
      flatAngle(K, k, A, { a, b, n: mul(r.toes, -1), name: 'gen.name.fly' });
      K.through(k + '1', { at: add(at(...low), mul(r.toes, -A.t)), axis: r.toes, grip: A.t + t, d, hole: d + 2, on: [k, k + 'p'] });
      K.through(k + '2', { at: add(at(...high), mul(r.toes, -A.t)), axis: r.toes, grip: A.t + webOf(p) * there.length, d, hole: d + 2, on: [k, ...there.map((m) => m.key)] });
    }
  });
}

const strutRows = (S) => { const rows = S.depth > 230 ? 3 : 2; return { rows, pitch: Math.max(50, Math.min(75, Math.floor((S.depth - 2 * S.tf - 60) / Math.max(1, rows - 1) / 5) * 5)) }; };
function struts(B) {
  const { rec, K, Y, hosts, cols, pieces } = B, n = Y.length - 1, stiff = rec.wm ? bayList(rec.wm, n) : []; if (!stiff) { K.say('wm-bays', { n }, true); return; }
  const under = B.joist ? B.joist.low : (C) => { const q = pieces.find((r) => r.ends.includes(C)), e = q.ends[0] === C ? 0 : 1; return B.Z(C.side > 0 ? B.xL : B.xR) - 60 - (B.truss ? 0 : q.depth[e] / q.d[0] + rec.haunchD); };   // under what the roof's beam needs of the column
  B.under = under; momentFrames(B, stiff, under); if (!rec.strut) return; const S = K.sec(rec.strut); if (!S) return;
  if (!['I', 'C'].includes(S.kind)) { K.say('strut', { name: S.name }, true); return; }
  for (const C of cols) {
    const q = pieces.find((r) => r.ends.includes(C)), dep = B.truss ? Infinity : Math.max(...q.depth), H = hosts[0].col[C.c], x = H.x, turn = C.side < 0; let z = B.Z(C.tapered ? (C.side > 0 ? B.xL : B.xR) : C.x - C.p.d / 2 * (C.side || 1)) - 60 - S.depth / 2;
    if (B.joist) z = B.joist.low(C) - S.depth / 2;
    if (H.corner) {   // a mitred knee: its end plates come down across the column, over the strut's plate
      const h = strutRows(S), low = H.corner(x) - rec.weld - 10 - (h.pitch * (h.rows - 1) + 2 * 40) / 2; if (low < z) { K.say('strut-low', { by: mm(z - low) }); z = low; }
    }
    if (!B.joist && S.depth > dep - 80) { K.say('strut-deep', { name: S.name }, true); return; }
    for (let b = 0; b < Y.length - 1; b++) {
      if (C.side && stiff.includes(b) && z - S.depth / 2 - 20 < (rec.wmz || under(C))) continue;   // the beam of the moment frame is there
      const k = 'E' + (C.c + 1) + '.' + (b + 1), { rows, pitch } = strutRows(S);
      if (!C.tapered) {
        const ys = [Y[b], Y[b + 1]];   // on the other wall the same strut turned half round, so the tabs of both walls' columns are one piece
        K.bar(k, { profile: rec.strut, material: 'A992', a: [x, ys[turn ? 1 : 0], z], b: [x, ys[turn ? 0 : 1], z], v: UP, name: 'gen.name.strut' });
        for (const [end, f] of [['start', turn ? b + 1 : b], ['end', turn ? b : b + 1]]) K.conn(k + '.' + end, { type: 'sheartab', beam: '#' + k, end, column: '#' + hosts[f].col[C.c].main, params: { rows, pitch, boltD: 16, hole: 18, out: 1, tp: 10, weld: rec.weld } });
        continue;
      }
      const g = rec.bf / 2 + 25, e = 40, xt = H.x; K.bar(k, { profile: rec.strut, material: 'A992', a: [xt, turn ? Y[b + 1] - g : Y[b] + g, z], b: [xt, turn ? Y[b] + g : Y[b + 1] - g, z], v: UP, name: 'gen.name.strut' });
      const m = K.by.get(k), lat = S.kind === 'C' ? K.D([1, 0, 0]) : null, web = S.kind === 'C' ? -S.width / 2 : 0, u = S.kind === 'C' ? dot(norm(cross(UP, norm(sub(m.end, m.start)))), lat) * web : 0;
      for (const [s, f] of [[1, b], [-1, b + 1]]) {
        const y0 = Y[f] + s * rec.tw / 2, y1 = Y[f] + s * (g + 2 * e), way = S.kind === 'C' ? Math.sign(u) : turn ? -1 : 1, xf = xt + u + (S.kind === 'C' ? way * 5 : way * (S.tw / 2 + 5)), kp = k + (s > 0 ? 'a' : 'b'), h = (rows - 1) * pitch + 2 * e;
        K.rect(kp, { c: [xf, (y0 + y1) / 2, z], x: NORTH, y: UP, l: Math.abs(y1 - y0), w: h, t: 10, material: 'A36', name: 'gen.name.fin', attach: hosts[f].col[C.c].main }); K.weld(kp, kp, hosts[f].col[C.c].web, { size: rec.weld, most: 2 });
        for (let i = 0; i < rows; i++) { K.through(kp + (i + 1), { at: [xf + way * 5, Y[f] + s * (g + e), z + ((rows - 1) / 2 - i) * pitch], axis: [-way, 0, 0], grip: 10 + S.tw, d: 16, hole: 18, on: [kp, k] }); }
      }
    }
  }
}

// ---- crossed bracing ----
function bracing(B, lines) {
  const { rec, K, Y, hosts, cols, pieces, tapered, P } = B, n = Y.length - 1; if (!rec.rb && !rec.wb) return;
  const byRod = [rec.rbk === 'rod', rec.wbk === 'rod'], A = K.sec(rec.brace); if (!A) return; if (!((!rec.rb || byRod[0]) && (!rec.wb || byRod[1])) && A.kind !== 'L') { K.say('brace-angle', { name: A.name }, true); return; }
  const roof = bayList(rec.rb, n), wall = bayList(rec.wb, n); if (!roof || !wall) { K.say('brace-bays', { n }, true); return; }
  const only = rec.rs && rec.rbp ? bayList(rec.rbp, rec.rs) : null; if (rec.rs && rec.rbp && !only) { K.say('rbp', { n: rec.rs }, true); return; }
  if (roof.length && lines === null && rec.rs) return; if (roof.length && byRod[0] && B.truss && P.raf.kind === 'RHS') { K.say('rod-tube', { name: P.raf.name }, true); return; }
  const aside = besideStrut(B, byRod[0] ? null : A);
  if (roof.length) pieces.forEach((q, i) => {
    const L = (q.x1 - q.x0) / q.d[0], near = (e) => (e === 'ridge' ? 0 : e.tapered ? rec.cd1 : (e.inside ? e.p.d / 2 : e.p.d) + (e.past || 0)), s0 = near(q.ends[0]) + rec.tp + 250, s1 = L - near(q.ends[1]) - rec.tp - 250, dep = Math.min(...q.depth), tube = B.truss && P.raf.kind === 'RHS', z = byRod[0] ? Math.max((tapered ? rec.tf : P.raf.tf) + 2 * rec.rbd + 15, Math.round(dep / 2)) : tube ? A.width + 15 + rec.brt / 2 : Math.max(tapered ? rec.tf + A.width + 20 : P.raf.tf + A.width + 20, Math.round(dep / 2));
    if (byRod[0] ? false : tube ? z + rec.brt / 2 + rec.weld > dep - 2 * P.raf.tf : z > dep - A.width - 10) { K.say('brace-deep', { name: A.name }, true); return; }
    if (B.joist && z - (byRod[0] ? rec.rbd : A.width + rec.brt) < B.joist.deep - B.joist.seat + 15) { K.say('joist-brace', { d: mm(B.joist.deep - B.joist.seat), beam: mm(dep) }, true); return; }
    const at = (s, y) => { const p = add2(add2(q.top, mul2(q.d, s)), mul2(q.up, -z)); return [p[0], y, p[1]]; };
    const marks = lines ? [s0, ...lines[i], s1] : [s0, s1], last = marks.length - 2, o = { at, ex: [q.d[0], 0, q.d[1]], n: [q.up[0], 0, q.up[1]], tw: tapered ? rec.tw : P.raf.tw, host: (f, p) => (B.hostAt ? B.hostAt(f, i, p[0]) : { main: hosts[f].raf[i].main, web: hosts[f].raf[i].web }) };
    for (const b of roof) for (let m = 0; m <= last; m++) {   // between the lines of struts, counted from the eave up
      if (only && !only.includes(q.d[1] >= -1e-9 ? m : last - m)) continue; const key = 'X' + (i + 1) + '.' + (b + 1) + (lines ? '.' + (m + 1) : '');
      if (B.truss && !byRod[0]) { const a = marks[m] + (m ? aside : 0), c = marks[m + 1] - (m < last ? aside : 0), k = lines ? 1 : rec.rbn; if (Array.from({ length: k + 1 }, (_, v) => a + (c - a) * v / k).some((v) => B.truss.spliceNear(i, q.x0 + v * q.d[0], 150))) K.say('splice-brace', {}); }
      (byRod[0] ? rods : panel)(B, key, byRod[0] ? { ...o, b, s0: marks[m] + (m ? aside : 0), s1: marks[m + 1] - (m < last ? aside : 0), count: lines ? 1 : rec.rbn } : A, { ...o, b, s0: marks[m] + (m ? aside : 0), s1: marks[m + 1] - (m < last ? aside : 0), count: lines ? 1 : rec.rbn });
    }
  });
  if (wall.length && rec.wm && wall.some((b) => bayList(rec.wm, n)?.includes(b))) K.say('wm-both', {});
  if (wall.length) for (const C of [cols[0], cols[cols.length - 1]]) {
    const q = pieces.find((r) => r.ends.includes(C)), H = hosts[0].col[C.c], s0 = (rec.base ? rec.bt : 0) + 250, s1 = Math.min(B.Z(C.side > 0 ? B.xL : B.xR) - Math.max(...q.depth) - rec.haunchD - 250, ...(B.truss ? [B.truss.low[C.side > 0 ? 0 : B.truss.low.length - 1] - 250] : []), ...(B.joist ? [B.joist.low(C) - (rec.strut ? K.sec(rec.strut)?.depth || 0 : 0) - 250] : []));
    for (const b of wall) { const stiff = rec.wm && bayList(rec.wm, n)?.includes(b) ? K.sec(rec.wmsec) : null, o = { b, at: (s, y) => [H.x, y, s], s0, s1: stiff ? Math.min(s1, (rec.wmz || B.under(C)) - stiff.depth - 250) : s1, count: rec.wbn, ex: UP, n: [1, 0, 0], tw: H.tw, host: (f) => ({ main: hosts[f].col[C.c].main, web: hosts[f].col[C.c].web }) }, key = 'W' + (C.c + 1) + '.' + (b + 1); if (byRod[1]) rods(B, key, o); else panel(B, key, A, o); }
  }
}
/** The crossed braces of one bay between two members with their webs square to y: one of each pair over the plates, one under. */
function panel(B, key, A, o) {
  const { rec, K, Y } = B, { b, at, s0, s1, count, ex, n } = o, S = Array.from({ length: count + 1 }, (_, i) => s0 + (s1 - s0) * i / count), t = rec.brt, d = rec.brd, e = ceil5(1.75 * d), pitch = 3 * d, nodes = new Map();
  if (s1 - s0 < 500) { K.say('brace-room', {}, true); return; }
  for (let i = 0; i < count; i++) for (const [j, i0, i1] of [[1, i, i + 1], [2, i + 1, i]]) {
    const P0 = at(S[i0], Y[b]), P1 = at(S[i1], Y[b + 1]), dir = norm(sub(P1, P0)), acr = cross(n, dir), h = A.depth / 2, start = Math.ceil(((o.tw / 2 + 15 + h * Math.abs(acr[1])) / Math.abs(dir[1])) / 5) * 5, side = j === 1 ? 1 : -1, k = key + '.' + (i + 1) + (j === 1 ? 'a' : 'b'), nn = mul(n, side);
    if (Math.abs(dir[1]) < 0.35 || Math.abs(dir[1]) > 0.97) K.say('brace-flat', { a: mm(Math.acos(Math.min(1, Math.abs(dir[1]))) * 180 / Math.PI) });
    flatAngle(K, k, A, { a: add(add(P0, mul(dir, start)), mul(nn, t / 2)), b: add(sub(P1, mul(dir, start)), mul(nn, t / 2)), n: nn, name: 'gen.name.brace' });
    for (const [P, s, f, i2] of [[P0, 1, b, i0], [P1, -1, b + 1, i1]]) {
      const id = 'f' + (f + 1) + '.' + key + '.' + (i2 + 1), N = nodes.get(id) || { P, f, way: s, pts: [], on: [] }, way = mul(dir, s), reach = start + 2 * e + (rec.brb - 1) * pitch; nodes.set(id, N);
      for (const r of [start - 5, reach]) for (const q of [-h - 10, h + 10]) { const v = add(mul(way, r), mul(acr, q)); N.pts.push([dot(v, ex), Math.abs(v[1])]); }
      for (let m = 0; m < rec.brb; m++) K.through(k + (s > 0 ? 's' : 'e') + (m + 1), { at: add(add(P, mul(way, start + e + m * pitch)), mul(nn, t / 2 + A.t)), axis: mul(nn, -1), grip: t + A.t, d, hole: d + 2, on: [k, id] });
    }
  }
  for (const [id, N] of nodes) {
    const base = o.tw / 2, xs = N.pts.map((p) => p[0]); let loop = convex([...N.pts, [Math.min(...xs), base], [Math.max(...xs), base]].map((p) => [p[0], Math.max(base, p[1])]));
    const round = roundOut(loop, 5, { from: [0, base], fixed: [{ p: [0, base], n: [0, 1] }], snap: 4 }); if (round?.length > 2) loop = round.map((p) => [p[0], Math.max(base, p[1])]);
    const h = o.host(N.f, N.P); K.plate(id, { loop: loop.map((p) => add(N.P, add(mul(ex, p[0]), [0, N.way * p[1], 0]))), n, t, material: 'A36', name: 'gen.name.gusset', attach: h.main });
    K.weld(id, id, h.web, { size: rec.weld, most: 2 });
  }
}
