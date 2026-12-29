/* SPDX-License-Identifier: Apache-2.0 */
/**
 * report-inputs.js — what went into an analysis, whole, for the report somebody else reviews (report-short.js): the picture with the names, the materials and sections, every joint with its
 * coordinates and support, every member with its ends and lengths, every load with its value, direction and place, case by case, and every combination. DOM-free. Units: kN, kN·m, mm.
 *
 *   ctx = { frame, analysis, steel, names, t }      frame: { model, parts, lost }; analysis: the settings as the person gave them; steel: result of checkFrame or null
 *   namer(ids, nameOf) → (id) => the name of a member; two with the same one get their id beside it
 *   pictures(ctx, room, first) → tables with a drawing: the names of the members, and of the joints        room = { w, h } mm; first: the height left on the first page, used when every name fits in it
 *   materialTables(ctx) · jointTable(ctx) · memberTables(ctx) · loadTables(ctx) · comboTable(ctx) → tables of frame-pdf.js
 *   ownWeight(model) → N of all the members, once
 *
 * A load that the analysis could not place is listed too, and said to be NOT APPLIED.
 */
import { G_ACC, totalRows } from './frame-model.js';
import { innerNodes, lengthOf } from './frame-arc.js';
import { memberSteel, partOf } from './frame-design.js';
import { lengthEnds } from './frame-held.js';
import { heldText } from './frame-assumed.js';
import { useOf } from './frame-made.js';
import { printedWidth } from './frame-pdf.js';

export const num = (v, d = 3) => String(Number(Number(v).toFixed(d)) || 0);
const xyz = (p) => '(' + p.map((v) => num(v, 1)).join(', ') + ')';
const DIR = { X: 'gx', Y: 'gy', Z: 'gz', x: 'lx', y: 'ly', z: 'lz' }, AX = ['X', 'Y', 'Z'];

export function namer(ids, nameOf) {
  const n = new Map(); for (const id of ids) n.set(nameOf(id), (n.get(nameOf(id)) || 0) + 1);
  return (id) => (n.get(nameOf(id)) > 1 && nameOf(id) !== id ? nameOf(id) + ' (' + id + ')' : nameOf(id));
}
const nodesOf = (model) => { const inner = innerNodes(model.members); return model.nodes.filter((q) => !inner?.has(q.id)); };
const placeOf = (model) => new Map(model.nodes.map((q) => [q.id, [q.x, q.y, q.z]]));

