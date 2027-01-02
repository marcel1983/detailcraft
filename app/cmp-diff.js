/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-diff.js — what is not the same in two versions of a model, piece by piece and property by property. No DOM. Millimeters, kilograms. The words are in cmp-words.js.
 *
 *   compareModels(A, B, { way }) → R      A (from before), B: { state, built (build.js), marks (marks.js) }
 *     R.rows     [{ key, list, state: 'added' | 'gone' | 'changed', how, a, b (records | null), id, was (ids | null), changes: [{ cat, k, a?, b?, … }], shop, asm, erect, weight, kg (B less A), mark, wasMark,
 *                  group ('m12' the main part of its assembly in B, '-m12' in A for what is gone, '' none), at ([x, y, z]), only? 'mark' }]
 *     R.groups   Map(group → { mark, wasMark, changes: the assembly drawing is another one, state })
 *     R.weight   { a, b, rows: [{ name, material, na, nb, a, b }] }     as the lists have it: with the holes and copes still in it
 *     R.parts    Map(part id in A → part id in B) · R.counts · R.match (cmp-match.js)
 *   sameThing(a, b)     two values alike, numbers to 0.001
 *
 * shop: the drawing of a part changes (its print, marks.js, is another one) · asm: an assembly drawing changes · erect: its place, its turn, its bolts or what it is joined to · weight: more than 0.05 kg
 */
import { matchModels } from './cmp-match.js';
import { STAY } from './ver-rec.js';
import { moveGeneric } from './gwall.js';
import { moveCover, movedDeck, middleOf as middleOfCover } from './cover/cover-rec.js';
import { membersOf, mainOf, allParams, endsOf } from './conn-kinds.js';

export const CATS = Object.freeze(['section', 'material', 'length', 'place', 'turn', 'holes', 'cuts', 'welds', 'bolts', 'joint', 'mark', 'phase', 'other']);
export function sameThing(a, b) {
  if (a === b) return true; if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-3; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return (a ?? null) === (b ?? null);
  if (Array.isArray(a) !== Array.isArray(b)) return false; if (Array.isArray(a)) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (!sameThing(a[i], b[i])) return false; return true; }
  for (const k in a) if (!sameThing(a[k], b[k])) return false; for (const k in b) if (a[k] === undefined && b[k] !== undefined && b[k] !== null) return false; return true;
}
const group = (l, f) => { const m = new Map(); for (const x of l) { const k = f(x); if (k !== undefined && k !== null) (m.get(k) || m.set(k, []).get(k)).push(x); } return m; };
const r1 = (v) => Math.round(v * 10) / 10 + 0, bare = ({ id, ...x }) => x;

/** Two lists of things that lie at places: how many came, went and moved. `at` → [x, y], `like` → a text. */
export function setDiff(la, lb, like, at) {
  const left = [...lb], rest = []; for (const x of la) { const p = at(x), i = left.findIndex((y) => like(y) === like(x) && Math.hypot(...at(y).map((v, k) => v - p[k])) <= 0.5); if (i >= 0) left.splice(i, 1); else rest.push(x); }
  let moved = 0, sized = 0; const gone = []; for (const x of rest) { const p = at(x), i = left.findIndex((y) => like(y) !== like(x) && Math.hypot(...at(y).map((v, k) => v - p[k])) <= 0.5); if (i >= 0) { left.splice(i, 1); sized++; } else gone.push(x); }
  const out = []; for (const x of gone) { const i = left.findIndex((y) => like(y) === like(x)); if (i >= 0) { left.splice(i, 1); moved++; } else out.push(x); }
  return { added: left.length, gone: out.length, moved, sized, any: left.length + out.length + moved + sized };
}
const flip = (h, p, how) => (how & 1 ? { ...h, x: p.length - h.x, y: -h.y } : how & 2 ? { ...h, y: -h.y } : h);
function holesDiff(pa, pb) {
  const like = (h) => h.face + '|' + r1(h.d) + '|' + JSON.stringify([h.slot || 0, h.cone || 0]), at = (h) => [h.x, h.y]; if (sameThing(pa.holes.map(({ conn, ...h }) => h), pb.holes.map(({ conn, ...h }) => h))) return null;
  const back = pa.frame.x[0] * pb.frame.x[0] + pa.frame.x[1] * pb.frame.x[1] + pa.frame.x[2] * pb.frame.x[2] < 0, d = back ? setDiff(pa.holes, pb.holes.map((h) => flip(h, pb, 1)), like, at) : setDiff(pa.holes, pb.holes, like, at);
  if (!d.any) return null; return { a: pa.holes.length, b: pb.holes.length, added: d.added, gone: d.gone, moved: d.moved, sized: d.sized };
}
const works = (p) => [...(p.cuts || []).map(({ id, ...c }) => JSON.stringify(c)), ...Object.entries(p.endCuts || {}).filter(([, c]) => c).map(([e, c]) => JSON.stringify([e, c], (k, v) => (typeof v === 'number' ? Math.round(v * 1e3) / 1e3 : v))), ...(p.endBevels ? [JSON.stringify(p.endBevels)] : [])].sort();

