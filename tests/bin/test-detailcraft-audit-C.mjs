#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit-C.mjs — lists, exports and checks: the cut length of a rolled part, holes in every kind of section, the clash check on thin
 * webs, ladders, a tube lying on its side in an IFC file, long framing cut lists, foundation and joint checks, hook height. DOM-free, invented models.
 *   node bin/test-detailcraft-audit-C.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Pr = await load('profiles.js'), Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Rb = await load('rebar.js');
const Ki = await load('kiss.js'), Rp = await load('report.js'), Ifc = await load('ifc.js'), Cl = await load('clash.js'), Ns = await load('nest.js'), Dw = await load('drawings.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);

const make = (fn) => {
  const m = new Md.Model(Md.emptyState('Test')); m.change('x', fn);
  const b = build(m.state), marks = Object.assign(Mk.markParts(b), { footingMark: Mk.markFootings(m.state.footings) });
  return { s: m.state, b, marks, sch: Rb.bendingSchedule(m.state.footings) };
};
const beam = (tx, o = {}) => tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', position: 'middle', start: [0, 0, 3000], end: [6000, 0, 3000], ...o });
const kiss = (q) => Ki.kissFile(q.s, q.b, q.marks).lines;
const report = (q) => Rp.phaseReport(q.s, q.b, q.marks, q.sch);
const ifc = (q) => Ifc.writeIfc(q.s, q.b, q.marks, q.sch, { now: new Date('2026-01-01') });

// a rolled part is listed, cut and spliced by its length along the curve
{
  const q = make((tx) => { const id = beam(tx, { curve: { rise: 1500, axis: 'strong' } }); tx.addHole(id, { face: 'web', x: 5000, y: 0, d: 22 }); });
  const dev = q.b.parts[0].curve.dev;
  near(dev, 6954.7, 0.1, 'the developed length');
  ok(kiss(q).some((l) => l.startsWith('D,') && l.includes(',' + dev.toFixed(2) + ',')), 'KISS: the developed length', kiss(q));
  near(report(q).phases[0].rows[0].length, dev, 1e-9, 'weight report: the developed length');
  const { zones, length } = Ns.piecesFromMarks(q.marks, q.b)[0];
  const at = (await load('curve.js')).arcBetween(q.b.parts[0].curve, 0, 5000);
  near(zones.at(-1)[1], length, 1e-9, 'splices may stand up to the end of the piece as cut');
  near(zones[0][1], at - 11 - 150, 0.2, 'and stay off the hole where it is on the piece as cut');
  const s = make((tx) => beam(tx));
  near(report(s).phases[0].rows[0].length, 6000, 1e-9, 'a straight part is as it was');
}

// a hole goes through the steel of its face, whatever the section
{
  const cases = [['L4x4x3/8', 'web', 1], ['L4x4x3/8', 'bottom', 1], ['HSS6.625x0.280', 'web', 2], ['HSS6.625x0.280', 'top', 1], ['C10x15.3', 'web', 1], ['C10x15.3', 'top', 1], ['HSS6x4x1/4', 'web', 2], ['W12x26', 'web', 1], ['W12x26', 'bottom', 1], ['PL10x200', 'plate', 1]];
  for (const [name, face, walls] of cases) {
    const q = make((tx) => { const id = beam(tx, { profile: name }); tx.addHole(id, { face, x: 500, y: name[0] === 'W' && face !== 'web' ? 40 : 0, d: 22 }); });   // a flange's hole beside the web
    const part = q.b.parts[0], p = part.profile, sp = Pr.holeSpot(p, part.holes[0]), wall = p.t ?? (face === 'web' ? p.tw : p.tf), tag = name + ' ' + face;
    near(sp.steel, walls * wall, 1e-9, tag + ': the steel');
    // the middle of the steel, and the first and the last of it, are on the section
    const inn = (k) => { const w = [sp.u, sp.v]; w[sp.axis === 'u' ? 0 : 1] += k; return Cl.depthIn({ frame: { o: [0, 0, 0], x: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }, L: 100, loops: p.loops, cuts: [], voff: 0 }, [w[0], w[1], 50]) > 0; };
    ok(inn(sp.t / 2 - 1) && inn(1 - sp.t / 2) && !inn(sp.t / 2 + 0.5) && !inn(-sp.t / 2 - 0.5), tag + ': runs from face to face', sp);
    const hole = kiss(q).find((l) => l.startsWith('L,Holes'));
    ok(hole.includes(',' + (walls * wall).toFixed(2) + ','), tag + ': KISS thickness', hole);
    const text = ifc(q), op = text.split('\n').findIndex((l) => l.includes('IFCOPENINGELEMENT')), solid = text.split('\n').slice(0, op).filter((l) => l.includes('IFCEXTRUDEDAREASOLID')).pop();
    near(Number(solid.match(/,([^,]*)\);$/)[1]), sp.t + 2, 1e-5, tag + ': IFC opening depth');
    if (p.kind !== 'CHS') { const g = Dw.holeGeom(part, part.holes[0]); near(g.t, sp.t, 1e-9, tag + ': as on the drawings'); near(g.c[2], 3000 + sp.v, 1e-9, tag + ': at the drawings\' height'); near(g.c[1], part.frame.u[1] * sp.u, 1e-9, tag + ': at the drawings\' side'); }
  }
  const one = Pr.holeSpot(Pr.getProfile('HSS6x4x1/4'), { face: 'web', x: 0, y: 0, d: 22, wall: -1 }), box = Pr.getProfile('HSS6x4x1/4');
  near(one.steel, box.t, 1e-9, 'a hole in one wall of a tube: that wall'); near(one.u, -(box.b - box.t) / 2, 1e-9, 'where that wall is');
  const src = fs.readFileSync(path.join(APP, 'view3d.js'), 'utf8');
  ok((src.match(/holeSpot\(p.profile, h\)|holeSpot\(pr, h\)/g) || []).length === 1 && (src.match(/of holePlugs\(p, h\)/g) || []).length === 2, 'the 3D view takes it from the same place, on a rebuild and on an edit');
}