// ---- the picture ----
/** Seen from the front and to the right, from above. */
const view = ([x, y, z]) => { const a = 32 * Math.PI / 180, b = 24 * Math.PI / 180; return [x * Math.cos(a) + y * Math.sin(a), z * Math.cos(b) + (-x * Math.sin(a) + y * Math.cos(a)) * Math.sin(b)]; };
export function pictures(ctx, room, first = 0) {
  const small = first >= room.h * 0.55 ? draw(ctx, { ...room, h: first })[0] : null; if (small && !small.rows.length) return [small, fitted(ctx, room, 1)];
  return [fitted(ctx, room, 0), fitted(ctx, room, 1)];
}
/** The picture and, under it, the names that found no place: it is drawn smaller to leave them room; when they are many they go on the next page instead. */
function fitted(ctx, room, k) {
  const LINE = 3.8, whole = draw(ctx, room)[k]; let q = whole;
  for (let i = 0; i < 4 && q.rows.length; i++) {
    const h = room.h - LINE * (Math.ceil(printedWidth(q.rows[0][0], 2.6) / (room.w * 0.92)) + 1); if (h < room.h * 0.75) return whole; if (q.sketch.height <= h + 1e-6) break;
    q = draw(ctx, { ...room, h })[k];
  }
  return q;
}
function draw({ frame, names, t }, room) {
  const { model } = frame, P = placeOf(model), at = new Map([...P].map(([id, p]) => [id, view(p)])), us = [...at.values()], lo = [0, 1].map((k) => Math.min(...us.map((q) => q[k]))), hi = [0, 1].map((k) => Math.max(...us.map((q) => q[k])));
  const pad = 12, s = Math.min((room.w - 2 * pad) / Math.max(1, hi[0] - lo[0]), (room.h - 2 * pad) / Math.max(1, hi[1] - lo[1])), off = [0, 1].map((k) => ([room.w, room.h][k] - (hi[k] - lo[k]) * s) / 2), S = (id) => at.get(id).map((v, k) => off[k] + (v - lo[k]) * s);
  const bars = model.members.map((m) => [...S(m.i), ...S(m.j), 0.35]), feet = model.supports.flatMap((q) => { const [x, y] = S(q.node); return [[x, y, x - 1.6, y - 2.6, 0.25], [x, y, x + 1.6, y - 2.6, 0.25], [x - 2.2, y - 2.6, x + 2.2, y - 2.6, 0.25]]; });
  const O = [3, 3], arrows = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e, k) => { const [u, v] = view(e); return { line: [...O, O[0] + 8 * u, O[1] + 8 * v, 0.25], text: [O[0] + 9.5 * u, O[1] + 9.5 * v, AX[k]] }; });
  const wide = (w) => printedWidth(w, 2.2) + 1, H = 3;
  /** Each name at the first of its places where it covers no other. */
  const put = (list) => {
    const boxes = [...arrows.map((q) => [q.text[0] - 1, q.text[1] - 1, q.text[0] + 3, q.text[1] + 3]), ...model.supports.map((q) => { const [x, y] = S(q.node); return [x - 2.2, y - 2.8, x + 2.2, y]; })], texts = [], left = [];
    for (const { name, spots } of list) {
      const w = wide(name), on = spots.map(([x, y]) => [x, y, x + w, y + H]).find((b) => b[0] >= 0 && b[1] >= 0 && b[2] <= room.w && b[3] <= room.h && !boxes.some((o) => b[0] < o[2] && o[0] < b[2] && b[1] < o[3] && o[1] < b[3]));
      if (on) { boxes.push(on); texts.push([on[0] + 0.5, on[1] + 0.8, name]); } else left.push(name);
    }
    return { texts, left };
  };
  const table = (key, list) => { const q = put(list), rest = q.left; return { title: t(key), head: [''], numeric: [], rows: rest.length ? [[t('frame.short.pic-left', { n: rest.length, list: rest.join(', ') })]] : [], sketch: { height: room.h, lines: [...bars, ...feet, ...arrows.map((a) => a.line)], texts: [...arrows.map((a) => a.text), ...q.texts] } }; };
  const members = [...frame.parts].filter(([, l]) => l.length).map(([id, l]) => {
    const name = names(id), ps = [model.members[l[0].k].i, ...l.map((q) => model.members[q.k].j)].map(S), n = ps.length - 1, w = wide(name);
    const spot = (f) => { const k = Math.min(n - 1, Math.floor(f * n)), g = f * n - k, a = ps[k], b = ps[k + 1]; return [a[0] + (b[0] - a[0]) * g - w / 2, a[1] + (b[1] - a[1]) * g - H / 2]; };
    return { name, len: ps.slice(1).reduce((q, p, k) => q + Math.hypot(p[0] - ps[k][0], p[1] - ps[k][1]), 0), spots: [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.46, 0.54, 0.38, 0.62, 0.3, 0.7, 0.22, 0.78, 0.14, 0.86, 0.1, 0.9].map(spot).concat([0.5, 0.3, 0.7].map(spot).flatMap(([x, y]) => [[x, y + 2.6], [x, y - 2.6]])) };
  }).sort((a, b) => a.len - b.len);      // the shortest choose first
  const joints = nodesOf(model).map((q) => { const [x, y] = S(q.id), w = wide(q.id); return { name: q.id, spots: [[x + 0.8, y + 0.8], [x - w - 0.8, y + 0.8], [x + 0.8, y - H - 0.8], [x - w - 0.8, y - H - 0.8], [x - w / 2, y + 1.6], [x + 3, y - H / 2], [x - w - 3, y - H / 2]] }; });
  return [table('frame.short.pic-members', members), table('frame.short.pic-joints', joints)];
}