/** Fields of a record that are not said by name: [path, a, b], at most `most`. */
export function fieldsOf(a, b, skip = [], most = 12) {
  const out = [], walk = (x, y, path) => {
    if (out.length > most || sameThing(x, y)) return; const o = (v) => v && typeof v === 'object' && !Array.isArray(v); if ((o(x) || x === undefined) && (o(y) || y === undefined) && (o(x) || o(y))) { for (const k of new Set([...Object.keys(x || {}), ...Object.keys(y || {})])) if (path || !skip.includes(k)) walk(x?.[k], y?.[k], path ? path + '.' + k : k); return; }
    out.push([path, x, y]);
  };
  walk(a, b, ''); return out;
}
const SAID = ['id', 'type', 'profile', 'material', 'start', 'end', 'rotation', 'position', 'name', 'cuts', 'holes', 'phase', 'attach', 'gen', 'outline', 'preps', 'camber', 'studs', 'finish', 'curve', 'bends', 'shell', 'joist', 'locked', 'weld', 'role', 'panel', 'react'];

function memberChanges(p, sh, mapOf) {
  const { a, b, turned } = p, out = [], add = (cat, k, x, y, more) => out.push({ cat, k, a: x, b: y, ...more });
  if (a.type !== b.type) add('other', 'type', a.type, b.type); if (a.profile !== b.profile) add('section', 'profile', a.profile, b.profile); if (a.material !== b.material) add('material', 'material', a.material, b.material);
  const A0 = turned ? a.end : a.start, A1 = turned ? a.start : a.end, d = [0, 1, 2].map((i) => b.start[i] - A0[i] - sh[i]), e = [0, 1, 2].map((i) => b.end[i] - A1[i] - sh[i]), l = (v) => Math.hypot(...v), apart = l(d.map((v, i) => v - e[i]));
  if (l(d) > 0.5 && apart <= 0.5) add('place', 'moved', null, null, { by: d.map(r1) }); else { if (l(d) > 0.5) add('place', 'start', null, null, { by: d.map(r1) }); if (l(e) > 0.5) add('place', 'end', null, null, { by: e.map(r1) }); }
  if (turned) add('turn', 'reversed'); if (Math.abs(((a.rotation || 0) - (b.rotation || 0)) % 360) > 0.01) add('turn', 'rotation', a.rotation || 0, b.rotation || 0); if (a.position !== b.position) add('place', 'position', a.position, b.position);
  if ((a.name || '') !== (b.name || '')) add('other', 'name', a.name || '', b.name || ''); if (a.phase !== b.phase) add('phase', 'phase', a.phase, b.phase); if ((a.finish || '') !== (b.finish || '')) add('other', 'finish', a.finish || '', b.finish || '');
  if ((mapOf(a.attach) || '') !== (b.attach || '')) add('joint', 'attach', a.attach || '', b.attach || ''); if (!sameThing([a.weld, a.role], [b.weld, b.role]) && a.attach && b.attach) add('welds', 'weld', a.weld, b.weld);
  for (const [k, cat] of [['outline', 'cuts'], ['curve', 'cuts'], ['bends', 'cuts'], ['shell', 'cuts'], ['joist', 'cuts'], ['camber', 'cuts'], ['studs', 'welds'], ['react', 'other']]) if (!sameThing(a[k], b[k])) add(cat, k, a[k] ?? null, b[k] ?? null); if (!sameThing((a.preps || []).map(bare), (b.preps || []).map(bare))) add('cuts', 'preps', a.preps?.length || 0, b.preps?.length || 0);
  if (!!a.locked !== !!b.locked) add('other', 'locked', !!a.locked, !!b.locked); if (!!a.gen !== !!b.gen) add('other', 'gen', !!a.gen, !!b.gen); for (const [f, x, y] of fieldsOf(a, b, SAID, 6)) add('other', 'field', x, y, { f }); return out;
}

