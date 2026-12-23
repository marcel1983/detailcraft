/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xch-in.js — steel read from an exchange file (sdnf.js, cis2-read.js), as plain records, into the model. No DOM.
 *
 * What a reader gives: { format, items, notes: [{ key, n }], units, name }. item of a straight piece = { kind: 'member', ref, type (a word of the file), mark, section, grade, start, end (mm, on the line
 *   of its cardinal point), up (which way its depth runs) | null, rot (degrees, right-handed from start to end), cp 1…10, flipU, flipV, off: [across, up] mm, dims?, holes }
 * item of a plate = { kind: 'plate', ref, type, mark, grade, thickness, normal, loops3: [outer, …inner] in the middle plane, holes }; hole = { at, dir, d, slot?: { run, way } }
 *
 *   sectionTable(items, custom, kept) → [{ name, to, how: 'same' | 'alias' | 'kept' | 'like' | 'rod' | 'none', n, dims, differs }]    one row for each name in the file; to: a name of the
 *     catalog or ''. A name is never exchanged without being shown: 'like' (the same sizes written another way) waits for a yes; 'none' for a choice
 *   ready(items, table) → { go, out: [{ item, why }] }     which pieces can enter with that table
 *   planItems(items, table, custom, { fromStart }) → [{ item, member }] | throws     member = what Tx.addMember takes, with its holes; fromStart: the file's sections are seen from the start
 *   alreadyThere(plan, members, steel: xch-out.js items of the built model) → Set of plan rows that stand in the model already, by a member's line or by the steel itself (a connection's plate too)
 *   placeItems(tx, plan, { phase }) → { ids, failed: [{ ref, why }], holes, lostHoles }
 */
import { getProfile, plateName, cleanCustom, holeFaces } from './profiles.js';
import { plateFromWorld, rotationFor } from './plate.js';
import { rodSection } from './rod-section.js';
import { frame, toLocal } from './geom.js';
import { cross3 as cross, dot3 as dot, sub3 as sub, add3 as add, scale3 as mul, unit3 as unit, len3 as len } from './geom-vec.js';

const same = (a, b) => a.trim().toUpperCase() === b.trim().toUpperCase();
/** 0.25 → 1/4: the ways a thickness is written in the names of tubes and angles. */
function inFractions(name) {
  return name.replace(/(\d*)\.(\d+)/g, (m, w, d) => {
    const v = Number('0.' + d), n = Math.round(v * 16);
    if (Math.abs(v - n / 16) > 0.0051 || n === 0) return m;
    let a = n, b = 16; while (a % 2 === 0) { a /= 2; b /= 2; }
    return (Number(w) ? w + '-' : '') + a + '/' + b;
  });
}
/** Other ways to write the same sizes, in the order they are tried. Never another size. */
function spellings(name) {
  const n = name.trim().replace(/[*×]/g, 'x').replace(/\s+/g, ''), out = [n, inFractions(n)];
  if (/^TS\d/i.test(n)) out.push('HSS' + n.slice(2), 'HSS' + inFractions(n.slice(2)));
  if (/^(W|C|MC|S|HP|WT|M)\d+x\d+\.0+$/i.test(n)) out.push(n.replace(/\.0+$/, ''));
  return [...new Set(out)];
}
/** Which sizes of the catalog's section are not those the file states: [[size, file, catalog]]. */
export function sizesApart(p, d, tol = 1) {
  if (!p || !d) return [];
  const mine = { d: p.kind === 'CHS' ? p.D : p.depth, bf: p.kind === 'CHS' ? undefined : p.width, tw: p.tw, tf: p.tf, t: p.t };
  return Object.keys(mine).filter((k) => Number.isFinite(d[k]) && d[k] > 0 && Number.isFinite(mine[k]) && Math.abs(d[k] - mine[k]) > Math.max(tol, mine[k] * 0.02)).map((k) => [k, d[k], mine[k]]);
}
/** A section made from the sizes the file states, or null when they are not enough. */
export function ownFrom(name, d) {
  if (!d?.kind) return null;
  const size = { I: ['d', 'bf', 'tw', 'tf', 'r'], C: ['d', 'bf', 'tw', 'tf', 'r'], T: ['d', 'bf', 'tw', 'tf', 'r'], CHS: ['D', 't'], RHS: ['h', 'b', 't'], L: ['d', 'b', 't'] }[d.kind];
  const src = { ...d, D: d.d, h: d.d, b: d.bf, r: d.r || 0 };
  const r = cleanCustom({ name: String(name).trim().slice(0, 40), kind: d.kind, ...Object.fromEntries((size || []).map((k) => [k, src[k]])) });
  return r.ok ? r.profile : null;
}