// ---- materials and sections ----
export function materialTables({ frame, steel, t }) {
  const { model } = frame, used = new Map(), D = steel?.design || null, by = new Map();
  for (const m of model.members) { used.set(m.section, (used.get(m.section) || new Set()).add(partOf(m))); if (D) { const g = memberSteel(model, m, D); if (!g.error) by.set(m.material, (by.get(m.material) || new Set()).add(g.grade + ': Fy ' + num(g.fy, 1) + ', Fu ' + num(g.fu, 1) + ' MPa')); } }
  /* i18n-ignore-start: symbols and units */
  return [{ title: t('frame.short.materials'), head: [t('frame.short.material'), 'E (MPa)', 'G (MPa)', 'kg/m³', t('frame.short.strength')], numeric: [1, 2, 3],
    rows: model.materials.map((q) => [q.name, num(q.E, 0), num(q.G, 0), num(q.rho, 1), [...(by.get(q.id) || [])].join('; ') || t('frame.short.no-strength')]) },
  { title: t('frame.rep.sections'), head: [t('frame.rep.section'), 'A (cm²)', 'Iy (cm⁴)', 'Iz (cm⁴)', 'J (cm⁴)', t('frame.rep.members')], numeric: [1, 2, 3, 4, 5],
    rows: model.sections.map((q) => [q.name, (q.A / 100).toFixed(2), (q.Iy / 1e4).toFixed(1), (q.Iz / 1e4).toFixed(1), (q.J / 1e4).toFixed(2), String(used.get(q.id)?.size || 0)]) }];
  /* i18n-ignore-end */
}

// ---- joints and members ----
function supportText(s, t) {
  const f = s.fix.map(Boolean), k = s.k || [], springs = k.map((v, i) => (v > 0 ? t(i < 3 ? 'frame.short.spring' : 'frame.short.spring-turn', { dir: AX[i % 3], k: num(i < 3 ? v / 1000 : v / 1e6, 4) }) : '')).filter(Boolean);
  if (!springs.length && f.every(Boolean)) return t('frame.short.fixed');
  if (!springs.length && f[0] && f[1] && f[2] && !f[3] && !f[4]) return t(f[5] ? 'frame.short.pinned-z' : 'frame.short.pinned');
  const held = f.map((v, i) => (v ? (i < 3 ? AX[i] : t('frame.short.turn', { dir: AX[i - 3] })) : '')).filter(Boolean);
  return [held.length ? t('frame.short.held', { list: held.join(', ') }) : '', ...springs].filter(Boolean).join('; ');
}
export function jointTable({ frame, names, t }) {
  const { model } = frame, meet = new Map(), sup = new Map(model.supports.map((s) => [s.node, s]));
  for (const m of model.members) for (const nd of [m.i, m.j]) { if (!meet.has(nd)) meet.set(nd, new Set()); meet.get(nd).add(partOf(m)); }
  const floor = new Map((model.diaphragms || []).flatMap((d) => (d.nodes || []).map((nd) => [nd, d.name || d.id])));
  return { title: t('frame.short.joints'), head: [t('frame.short.joint'), 'X (mm)', 'Y (mm)', 'Z (mm)', t('frame.short.support'), t('frame.rep.members')], numeric: [1, 2, 3],      // i18n-ignore: units
    rows: nodesOf(model).map((q) => [q.id, num(q.x, 1), num(q.y, 1), num(q.z, 1), [sup.has(q.id) ? supportText(sup.get(q.id), t) : '', floor.has(q.id) ? t('frame.short.on-floor', { name: floor.get(q.id) }) : ''].filter(Boolean).join('; '), [...(meet.get(q.id) || [])].map(names).join(', ')]) };
}

