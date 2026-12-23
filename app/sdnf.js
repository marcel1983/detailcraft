/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sdnf.js — steel detailing neutral files (.sdn, .sdnf, .sdf), versions 2 and 3: beams, columns and braces (packet 10), plates (20) and their holes (22). No DOM. Written from
 * the record tables published in user guides; there is no packet for bolts or welds.
 *
 *   writeSdnf(items, { name, date, names: (section) → the name to write }) → { text, report: { members, plates, holes, boltless: holes not written because they are in a rolled piece } }
 *   readSdnf(text) → { format, items, notes: [{ key, n, more? }], name, version }      items as xch-in.js wants them, in mm. Throws SdnfError { code } when it is no such file
 *
 * Written: feet with 8 decimals (a millionth of a millimeter or so), cardinal point 5 (the middle of the section), the way its depth runs as the orientation vector and rotation 0, so that no default
 * has to be known by who reads. A curved edge is written as short straight ones, under 0.1 mm off: the published text does not say where the point of a curved piece lies.
 */
import { tessellate } from './plate.js';
import { cross3 as cross, dot3 as dot, sub3 as sub, add3 as add, scale3 as mul, unit3 as unit, len3 as len } from './geom-vec.js';

export class SdnfError extends Error { constructor(code) { super(code); this.name = 'SdnfError'; this.code = code; } }
const FT = 304.8, UNITS = { feet: 304.8, foot: 304.8, ft: 304.8, inches: 25.4, inch: 25.4, in: 25.4, millimeters: 1, millimetres: 1, millimeter: 1, mm: 1, centimeters: 10, centimetres: 10, cm: 10, meters: 1000, metres: 1000, meter: 1000, m: 1000 };
const n6 = (v, d = 8) => { const s = (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d); return s.replace(/\.?0+$/, ''); };
const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/"/g, "'").replace(/[^\x20-\x7e]/g, '?');
const q = (s, n = 24) => '"' + plain(s).slice(0, n) + '"';
const ft = (p) => p.map((v) => n6(v / FT)).join(' '), way = (p) => p.map((v) => n6(v)).join(' ');
export const LIMITS = { bytes: 200e6, items: 200000, vertices: 5000 };

/** A loop of plate points with its arcs as chords, 0.1 mm off at most. */
export function straightLoop(loop, x, y, O) {
  const flat = loop.map((p) => [dot(sub(p, O), x), dot(sub(p, O), y), p[3] || 0]);
  if (!flat.some((p) => p[2])) return loop.map((p) => p.slice(0, 3));
  const R = Math.max(...flat.map((p, i) => { const b = flat[(i + 1) % flat.length], k = Math.abs(p[2]); return k ? Math.hypot(b[0] - p[0], b[1] - p[1]) * (1 + k * k) / (4 * k) : 0; }));
  const deg = Math.max(2, Math.min(15, 2 * Math.acos(Math.max(0.9, 1 - 0.1 / Math.max(R, 1))) * 180 / Math.PI));
  return tessellate(flat, deg).map((p) => add(O, add(mul(x, p[0]), mul(y, p[1]))));
}
/** A loop run clockwise seen along n (the way n points). */
function clockwise(pts, n) {
  let a = [0, 0, 0]; pts.forEach((p, i) => { a = add(a, cross(sub(p, pts[0]), sub(pts[(i + 1) % pts.length], pts[0]))); });
  return dot(a, n) > 0 ? pts : [...pts].reverse();
}

