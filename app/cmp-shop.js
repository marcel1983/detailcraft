/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-shop.js — what a change of the model means for what was drawn, cut and listed: which drawings, NC files and lists to issue again, and which pieces that were issued are other
 * pieces now. No DOM.
 *
 *   reissue(R, A, B) → { marks: [{ of: 'part' | 'asm', mark, was, state: 'changed' | 'new' | 'gone' | 'renamed', na, nb }], sheets: [{ id, kind, name, state (also 'remarked': the same steel with other part marks on it; 'count': another number of pieces, which the drawing says), rev, date, n }], nc: [the marks of parts whose file is another one], lists: [keys] }
 *     R: compareModels (cmp-diff.js). rev, date: the last issue of that drawing, '' when it never was issued
 *     A mark says 'changed' when the piece that has it is not the one that had it; 'renamed' when the piece is the same and only its mark is another
 *   sinceIssue(B) → [{ sheet, number, rev, date, state: 'same' | 'changed' | 'gone' | 'unknown', marks?: [mark], ids: [part ids that changed], lost: [part ids that are gone] }]     every drawing that was issued, against the model now
 *
 * Assembly and part drawings are told by the print of the piece (marks.js), so one that is listed did change and one that is not did not. A plan or an elevation is told by the steel in its
 * band (drawings.js planSheet, elevationSheet), without drawing it: all the sheets of a big model take minutes.
 */
import { tankSheetsOf } from './gen-tank-sheet.js';
import { tankSheetId } from './gen-tank-sheet-bottom.js';
import { tankAgain } from './tank-prints.js';
import { chairSheetId } from './gen-tank-sheet-anchor.js';
import { openingSheetId } from './gen-tank-sheet-openings.js';
import { roofSheetId } from './gen-tank-sheet-roof.js';
import { partPrints, edgePrints } from './drawings.js';
import { rcPrints, RC_ON } from './rc-plan.js';
import { elevDepthOf } from './elevdepth.js';
import { elevationsOf } from './elevations.js';
import { membersOf } from './conn-kinds.js';
import { lineOfMember } from './curve-shape.js';
import { reach as reachOf } from './curve-line.js';
import { printOf } from './kept-marks.js';

const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });
/** Mark → the prints of the pieces that have it, and how many they are. */
function printsOf(S, of) { const out = new Map(), kind = of === 'part' ? 'shop' : 'assembly', all = !!S.marks.byRule; for (const r of of === 'part' ? S.marks.parts : S.marks.assemblies) { const e = out.get(r.mark) || out.set(r.mark, { prints: new Set(), n: 0, ids: [] }).get(r.mark); for (const id of all ? r.ids : r.ids.slice(0, 1)) e.prints.add(S.marks.print(kind, id)); e.n += r.ids.length; e.ids.push(...r.ids); } return out; }
const equal = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

function markStates(A, B, of) {
  const a = printsOf(A, of), b = printsOf(B, of), out = [], byPrint = new Map(); for (const [m, e] of a) for (const p of e.prints) (byPrint.get(p) || byPrint.set(p, []).get(p)).push(m); const taken = new Set();
  for (const [mark, e] of b) { const o = a.get(mark); if (o) { if (!equal(o.prints, e.prints)) { const was = [...e.prints].flatMap((p) => byPrint.get(p) || []).filter((m) => m !== mark); was.forEach((m) => taken.add(m)); out.push({ of, mark, was: was[0] || '', state: 'changed', na: o.n, nb: e.n }); } else if (o.n !== e.n) out.push({ of, mark, was: mark, state: 'count', na: o.n, nb: e.n }); continue; }
    const was = [...e.prints].map((p) => byPrint.get(p)?.[0]).find(Boolean); if (was) taken.add(was); out.push({ of, mark, was: was || '', state: was ? 'renamed' : 'new', na: was ? a.get(was).n : 0, nb: e.n }); }
  for (const [mark, e] of a) if (!b.has(mark)) out.push({ of, mark: '', was: mark, state: taken.has(mark) ? 'gone-name' : 'gone', na: e.n, nb: 0 });
  return out.sort((x, y) => natural(x.mark || x.was, y.mark || y.was));
}