// stairs and ladders by name
{
  const q = make((tx) => tx.addStair({ x: 0, y: 0, z: 0, rise: 3000 }));
  ok(!kiss(q).some((l) => /undefined|NaN/.test(l)), 'KISS: a stair has a name', kiss(q).slice(0, 6));
  const rows = Rp.reportTables(report(q)).phases[0].parts;
  ok(rows.every((r) => !String(r[1]).startsWith('rep.')), 'report: a stringer has a name', rows.map((r) => r[1]));
  const PS = await load('plantsteel/plantsteel.js'), l = make((tx) => tx.addPlant({ rec: PS.defaults('ladder', { code: 'AISC' }) }));
  ok(l.b.parts.length > 5 && Cl.clashCheck(l.s, l.b).clashes.length === 0, 'a ladder does not clash with itself');
  ok(!kiss(l).some((x) => /undefined|NaN/.test(x)), 'KISS: a ladder has a name');
  const p0 = l.b.parts[0], mid = p0.start.map((v, i) => (v + p0.end[i]) / 2);
  const both = make((tx) => { tx.addPlant({ rec: PS.defaults('ladder', { code: 'AISC' }) }); beam(tx, { start: [mid[0] - 1000, mid[1], mid[2]], end: [mid[0] + 1000, mid[1], mid[2]] }); });
  ok(Cl.clashCheck(both.s, both.b).clashes.length > 0, 'a beam through the ladder still does');
}