export function compareModels(A, B, { way = 'auto' } = {}) {
  const M = matchModels(A.state, B.state, { way }), sh = M.shift || [0, 0, 0], rows = [], mapM = (id) => (id ? M.memberOf.get(id) || '-' + id : ''), moved = !!M.shift;
  const partsOf = (S) => { const m = new Map(), c = new Map(), o = new Map(), put = (q, k, p) => (q.get(k) || q.set(k, []).get(k)).push(p); for (const p of S.built.parts) if (p.member) put(m, p.member, p); else if (p.conn) put(c, p.conn, p); else put(o, String(p.id).split('.')[0], p); return { m, c, o }; };
  const PA = partsOf(A), PB = partsOf(B), parts = new Map(), pair = (la = [], lb = []) => { const by = new Map(lb.map((p) => [p.id.slice(p.id.indexOf('.') < 0 ? p.id.length : p.id.indexOf('.')), p])); for (const p of la) { const q = by.get(p.id.slice(p.id.indexOf('.') < 0 ? p.id.length : p.id.indexOf('.'))); if (q) parts.set(p.id, q.id); } };
  for (const p of M.lists.members.pairs) pair(PA.m.get(p.a.id), PB.m.get(p.b.id)); for (const p of M.lists.connections.pairs) pair(PA.c.get(p.a.id), PB.c.get(p.b.id)); for (const p of [...M.lists.stairs.pairs, ...M.lists.plant.pairs]) pair(PA.o.get(p.a.id), PB.o.get(p.b.id));

  // ---- the parts and the assemblies: untouched when all that was built of them is the same, else by their prints ----
  const plain = (p) => { const { profile, ...x } = p; return x; }, back = new Map([...parts].map(([a, b]) => [b, a])), changed = new Set();   // ids in B whose own drawing is another one
  const touched = new Set(); for (const [ia, ib] of parts) { const a = A.built.byId.get(ia), b = B.built.byId.get(ib), alike = !moved && ia === ib && a.profile.area === b.profile.area && a.profile.width === b.profile.width && sameThing(plain(a), plain(b)); if (alike) continue; touched.add(ib); if (A.marks.print('shop', ia) !== B.marks.print('shop', ib)) changed.add(ib); }
  const mainsB = [...new Set(B.marks.asmOf.values())], mainsA = [...new Set(A.marks.asmOf.values())], subsA = group([...A.marks.asmOf], (x) => x[1]), subsB = group([...B.marks.asmOf], (x) => x[1]);
  const weldsOf = (S) => { const m = new Map(); for (const w of S.built.welds) for (const g of new Set(w.between.map((id) => S.marks.asmOf.get(id)))) if (g) (m.get(g) || m.set(g, []).get(g)).push(w); return m; }, WA = weldsOf(A), WB = weldsOf(B), asm = new Set(), groups = new Map();
  for (const g of mainsB) {
    const was = back.get(g), isMain = was && A.marks.asmOf.get(was) === was, mark = B.marks.asmMark.get(g) || ''; if (!isMain) { groups.set(g, { mark, wasMark: '', changes: true, state: 'added' }); continue; }
    const la = subsA.get(was), lb = subsB.get(g), quiet = la.length === lb.length && lb.every(([id]) => !touched.has(id) && back.has(id)) && was === g && sameThing(WA.get(was), WB.get(g)) && sameThing(A.built.studs?.get(was), B.built.studs?.get(g)), other = !quiet && A.marks.print('assembly', was) !== B.marks.print('assembly', g);
    if (other) asm.add(g); groups.set(g, { mark, wasMark: A.marks.asmMark.get(was) || '', changes: other, state: other ? 'changed' : 'same' });
  }
  for (const g of mainsA) if (!parts.has(g) || B.marks.asmOf.get(parts.get(g)) !== parts.get(g)) groups.set('-' + g, { mark: '', wasMark: A.marks.asmMark.get(g) || '', changes: true, state: 'gone' });
  const homeB = (id) => B.marks.asmOf.get(id) || '', homeA = (id) => { const g = A.marks.asmOf.get(id), q = g && parts.get(g); return !g ? '' : q && B.marks.asmOf.get(q) === q ? q : '-' + g; };
  const kg = (l) => (l || []).reduce((s, p) => s + p.weight, 0), centre = (m) => [0, 1, 2].map((i) => (m.start[i] + m.end[i]) / 2), push = (r) => { if (r.state !== 'changed' || r.changes.length) { r.weight = Math.abs(r.kg) > 0.05; r.key = r.list + ':' + (r.id ? r.id : '-' + r.was); rows.push(r); } };

  // ---- members ----
  const L = M.lists, one = (o) => ({ how: '', a: null, b: null, id: null, was: null, changes: [], shop: false, asm: false, erect: false, kg: 0, mark: '', wasMark: '', group: '', at: null, ...o });
  for (const m of L.members.added) push(one({ list: 'members', state: 'added', b: m, id: m.id, shop: true, asm: true, erect: true, kg: kg(PB.m.get(m.id)), mark: B.marks.partMark.get(m.id) || '', group: homeB(m.id), at: centre(m) }));
  for (const m of L.members.gone) push(one({ list: 'members', state: 'gone', a: m, was: m.id, shop: true, asm: true, erect: true, kg: -kg(PA.m.get(m.id)), wasMark: A.marks.partMark.get(m.id) || '', group: homeA(m.id), at: centre(m) }));
  for (const p of L.members.pairs) {
    const { a, b } = p, pa = PA.m.get(a.id) || [], pb = PB.m.get(b.id) || [], mark = B.marks.partMark.get(b.id) || '', wasMark = A.marks.partMark.get(a.id) || '', ia = A.marks.asmMark.get(a.id) || '', ib = B.marks.asmMark.get(b.id) || '', work = pb.some((q) => touched.has(q.id)), alike = sameThing(a, b) && !work && mark === wasMark && ia === ib && pa.length === pb.length; if (alike) continue;
    const c = memberChanges(p, sh, mapM), shop = pb.some((q) => changed.has(q.id)) || pa.length !== pb.length, x = pa[0], y = pb[0];
    if (work && x && y) {
      if (Math.abs(x.length - y.length) > 0.05) c.push({ cat: 'length', k: 'cut', a: x.length, b: y.length }); const h = holesDiff(x, y); if (h && (shop || c.some((q) => q.cat === 'turn') || !p.turned)) c.push({ cat: 'holes', k: 'holes', ...h });
      const wa = works(x), wb = works(y); if (!sameThing(wa, wb) && (shop || !p.turned)) c.push({ cat: 'cuts', k: 'cuts', a: wa.length, b: wb.length });
      if (shop && !c.some((q) => ['section', 'material', 'length', 'holes', 'cuts'].includes(q.cat))) c.push({ cat: 'cuts', k: 'shape' });
    } else if (!!x !== !!y) c.push({ cat: 'other', k: y ? 'made' : 'unmade' });
    const n = c.length, ga = homeA(a.id), gb = homeB(b.id); if (ga !== gb && !c.some((q) => q.k === 'attach')) c.push({ cat: 'joint', k: 'home', a: groups.get(ga)?.wasMark || '', b: groups.get(gb)?.mark || '' });
    if (mark !== wasMark) c.push({ cat: 'mark', k: 'mark', a: wasMark, b: mark }); if (ia !== ib && ia && ib) c.push({ cat: 'mark', k: 'asmMark', a: ia, b: ib });
    push(one({ list: 'members', state: 'changed', how: p.how, a, b, id: b.id, was: a.id, changes: c, shop, asm: asm.has(gb) && (shop || c.some((q) => ['attach', 'home', 'weld', 'studs'].includes(q.k))), erect: c.some((q) => ['place', 'turn', 'phase', 'joint'].includes(q.cat) || q.k === 'asmMark' || q.k === 'made' || q.k === 'unmade'), kg: kg(pb) - kg(pa), mark, wasMark, group: gb, at: centre(b), ...(n || ga !== gb ? {} : { only: 'mark' }) }));
  }

  // ---- joints ----
  const boltsOf = (S) => group(S.built.bolts, (b) => b.conn), weldsBy = (S) => group(S.built.welds, (w) => w.conn), BA = boltsOf(A), BB = boltsOf(B), VA = weldsBy(A), VB = weldsBy(B), tally = (l, f) => { const n = new Map(); for (const x of l || []) { const k = f(x); n.set(k, (n.get(k) || 0) + 1); } return [...n].map(([k, v]) => [v, ...JSON.parse(k)]).sort((p, q) => String(p) < String(q) ? -1 : 1); };
  const bolts = (l) => tally(l, (b) => JSON.stringify([r1(b.d), r1(b.length), b.grade || '', b.kind])), welds = (l) => tally(l, (w) => JSON.stringify([w.kind, w.size ?? '', w.whereKey || w.where || ''])), plates = (l) => tally(l, (p) => JSON.stringify([p.role, p.profileName, p.material, r1(p.length)]));
  const where = (S, c) => { const e = endsOf(c)[0], m = S.state.members.find((x) => x.id === (e ? e[0] : mainOf(c))); return !m ? null : e ? [...(e[1] === 'start' ? m.start : m.end)] : c.type === 'baseplate' ? [...(m.start[2] <= m.end[2] ? m.start : m.end)] : centre(m); };
  const whereB = new Map(B.state.members.map((m) => [m.id, m])), at = (S, c) => { if (S === B) { const e = endsOf(c)[0], m = whereB.get(e ? e[0] : mainOf(c)); if (m && e) return [...(e[1] === 'start' ? m.start : m.end)]; } return where(S, c); }, homeC = (S, c, l) => { const p = l?.[0], id = (p && S.marks.asmOf.has(p.id) && p.id) || mainOf(c); return S === B ? homeB(id) : homeA(id); };
  for (const c of L.connections.added) push(one({ list: 'connections', state: 'added', b: c, id: c.id, shop: true, asm: true, erect: true, kg: kg(PB.c.get(c.id)), group: homeC(B, c, PB.c.get(c.id)), at: at(B, c) }));
  for (const c of L.connections.gone) push(one({ list: 'connections', state: 'gone', a: c, was: c.id, shop: true, asm: true, erect: true, kg: -kg(PA.c.get(c.id)), group: homeC(A, c, PA.c.get(c.id)), at: at(A, c) }));
  for (const { a, b, how } of L.connections.pairs) {
    const pa = PA.c.get(a.id) || [], pb = PB.c.get(b.id) || [], ba = bolts(BA.get(a.id)), bb = bolts(BB.get(b.id)), wa = welds(VA.get(a.id)), wb = welds(VB.get(b.id)), xa = plates(pa), xb = plates(pb), stay = pa.length === pb.length && pb.every((q) => !touched.has(q.id)); if (sameThing(a, b) && stay && sameThing(ba, bb) && sameThing(wa, wb)) continue; const c = [];
    if (a.type !== b.type) c.push({ cat: 'joint', k: 'kind', a: a.type, b: b.type }); else { const x = allParams(a), y = allParams(b); for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (!sameThing(x[k], y[k])) c.push({ cat: 'joint', k: 'param', p: k, type: b.type, a: x[k] ?? null, b: y[k] ?? null }); }
    const ma = membersOf(a).map((id) => mapM(id)).join(), mb = membersOf(b).join(); if (ma !== mb) c.push({ cat: 'joint', k: 'joins', a: membersOf(a).map((id) => A.marks.partMark.get(id) || '?'), b: membersOf(b).map((id) => B.marks.partMark.get(id) || '?') }); else if (!sameThing(endsOf(a).map(([id, e]) => (M.turned.has(id) ? (e === 'start' ? 'end' : 'start') : e)), endsOf(b).map((e) => e[1]))) c.push({ cat: 'joint', k: 'ends' });
    if (!sameThing(xa, xb)) c.push({ cat: 'joint', k: 'plates', a: xa, b: xb }); if (!sameThing(ba, bb)) c.push({ cat: 'bolts', k: 'bolts', a: ba, b: bb }); if (!sameThing(wa, wb)) c.push({ cat: 'welds', k: 'welds', a: wa, b: wb });
    const cut = pb.some((q) => changed.has(q.id)) || pa.length !== pb.length; if (cut && !c.some((q) => q.k === 'plates')) c.push({ cat: 'joint', k: 'work' }); if (a.type === b.type && !sameThing(a.design, b.design)) c.push({ cat: 'other', k: 'design' }); if (!sameThing(mapped(a.extra, M), b.extra)) c.push({ cat: 'joint', k: 'extra' });
    const g = homeC(B, b, pb), mark = pb.map((q) => B.marks.partMark.get(q.id)).filter(Boolean).filter((v, i, l) => l.indexOf(v) === i).join(' '), wasMark = pa.map((q) => A.marks.partMark.get(q.id)).filter(Boolean).filter((v, i, l) => l.indexOf(v) === i).join(' '), n = c.length; if (mark !== wasMark) c.push({ cat: 'mark', k: 'mark', a: wasMark, b: mark });
    push(one({ list: 'connections', state: 'changed', how, a, b, id: b.id, was: a.id, changes: c, shop: cut || !sameThing(xa, xb), asm: asm.has(g) && n > 0, erect: c.some((q) => ['kind', 'joins', 'ends', 'bolts'].includes(q.k)), kg: kg(pb) - kg(pa), mark, wasMark, group: g, at: at(B, b), ...(n ? {} : { only: 'mark' }) }));
  }

  // ---- everything else ----
  const isWall = (list) => list === 'genericWalls' || list === 'masonry', plainRow = (list, o) => one({ list, ...o }), spot = (x) => (Number.isFinite(x?.x) && Number.isFinite(x?.y) ? [x.x, x.y, Number.isFinite(x.z) ? x.z : Number.isFinite(x.top) ? x.top : 0] : null), placed = (list, x) => (list === 'covers' ? middleOfCover(x) : isWall(list) ? [(x.a[0] + x.b[0]) / 2, (x.a[1] + x.b[1]) / 2, x.z0] : spot(x)), HEAVY = new Set(['stairs', 'plant']), SITE = new Set(['footings', 'stairs', 'plant', 'bolts', 'rc']);
  // a surface of sheets stands on the same thing, and is made of the same shape, also where that has another number
  const twin = (l) => new Map((L[l]?.pairs || []).map((p) => [p.a.id, p.b.id])), toGen = twin('gens'), toSlab = twin('rc'), toShape = twin('coverShapes'), toTrim = twin('trimShapes'), shifted = (a, on) => { const to = (p) => p.map((v, i) => v + sh[i]), slab = a.kind === 'deck' && on?.slab && A.state.rc?.elements.find((e) => e.id === on.slab); return slab ? movedDeck(a, slab, { ...slab, x: slab.x + sh[0], y: slab.y + sh[1], z: slab.z + sh[2] }, to) : moveCover(a, to); }, sheetsOf = ({ on, ...a }) => ({ ...(moved ? shifted(a, on) : a), shape: toShape.get(a.shape) || a.shape, ...(a.trims ? { trims: a.trims.map((q) => ({ ...q, trim: toTrim.get(q.trim) || q.trim })) } : {}), ...(on ? { on: on.gen ? { ...on, gen: toGen.get(on.gen) || on.gen } : on.slab ? { slab: toSlab.get(on.slab) || on.slab } : { steel: on.steel.map((id) => M.memberOf.get(id) || id) } } : {}) });
  for (const list of ['footings', 'stairs', 'plant', 'gens', 'bolts', 'welds', 'rc', 'genericWalls', 'masonry', 'coverShapes', 'trimShapes', 'covers', 'grids', 'moreGrids', 'levels', 'workPlanes', 'phases', 'profiles', 'ownConns']) {
    const q = L[list], steel = HEAVY.has(list), made = (S, x) => (steel ? (S === A ? PA : PB).o.get(x.id) || [] : []), ofWeld = (S, x) => (list === 'welds' ? (S === B ? homeB(x.on[0]) : homeA(x.on[0])) : list === 'stairs' ? (made(S, x)[0] ? (S === B ? homeB : homeA)(made(S, x)[0].id) : '') : ''), flags = { shop: steel, asm: steel || list === 'welds', erect: SITE.has(list) };
    for (const x of q.added) push(plainRow(list, { state: 'added', b: x, id: name(list, x), ...flags, kg: kg(made(B, x)), group: ofWeld(B, x), at: placed(list, x) })); for (const x of q.gone) push(plainRow(list, { state: 'gone', a: x, was: name(list, x), ...flags, kg: -kg(made(A, x)), group: ofWeld(A, x), at: placed(list, x) }));
    for (const { a, b, how } of q.pairs) {
      const x = list === 'welds' ? { ...a, on: a.on.map((id) => { const [o, ...r] = id.split('.'); return [M.memberOf.get(o) || M.connOf.get(o) || o, ...r].join('.'); }) } : list === 'covers' ? sheetsOf(a) : isWall(list) && moved ? moveGeneric(a, (p) => p.map((v, i) => v + sh[i])) : a, y = b, sk = ['id', 'axis', 'made', ...(list === 'welds' || isWall(list) ? ['no'] : list === 'covers' ? ['no', 'was'] : [])], la = made(A, a), lb = made(B, b), diff = fieldsOf(x, y, sk).filter(([f, p, v]) => !(moved && typeof p === 'number' && typeof v === 'number' && ['x', 'y', 'z', 'top', 'at'].includes(f) && Math.abs(v - p - sh[f === 'x' || (f === 'at' && a.axis === 'x') ? 0 : f === 'y' || (f === 'at' && a.axis === 'y') ? 1 : 2]) < 0.5)), work = la.length !== lb.length || lb.some((p) => changed.has(p.id));
      if (!diff.length && !work) continue;
      push(plainRow(list, { state: 'changed', how, a, b, id: name(list, b), was: name(list, a), changes: diff.map(([f, p, v]) => ({ cat: list === 'welds' ? 'welds' : list === 'bolts' ? 'bolts' : ['x', 'y', 'z', 'at', 'top'].includes(f) || (isWall(list) && /^(a|b|z0|z1)\b/.test(f)) || (list === 'covers' && /^(plane|outline)\b/.test(f)) ? 'place' : 'other', k: 'field', f, a: p ?? null, b: v ?? null })).concat(work && !diff.length ? [{ cat: 'cuts', k: 'shape' }] : []), shop: steel && work, asm: list === 'welds' ? asm.has(ofWeld(B, b)) : steel && work, erect: SITE.has(list) && diff.length > 0, kg: kg(lb) - kg(la), group: ofWeld(B, b), at: placed(list, b) }));
    }
  }
  // the named groups: another name, and which pieces came in or went out (a piece that another version has under another number is the same one)
  { const q = L.groups, to = new Map([...['footings', 'stairs', 'rc', 'genericWalls', 'masonry', 'covers'].flatMap((k) => L[k].pairs.map((p) => [p.a.id, p.b.id])), ...M.memberOf]);
    for (const x of q.added) push(plainRow('groups', { state: 'added', b: x, id: x.id, shop: false, asm: false, erect: false, kg: 0, group: '', at: null })); for (const x of q.gone) push(plainRow('groups', { state: 'gone', a: x, was: x.id, shop: false, asm: false, erect: false, kg: 0, group: '', at: null }));
    for (const { a, b, how } of q.pairs) { const c = [], had = new Set(a.of.map((x) => to.get(x.p) || x.p)), has = new Set(b.of.map((x) => x.p)), added = [...has].filter((p) => !had.has(p)).length, gone = [...had].filter((p) => !has.has(p)).length;
      if (a.name !== b.name) c.push({ cat: 'other', k: 'field', f: 'name', a: a.name, b: b.name }); if (added || gone) c.push({ cat: 'other', k: 'count', of: 'pieces', added, gone, changed: 0, a: had.size, b: has.size });
      if (c.length) push(plainRow('groups', { state: 'changed', how, a, b, id: b.id, was: a.id, changes: c, shop: false, asm: false, erect: false, kg: 0, group: '', at: null })); } }
  // the settings, and what is drawn on the sheets: that they are others, by name
  const done = new Set(['format', 'version', 'name', 'uid', 'seq', 'members', 'connections', 'footings', 'stairs', 'plant', 'gens', 'bolts', 'welds', 'rc', 'grids', 'moreGrids', 'levels', 'workPlanes', 'phases', 'profiles', 'ownConns', 'groups', 'genericWalls', 'masonry', 'covers', 'coverShapes', 'trimShapes', ...LEFT]);
  for (const k of new Set([...Object.keys(A.state), ...Object.keys(B.state)])) { if (done.has(k) || sameThing(A.state[k], B.state[k])) continue; const a = A.state[k], b = B.state[k]; if (empty(a) && empty(b)) continue; const l = Array.isArray(a) || Array.isArray(b), c = l ? listDiff(a || [], b || []) : null; push(plainRow('settings', { state: 'changed', id: k, was: k, changes: l ? [{ cat: 'other', k: 'count', ...c }] : k === 'sheetSetup' ? byName(a || {}, b || {}, '', ['planConcrete', 'sheetGen']) : k === 'codes' ? byName(a || {}, b || {}, 'codes.', null) : [{ cat: 'other', k: 'setting' }] })); }
  { const a = A.state.rc || {}, b = B.state.rc || {}, bars = ['loose', 'placed'].filter((k) => !sameThing(a[k] || [], b[k] || [])).map((k) => ({ of: k, ...listDiff(a[k] || [], b[k] || []) })); if (bars.length || !sameThing(a.settings || 0, b.settings || 0)) push(plainRow('settings', { state: 'changed', id: 'rc', was: 'rc', changes: byName(a.settings || b.settings || {}, b.settings || a.settings || {}, 'settings.', null, bars) })); }

  // ---- weight by section ----
  const W = new Map(), total = { a: 0, b: 0 }; for (const [k, S] of [['a', A], ['b', B]]) for (const p of S.built.parts) { const nm = p.profile.kind === 'PL' ? 'PL' + r1(p.profile.t || p.profile.depth) : p.profileName, q = nm + '|' + p.material, e = W.get(q) || W.set(q, { name: nm, material: p.material, na: 0, nb: 0, a: 0, b: 0 }).get(q); e[k] += p.weight; e['n' + k]++; total[k] += p.weight; }
  const counts = { added: 0, gone: 0, changed: 0, mark: 0, shop: 0, asm: 0, erect: 0, weight: 0 }; for (const r of rows) { if (r.only === 'mark') counts.mark++; else counts[r.state]++; if (r.only !== 'mark') for (const k of ['shop', 'asm', 'erect', 'weight']) if (r[k]) counts[k]++; }
  return { rows, groups, weight: { ...total, rows: [...W.values()].sort((x, y) => x.name.localeCompare(y.name, 'en', { numeric: true })) }, parts, back, changed, counts, match: M };
}
/** What versions do not hold, or what is another tab's: never compared, and said so (cmp-words.js). */
export const LEFT = Object.freeze(STAY.filter((k) => !['name', 'uid', 'seq'].includes(k)));
const empty = (v) => v === undefined || v === null || (typeof v === 'object' && !Object.keys(v).length);
const name = (list, x) => String(x.id ?? (list === 'grids' ? x.axis + ':' + x.label : list === 'phases' ? x.n : x.name ?? x.label ?? ''));
function mapped(v, M) { return v === undefined ? v : JSON.parse(JSON.stringify(v), (k, x) => (typeof x === 'string' && /^[mj]\d+$/.test(x) ? M.memberOf.get(x) || M.connOf.get(x) || x : x)); }
/** The settings that differ, each by its name (of those in `named`; null: of all), and that there are others. bars: what became of the loose bars and of those placed by hand, lists beside them. */
function byName(a, b, pre, named, bars = []) {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => k !== 'v' && !sameThing(a[k], b[k])), said = keys.filter((k) => !named || named.includes(k));
  const out = said.map((k) => ({ cat: 'other', k: 'field', f: pre + k, a: a[k] ?? null, b: b[k] ?? null }));
  for (const l of bars) out.push({ cat: 'other', k: 'count', ...l });
  if (said.length < keys.length || !out.length) out.push({ cat: 'other', k: 'setting' });
  return out;
}
function listDiff(a, b) { const id = (x) => String(x?.id ?? JSON.stringify(x)), by = new Map(a.map((x) => [id(x), x])); let added = 0, changed = 0; const seen = new Set(); for (const y of b) { const k = id(y), x = by.get(k); seen.add(k); if (!x) added++; else if (!sameThing(x, y)) changed++; } return { added, changed, gone: a.filter((x) => !seen.has(id(x))).length, a: a.length, b: b.length }; }
