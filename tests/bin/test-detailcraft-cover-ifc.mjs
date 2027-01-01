#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-ifc.mjs — the sheets of roofs, walls and decks, their trims, gutters and downspouts in an IFC4 file (cover/cover-ifc.js): the text is checked line by line, the bodies are made again from it and measured
 * against numbers worked by hand, the rest of the file stays as it was. Coming back is in test-detailcraft-cover-ifc-back.mjs. Invented examples only.
 *   node bin/test-detailcraft-cover-ifc.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), tr = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b} (tol ${tol})`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { coversMade } = await load('cover/cover-build.js'), { putSheets } = await load('cover/form-sheets.js'), { markParts } = await load('marks.js'), { bendingSchedule } = await load('rebar.js'), { writeIfc, guidFor, guidSeed } = await load('ifc.js'), { rcBuild } = await load('rc-detail.js'), De = await load('cover/deck.js'), Ci = await load('cover/cover-ifc.js'), { foldsOf } = await load('cover/body.js'), { coverMarks, pieceId } = await load('cover/marks.js'), { scopeOf } = await load('scope.js');

const look = (m) => { const b = build(m.state); b.covers = coversMade(m.state, b); if (m.state.rc) b.rc = rcBuild(m.state); return b; };
const hall = (rec = {}, want = {}) => { const m = new Md.Model({ ...Md.starterState('Hall'), uid: '0123456789abcdef' }); m.change('b', (tx) => { const { id } = putGen(tx, { rec: { kind: 'portal', bays: '4x6000', ends: 'both', ...rec }, tr }); putSheets(tx, id, { on: { roof: true, side: true, end: true }, trims: true, gutters: true, fields: { t: 0.5 }, ...want }); }); return m; };
const deck = (slab = {}, more = {}) => {
  const m = new Md.Model({ ...Md.emptyState('Deck'), uid: '0123456789abcdef' }), Z = 4000, T = 165.1; let s;
  m.change('a', (tx) => { for (const x of [0, 3048, 6096, 9144]) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [x, 0, Z - T], end: [x, 9144, Z - T] }); s = tx.addRc({ kind: 'slab', name: 'S-1', x: 4572, y: 4572, z: Z, L: 9144, B: 9144, t: T, bot: { on: false }, ...slab }); });
  if (more !== null) m.change('d', (tx) => { const F = De.slabFace(m.state.rc.elements[0], { deck: { dir: 0 } }); tx.addCover({ kind: 'deck', on: { slab: s }, was: { plane: F.plane, outline: F.ring }, shape: 'C3', t: 0.749, label: '22', deck: { dir: 0 }, ...more }); }); return m;
};
const ifcOf = (state, b, k = markParts(b)) => { k.footingMark ||= new Map(); return writeIfc(state, b, k, bendingSchedule([]), { now: new Date(2026, 0, 2) }); }, fileOf = (m) => ifcOf(m.state, look(m));

/** The text as entities: each number once, every one that is used is there, as many fields as its class has. */
const FIELDS = { IFCCOVERING: 9, IFCPLATE: 9, IFCPIPESEGMENT: 9, IFCGROUP: 5, IFCRELASSIGNSTOGROUP: 7, IFCRELCONTAINEDINSPATIALSTRUCTURE: 6, IFCPROPERTYSET: 5, IFCRELDEFINESBYPROPERTIES: 6, IFCPROPERTYSINGLEVALUE: 4, IFCMAPPEDITEM: 2, IFCREPRESENTATIONMAP: 2, IFCTRIANGULATEDFACESET: 5, IFCCARTESIANPOINTLIST3D: 1, IFCEXTRUDEDAREASOLID: 4, IFCARBITRARYCLOSEDPROFILEDEF: 3, IFCPOLYLINE: 1, IFCCIRCLEHOLLOWPROFILEDEF: 5, IFCRECTANGLEHOLLOWPROFILEDEF: 8, IFCCARTESIANTRANSFORMATIONOPERATOR3D: 5, IFCSHAPEREPRESENTATION: 4, IFCPRODUCTDEFINITIONSHAPE: 3 };
function fields(s) { const out = []; let d = 0, q = false, from = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === "'") q = false; } else if (c === "'") q = true; else if (c === '(') d++; else if (c === ')') d--; else if (c === ',' && !d) { out.push(s.slice(from, i)); from = i + 1; } } out.push(s.slice(from)); return out; }
function read(text, name) {
  const E = new Map(), bad = []; for (const l of text.slice(text.indexOf('DATA;') + 6, text.lastIndexOf('ENDSEC;')).split('\n')) { if (!l) continue; const m = /^#(\d+)=([A-Z0-9]+)\((.*)\);$/.exec(l); if (!m) { bad.push(l); continue; } if (E.has(m[1])) bad.push('twice #' + m[1]); E.set(m[1], { id: m[1], cls: m[2], a: fields(m[3]), s: m[3] }); }
  const roots = new Set(); for (const e of E.values()) {
    for (const [, r] of e.s.replace(/'(?:[^']|'')*'/g, '').matchAll(/#(\d+)/g)) if (!E.has(r) || Number(r) >= Number(e.id)) bad.push(e.id + ' uses ' + r);
    if (FIELDS[e.cls] && e.a.length !== FIELDS[e.cls]) bad.push(e.cls + ' has ' + e.a.length); const g = /^'([0-9A-Za-z_$]{22})'$/.exec(e.a[0]); if (g && /,\$,/.test(e.s)) { if (roots.has(g[1])) bad.push('GlobalId twice ' + g[1]); roots.add(g[1]); }
  }
  ok(!bad.length && !/NaN|undefined|Infinity/.test(text), name + ': the text is right', bad.slice(0, 4)); return { E, of: (c) => [...E.values()].filter((e) => e.cls === c), at: (r) => E.get(String(r).slice(1)) };
}
const nums = (s) => [...s.matchAll(/-?\d+\.?\d*(?:E-?\d+)?/g)].map((q) => Number(q[0])), list = (s) => s.slice(1, -1).split(',').filter(Boolean), word = (s) => s.slice(1, -1).replace(/''/g, "'");
/** The triangles of an element in the axes of the model, each body by itself. Written for this test: nothing of it comes from the writer. */
function bodies(F, e) {
  const pt = (r) => { const q = nums(F.at(r).s); return [q[0], q[1], q[2] || 0]; }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const axis = (r) => { const a = F.at(r).a, z = a[1] === '$' ? [0, 0, 1] : pt(a[1]), x = a[2] === '$' ? [1, 0, 0] : pt(a[2]); return { o: pt(a[0]), x, y: X(z, x), z }; }, to = (M, p) => [0, 1, 2].map((i) => M.o[i] + M.x[i] * p[0] + M.y[i] * p[1] + M.z[i] * p[2]);
  const chain = []; for (let r = e.a[5]; r !== '$'; r = F.at(r).a[0]) chain.push(axis(F.at(r).a[1])); const world = (p) => chain.reduce((q, M) => to(M, q), p), out = [];
  const walk = (r) => {
    const q = F.at(r); if (q.cls === 'IFCMAPPEDITEM') { const m = F.at(q.a[0]); for (const i of list(F.at(m.a[1]).a[3])) walk(i); return; }
    if (q.cls === 'IFCTRIANGULATEDFACESET') { const P = [...F.at(q.a[0]).a[0].matchAll(/\(([^()]+)\)/g)].map((x) => nums(x[1])), T = [...q.a[3].matchAll(/\(([\d,]+)\)/g)].map((x) => x[1].split(',').map((v) => v - 1)); out.push({ pts: P.map(world), tris: T, closed: q.a[2] }); return; }
    const M = axis(q.a[1]), L = Number(q.a[3]), prof = F.at(q.a[0]); if (prof.cls !== 'IFCARBITRARYCLOSEDPROFILEDEF') { const a = prof.a.slice(3).map(Number); out.push({ volume: L * (prof.cls === 'IFCCIRCLEHOLLOWPROFILEDEF' ? Math.PI * (a[0] ** 2 - (a[0] - a[1]) ** 2) : a[0] * a[1] - (a[0] - 2 * a[2]) * (a[1] - 2 * a[2])), pts: [[0, 0, 0], [0, 0, L]].map((p) => world(to(M, p))) }); return; }
    const R = list(F.at(prof.a[2]).a[0]).map(pt).slice(0, -1); out.push({ volume: L * R.reduce((s, p, i) => { const n = R[(i + 1) % R.length]; return s + (p[0] * n[1] - n[0] * p[1]) / 2; }, 0), pts: [0, L].flatMap((z) => R.map(([x, y]) => world(to(M, [x, y, z])))) });
  };
  for (const r of list(F.at(list(F.at(e.a[6]).a[2])[0]).a[3])) walk(r); return out.map((b) => ({ ...b, volume: b.volume ?? Ci.volumeOf(b.pts.map((p) => p.map((v, i) => v - b.pts[0][i])), b.tris) }));
}
const range = (B, k) => { const v = B.flatMap((b) => b.pts.map((p) => p[k])); return [Math.min(...v), Math.max(...v)]; }, piecesIn = (F) => [...F.of('IFCCOVERING'), ...F.of('IFCPIPESEGMENT'), ...F.of('IFCPLATE').filter((e) => e.a[4] === "'STEEL DECK'")];
const propsOf = (F, e, set = 'DetailCraft') => Object.fromEntries(F.of('IFCRELDEFINESBYPROPERTIES').filter((r) => list(r.a[4]).includes('#' + e.id)).map((r) => F.at(r.a[5])).filter((p) => word(p.a[2]) === set).flatMap((p) => list(p.a[4]).map((x) => F.at(x))).map((p) => [word(p.a[0]), /\('/.test(p.a[2]) ? p.a[2].slice(p.a[2].indexOf("('") + 2, -2) : p.a[2].includes('(.') ? p.a[2].includes('.T.') : nums(p.a[2].slice(p.a[2].indexOf('(')))[0]]));
const runs = (b) => [...b.covers.values()].reduce((q, m) => { q.sheets += m.laid.pieces.length; q.trims += (m.trims || []).filter((x) => x.n).length; for (const g of m.gutters || []) { q.gutters += g.parts.length; for (const d of g.downs) if (d.pieces) q.legs += d.legs.length; } return q; }, { sheets: 0, trims: 0, gutters: 0, legs: 0 });

const H = hall(), B = look(H), T = ifcOf(H.state, B), F = read(T, 'hall'), N = runs(B);
await part('the rest of the file stays', () => {
  const bare = (() => { const { covers, ...s } = H.state; return ifcOf(s, build(s)); })(), body = (t) => t.slice(0, t.lastIndexOf('ENDSEC;')); ok(T.startsWith(body(bare)), 'all that was there before is there, to the byte, and the sheets come after it'); ok(!/IFCCOVERING|IFCPIPESEGMENT|IFCGROUP|DeckRibs/.test(bare), 'and without surfaces there is nothing new');
  eq(fileOf(H), T, 'twice the same'); const { covers, ...b } = B; eq(ifcOf(H.state, b), T, 'who does not say how the sheets lie gets the same file');
});
await part('what each is', () => {
  const by = (c, k) => F.of(c).filter((e) => e.a[8] === k).length, roofs = [...B.covers.values()].filter((m) => m.kind === 'roof').reduce((n, m) => n + m.laid.pieces.length, 0);
  eq([N.sheets, by('IFCCOVERING', '.ROOFING.') + by('IFCCOVERING', '.CLADDING.')], [138, 138], 'every sheet is one'); eq([by('IFCCOVERING', '.ROOFING.'), by('IFCCOVERING', '.MOLDING.'), by('IFCPIPESEGMENT', '.GUTTER.'), by('IFCPIPESEGMENT', '.RIGIDSEGMENT.')], [roofs, N.trims, N.gutters, N.legs], 'roof sheets, trims, gutters, downspouts'); ok(N.trims > 5 && N.gutters >= 2 && N.legs >= 4, 'there are some of each', N);
  eq(Ci.coverParts({ state: H.state, built: B }), piecesIn(F).length, 'and as many are told');
  const inGroup = F.of('IFCRELASSIGNSTOGROUP').flatMap((r) => list(r.a[4])), mine = new Set(piecesIn(F).map((e) => '#' + e.id)), inStorey = F.of('IFCRELCONTAINEDINSPATIALSTRUCTURE').flatMap((r) => list(r.a[4])).filter((x) => mine.has(x)); eq([inGroup.length, new Set(inGroup).size, inStorey.length, new Set(inStorey).size], Array(4).fill(mine.size), 'each in one group and in one storey'); eq(F.of('IFCGROUP').length, H.state.covers.length, 'a group for each surface');
  const marks = coverMarks(H.state, B).of, m = [...B.covers.values()][0], p = m.laid.pieces[0], e = F.of('IFCCOVERING').find((x) => word(x.a[7]) === pieceId(m, p)), P = propsOf(F, e); eq([word(e.a[0]), word(e.a[2])], [guidFor(guidSeed(H.state) + 'cover' + pieceId(m, p)), marks.get(pieceId(m, p))], 'its GlobalId and its mark');
  eq([P.Mark, P.Thickness, P.Shape, P.Phase], [marks.get(pieceId(m, p)), 0.5, m.shape.name, 1], 'what is said of it'); near(P.Length, p.order, 'its length'); near(P.Width, p.wide, 'its width'); near(P.Weight, p.order / 1000 * m.metre, 'its weight, as in the list', 1e-3); eq(propsOf(F, e, 'Pset_CoveringCommon'), { Reference: P.Mark, IsExternal: true }, 'the common set');
  const kg = piecesIn(F).reduce((s, x) => s + (propsOf(F, x).Weight || 0), 0), all = [...B.covers.values()].reduce((s, q) => s + q.weight + (q.trims || []).reduce((k, x) => k + (x.weight || 0), 0) + (q.gutters || []).reduce((k, g) => k + (g.weight || 0) + g.downs.reduce((i, d) => i + (d.weight || 0), 0), 0), 0); near(kg, all, 'all together they weigh what the lists say', 0.05);
});
await part('bodies', () => {
  let open = 0, flat = 0, mapped = 0, cut = 0; for (const e of piecesIn(F)) { const b = bodies(F, e); if (F.at(list(F.at(e.a[6]).a[2])[0]).a[2] === "'MappedRepresentation'") mapped++; else cut++; for (const q of b) { if (!(q.volume > 0)) flat++; if (q.tris && (q.closed !== '.T.' || !Ci.closed(q.tris))) open++; } }
  eq([open, flat], [0, 0], 'every body is closed and looks outwards'); ok(mapped > 100 && cut > 5 && F.of('IFCREPRESENTATIONMAP').length < 80, 'the plain ones are placed many times', [mapped, cut, F.of('IFCREPRESENTATIONMAP').length]);
  const m = [...B.covers.values()].find((q) => q.kind === 'wall' && q.laid.pieces.some((p) => p.site)), e = m && F.of('IFCCOVERING').filter((x) => word(x.a[7]).startsWith(m.id + '.') && x.a[8] === '.CLADDING.'), V = e.reduce((s, x) => s + bodies(F, x).reduce((k, b) => k + b.volume, 0), 0);
  const by = foldsOf(m.shape, 0, m.shape.cover).reduce((s, [a, b, c, d]) => s + Math.hypot(c - a, d - b), 0) / m.shape.cover; near(V / m.laid.area.covered / (0.5 * by), 1, 'a gable wall, cut along its top: area by thickness, by what the ribs add', 0.03);
});
await part('where the trims stand', async () => {   // against the 3D view, whose sheets lie 5 mm farther out
  const { trimBody } = await load('cover/trim-body.js'), worst = new Map(); let under = 0;
  for (const m of B.covers.values()) for (const q of (m.trims || []).filter((x) => x.n)) {
    const e = F.of('IFCCOVERING').find((x) => word(x.a[7]) === m.id + '.' + q.key), at = (pts, w) => { const v = pts.map((p) => p.reduce((s, c, i) => s + (c - q.a[i]) * w[i], 0)); return [Math.min(...v), Math.max(...v)]; }, d2 = q.mate ? B.covers.get(q.mate.id)?.shape?.depth ?? null : null, seen = trimBody(q, m.shape?.depth || 0, d2).faces.flat(), file = bodies(F, e).flatMap((b) => b.pts);
    if (q.seat === 'under') under++; for (const [k, w] of [['out', q.out], ['up', q.normal]]) { const [a, b] = [at(seen, w), at(file, w)], off = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); worst.set(q.edge + ' ' + k, Math.max(worst.get(q.edge + ' ' + k) || 0, off)); }
  }
  ok(under > 0, 'there is one under the sheets', under); eq([...worst].filter(([, v]) => v > 9), [], 'each where it is drawn');
});
await part('an opening, a shape by legs, and no thickness', () => {
  const m = new Md.Model({ ...Md.emptyState('Flat'), uid: 'fedcba9876543210' }); m.change('a', (tx) => { const shape = tx.addCoverShape({ name: 'Folded', source: 'A paper', use: ['roof'], form: 'free', lapped: 1, legs: [[40, 0], [30, 90], [60, 0], [30, -90], [170, 0], [30, 90], [60, 0], [30, -90], [170, 0], [30, 90], [60, 0], [30, -90], [40, 0]] }); tx.addCover({ kind: 'roof', plane: { o: [0, 0, 3000], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [3300, 0], [3300, 4000], [1500, 5200], [0, 4000]], shape, open: [{ kind: 'hole', u: 700, s: 1000, w: 900, h: 800 }] }); });
  const b = look(m), f = read(ifcOf(m.state, b), 'flat'), c = [...b.covers.values()][0]; ok(c.laid.pieces.length > 2, 'there are sheets', c.problems); let V = 0; for (const e of f.of('IFCCOVERING')) for (const q of bodies(f, e)) { ok(q.volume > 0 && (!q.tris || q.closed === '.T.'), 'closed: ' + word(e.a[7]), [q.volume, q.closed]); V += q.volume; eq(propsOf(f, e).Thickness, undefined, 'no thickness is said'); }
  const k = foldsOf(c.shape, 0, c.shape.cover), by = k.reduce((s, [a, h, d, i]) => s + Math.hypot(d - a, i - h), 0) / c.shape.cover; near(V / ((3300 * 4000 + 3300 * 1200 / 2 - 900 * 800) * 0.5 * by), 1, 'the hole is out of them: area by 0.5', 0.03);
  for (const e of f.of('IFCCOVERING')) for (const q of bodies(f, e)) ok(!q.tris || q.tris.every((t) => { const mid = [0, 1].map((i) => t.reduce((s, v) => s + q.pts[v][i], 0) / 3); return !(mid[0] > 705 && mid[0] < 1595 && mid[1] > 1005 && mid[1] < 1795); }), 'nothing over the hole');
  const back = Ci.chains([[0, 0, 100, 0], [100, 0, 40, 0], [40, 0, 40, 20]]); eq(back.length, 2, 'a fold that lies on the one before begins a body of its own'); ok(Ci.ribbons([[0, 0, 100, 0], [100, 0, 100, 2], [100, 2, 60, 2]], 3).length === 3, 'bends too tight for the thickness: each leg by itself');
});
await part('deck', () => {
  const m = deck(), t = fileOf(m), f = read(t, 'deck'), D = f.of('IFCPLATE').filter((e) => e.a[4] === "'STEEL DECK'"), all = D.map((e) => bodies(f, e)); eq([D.length, D.every((e) => e.a[8] === '.SHEET.'), f.of('IFCCOVERING').length], [10, true, 0], 'ten sheets');
  near(all.flat().reduce((s, b) => s + b.volume, 0) / 1e9, 1254.57 * 0.749 * 9144 * 10 / 1e9, 'steel of ten sheets, m3', 0.0009); const z = range(all.flat(), 2); near(z[0], 3834.9, 'they lie on the beams'); near(z[1], 3834.9 + 76.2 + 0.749, 'and end at the top of their ribs');
  eq(propsOf(f, D[0], 'Pset_PlateCommon'), { Reference: word(D[0].a[2]) }, 'nothing is said of what it bears'); const slab = f.of('IFCSLAB')[0], P = propsOf(f, slab); ok(/solid/.test(P.DeckRibs || ''), 'the slab says it is drawn solid', P.DeckRibs); eq(Ci.coverNotes({ state: m.state, built: look(m) }), ['deck-solid'], 'and so does the program');
  const plain = fileOf(deck({}, null)); ok(!/DeckRibs/.test(plain), 'a slab without deck says nothing'); eq(Ci.coverNotes({ state: deck({}, null).state, built: {} }), [], 'nor does the program');
  const def = JSON.parse(propsOf(f, f.of('IFCGROUP')[0]).Definition.replace(/''/g, "'")); eq([def.on, def.slab], ['slab', word(slab.a[0])], 'the deck knows its slab');
  const turned = read(fileOf(deck({ rot: 30, outline: [[-4572, -4572], [4572, -2572], [4572, 4572], [-4572, 4572]] }, { deck: { dir: 20 } })), 'turned deck'); for (const e of piecesIn(turned)) for (const q of bodies(turned, e)) ok(q.volume > 0 && (!q.tris || q.closed === '.T.'), 'closed: ' + word(e.a[7]));
});
await part('GlobalIds, phases and parts of the job', () => {
  const ids = (t) => new Map(piecesIn(read(t, 'again')).map((e) => [word(e.a[7]), word(e.a[0])])), was = ids(T), m = hall(), first = m.state.covers[0].id; m.change('more', (tx) => { tx.addCover({ kind: 'roof', plane: { o: [50000, 0, 3000], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [3000, 0], [3000, 4000], [0, 4000]], shape: 'R101', t: 0.5 }); tx.editCover(first, { phase: 2 }); });
  const now = ids(fileOf(m)); ok([...was].every(([k, g]) => now.get(k) === g) && now.size > was.size, 'another surface and a phase change none');
  const b = look(m), k = markParts(b), w = { state: m.state, built: b, marks: k, pieces: [], homes: { of: new Map() }, schedule: null, rcb: null, index: { pieces: [], levelAt: () => '' } }, P = scopeOf(w, { k: 'phase', n: 2 }), some = ids(ifcOf(P.state, P.built, P.marks)); ok(some.size > 10 && some.size < was.size && [...some].every(([q, g]) => q.startsWith(first + '.') && was.get(q) === g), 'only what is asked for, with the same ids', some.size);
  const L = scopeOf(w, { k: 'level', name: m.state.levels[0].name }); eq([Ci.coverNotes(L, L.scope), Ci.coverParts(L)], [['level-covers'], 0], 'by level they stay out, and that is said');
});
await part('feet and inches', async () => { const { useUnits, dimStyle } = await load('dim-style.js'); useUnits('ftin'); eq([dimStyle().units, fileOf(H) === T], ['ftin', true], 'the file is the same'); useUnits('mm'); });
await part('storeys', () => { const m = hall(); m.change('l', (tx) => tx.setLevels([{ name: 'G', z: 0 }, { name: 'Eave', z: 4000 }])); const f = read(fileOf(m), 'two levels'), at = new Map(f.of('IFCRELCONTAINEDINSPATIALSTRUCTURE').flatMap((r) => list(r.a[4]).map((x) => [x, r.a[5]]))), z = new Map(f.of('IFCBUILDINGSTOREY').map((s) => ['#' + s.id, Number(s.a[9])])); let bad = 0; const seen = new Set(); for (const e of piecesIn(f)) { const s = z.get(at.get('#' + e.id)), low = range(bodies(f, e), 2)[0]; seen.add(s); if (s === 4000 ? low < 3800 : low > 4200) bad++; } eq([bad, seen.size], [0, 2], 'each is in the storey where it begins, and stands at its own height'); });
await part('as IFC 4.3', async () => { const X = await load('ifc/export-schema.js'), r = await X.exportInSchema(fileOf(deck()), 'IFC4X3_ADD2'), q = await X.exportInSchema(T, 'IFC4X3_ADD2'); eq([r.refused, q.refused, r.errors, q.errors], [false, false, 0, 0], 'it is not refused', [...r.problems, ...q.problems].slice(0, 2)); });
await part('what the other exports say', async () => {
  const { hasSolid } = await load('export-ui.js'), { steelUsd } = await load('usd-detailcraft.js'), m = new Md.Model(Md.emptyState('Only')); m.change('a', (tx) => tx.addCover({ kind: 'roof', plane: { o: [0, 0, 3000], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [3000, 0], [3000, 4000], [0, 4000]], shape: 'R101', t: 0.5 }));
  const b = look(m); eq([hasSolid({ built: b, model: m, rcb: null }), hasSolid({ built: look(new Md.Model(Md.emptyState('None'))), model: { state: Md.emptyState('None') }, rcb: null })], [true, false], 'a job of sheets alone can be exported'); ok(piecesIn(read(ifcOf(m.state, b), 'alone')).length > 2, 'and there they are');
  const k = markParts(B); eq([steelUsd(B, k).report.notes.includes('sheets'), steelUsd(build(H.state), k).report.notes.includes('sheets')], [true, false], 'USD says that they are not in it, when there are some');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