// a bar through a thin web is found wherever it crosses; one that only touches is not
{
  const cross = (bp, bar, a, b, extra = {}) => { const q = make((tx) => { beam(tx, { profile: bp }); tx.addMember({ type: 'brace', profile: bar, position: 'middle', start: a, end: b, ...extra }); }); return Cl.clashCheck(q.s, q.b).clashes; };
  let missed = [], n = 0;
  for (const bp of ['W12x26', 'W8x31', 'IPE300']) for (const bar of ['HSS4x4x1/4', 'Pipe4STD', 'PL8x60', 'L3x3x1/4']) for (let i = 0; i < 8; i++) {
    const x = 2000 + i * 37.3, z = 2980 + i * 5.1;
    for (const [a, b, rotation] of [[[x, -1000 - i * 1.3, z], [x, 1000, z], 0], [[x, -1000 - i * 1.3, z], [x, 1000, z], 25], [[x - 600, -1000, z], [x + 500 + i * 31, 1000, z], 0], [[x, -900, z - 500], [x, 900, z + 500 + i * 20], 0]]) { n++; if (!cross(bp, bar, a, b, { rotation }).length) missed.push([bp, bar, i].join(' ')); }
  }
  ok(!missed.length, 'through the web, square, turned, skewed and sloped: ' + n + ' places', missed.slice(0, 5));
  const W = Pr.getProfile('W12x26'), top = 3000 + W.d / 2, touch = [];
  for (const bar of ['HSS4x4x1/4', 'Pipe4STD', 'PL8x60', 'L3x3x1/4']) for (let i = 0; i < 8; i++) {
    const z = top + Pr.getProfile(bar).depth / 2, x = 2000 + i * 37.3;
    touch.push(...cross('W12x26', bar, [x, -500 - i, z], [x + i * 40, 700, z]), ...cross('W12x26', bar, [x, W.tw / 2, 3000], [x, 900, 3000]));
  }
  ok(!touch.length, 'lying on the flange or butted to the web: no clash', touch.slice(0, 3));
  const plate = (len) => make((tx) => { const a = beam(tx, { position: 'top' }); tx.addCut(a, { kind: 'cope', end: 'start', side: 'top', length: len, depth: 60 }); tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', start: [60, -200, 2960], end: [60, 200, 2960] }); });
  const free = plate(150), hit = plate(60);
  ok(!Cl.clashCheck(free.s, free.b).clashes.length && Cl.clashCheck(hit.s, hit.b).clashes.length === 1, 'a plate in a cope is clear of the steel; in a cope too short for it, it is not');
}

// IFC: a rectangular tube lying on its side comes in on its side; standing and square ones as they were
{
  const { importIfc } = await load('ifc-import.js'), W = await load('ifc/api.js'), api = new W.IfcAPI();
  await api.Init();
  const size = (b) => { const p = b.parts[0], up = Math.abs(p.frame.v[2]) > 0.9; return [up ? p.profile.width : p.profile.depth, up ? p.profile.depth : p.profile.width].map((v) => Math.round(v * 10) / 10); };
  const middle = (b) => { const p = b.parts[0], v = p.voff; return p.frame.o.map((o, i) => Math.round((o + p.frame.v[i] * v) * 10) / 10 + 0); };
  const back = async (text) => { const r = await importIfc(W, api, new TextEncoder().encode(text)); return build(r.state); };
  for (const position of ['middle', 'top']) {
    const text = ifc(make((tx) => { const id = beam(tx, { profile: 'HSS6x4x1/4', position }); tx.addHole(id, { face: 'web', x: 700, y: 20, d: 22 }); }));
    const sect = text.match(/IFCRECTANGLEHOLLOWPROFILEDEF\([^;]*;/)[0], flat = text.replace(sect, sect.replace(/(#\d+),([\d.]+),([\d.]+),/, '$1,$3,$2,'));
    const up = await back(text), lying = await back(flat);
    ok(up.parts[0].rotation === 0 && size(up).join() === '101.6,152.4', 'standing: as it was', size(up));
    ok(lying.parts[0].profileName === 'HSS6x4x1/4' && size(lying).join() === '152.4,101.6', 'lying: 152 wide and 102 high', size(lying));
    ok(middle(up).join() === middle(lying).join(), 'on the same middle line (' + position + ')', [middle(up), middle(lying)]);
    ok(lying.parts[0].holes.length === 1 && lying.parts[0].holes[0].face !== up.parts[0].holes[0].face, 'its hole is on the side it was on', lying.parts[0].holes);
  }
  const sq = await back(ifc(make((tx) => beam(tx, { profile: 'HSS4x4x1/4' }))));
  ok(sq.parts[0].rotation === 0 && size(sq).join() === '101.6,101.6', 'a square one is not turned');
}

// framing: every row of the cut list is on a sheet; the opening is drawn where it is cut
{
  const F = await load('framing.js');
  const wall = (n) => F.wallPanel({ length: 900 + n * 1800, openings: Array.from({ length: n }, (_, i) => ({ x: 600 + i * 1800, width: 700 + i * 20, height: 1100 - i * 25, sill: 700 + i * 13 })) });
  for (const n of [1, 5, 15]) {
    const p = wall(n), rows = F.cutList(p), pages = F.panelPages(p, { title: 'Wall' }), T = pages.flatMap((g) => g.items).filter((i) => i.k === 'text' && i.h === 3.2 && i.align === 'left');
    const lost = rows.filter((r) => !T.some((a) => a.s === r.mark && T.some((b) => b.y === a.y && b.x > a.x && b.x < a.x + 125 && b.s === String(Math.round(r.length * 10) / 10))));
    ok(!lost.length, n + ' openings, ' + rows.length + ' rows, ' + pages.length + ' sheets: none is lost', lost.map((r) => r.mark));
    ok(T.every((i) => i.x < 408 && i.y > 24), 'all inside the frame');
    ok(pages.length > 1 === rows.length > 24, 'more sheets only for a long list');
  }
  const p = wall(1), o = p.spec.openings[0], sill = p.pieces.find((q) => q.kind === 'sill'), page = F.panelPages(p)[0].items;
  const dash = page.find((i) => i.dash), k = (dash.pts[1][0] - dash.pts[0][0]) / o.width, foot = Math.min(...page.filter((i) => i.k === 'path' && i.closed && i.pts[0][0] > 12.5).map((i) => i.pts[0][1]), dash.pts[0][1]);
  near((dash.pts[0][1] - foot) / k, sill.y + sill.h, 0.5, 'sheet: the dashed opening stands on its sill');
  const svg = F.panelSvg(p), box = svg.match(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)" fill="none"/).slice(1).map(Number), M = Math.max(p.width, p.height) * 0.12;
  near(M + p.height - box[0] - box[1], o.sill, 0.2, 'picture: the same');
}

// foundation: one shear strength for the mat and the rigid footing; Mx loads the same side of a footing and of a pile group
{
  const N = await load('foundation.js');
  const f = { L: 6000, B: 6000, H: 600, concrete: 'C28/35', mat: { barX: '#6', barY: '#5', sX: 200, sY: 200, cover: 75, hooks: false } }, load1 = [{ x: 0, y: 0, cx: 400, cy: 400, service: { P: 1500 }, strength: { P: 2100 } }];
  const rigid = N.checkFooting(f, load1, { ks: 30000 }).checks.filter((c) => c.id.startsWith('shear-')).map((c) => c.capacity / 6), mat = N.flexibleMat(f, load1, { ks: 30000 }).checks.find((c) => c.id === 'mat-shear');
  near(mat.capacity, Math.min(...rigid), 1e-6, 'the mat\'s shear strength per meter is the footing\'s, in its weaker direction');
  const g = N.pileGroup([{ x: 0, y: -1000 }, { x: 0, y: 1000 }], { P: 200, Mx: 100, My: 0 }), foot = N.checkFooting(f, [{ x: 0, y: 0, service: { P: 900, Mx: 300 } }], {});
  ok(foot.info.ey < 0 && g.reactions[0] === 150 && g.reactions[1] === 50, 'a positive Mx loads the -y side of both', [foot.info.ey, g.reactions]);
}

// a gusset's bearing check uses the nearer edge of the brace's leg
{
  const J = await load('joint-check.js');
  const e2 = (profile, braceGauge) => {
    const q = make((tx) => {
      const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000], material: 'S355' }), b = tx.addMember({ type: 'brace', profile, start: [0, 0, 2000], end: [3000, 0, 4500], material: 'S355', rotation: profile.startsWith('PL') ? 90 : 0 });
      tx.addConnection({ type: 'gusset', brace: b, end: 'start', support: c, params: { boltClass: '8.8', plateGrade: 'S355', boltD: 20, hole: 22, bracePitch: 80, braceEdge: 70, braceGauge } });
    });
    return J.jointDesc(q.s, q.s.connections[0], q.b).desc?.e2;
  };
  near(e2('L100x100x10', 70), 30, 1e-6, 'gauge 70 on a 100 mm leg: 30 to the toe'); near(e2('L100x100x10', 45), 45, 1e-6, 'gauge 45: 45 to the heel'); near(e2('L100x100x10', 0), 50, 1e-6, 'in the middle: 50');
  near(e2('PL10x120', 20), 40, 1e-6, 'a flat bar\'s gauge is from its middle');
}

// the hook clears the top of the steel, wherever the member's line is on it
{
  const E = await load('erection.js');
  const need = (position, rotation = 0) => { const q = make((tx) => beam(tx, { position, rotation })); return E.plan(q.s, q.b, q.marks, { cranes: [{ id: 'c1', at: [0, -5000], chart: [{ radius: 30, kg: 9000 }] }], headroom: 1000, clearance: 500 }).picks[0].hookNeed; };
  const W = Pr.getProfile('W12x26');
  near(need('top'), 4500, 1e-6, 'top of steel on the line'); near(need('middle'), 4500 + W.d / 2, 1e-6, 'the middle on the line'); near(need('bottom'), 4500 + W.d, 1e-6, 'the bottom on the line'); near(need('middle', 90), 4500 + W.bf / 2, 1e-6, 'on its side');
}

// DXF: the continuous line type has its two numbers (no dashes, no length)
{
  const D = await load('dwgout.js'), sheet = { w: 420, h: 297, items: [{ k: 'path', pts: [[10, 10], [100, 10]], w: 0.25 }] };
  const out = D.sheetDxf(sheet), text = typeof out === 'string' ? out : out.text ?? new TextDecoder().decode(out.bytes ?? out);
  const L = text.split(/\r?\n/).map((s) => s.trim()), i = L.indexOf('CONTINUOUS'), pairs = L.slice(i + 1, i + 11);
  ok(pairs[6 - 0] === '73' && pairs[7] === '0' && pairs[8] === '40', 'codes 73 and 40 after the alignment', pairs);
}

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