export function memberTables({ frame, steel, names, t }) {
  const { model } = frame, meet = new Map(), sup = new Set(model.supports.map((s) => s.node)), sec = new Map(model.sections.map((s) => [s.id, s.name])), mat = new Map(model.materials.map((s) => [s.id, s.name])), P = placeOf(model);
  for (const m of model.members) for (const nd of [m.i, m.j]) { if (!meet.has(nd)) meet.set(nd, new Set()); meet.get(nd).add(partOf(m)); }
  const REL = ['N', 'Vy', 'Vz', 'T', 'My', 'Mz'], end = (rel, nd) => (meet.get(nd).size < 2 && !sup.has(nd) ? t('frame.short.end-free') : rel.every((v) => !v) ? t('frame.short.end-rigid') : rel.map((v, i) => i > 3 && v).filter(Boolean).length === 2 && !rel.slice(0, 4).some(Boolean) ? t('frame.short.end-pinned') : t('frame.short.end-part', { list: REL.filter((_, i) => rel[i]).join(', ') }));
  const rows = [...frame.parts].filter(([, l]) => l.length).map(([id, l]) => {
    const a = model.members[l[0].k], b = model.members[l[l.length - 1].k], L = l.reduce((x, q) => { const m = model.members[q.k], p = P.get(m.i), r = P.get(m.j); return x + lengthOf(m, Math.hypot(...p.map((v, k) => r[k] - v))); }, 0);
    return [names(id), sec.get(a.section) || '', mat.get(a.material) || '', a.i + ' – ' + b.j, num(L, 1), num(a.roll, 2), end(a.rel.i, a.i), end(b.rel.j, b.j)];
  });
  const T = [{ title: t('frame.short.members'), head: [t('frame.rep.member'), t('frame.rep.section'), t('frame.short.material'), t('frame.short.from-to'), 'L (mm)', t('frame.short.roll'), t('frame.short.end-1'), t('frame.short.end-2')], numeric: [4, 5], rows }];      // i18n-ignore: units
  T.push({ title: '', head: [''], numeric: [], rows: [[t('frame.short.no-offsets')]] });
  if (steel) {
    const list = [...lengthEnds(steel.members).values()].flat(), mm = (v) => num(v, 0);
    if (list.length) T.push({ title: t('frame.short.lengths'), head: [t('frame.rep.member'), t('frame.short.len-strong'), t('frame.short.held-by'), t('frame.short.len-weak'), t('frame.short.held-by'), 'Lb (mm)'], numeric: [1, 3, 5], rows: list.map((q) => [names(q.id), mm(q.Lcy), heldText(q.strong, t, names), mm(q.Lcz), heldText(q.weak, t, names), mm(q.lb)]) }, { title: '', head: [''], numeric: [], rows: [[t('frame.des.lengths-unverified')]] });
  }
  return T;
}

