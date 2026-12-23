/* SPDX-License-Identifier: Apache-2.0
 * sj-check.mjs — what the tests of the shear joints and splices look at on every joint: holes in line through every ply, welds that touch both parts, nothing that overlaps,
 * and the same joint after a copy, a mirror, a turn, a split and join, the file, undo, IFC, NC, issued sheets and another language.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function joints(load) {
  const files = { M: 'model.js', B: 'build.js', G: 'geom.js', K: 'conn-kinds.js', H: 'hand-welds.js', Q: 'part-cuts.js', Mk: 'marks.js', Tr: 'transform.js', Ed: 'edit-members.js', Clip: 'clipboard.js', Clash: 'clash.js', Tpl: 'conn-templates.js', Drw: 'drawings.js', Shop: 'shop.js', Is: 'issues.js', Ifc: 'ifc.js', IfcIn: 'ifc-import.js', Rb: 'rebar.js', I: 'i18n.js', Fd: 'field-details.js', Nc: 'nc1.js' };
  const X = {}; for (const [k, f] of Object.entries(files)) X[k] = await load(f).catch((e) => { throw new Error(f + ': ' + e.message); });
  let pass = 0, fail = 0;
  const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
  const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b);
  const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' is not ' + JSON.stringify(b)).slice(0, 500));
  const said = (b, id) => b.problems.filter((p) => p.ref === id).map((p) => p.text);
  const { G, H } = X, { sub, dot, mul, len } = G;
  /** How far p is from the line of a bolt. */
  const line = (b, p) => { const d = sub(p, b.head); return len(sub(d, mul(b.axis, dot(d, b.axis)))); };
  function bad(b, m, name, want = {}) {
    const hard = b.problems.filter((p) => p.hard); same(hard.map((p) => p.text), [], name + ': no hard problem');
    if (want.bolts != null) same(b.bolts.length, want.bolts, name + ': bolts'); if (want.welds != null) same(b.welds.length, want.welds, name + ': welds');
    for (const q of b.bolts.filter((q) => q.kind !== 'ANCHORBOLT')) {
      const plies = b.parts.filter((p) => (p.holes || []).some((h) => { const w = X.Drw.holeGeom(p, h); return line(q, w.c) < 0.06 && Math.abs(dot(w.axis, q.axis)) > 0.9999 && Math.abs(dot(sub(w.c, q.head), q.axis)) < Math.max(400, p.profile.depth); }));
      ok(plies.length >= 2, name + ': every bolt has a hole in each ply', plies.map((p) => p.id).join() || 'none');
    }
    for (const w of b.welds.filter((w) => !w.hand)) { const [p, q] = w.between.map((k) => b.byId.get(k)); ok(p && q, name + ': a weld names two parts', w.between.join()); if (p && q) ok(H.seams(p, q, { memberOf: (id) => m.member(id) }).length > 0 || touch(p, q, 3 + (w.groove?.root || 0)), name + ': a weld touches both parts', w.whereKey); ok(w.length > 0 && (w.size > 0 || w.groove) && w.whereKey, name + ': a weld has its size, length and place'); }
    const c = X.Clash.clashCheck(m.state, b).clashes; ok(!c.length, name + ': nothing overlaps', JSON.stringify(c.slice(0, 2)).slice(0, 300));
    ok(!/NaN|undefined/.test(JSON.stringify([b.bolts, b.welds])), name + ': every number is there');
  }
  const touch = (p, q, most = 3) => { for (const [a, b] of [[p, q], [q, p]]) for (const s of samples(a)) if (H.gapTo(b, s) < most) return true; return false; };
  const samples = (p) => { const out = [], L = p.length, pr = p.profile, w = (pr.width || pr.b || 0) / 2, d = (pr.depth || pr.t || 0) / 2; for (let i = 0; i <= 12; i++) for (const u of [-w, -w / 2, 0, w / 2, w]) for (const v of [-d, 0, d]) out.push(G.toWorld(p.frame, L * i / 12, u, v, p.voff || 0)); return out; };
  const marked = (b) => Object.assign(X.Mk.markParts(b), { footingMark: new Map() });
  const sets = (m, o = {}) => { const b = X.B.build(m.state), k = marked(b); return [X.Drw.drawingSet(m.state, b, k, { date: '2026-01-05', ...o }), X.Shop.shopSet(b, k, { state: m.state, issues: m.state.issues })]; }, sheets = (m, o) => sets(m, o).flatMap((s) => s.sheets);
  /** Pairs of texts of a sheet that lie on each other (a character about 0.6 of its height wide). */
  function labels(s) {
    const box = (i) => { const w = String(i.s).length * i.h * 0.52, x0 = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, a = (i.rot || 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), P = [[x0, 0], [x0 + w, 0], [x0 + w, i.h * 0.7], [x0, i.h * 0.7]].map(([x, y]) => [i.x + x * c - y * n, i.y + x * n + y * c]); return [Math.min(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[0])), Math.max(...P.map((q) => q[1]))]; };
    const l = s.items.filter((i) => i.k === 'text' && String(i.s).trim() && Math.abs((i.rot || 0) % 90) < 0.01).map((i) => [i, box(i)]), out = [];
    for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const [p, q] = [l[i][1], l[j][1]], w = Math.min(p[2], q[2]) - Math.max(p[0], q[0]), h = Math.min(p[3], q[3]) - Math.max(p[1], q[1]); if (w > 0.4 && h > 0.4) out.push(l[i][0].s + ' / ' + l[j][0].s); }
    return out;
  }
  let api = null;
  const APP = process.env.DETAILCRAFT_APP || path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
  const read = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')), lang = (l) => X.I.init({ locale: l, strings: { ...read('en'), ...(l === 'en' ? {} : read(l)) } });
  /** One joint through every edit. make() → { m, beams?, c }; want: as bad takes it. split: a member to cut and join again. */
  async function rounds(name, make, want = {}) {
    const x = make(), { m } = x, first = X.B.build(m.state), n = { bolts: first.bolts.length, welds: first.welds.length, parts: first.parts.length, ...want }, text = m.toJSON(), refs = m.state.members.map((q) => ({ kind: 'member', id: q.id }));
    bad(first, m, name, n); const count = (b, k, what) => same([b.bolts.length, b.welds.length, b.parts.length], [n.bolts, n.welds, n.parts].map((v) => v * k), name + ': ' + what);
    { const re = X.M.readModel(text), flat = (l) => l.map((c) => JSON.stringify(Object.entries({ ...c, params: Object.entries(c.params).sort() }).sort())); same([flat(re.state.connections), re.warnings], [flat(m.state.connections), []], name + ': the file'); }
    // copied 10 m away: a joint of its own
    { const clip = X.Clip.readClip(JSON.stringify(X.Clip.copyClip(m.state, refs).clip)); m.change('paste', (tx) => X.Clip.pasteInto(tx, clip, [0, 10000, 0])); const b = X.B.build(m.state); count(b, 2, 'copied'); bad(b, m, name + ', copied');
      for (const c of m.state.connections) if (c.extra?.shareWith) ok(m.state.connections.some((q) => q.id === c.extra.shareWith && q.column === c.column), name + ': a copied pair is a pair of its own'); m.undo(); same(m.toJSON(), text, name + ': undo of the copy'); }
    const edits = { mirror: X.Tr.mirrorXf([0, 0], [0, 1]), 'mirror at 45': X.Tr.mirrorXf([0, 0], [1, 1]), turn: X.Tr.rotateXf([0, 0, 0], 30) };
    for (const [k, xf] of Object.entries(edits)) { m.change(k, (tx) => X.Tr.transformRefs(tx, m.state, refs, xf)); const b = X.B.build(m.state); count(b, 1, k); bad(b, m, name + ', ' + k);
      const at = first.bolts.map((q) => X.Tr.applyPt(xf, q.head)); if (!/mirror/.test(k)) ok(at.every((p) => b.bolts.some((q) => len(sub(q.head, p)) < 0.05)), name + ': ' + k + ', the bolts went with it');
      m.undo(); same(m.toJSON(), text, name + ': undo of ' + k); }
    for (const id of x.split || (x.beams ? [x.beams[0], x.col].filter(Boolean) : [])) { let r; m.change('split', (tx) => { r = X.Ed.splitMembers(tx, [id], { kind: 'distance', x: 1500, from: 'start' }); }); same(r.pieces?.length, 2, name + ': split'); let b = X.B.build(m.state); same([b.bolts.length, b.welds.length, b.parts.length], [n.bolts, n.welds, n.parts + 1], name + ': split, the joint stays'); bad(b, m, name + ', split');
      m.change('join', (tx) => X.Ed.joinMembers(tx, r.pieces)); b = X.B.build(m.state); count(b, 1, 'joined'); bad(b, m, name + ', joined'); m.undo(); m.undo(); same(m.toJSON(), text, name + ': undo of both'); }
    // IFC, out and in: the steel with its holes and cuts
    { if (!api) { const W = await load('ifc/api.js'); api = { W, api: new W.IfcAPI() }; await api.api.Init(); }
      const k = marked(first), ifc = X.Ifc.writeIfc(m.state, first, k, X.Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') }), r = await X.IfcIn.importIfc(api.W, api.api, new TextEncoder().encode(ifc)), b2 = X.B.build(r.state), holes = (b) => b.parts.reduce((s, p) => s + (p.holes || []).length, 0), slots = (b) => b.parts.reduce((s, p) => s + X.Q.slotsOf(p).length, 0);
      /* a bent plate is written and not read back: the import says so */ const kept = { parts: first.parts.filter((p) => !p.bends) }; same([b2.parts.length, holes(b2), slots(b2)], [kept.parts.length, holes(kept), slots(kept)], name + ': IFC out and in: parts, holes, slots'); const ids = (ifc.match(/IFC[A-Z]+\('([^']{22})'/g) || []).map((s) => s.slice(-23)); same(new Set(ids).size, ids.length, name + ': IFC, every id once'); }
    // NC: a file or a reason, never a broken number
    for (const p of first.parts) { const no = X.Nc.ncRefusal(p); if (no) ok(typeof no === 'string' && no.length > 5, name + ': NC refused with a reason'); else { const nc = X.Nc.writeNc1(p, { order: 'A', mark: 'p1', count: 1 }); ok(/^ST/.test(nc) && !/NaN|undefined|Infinity/.test(nc) && (nc.match(/^BO/m) || !(p.holes || []).length), name + ': NC of ' + p.id); } }
    // the sheets, issued, then opened in other languages; and a change that is seen
    { const l = sheets(m); ok(l.length > 2 && l.every((s) => !/NaN|undefined/.test(JSON.stringify(s.items))), name + ': the sheets are drawn', l.length);
      const broken = l.filter((s) => s.items.some((i) => [i.x, i.y, ...(i.pts || i.p || []).flat()].some((v) => typeof v === 'number' && !Number.isFinite(v))) || /"(x|y)":null|\[null,|,null\]/.test(JSON.stringify(s.items)) || /1:(1000|2000|5000|10000)\b/.test(JSON.stringify(s.items))); same(broken.map((s) => s.id), [], name + ': every line is on the paper, at a scale one can read');
      for (const s of l.filter((q) => q.kind === 'field' || q.kind === 'assembly' || /detail|part/.test(q.id))) { const o = labels(s); ok(!o.length, name + ': no label on another, ' + s.id, o.slice(0, 3).join(' | ')); }
      for (const s of sets(m)) { const list = X.Is.planIssue(s.sheets, m.state.issues, s.sheets.map((q) => q.id), { date: '2026-01-05', plain: s.plain() }); m.change('issue', (tx) => tx.addIssues(list)); } const saved = m.toJSON(), changed = () => sets(m).flatMap((s) => { const st = X.Is.sheetStatus(s.sheets, m.state.issues); return s.sheets.filter((q) => st.get(q.id).changed || q.clouds?.length).map((q) => q.id); });
      for (const q of ['en', 'es-MX', 'es-ES', 'ar']) { lang(q); m.load(saved); same(changed(), [], name + ': opened in ' + q + ', as issued'); } lang('en');
      const c = m.state.connections[0], size = ['boltD', 'tp', 'weld'].find((k) => c.params[k] > 0); m.change('size', (tx) => tx.updateConnection(c.id, x.other || { [size]: c.params[size] + 3 })); ok(changed().length > 0, name + ': another size is seen in the sheets'); }
  }
  X.rounds = rounds;
  /** A column at the origin with beams out of it: dirs [[degrees, rise, params, profile]]. */
  function post(profile, dirs, { type = 'sheartab', rot = 0, start = true } = {}) {
    const m = new X.M.Model(), x = { m, beams: [], c: [] };
    m.change('x', (tx) => {
      x.col = tx.addMember({ type: 'column', profile, start: [0, 0, 0], end: [0, 0, 5000], rotation: rot });
      for (const [deg, rise = 0, params = {}, bp = 'W12x26'] of dirs) {
        const a = deg * Math.PI / 180, far = [4000 * Math.cos(a), 4000 * Math.sin(a), 3000 + rise], at = [0, 0, 3000];
        const b = tx.addMember({ type: 'beam', profile: bp, start: start ? at : far, end: start ? far : at, position: 'top' }); x.beams.push(b);
        x.c.push(tx.addConnection(X.K.newOne(tx.s, { type, beam: b, end: start ? 'start' : 'end', column: x.col, params })));
      }
    });
    x.build = () => X.B.build(m.state);
    return x;
  }
  /** A beam into a girder's web, its top dz under the girder's, at deg from square. */
  function girder(g, b, dz, type, params = {}, { deg = 0, start = true, far = null } = {}) {
    const m = new X.M.Model(), x = { m, c: [], beams: [] }, a = deg * Math.PI / 180, z = 3000 - dz;
    m.change('x', (tx) => {
      x.col = tx.addMember({ type: 'beam', profile: g, start: [0, -2500, 3000], end: [0, 2500, 3000], position: 'top' });
      for (const [sg, prof, more] of [[1, b, params], ...(far ? [[-1, far.profile || b, far.params || params]] : [])]) {
        const P = [0, 0, z], Q = [sg * 3500 * Math.cos(a), sg * 3500 * Math.sin(a), z], id = tx.addMember({ type: 'beam', profile: prof, start: start ? P : Q, end: start ? Q : P, position: 'top' });
        x.beams.push(id); x.c.push(tx.addConnection(X.K.newOne(tx.s, { type, beam: id, end: start ? 'start' : 'end', column: x.col, params: more })));
      }
    });
    x.build = () => X.B.build(m.state);
    return x;
  }
  /** Two pieces end to end: along ('column', 'beam' or degrees in plan with a slope), each end 'start' or 'end' where they meet, `apart` mm between them. */
  function pieces(p1, p2, params = {}, { along = 'column', a = 'end', b = 'start', apart = 0, rot = 0, rotB = rot } = {}) {
    const m = new X.M.Model(), x = { m, c: [], beams: [] }, d = along === 'column' ? [0, 0, 1] : along === 'beam' ? [1, 0, 0] : [Math.cos(along * Math.PI / 180) * 0.96, Math.sin(along * Math.PI / 180) * 0.96, 0.28], O = [0, 0, 3000], at = (s) => G.add(O, mul(d, s)), type = along === 'column' ? 'column' : 'beam';
    m.change('x', (tx) => {
      const one = tx.addMember({ type, profile: p1, rotation: rot, position: 'middle', ...(a === 'end' ? { start: at(-2800), end: O } : { start: O, end: at(-2800) }) }), two = tx.addMember({ type, profile: p2, rotation: rotB, position: 'middle', ...(b === 'start' ? { start: at(apart), end: at(2800) } : { start: at(2800), end: at(apart) }) });
      x.a = one; x.b = two; x.split = [one]; x.c.push(tx.addConnection(X.K.newOne(tx.s, { type: 'splice', a: one, aEnd: a, b: two, params })));
    });
    x.build = () => X.B.build(m.state);
    return x;
  }
  return Object.assign(X, { post, girder, pieces, ok, near, same, said, bad, sheets, labels, end() { console.log((fail ? 'FAILED: ' : 'ok: ') + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); } });
}