export function writeSdnf(items, { name = '', date = new Date(), names = (s) => s, revision = 0 } = {}) {
  const L = ['Packet 00', q('SDNF Version 3.0', 80), q('DetailCraft', 80), q('', 80), q(name, 80), q(name, 80), q((date.getMonth() + 1) + '/' + date.getDate() + '/' + date.getFullYear()) + ' ' + q(String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0')), revision + ' ' + q('', 80), q('', 80), '0'];
  const members = items.filter((i) => i.kind === 'member'), plates = items.filter((i) => i.kind === 'plate'), report = { members: members.length, plates: plates.length, holes: 0, holesLeft: 0, straightened: 0, trimmed: 0 };
  const own = (s, n) => { const out = q(s, n); if (out !== '"' + (s ?? '') + '"') report.trimmed++; return out; };   // a mark, section or grade the format has no room or letter for
  let id = 0;
  const fab = ['0 ' + q('') + ' 0', q('') + ' ' + q('') + ' ' + q('') + ' ' + q('') + ' 0 0'].join(' ');
  if (members.length) {
    L.push('Packet 10', q('feet') + ' ' + members.length);
    for (const m of members) {
      L.push([++id, 5, 0, 1, q(m.type), own(m.mark), 0].join(' '), [own(names(m.section), 32), own(m.grade), 0, 0, 0].join(' '), [way(m.up), ft(m.start), ft(m.end), 0, 0].join(' '), '0 0', '0 0 0 0 0 0', '0 0 0 0 0 0 0 0 0 0 0 0', fab, '0 0 0 0 0 0 0 0 0 0 0 0', '0 0 0 0 0 0 0', '0 0 0 0 0 0');
      report.holesLeft += m.holes.length;
    }
  }
  const drilled = [];
  if (plates.length) {
    L.push('Packet 20', q('feet') + ' ' + q('feet') + ' ' + plates.length);
    for (const p of plates) {
      const n = p.normal, half = mul(n, p.thickness / 2), y = cross(n, p.x), O = p.loops3[0][0].slice(0, 3), me = ++id;
      const bent = p.loops3.some((l) => l.some((v) => v[3])); if (bent) report.straightened++;
      const faces = (loop) => { const l = clockwise(loop, n); return [half, mul(half, -1)].flatMap((h) => [...l, l[0]].map((v, i) => ft(add(v, h)) + (i < l.length ? ' 1' : ' 0'))); };
      const outer = straightLoop(p.loops3[0], p.x, y, O);
      L.push([me, 0, 0, 1, q(p.role), 0].join(' '), [own(p.mark), own(p.grade), n6(p.thickness / FT), outer.length + 1, 0, 0].join(' '), ...faces(outer), fab, '0 0 0', '0 0 0 0 0', '0 0 0 0 0 0');
      for (const l of p.loops3.slice(1)) { const s = straightLoop(l, p.x, y, O); drilled.push([me, 0, p.thickness, s.length + 1, faces(s)]); }
      for (const h of p.holes) {
        const c = add(h.at, mul(n, -dot(sub(h.at, O), n))), r = h.d / 2;
        if (!h.slot) { drilled.push([me, 2, p.thickness, 1, [half, mul(half, -1)].map((k) => ft(add(c, k)) + ' ' + n6(r / FT))]); continue; }
        const w = h.slot.way, s = cross(n, w), e = h.slot.run / 2, pts = [], steps = Math.max(8, Math.ceil(Math.PI / (2 * Math.acos(Math.max(0.5, 1 - 0.1 / r)))));   // its round ends as chords
        for (const g of [1, -1]) for (let i = 0; i <= steps; i++) { const a = -Math.PI / 2 + Math.PI * i / steps; pts.push(add(c, add(mul(w, g * (e + r * Math.cos(a))), mul(s, g * r * Math.sin(a))))); }
        drilled.push([me, 0, p.thickness, pts.length + 1, faces(pts)]);
      }
    }
  }
  if (drilled.length) {
    L.push('Packet 22', q('feet') + ' ' + q('feet') + ' ' + drilled.length);
    drilled.forEach(([plate, kind, t, n, rows], i) => L.push((i + 1) + ' ' + plate, [kind, n6(t / FT), n].join(' '), ...rows, '0 0 0 0', '0 0 0'));
    report.holes = drilled.length;
  }
  return { text: L.join('\r\n') + '\r\n', report };
}

const words = (line) => { const out = []; const re = /"([^"]*)"?|[^\s,"]+/g; let m; while ((m = re.exec(line))) out.push(m[1] !== undefined ? m[1] : m[0]); return out; };
const num = (v) => { const n = Number(String(v).replace(/[dD]([+-]?\d+)$/, 'e$1')); return v === undefined || v === '' || !Number.isFinite(n) ? NaN : n; };