// ---- loads ----
export function ownWeight(model) {
  const sec = new Map(model.sections.map((s) => [s.id, s])), mat = new Map(model.materials.map((s) => [s.id, s])), P = placeOf(model);
  return model.members.reduce((w, m) => { const p = P.get(m.i), q = P.get(m.j); return w + sec.get(m.section).A * 1e-9 * mat.get(m.material).rho * G_ACC * lengthOf(m, Math.hypot(...p.map((v, k) => q[k] - v))); }, 0);
}
export function loadTables({ frame, analysis, names, t }) {
  const { model, parts } = frame, W = ownWeight(model), long = (id) => parts.get(id)?.at(-1)?.s1 ?? frame.left?.long[id] ?? 0, away = new Set((frame.left?.loads || []).map((q) => q.case + ':' + q.i)), out = new Set(frame.left?.members || []), lost = new Map((frame.lost || []).filter((q) => q.case !== undefined).map((q) => [q.case + ':' + q.i, q.kind]));
  const near = (p) => { let best = null, d = 1; for (const q of nodesOf(model)) { const e = Math.hypot(q.x - p[0], q.y - p[1], q.z - p[2]); if (e <= d) { d = e; best = q; } } return best; };
  const dirOf = (dir, v) => (dir === 'Z' && v < 0 ? [t('frame.ui.dir-down'), -1] : [t('frame.ui.dir-' + DIR[dir]), 1]);
  /* i18n-ignore-start: units */
  const line = (l, where, tag = '') => { const [d, s] = dirOf(l.dir, l.w || l.w2 || 0), two = l.w2 !== undefined && l.w2 !== l.w, end = l.b ?? null; return [tag + where, d, (two ? t('frame.short.varies', { a: num(s * l.w, 4), b: num(s * l.w2, 4) }) : num(s * l.w, 4)) + ' kN/m', l.a === undefined && end === null ? t('frame.short.whole') : num(l.a ?? 0, 1) + ' – ' + (end === null ? t('frame.short.to-end') : num(end, 1))]; };
  const rowsOf = (c, l, i) => {
    const why = lost.get(c.id + ':' + i), gone = away.has(c.id + ':' + i) && l.type !== 'total', mark = (r) => (why === 'part' ? [...r.slice(0, 3), r[3] + '. ' + t('frame.short.in-part')] : why ? [...r.slice(0, 3), r[3] + '. ' + t('frame.short.not-applied')] : gone ? [...r.slice(0, 3), r[3] + '. ' + t('frame.leave.not-applied')] : r);
    if (l.type === 'udl') return [mark(line(l, names(l.member)))];
    if (l.type === 'point') { const [d, s] = dirOf(l.dir, l.P); return [mark([names(l.member), d, num(s * l.P / 1000, 4) + ' kN', t('frame.short.at', { a: num(l.a, 1) })])]; }
    if (l.type === 'node') { const q = near(l.at); return l.F.flatMap((v, k) => { if (!v) return []; const [d, s] = k < 3 ? dirOf(AX[k], v) : [t('frame.short.about', { dir: AX[k - 3] }), 1]; return [mark([t('frame.short.at-joint', { id: q?.id || '?' }), d, num(s * v / (k < 3 ? 1000 : 1e6), 4) + (k < 3 ? ' kN' : ' kN·m'), xyz(l.at)])]; }); }
    if (l.type === 'total') {
      const rows = totalRows(l, long), [d, s] = dirOf(l.dir, l.F), gone = l.members.length - rows.length;
      return [mark([t('frame.short.total', { n: rows.length }), d, num(s * l.F / 1000, 4) + ' kN', t('frame.total.share-' + l.share) + (gone ? '. ' + t('frame.short.total-gone', { n: gone }) : '')]), ...rows.map((r) => { const q = line({ dir: l.dir, w: r.w }, names(r.member), '· '); return out.has(r.member) ? [...q.slice(0, 3), q[3] + '. ' + t('frame.leave.not-applied')] : q; })];
    }
    if (l.type === 'floor') return [[t('frame.short.slabs'), t('frame.ui.dir-down'), num(-l.p * 1000, 4) + ' kN/m²', model.plates?.length ? t('frame.short.whole') : t('frame.short.not-applied')]];
    return [];
  };
  return analysis.cases.map((c) => ({ title: t('frame.short.loads', { name: c.name, kind: t('frame.kind.' + c.kind) }), head: [t('frame.short.where'), t('frame.ui.f-dir'), t('frame.short.value'), t('frame.short.place')], numeric: [],
    rows: [...(c.selfWeight ? [[t('frame.short.own'), t('frame.ui.dir-down'), num(c.selfWeight * W / 1000, 3) + ' kN', t('frame.short.own-factor', { f: num(c.selfWeight, 3) })]] : []), ...c.loads.flatMap((l, i) => rowsOf(c, l, i))] }))
    .map((q) => (q.rows.length ? q : { ...q, rows: [[t('frame.short.no-loads'), '', '', '']] }));
  /* i18n-ignore-end */
}

export function comboTable({ frame, steel, t }) {
  const { model } = frame, nameOf = (id) => model.cases.find((c) => c.id === id)?.name || id, use = (c) => t('frame.combo.use.' + (useOf(c) === 'none' && c.use !== 'none' ? 'unsaid' : useOf(c)));
  if (!model.combos.length) return { title: t('frame.rep.combos'), head: [''], numeric: [], rows: [[t('frame.short.no-combos')]] };
  return { title: t('frame.rep.combos') + (steel ? ' · ' + steel.edition : ''), head: [t('frame.short.no'), t('frame.rep.combo'), t('frame.rep.factors'), t('frame.combo.for'), t('frame.des.clause')], numeric: [],
    rows: model.combos.map((c, i) => ['K' + (i + 1), c.name, c.factors.map((f) => num(f.f, 4) + ' × ' + nameOf(f.case)).join(' + '), use(c), c.clause || t('frame.short.typed')]) };
}