export function sectionTable(items, custom = [], kept = {}) {
  const rows = new Map();
  for (const it of items) {
    if (it.kind !== 'member') continue;
    const k = String(it.section || '').trim();
    if (!rows.has(k)) rows.set(k, { name: k, to: '', how: 'none', n: 0, dims: null, differs: [] });
    const r = rows.get(k); r.n++; r.dims ||= it.dims || null;
  }
  for (const r of rows.values()) {
    const hit = r.name && getProfile(r.name, custom), mine = Object.hasOwn(kept, r.name.toUpperCase()) && getProfile(kept[r.name.toUpperCase()], custom);
    if (hit && hit.kind !== 'PL') { r.to = hit.name; r.how = same(hit.name, r.name) ? 'same' : 'alias'; }
    else if (mine) { r.to = mine.name; r.how = 'kept'; }
    else if (rodSection(r.name)) { r.own = rodSection(r.name); r.to = r.own.name; r.how = 'rod'; }
    else if (r.name) { const p = spellings(r.name).map((n) => getProfile(n, custom)).find((q) => q && q.kind !== 'PL'); if (p) { r.to = p.name; r.how = 'like'; } }
    r.differs = r.own ? [] : sizesApart(r.to && getProfile(r.to, custom), r.dims);
  }
  return [...rows.values()].sort((a, b) => (a.how === 'none' ? 0 : a.how === 'like' ? 1 : 2) - (b.how === 'none' ? 0 : b.how === 'like' ? 1 : 2) || (a.name < b.name ? -1 : 1));
}

const FAR = 1e7;
export function ready(items, table) {
  const by = new Map(table.map((r) => [r.name, r])), go = [], out = [];
  for (const item of items) {
    const pts = item.kind === 'member' ? [item.start, item.end] : item.loops3.flat();
    const why = pts.some((p) => !p.slice(0, 3).every((v) => Number.isFinite(v) && Math.abs(v) <= FAR)) ? 'far'
      : item.kind === 'member' ? (len(sub(item.end, item.start)) < 1 ? 'short' : !by.get(String(item.section || '').trim())?.to ? 'section' : by.get(String(item.section || '').trim()).how === 'like' ? 'like' : '')
        : !(item.thickness > 0 && item.thickness <= 500) ? 'thick' : '';
    if (why) out.push({ item, why }); else go.push(item);
  }
  return { go, out };
}

/** What kind of piece it is: the file's word when it says so, else how it stands. */
function typeOf(item) {
  const w = String(item.type || '').toLowerCase(), d = unit(sub(item.end, item.start)), z = Math.abs(d[2]);
  if (/col|post|pillar/.test(w)) return 'column';
  if (/brac|diag/.test(w)) return 'brace';
  if (/beam|girder|joist|purlin|girt|rafter|chan/.test(w)) return 'beam';
  return z > 0.97 ? 'column' : z > 0.35 ? 'brace' : 'beam';
}
const turned = (f, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { ...f, u: add(mul(f.u, c), mul(f.v, s)), v: add(mul(f.u, -s), mul(f.v, c)) }; };
/** The middle of a section's box from its cardinal point: [u, v]. 1–3 along the bottom, 4–6 the middle, 7–9 the top (left to right), 10 the center of gravity. */
function middleFrom(cp, p) {
  if (cp === 10) { let a = 0, x = 0, y = 0; for (const l of p.loops) l.forEach((q, i) => { const r = l[(i + 1) % l.length], c = q[0] * r[1] - r[0] * q[1]; a += c / 2; x += (q[0] + r[0]) * c / 6; y += (q[1] + r[1]) * c / 6; }); return a ? [-x / a, -y / a] : [0, 0]; }
  const i = cp - 1;
  return [(1 - i % 3) * p.width / 2, (1 - Math.floor(i / 3)) * p.depth / 2];
}
function holesOf(list, start, end, rotation, voff, p) {
  const f = frame(start, end, rotation), out = []; let lost = 0;
  const faces = holeFaces(p);
  for (const h of list || []) {
    const q = toLocal(f, h.at, voff), du = Math.abs(dot(h.dir, f.u)), dv = Math.abs(dot(h.dir, f.v));
    const face = p.kind === 'PL' ? (dv > 0.999 ? 'plate' : '') : du > 0.999 ? 'web' : dv > 0.999 ? (q.v > 0 ? 'top' : 'bottom') : '';
    if (!face || !faces.includes(face) || !(h.d > 0 && h.d <= 200)) { lost++; continue; }
    const y = face === 'web' ? q.v : q.u, o = { face, x: q.x, y, d: h.d };
    if (h.slot) { const across = face === 'web' ? f.v : f.u; o.slot = { run: h.slot.run, a: ((Math.atan2(dot(h.slot.way, across), dot(h.slot.way, f.x)) * 180 / Math.PI) % 180 + 180) % 180 }; }
    if (p.kind === 'RHS' && face === 'web' && Math.abs(q.u) > p.width / 4) o.wall = q.u > 0 ? 1 : -1;
    out.push(o);
  }
  return { holes: out, lost };
}