export function readSdnf(text) {
  if (text.length > LIMITS.bytes) throw new SdnfError('size');
  const src = text.replace(/^\ufeff/, '').split(/\r\n|\r|\n/), notes = new Map(), items = [], byId = new Map();
  const note = (key, more, n = 1) => { const o = notes.get(key) || { key, n: 0, more: [] }; o.n += n; if (more && o.more.length < 5) o.more.push(String(more).slice(0, 60)); notes.set(key, o); };
  let i = 0, name = '', v3 = false, headed = false;
  const blank = (l) => !l.trim() || l.trimStart()[0] === '#', packet = (l) => /^\s*"?packet\s+(\d+)/i.exec(l);
  const peek = () => { while (i < src.length && blank(src[i])) i++; return i < src.length ? src[i] : null; };
  /** The next record of at least n values; one broken over lines is joined. A new packet ends it. */
  const record = (n, what) => { let out = []; while (out.length < n) { const l = peek(); if (l === null || packet(l)) throw new SdnfError(what); i++; out = out.concat(words(l)); } return out; };
  const line = () => { const l = peek(); if (l === null || packet(l)) return null; i++; return words(l); };
  const toPacket = () => { for (;;) { const l = peek(); if (l === null || packet(l)) return; i++; } };
  const unit3s = (w) => { const k = UNITS[String(w).trim().toLowerCase()]; if (!k) throw new SdnfError('units'); return k; };
  const nums = (r, from, n) => { const v = r.slice(from, from + n).map(num); if (v.length < n || v.some(Number.isNaN)) throw new SdnfError('record'); return v; };

  const readMember = (k) => {
    const a = record(4, 'record'), [id, cp] = nums(a, 0, 2), type = a[4] || '', mark = a[5] || '';
    const b = record(2, 'record'), rot = num(b[2]) || 0, mx = num(b[3]) || 0, my = num(b[4]) || 0;
    const c = record(9, 'record'), up = nums(c, 0, 3), start = nums(c, 3, 3), end = nums(c, 6, 3), back = [num(c[9]) || 0, num(c[10]) || 0];
    const d = line() || [], off = [num(d[0]) || 0, num(d[1]) || 0];
    for (let r = 0; r < (v3 ? 6 : 2); r++) line();
    if (!Number.isInteger(cp) || cp < 1 || cp > 10) note('cp', mark || id);
    if (back.some((v) => v)) note('cutback', mark || id);
    if (off.some((v) => v)) note('offset', mark || id);
    if (mx || my) note('mirror', mark || id);
    if (len(up) < 1e-9) note('up', mark || id);
    return { kind: 'member', ref: String(id), type, mark, section: String(b[0]).trim(), grade: String(b[1] || '').trim(), start: mul(start, k), end: mul(end, k), up: len(up) < 1e-9 ? null : up, rot, cp, flipU: !!my, flipV: !!mx, holes: [] };
  };
  /** Two loops of points (top and bottom) or two centers. → { round: { c, r } } | { pts } on the middle plane, with the vector between the faces. */
  const readFaces = (kind, count, k) => {
    if (!(count > 0 && count <= LIMITS.vertices)) throw new SdnfError('record');
    const face = () => {
      const pts = []; let curved = false;
      for (let n = 0; n < count; n++) { const r = record(3, 'record'), p = mul(nums(r, 0, 3), k), f = num(r[3]); pts.push(p); if (f === 2) curved = true; }
      const l = peek(); if (kind !== 2 && l && !packet(l)) { const w = words(l).map(num); if (w.length === 4 && w[3] === 0 && len(sub(mul(w.slice(0, 3), k), pts[0])) < 0.05) { i++; } }   // the closing point is not in the count
      while (pts.length > 1 && len(sub(pts[pts.length - 1], pts[0])) < 0.01) pts.pop();
      return { pts, curved };
    };
    if (kind === 2) { const a = record(4, 'record'), b = record(4, 'record'), p = mul(nums(a, 0, 3), k), s = mul(nums(b, 0, 3), k), r = num(a[3]) * k; if (!(r > 0)) throw new SdnfError('record'); return { round: { c: mul(add(p, s), 0.5), r }, gap: sub(p, s) }; }
    const a = face(), b = face(), shift = sub(a.pts.reduce(add), a.pts.reduce(add));
    if (a.pts.length !== b.pts.length) throw new SdnfError('faces');
    const mid = mul(sub(mul(b.pts.reduce(add), 1 / b.pts.length), mul(a.pts.reduce(add), 1 / a.pts.length)), 0.5);
    return { pts: a.pts.map((p) => add(p, mid)), gap: add(mul(mid, -2), shift), curved: a.curved || b.curved };
  };
  const normalOf = (pts) => { let a = [0, 0, 0]; for (let j = 1; j + 1 < pts.length; j++) a = add(a, cross(sub(pts[j], pts[0]), sub(pts[j + 1], pts[0]))); return len(a) > 1e-6 ? unit(a) : null; };
  const readPlate = (k, kt) => {
    const a = record(4, 'record'), [id, face] = nums(a, 0, 2), type = a[4] || '', b = record(4, 'record'), mark = b[0], grade = String(b[1] || '').trim(), t = nums(b, 2, 1)[0] * kt, count = nums(b, 3, 1)[0];
    const it = { kind: 'plate', ref: String(id), type, mark, grade, thickness: t, holes: [] };
    if (!v3) {   // one face: its points, and which side of them the steel is
      if (!(count >= 3 && count <= LIMITS.vertices)) throw new SdnfError('record');
      const pts = []; for (let n = 0; n < count; n++) pts.push(mul(nums(record(3, 'record'), 0, 3), k));
      while (pts.length > 3 && len(sub(pts[pts.length - 1], pts[0])) < 0.01) pts.pop();
      const n = normalOf(pts); if (!n) throw new SdnfError('faces');
      if (face) note('side', mark || id);
      return { ...it, normal: n, loops3: [pts.map((p) => add(p, mul(n, -face * t / 2)))] };
    }
    const kind = num(b[5]) || 0, off = num(b[4]) || 0, f = readFaces(kind, count, k);
    for (let r = 0; r < 4; r++) line();
    if (off) note('plateoff', mark || id);
    if (f.curved) note('curved', mark || id);
    if (f.round) { const n = len(f.gap) > 1e-6 ? unit(f.gap) : null; if (!n) throw new SdnfError('faces'); const x = unit(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n)), { c, r } = f.round; return { ...it, normal: n, loops3: [[[...add(c, mul(x, r)), 1], [...add(c, mul(x, -r)), 1]]] }; }
    const n = normalOf(f.pts); if (!n) throw new SdnfError('faces');
    return { ...it, normal: n, loops3: [f.pts] };
  };
  /** A hole's loop that is a slot with round ends written as short straight edges: { at, d, run, way }, or null. */
  const slotIn = (pts, n) => {
    if (pts.length < 12) return null;
    const c = mul(pts.reduce(add), 1 / pts.length); let far = pts[0]; for (const p of pts) if (len(sub(p, c)) > len(sub(far, c))) far = p;
    let best = null, L0 = 0; pts.forEach((p, j) => { const e = sub(pts[(j + 1) % pts.length], p); if (len(e) > L0) { L0 = len(e); best = e; } });
    const w = unit(best), s = cross(n, w), across = pts.map((p) => dot(sub(p, c), s)), along = pts.map((p) => dot(sub(p, c), w)), r = (Math.max(...across) - Math.min(...across)) / 2, half = (Math.max(...along) - Math.min(...along)) / 2, e = half - r;
    if (!(r > 1) || e < -0.2 || !pts.every((_, j) => Math.abs(Math.hypot(Math.max(0, Math.abs(along[j]) - Math.max(0, e)), across[j]) - r) < 0.3 || Math.abs(Math.abs(across[j]) - r) < 0.3)) return null;
    return e < 0.2 ? { at: c, dir: n, d: 2 * r } : { at: c, dir: n, d: 2 * r, slot: { run: 2 * e, way: w } };
  };
  const readHole = (k, kt) => {
    const [, parent] = nums(record(2, 'record'), 0, 2), b = record(3, 'record'), [kind, t, count] = nums(b, 0, 3), f = readFaces(kind, count, k);
    line(); line();
    const plate = byId.get(String(parent));
    if (!plate || plate.kind !== 'plate') { note('orphan', parent); return; }
    if (t * kt < plate.thickness - 0.5) { note('blind', plate.mark || parent); return; }
    if (f.curved) note('curved', plate.mark || parent);
    if (f.round) { if (2 * f.round.r <= 200) plate.holes.push({ at: f.round.c, dir: plate.normal, d: 2 * f.round.r }); else { const n = plate.normal, x = unit(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n)), { c, r } = f.round; plate.loops3.push([[...add(c, mul(x, r)), 1], [...add(c, mul(x, -r)), 1]]); } return; }
    const slot = slotIn(f.pts, plate.normal);
    if (slot && slot.d <= 200) plate.holes.push(slot); else plate.loops3.push(f.pts);
  };

  for (;;) {
    const l = peek();
    if (l === null) break;
    const m = packet(l); i++;
    if (!m) { if (!headed) throw new SdnfError('kind'); continue; }
    const kind = Number(m[1]);
    if (kind === 0) { headed = true; const one = line() || [], ver = /version\s*([\d.]+)/i.exec(one.join(' ')); v3 = !!ver && Number(ver[1]) >= 3; if (ver) line(); line(); const s = line() || [], p = line() || []; name = String(p[0] || s[0] || '').trim(); toPacket(); continue; }
    if (!headed) throw new SdnfError('kind');
    if (![10, 20, 22].includes(kind)) { const before = i; toPacket(); if (i > before) note({ 40: 'joints', 50: 'grids', 60: 'arcs', 30: 'loads' }[kind] || 'packet', kind === 40 || kind === 50 || kind === 60 || kind === 30 ? '' : kind); continue; }
    try {
      const h = record(kind === 10 ? 2 : 2, 'record'), k = unit3s(h[0]), kt = kind === 10 ? k : h.length > 2 ? unit3s(h[1]) : k, n = num(h[h.length - 1]);
      if (!Number.isInteger(n) || n < 0) throw new SdnfError('record');
      let got = 0;
      while (peek() !== null && !packet(peek())) {
        if (items.length >= LIMITS.items) throw new SdnfError('many');
        if (kind === 22) readHole(k, kt); else { const it = kind === 10 ? readMember(k) : readPlate(k, kt); items.push(it); if (byId.has(it.ref)) note('twice', it.ref); byId.set(it.ref, it); }
        got++;
      }
      if (got !== n) note('count', got + ' / ' + n);
    } catch (e) {
      if (!(e instanceof SdnfError)) throw e;
      if (e.code === 'units' || e.code === 'many') throw e;
      note('broken', kind + ' · ' + i); toPacket();
    }
  }
  if (!headed) throw new SdnfError('kind');
  for (const it of items) if (it.kind === 'member') { it.start = it.start.map((v) => Math.round(v * 1e4) / 1e4); it.end = it.end.map((v) => Math.round(v * 1e4) / 1e4); }
  return { format: 'SDNF ' + (v3 ? '3' : '2'), items, notes: [...notes.values()], name };
}