/** How far a member or a point reaches along an axis: [from, to]. */
function reach(S, m, N) { const p = S.built.byId.get(m.id)?.profile, h = (p ? Math.max(p.width, p.depth) / 2 : 200) + 1, d = m.curve ? bentReach(m, N) : [m.start, m.end].map((q) => at0(q, N)); return [Math.min(...d) - h, Math.max(...d) + h]; }
/** The same of a rolled member's line, which goes past its ends. */
function bentReach(m, N) { const W = lineOfMember(m), F = W.F, o = at0(F.o, N), [a, b] = reachOf(W.L, [at0(F.x, N), at0(F.u, N), at0(F.v, N)]); return [o + a, o + b]; }
const at0 = (p, N) => (p ? p[0] * N[0] + p[1] * N[1] + p[2] * N[2] : 0);

/** The fillets along plate edges of the pieces of an assembly's mark, as text: the mark does not tell them apart (drawings.js edgePrints). */
const edgesIn = (S, id) => [...edgePrints(S.state, S.built, S.marks, id).values()].sort().join(), edgesOf = (S, row) => (S.state.edgeWelds?.length ? [...new Set(row.ids.map((id) => edgesIn(S, id)))].sort().join('|') : '');

export function reissue(R, A, B) {
  [A, B] = [A, B].map((S) => ({ ...S, conns: new Map(S.state.connections.map((c) => [c.id, c])) }));
  const last = new Map((B.state.issues || []).map((x) => [x.sheet, x])), rev = (id) => { const x = last.get(id); return { rev: x?.rev || '', date: x?.date || '' }; };
  const parts = markStates(A, B, 'part'), asms = markStates(A, B, 'asm'), marks = [...asms, ...parts], sheets = [], add = (id, kind, name, state, n) => sheets.push({ id, kind, name, state, n, ...rev(id) });
  for (const x of asms) if (x.state !== 'gone-name') add('assembly:' + (x.mark || x.was), 'assembly', x.mark || x.was, x.state, x.nb || x.na); else add('assembly:' + x.was, 'assembly', x.was, 'gone', x.na);
  for (const x of parts) add('shop:' + (x.mark || x.was), 'part', x.mark || x.was, x.state === 'gone-name' ? 'gone' : x.state, x.nb || x.na);
  // an assembly that is the same steel, with other part marks written on it
  const inside = (S) => { const m = new Map(); for (const [id, g] of S.marks.asmOf) (m.get(g) || m.set(g, []).get(g)).push(S.marks.partMark.get(id) || ''); const out = new Map(); for (const r of S.marks.assemblies) out.set(r.mark, (m.get(r.ids[0]) || []).sort().join()); return out; }, inA = inside(A), inB = inside(B), told = new Map(asms.map((x) => [x.mark || x.was, x]));
  const rowA = new Map(A.marks.assemblies.map((r) => [r.mark, r]));
  for (const r of B.marks.assemblies) if (!told.has(r.mark) && rowA.has(r.mark) && edgesOf(A, rowA.get(r.mark)) !== edgesOf(B, r)) add('assembly:' + r.mark, 'assembly', r.mark, 'changed', r.ids.length); else if (!told.has(r.mark) && inA.has(r.mark) && inA.get(r.mark) !== inB.get(r.mark)) add('assembly:' + r.mark, 'assembly', r.mark, 'remarked', r.ids.length);
  // plans and elevations: what is drawn on them of a piece is its section, place, turn and assembly mark
  const seen = R.rows.filter((r) => r.list === 'members' && (r.state !== 'changed' || r.changes.some((c) => ['section', 'material', 'length', 'place', 'turn', 'cuts'].includes(c.cat) || ['asmMark', 'studs', 'made', 'unmade', 'home', 'attach', 'finish'].includes(c.k)))), feet = R.rows.filter((r) => ['footings', 'stairs', 'rc'].includes(r.list) && r.at), grids = R.rows.filter((r) => r.list === 'grids' || r.list === 'moreGrids'), levels = R.rows.filter((r) => r.list === 'levels');
  const hits = (N, lo, hi) => { let n = 0; for (const r of seen) if ([[A, r.a], [B, r.b]].some(([S, m]) => { const q = m && reach(S, m, N); return q && q[1] >= lo && q[0] <= hi; })) n++; for (const r of feet) { const z = at0(r.at, N); if (z >= lo - 1500 && z <= hi + 1500) n++; } return n; };
  const has = new Set(A.state.levels.map((l) => l.name)), lv = [...B.state.levels].sort((a, b) => a.z - b.z); for (const [k, l] of lv.entries()) { const n = hits([0, 0, 1], l.z - Math.min(1000, k ? (l.z - lv[k - 1].z) / 2 : 1000), l.z + Math.min(1000, k < lv.length - 1 ? (lv[k + 1].z - l.z) / 2 : 1000)); if (n || grids.length || levels.some((r) => r.b?.name === l.name)) add('plan:' + l.name, 'plan', l.name, has.has(l.name) ? 'changed' : 'new', n); }
  for (const l of A.state.levels) if (!lv.some((q) => q.name === l.name)) add('plan:' + l.name, 'plan', l.name, 'gone', 0);
  for (const [axis, N] of [['y', [0, 1, 0]], ['x', [1, 0, 0]]]) { const old = new Set(A.state.grids[axis].map((g) => g.label)), cross = grids.some((r) => (r.b || r.a).axis !== axis) || levels.length > 0; for (const g of B.state.grids[axis]) { const d = elevDepthOf(B.state, g), n = hits(N, g.at - d, g.at + d); if (n || cross || grids.some((r) => r.b?.axis === axis && r.b.label === g.label)) add('elevation:' + axis + ':' + g.label, 'elevation', g.label, old.has(g.label) ? 'changed' : 'new', n); } for (const g of A.state.grids[axis]) if (!B.state.grids[axis].some((q) => q.label === g.label)) add('elevation:' + axis + ':' + g.label, 'elevation', g.label, 'gone', 0); }
  for (const E of elevationsOf(B.state)) { if (E.kind === 'ray' || !E.N || !Number.isFinite(E.at)) { if (seen.length || grids.length) add('elevation:' + E.name, 'elevation', E.label || E.name, 'changed', seen.length); continue; } const n = hits(E.N, E.at - E.depth, E.at + E.depth); if (n || grids.length || levels.length) add('elevation:' + E.name, 'elevation', E.label || E.name, 'changed', n); }
  const conns = R.rows.filter((r) => r.list === 'connections' && r.only !== 'mark'), onRods = new Set([A, B].flatMap((S) => S.built.bolts.filter((b) => b.kind === 'ANCHORBOLT').flatMap((b) => { const c = S.conns.get(b.conn); return c ? membersOf(c) : []; }))), foot = R.rows.filter((r) => r.list === 'footings' || (r.list === 'connections' && r.only !== 'mark' && (r.a || r.b).type === 'baseplate') || (r.list === 'members' && (onRods.has(r.id) || onRods.has(r.was)) && seen.includes(r))); if (foot.length || grids.length) add('anchor', 'anchor', '', 'changed', foot.length); const named = R.rows.filter((r) => r.list === 'members' && r.changes.some((c) => c.k === 'mark' || c.k === 'asmMark')); if (conns.length || named.length) add('field:1', 'field', '', 'changed', conns.length);
  /** A sheet of a tank, and those that go on from it and were issued: the openings can take several. */
  const addTank = (id, name, state) => { for (const q of [id, ...[...last.keys()].filter((x) => x.startsWith(id + ':'))]) add(q, 'gen', name, state, 1); };
  for (const r of R.rows) if (r.list === 'stairs' || r.list === 'gens') if ((r.b || r.a).gen !== false) {
    const id = (r.list === 'stairs' ? 'stair:' : 'gen:') + (r.id || r.was), name = (r.b || r.a).name || (r.b || r.a).rec?.name || (r.b || r.a).kind || '', now = r.state === 'added' ? 'new' : r.state === 'gone' ? 'gone' : 'changed', of = (g) => [...tankSheetsOf(g), ...(tankSheetId(g) ? ['bottom'] : []), ...(chairSheetId(g) ? ['anchor'] : []), ...(openingSheetId(g) ? ['openings'] : []), ...(roofSheetId(g) ? ['roof'] : [])], was = of(r.a), is = of(r.b);   // a tank has a sheet for each of its views
    if (was.length || is.length) for (const k of ['general', 'shell', 'bottom', 'anchor', 'openings', 'roof']) { if (was.includes(k) || is.includes(k)) addTank(id + ':' + k, name, !is.includes(k) ? 'gone' : !was.includes(k) ? 'new' : now); } else add(id, r.list === 'stairs' ? 'stair' : 'gen', name, now, 1);
  }
  // a tank with the same form, whose sheets say other marks, another north, or that a piece was changed by hand (tank-prints.js)
  for (const g of B.state.gens || []) if (g.kind === 'tank') { const was = (A.state.gens || []).find((q) => q.id === g.id && q.kind === 'tank'); if (was && !sheets.some((s) => s.id.startsWith('gen:' + g.id + ':'))) for (const [k, state] of tankAgain(A, B, was, g)) if ((k !== 'bottom' || tankSheetId(g)) && (k !== 'anchor' || chairSheetId(g)) && (k !== 'openings' || openingSheetId(g)) && (k !== 'roof' || roofSheetId(g))) addTank(`gen:${g.id}:${k}`, g.rec.name || g.kind, state); }
  const on = (S, k) => JSON.stringify((S.state[k] || []).filter((x) => x.host));   // those that stand on a beam or a column: they have bars
  const nc = parts.filter((x) => !['count', 'gone-name'].includes(x.state)), lists = [], real = R.rows.filter((r) => r.only !== 'mark'), steel = parts.length > 0, bolts = conns.some((r) => r.state !== 'changed' || r.changes.some((c) => c.k === 'bolts')) || R.rows.some((r) => r.list === 'bolts');
  // a stair's own bolts and welds (steelstair/stair-joint.js)
  const both = R.rows.filter((r) => r.list === 'stairs' && (r.a?.joints || r.b?.joints)), ofStair = (S, x, k) => (x ? S.built[k].filter((q) => (k === 'bolts' ? q.stair === x.id : q.between.some((id) => id.startsWith(x.id + '.')))).map((q) => JSON.stringify(k === 'bolts' ? [q.kind, q.d, q.length, q.grade] : [q.kind, q.size, Math.round(q.length)])).sort().join() : ''), differs = (k) => both.some((r) => ofStair(A, r.a, k) !== ofStair(B, r.b, k));
  if (steel) lists.push('parts', 'cut'); if (asms.length) lists.push('assemblies'); if (bolts || differs('bolts')) lists.push('bolts'); if (differs('welds') || conns.some((r) => r.state !== 'changed' || r.changes.some((c) => c.cat === 'welds')) || R.rows.some((r) => r.list === 'welds' || (r.list === 'settings' && /^(edge|spot)Welds$/.test(r.id)))) lists.push('welds'); if (real.some((r) => r.erect) || asms.length) lists.push('erection'); if (R.rows.some((r) => r.list === 'footings' || r.list === 'rc' || (r.list === 'settings' && r.id === 'rc' && r.changes.some((c) => c.of))) || ['dappedEnds', 'corbels'].some((k) => on(A, k) !== on(B, k))) lists.push('rebar');   // of: bars placed by hand or read from a file
  return { marks: marks.filter((x) => x.state !== 'gone-name'), sheets, nc, lists };
}