export function planItems(items, table, custom = [], { fromStart = false } = {}) {
  const by = new Map(table.map((r) => [r.name, r])), out = [];
  for (const item of items) {
    if (item.kind === 'plate') {
      const w = plateFromWorld({ loops3: item.loops3, normal: item.normal, thickness: item.thickness });
      if (w.error || !getProfile(plateName(w.t, w.w))) { out.push({ item, why: 'outline' }); continue; }
      const got = holesOf(item.holes, w.start, w.end, w.rotation, 0, getProfile(plateName(w.t, w.w)));
      out.push({ item, member: { type: 'plate', profile: plateName(w.t, w.w), material: item.grade || undefined, name: item.mark, start: w.start, end: w.end, rotation: w.rotation, position: 'middle', ...(w.outline ? { outline: w.outline } : {}) }, holes: got.holes, lost: got.lost });
      continue;
    }
    const row = by.get(String(item.section || '').trim()), p = getProfile(row.to, custom) || row.own && getProfile(row.to, [...custom, row.own]);
    let { start, end } = item;
    const x = unit(sub(end, start)), g = item.up && unit(sub(item.up, mul(x, dot(item.up, x)))), sure = item.up && len(sub(item.up, mul(x, dot(item.up, x)))) > 1e-3 * len(item.up);
    let f = sure ? { x, v: g, u: cross(g, x) } : frame(start, end, 0);
    if (item.rot) f = turned(f, item.rot);
    // the section stands in the file's axes with (a, b) across and up; seen from the start its left and right are the other way round
    const cp = item.cp >= 1 && item.cp <= 10 ? item.cp : 5, side = (item.flipU ? -1 : 1) * (fromStart ? -1 : 1), high = item.flipV ? -1 : 1, m = middleFrom(cp, p);
    const du = m[0] * side + (item.off?.[0] || 0) * (fromStart ? -1 : 1), dv = m[1] * high + (item.off?.[1] || 0);
    let position = 'middle', shift = [du, dv]; const mid = [start, end].map((p) => add(p, add(mul(f.u, du), mul(f.v, dv))));
    if (Math.abs(du) < 1e-6 && Math.abs(Math.abs(dv) - p.depth / 2) < 1e-6) { position = dv * high < 0 ? 'top' : 'bottom'; shift = [0, 0]; }   // on its top or bottom line: the line stays where the file has it
    const by2 = add(mul(f.u, shift[0]), mul(f.v, shift[1]));
    start = add(start, by2); end = add(end, by2);
    let v = mul(f.v, high);
    if (side * high < 0) { const k = start; start = end; end = k; }   // a mirrored section is the same steel run the other way
    const rotation = rotationFor(start, end, v), voff = position === 'top' ? -p.depth / 2 : position === 'bottom' ? p.depth / 2 : 0, got = holesOf(item.holes, start, end, rotation, voff, p);
    out.push({ item, member: { type: typeOf(item), profile: p.name, material: item.grade || undefined, name: item.mark, start, end, rotation, position }, holes: got.holes, lost: got.lost, unsure: !sure, mid });
  }
  return out;
}

const NEAR = 1;
/** The middle of a plate's box and its thickness, for telling whether two are the same one. */
function boxOf(it) { const l = it.loops3[0], lo = [0, 1, 2].map((i) => Math.min(...l.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...l.map((p) => p[i]))); return { a: lo, b: hi }; }
export function alreadyThere(plan, members, steel = []) {
  const cell = (p) => p.map((v) => Math.round(v / 10)).join(','), has = new Map(), hit = new Set();
  const know = (name, start, end) => { const m = { name, start, end }; for (const k of new Set([cell(start), cell(end)])) { if (!has.has(k)) has.set(k, []); has.get(k).push(m); } };
  for (const m of members) know(m.profile, m.start, m.end);
  for (const it of steel) if (it.kind === 'member') know(it.section, it.start, it.end); else { const q = boxOf(it); know('PL ' + Math.round(it.thickness * 10), q.a, q.b); }
  const at = (a, b) => len(sub(a, b)) <= NEAR;
  const found = (name, s, e) => { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) for (const q of has.get([Math.round(s[0] / 10) + a, Math.round(s[1] / 10) + b, Math.round(s[2] / 10) + c].join(',')) || []) if (same(q.name, name) && ((at(q.start, s) && at(q.end, e)) || (at(q.start, e) && at(q.end, s)))) return true; return false; };
  plan.forEach((r, i) => {
    const m = r.member; if (!m) return; const q = r.item.kind === 'plate' ? boxOf(r.item) : null;
    if (found(m.profile, m.start, m.end) || (r.mid && found(m.profile, ...r.mid)) || (q && found('PL ' + Math.round(r.item.thickness * 10), q.a, q.b))) hit.add(i);
  });
  return hit;
}

export function placeItems(tx, plan, { phase = 1, custom = [] } = {}) {
  const ids = [], failed = []; let holes = 0, lostHoles = 0;
  for (const p of custom) tx.addProfile(p);
  for (const r of plan) {
    if (!r.member) { failed.push({ ref: r.item.ref, mark: r.item.mark, why: r.why || '' }); continue; }
    let id;
    try { id = tx.addMember({ ...r.member, phase }); } catch (e) { failed.push({ ref: r.item.ref, mark: r.item.mark, why: String(e.message || e) }); continue; }
    ids.push(id); lostHoles += r.lost || 0;
    for (const h of r.holes || []) { try { tx.addHole(id, h); holes++; } catch { lostHoles++; } }
  }
  return { ids, failed, holes, lostHoles };
}