export function sinceIssue(B) {
  const issues = B.state.issues || []; if (!issues.length) return []; const last = new Map(issues.map((x) => [x.sheet, x])), P = partPrints(B.built, B.marks, B.state.connections), kept = new Map((B.state.keptMarks || []).map((k) => [k.id, k])), rows = { part: new Map(B.marks.parts.map((r) => [r.mark, r])), asm: new Map(B.marks.assemblies.map((r) => [r.mark, r])) }, out = [], hadMark = new Map((B.state.keptMarks || []).filter((k) => k.id.startsWith('part:')).flatMap((k) => k.ids.map((id) => [id, k.id.slice(5)]))), names = (ids, of) => { const n = new Map(); for (const id of ids) { const m = of.get(id); if (m) n.set(m, (n.get(m) || 0) + 1); } return [...n].sort((x, y) => natural(x[0], y[0])).map(([m, k]) => (k > 1 ? m + ' (' + k + ')' : m)); };
  // a kept mark has the form of its piece at the issue (kept-marks.js): the pieces that had it, and those that have it now, against that; and how many they are, which the drawing says
  const formOf = (of, m) => [printOf(B.marks.forms.get(of + ':' + m) || ''), ...(B.marks.byRule?.others(of, m) || [])], markOf = { part: B.marks.partMark, asm: B.marks.asmMark }, since = (of, k, row) => { const good = new Set([k.s, ...(k.o || [])]), seen = new Map(), ok = (m) => { if (!seen.has(m)) seen.set(m, formOf(of, m).every((q) => good.has(q))); return seen.get(m); }, here = k.ids.filter((id) => B.built.byId.has(id)), lost = k.ids.filter((id) => !B.built.byId.has(id)), ids = [...new Set([...here.filter((id) => !ok(markOf[of].get(id))), ...(row && !ok(row.mark) ? row.ids : [])])]; return { ids, lost, any: !row || ids.length + lost.length > 0 || row.ids.length !== k.ids.length }; };
  for (const x of last.values()) {
    const [kind, ...rest] = x.sheet.split(':'), name = rest.join(':').replace(/:r\d+$/, ''), prints = x.parts || null, r = { sheet: x.sheet, number: x.number || '', rev: x.rev, date: x.date, state: 'unknown', ids: [], lost: [] };
    if (kind === 'assembly' || kind === 'shop') {
      const of = kind === 'shop' ? 'part' : 'asm', row = rows[of].get(name), k = kept.get(of + ':' + name); r.marks = [name];
      if (!row) r.state = 'gone'; else if (k) { const q = since(of, k, row); r.state = q.any ? 'changed' : 'same'; r.ids = q.ids; r.lost = q.lost; }
      else if (prints && kind === 'assembly') { const as = Object.keys(prints).some((q) => q.startsWith('part:as:')); r.state = as ? (row.ids.some((id) => ('part:as:' + B.marks.print('assembly', id).slice(0, 8)) in prints) ? 'same' : 'changed') : 'unknown'; if (r.state === 'changed') r.ids = [...row.ids]; }
      if (kind === 'assembly' && r.state === 'same' && prints) {
        const was = Object.keys(prints).filter((q) => /^weld:e\d/.test(q)).map((q) => prints[q]).sort().join();
        if ((was || B.state.edgeWelds?.length) && !row.ids.some((id) => edgesIn(B, id) === was)) { r.state = 'changed'; r.ids = [...row.ids]; }
      }
    } else if (x.covers?.length) { r.marks = [...x.covers]; const S = x.covers.map((m) => { const k = kept.get('part:' + m), row = rows.part.get(m); return k && since('part', k, row); }); r.state = S.some((q) => q?.any) ? 'changed' : S.every(Boolean) ? 'same' : 'unknown'; r.ids = S.flatMap((q) => q?.ids || []); r.lost = S.flatMap((q) => q?.lost || []); }
    else if (prints) {
      const set = kind === 'plan' || kind === 'elevation' ? P.ga : kind === 'approval' ? P.approval : P.detail; let n = 0;
      for (const [key, v] of Object.entries(prints)) { if (!/^(part|footing):[^:]+$/.test(key)) continue; n++; const id = key.slice(key.indexOf(':') + 1), now = set.get(key); if (now === undefined) r.lost.push(id); else if (now !== v) r.ids.push(id); } 
      const body = rcPrints(B.state); let other = 0; for (const [key, v] of Object.entries(prints)) if (key.startsWith(RC_ON + '.')) { n++; if (body.get(key) !== v) other++; }   // the concrete on a plan (rc-plan.js)
      if (n) r.state = r.ids.length || r.lost.length || other ? 'changed' : 'same';
    }
    r.which = names(new Set(r.ids), B.marks.partMark); r.whichLost = names(new Set(r.lost), hadMark); out.push(r);   // the marks of the pieces that changed, and of the ones that are gone where a mark was kept for them
  }
  return out;
}
