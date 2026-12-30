/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-level.mjs — level walls and rectangular slabs, and everything that is made of them, for the "nothing old changes" part of test-detailcraft-rc-shape.mjs: a sloped top and a slab by points
 * must leave each of these exactly as it was. Invented examples only.
 *
 *   levelModels(L)        → [[name, Model]]                 L: the app's modules (LEVEL_MODULES) in one object, each under its own name
 *   levelOutputs(L, m)    → [[what, value | text]]          every output of one model, in millimetres and kilograms as they come, not rounded
 *   levelText(v, round)   → text of a value                 round: decimals kept; null: every digit
 */
export const LEVEL_MODULES = Object.freeze({
  Md: 'model.js', Rd: 'rc-detail.js', El: 'rc/elements.js', Cv: 'concrete-volume.js', Rp: 'rc-plan.js', Ifc: 'ifc.js', Mk: 'marks.js', Rb: 'rebar.js', B: 'build.js', D: 'drawings.js', Sh: 'rc/sheets.js', P: 'paper.js', Pdf: 'pdf.js',
  Cm: 'clash-mesh.js', Ws: 'winsel.js', Sn: 'snaps.js', Pl: 'rc-place.js', Cl: 'clipboard.js', Sr: 'show-refs.js', If: 'interfaces-detailcraft.js', Bl: 'bar-list-rec.js', Bs: 'bar-sent.js', B2: 'bars2.js',
});

const WALL = (more = {}) => ({ kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, ...more }), SLAB = (more = {}) => ({ kind: 'slab', x: 3000, y: 2000, L: 6000, B: 4000, z: 3200, t: 200, ...more });
const TYPE = { name: 'A8', dL: 8, dC: 8, pL: 200, pC: 200, length: 4800, width: 2400 }, MESH = (more = {}) => ({ type: TYPE, lapSide: 250, lapEnd: 250, ...more });
const DOOR = { at: 1000, sill: 0, w: 900, h: 2100 }, WINDOW = { at: 3000, sill: 900, w: 1200, h: 1200 };

const WALLS = [
  WALL({ name: 'plain' }), WALL({ a: [6000, 5000], b: [0, 5000], t: 200, open: [DOOR, WINDOW] }), WALL({ a: [0, 9000], b: [3000.123, 13000.456], z0: -250.5, z1: 2999.7, open: [DOOR, { ...WINDOW, w: 1100 }] }),
  WALL({ a: [10000, 0], b: [16000, 0], faces: 1, cover: 40, open: [{ at: 2000, sill: 1000, w: 600, h: 600 }], ends: { on: false } }), WALL({ a: [10000, 3000], b: [16000, 3000], top: 'splice' }), WALL({ a: [10000, 6000], b: [10000, 10000], top: 'splice', faces: 1, lap: 700, ends: { on: true, bar: '#5' } }),
  WALL({ a: [10000, 12000], b: [16000, 12000], u: { bar: '#4', s: 250, rule: { k: 'fixed', n: 9 } }, v: { bar: '#6', s: 200, rule: { k: 'nAt', n: 20 } } }), WALL({ a: [10000, 14000], b: [16000, 14000], u: { bar: 'H12', s: 200, rule: { k: 'clear', g: 150 } }, v: { bar: 'H16', s: 250 }, trim: { bar: 'H20' }, ends: { on: true, bar: 'H10' } }),
  WALL({ a: [10000, 16000], b: [10300, 16000], z1: 300, t: 100 }),
];
const TALL = [
  WALL({ z1: 14000 }), WALL({ a: [0, 3000], b: [30000, 3000], z1: 26000, lapPlan: { mode: 'stagger' } }), WALL({ a: [0, 6000], b: [30000, 6000], z1: 14500, top: 'splice', lapPlan: { mode: 'at', at: [6000, 12000, 20000], free: [{ from: 5000, to: 7000 }], draw: 'ticks' } }),
  WALL({ a: [0, 9000], b: [25000, 9000], z1: 13000, faces: 1, lapPlan: { mode: 'equal', draw: 'mark' }, open: [{ at: 8000, sill: 0, w: 3000, h: 4000 }, { at: 16000, sill: 9000, w: 2000, h: 2000 }] }),
];
const SLABS = [
  SLAB(), SLAB({ x: 12000, rot: 30, edges: { on: true, bar: '#4', s: 250 }, open: [{ x: 0, y: 0, w: 1000, h: 800 }, { x: -2000.5, y: 1000.25, w: 600, h: 500 }] }), SLAB({ x: 3000, y: 10000, top: { on: false }, cover: { bot: 40, top: 25 } }),
  SLAB({ x: 20000, y: 10000, L: 28000, B: 14000, t: 300, lapPlan: { mode: 'stagger' }, open: [{ x: 5000, y: 2000, w: 2500, h: 2500 }] }), SLAB({ x: 3000, y: 20000, bot: { u: { bar: '#5', s: 200, rule: { k: 'fixed', n: 15 } }, v: { bar: '#4', s: 200, rule: { k: 'clear', g: 120 } } }, trim: { bar: '#6' }, open: [{ x: 1000, y: 0, w: 900, h: 900 }] }),
  SLAB({ x: 3000, y: 30000, rot: -90, L: 13000.4, B: 300, t: 80 }),
];
const MESHED = [
  WALL({ z1: 4000, mesh: { near: MESH(), far: MESH({ startCorner: 1, stagger: true }) }, open: [WINDOW] }), WALL({ a: [0, 4000], b: [9000, 4000], z1: 4000, mesh: { near: MESH({ removed: [1], moved: { 2: [50, 0] } }) } }),
  SLAB({ x: 5000, y: 10000, L: 10000, B: 6000, mesh: { bottom: MESH({ shift: [100, 50] }) }, open: [{ x: 1000, y: 500, w: 1000, h: 1000 }] }), SLAB({ x: 5000, y: 20000, L: 10000, B: 6000, mesh: { bottom: MESH(), top: MESH({ startCorner: 2 }) } }),
];
// a frame: beams that end on walls, lie on them, pass a door, and have a slab over them or not
const COL = (x, y) => ({ kind: 'column', x, y, z0: 0, z1: 4000, w: 400, d: 400 }), BEAM = (a, b, more = {}) => ({ kind: 'beam', a: [...a, 4000], b: [...b, 4000], w: 300, h: 600, ...more });
const FRAME = [
  WALL({ a: [0, 0], b: [0, 6000], z1: 3400 }), WALL({ a: [6000, 0], b: [6000, 6000], z1: 4000, open: [{ at: 2500, sill: 0, w: 1000, h: 3300 }] }), BEAM([0, 1500], [6000, 1500]), BEAM([0, 3000], [6000, 3000]), BEAM([0, 0], [0, 6000]), COL(12000, 0), COL(12000, 6000), BEAM([12000, 0], [12000, 6000]),
  BEAM([6000, 5000], [12000, 5000]), SLAB({ x: 3000, y: 3000, L: 6000, B: 6000, z: 4000, t: 150, open: [{ x: 0, y: 1500, w: 800, h: 800 }] }), SLAB({ x: 14000, y: 3000, L: 3000, B: 6000, z: 4000, t: 150, phase: 2 }),
];

export function levelModels(L) {
  const make = (name, els, settings = null, more = null) => {
    const m = new L.Md.Model({ ...L.Md.emptyState(name), uid: '0123456789abcdef' });
    m.change('levels', (tx) => { tx.setLevels([{ name: 'Ground', z: 0 }, { name: 'First', z: 3200 }, { name: 'Roof', z: 4000 }]); if (settings) tx.setRcSettings(settings); });
    m.change('made', (tx) => { for (const e of els) tx.addRc(e); more?.(tx, m); });
    return [name, m];
  };
  const EC2 = { code: 'ec2', fc: 30, fy: 500, stock: 12000 }, plans = (tx) => tx.setSheetSetup({ planConcrete: true }), hand = (tx, m) => {
    const [w, q] = m.state.rc?.elements || tx._s.rc.elements;
    tx.addPlaced({ bar: '#5', shape: 'S', dims: { A: 2000 }, frame: { o: [2000, 0, 1000], x: [1, 0, 0], y: [0, 1, 0] }, host: w.id }); tx.addPlaced({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [500, 5000, 300], x: [0, 0, 1], y: [1, 0, 0] }, host: q.id, set: { path: [[500, 5000, 300], [5500, 5000, 300]], rule: { kind: 'fixed', n: 9 } } });
  };
  const out = [
    make('walls', WALLS), make('walls ec2', WALLS, EC2), make('tall walls', TALL), make('tall walls ec2', TALL, { ...EC2, stock: 6000 }), make('slabs', SLABS), make('slabs ec2', SLABS, EC2), make('mesh', MESHED), make('mesh ec2', MESHED, EC2),
    make('plans', [...WALLS, ...SLABS.slice(0, 2)], null, plans), make('frame', FRAME, null, plans), make('special frame', FRAME, { frame: 'special', fit: 'x', fitGap: 5, sheet: 3 }, plans), make('bars by hand', WALLS.slice(0, 3), null, hand),
  ];
  // bars already sent, and changed since
  const [, sent] = make('sent', [...WALLS.slice(0, 2), SLABS[1]], null, (tx) => tx.setSheetSetup({ sheetGen: 3 }));
  sent.change('sent', (tx) => { L.Bl.addBarList(tx, { at: '2026-01-02', rows: L.Bs.listRows(L.Rd.rcBuild(sent.state).schedule.rows) }); }); sent.change('taller', (tx) => tx.updateRc(sent.state.rc.elements[0].id, { z1: 3300 }));
  return [...out, ['sent', sent]];
}

const said = (fn) => { try { return fn(); } catch (e) { return 'error: ' + e.message; } };

export function levelOutputs(L, m) {
  const s = m.state, els = s.rc.elements, b = L.B.build(s), rb = L.Rd.rcBuild(s); b.rc = rb;
  const k = L.Mk.markParts(b, {}); k.footingMark = L.Mk.markFootings(s.footings, {});
  const schedule = L.Rd.mergeSchedule(L.Rb.bendingSchedule(s.footings), rb), vol = L.Cv.concreteVolumes(s, b, k), panels = els.filter((e) => e.kind === 'wall' || e.kind === 'slab'), rowOf = ({ group, ...r }) => r;
  const o = (paper) => ({ paper: L.P.paperOf(paper), textWidth: L.Pdf.textWidth, w: (key, v) => key + (v ? JSON.stringify(v) : ''), model: 'm', ref: 'r', date: 'd', bar: L.Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', codesName: '', apart: rb.settings.sheet >= 2, clear: rb.settings.sheet === 3, lapArc: 20 });
  const file = () => { const j = JSON.parse(m.toJSON()); delete j.uid; return j; };
  const change = (fn) => { const q = new L.Md.Model(structuredClone(s)), was = q.toJSON(), r = said(() => q.change('x', fn)), now = q.state.rc.elements, j = JSON.parse(q.toJSON()); delete j.uid; q.undo(); return [r, now, j.version, q.toJSON() === was]; };
  return [
    ['records', els], ['cleaned again', els.map((e) => L.Rd.cleanOne(e))], ['bars', rb.items.map((i) => [i.el.id, i.res.groups])], ['laps', rb.items.map((i) => [i.el.id, i.res.laps, i.res.anchors])], ['bodies', rb.items.map((i) => [i.el.id, i.res.body])], ['said of the bars', rb.items.map((i) => [i.el.id, i.res.info])],
    ['checks', rb.items.map((i) => [i.el.id, i.checks])], ['marks', [...schedule.byElement].map(([id, l]) => [id, l.map(({ group, ...r }) => [r, group.role, group.count])])], ['list', schedule.rows.map(rowOf)], ['mesh', [rb.mesh.rows, rb.mesh.totals]],
    ['volumes', vol], ['volume of each', els.map((e) => [e.id, L.Cv.elementPieces(e)])], ['prints', [...L.Rp.rcPrints(s)]], ['file', file()], ['drawings', L.D.drawingSet(s, b, k, { date: '2026-01-01' }).sheets],
    ['ifc', L.Ifc.writeIfc({ ...s, uid: '' }, b, k, schedule, { name: 'level', now: new Date('2026-01-01T12:00:00Z') })],
    ['clash bodies', L.Cm.ourPieces({ ...s, uid: '' }, b, { marks: k }).list.map((p) => (p.group === 'concrete' ? [p.key, p.mark, p.box, p.size, [...p.mesh().pos], [...p.mesh().idx]] : [p.key, p.name, p.mark, p.box]))],
    ['window selection', L.Ws.selectionItems(s, b)], ['catching', L.Sn.sourcesOf(s, b, { concrete: true })], ['places', els.map((e) => [e.id, L.Rd.rcAnchor(s, { kind: 'rc', id: e.id }), L.Sr.cornersOf(e), L.Sr.zOf(e)])], ['interfaces', L.If.dcInterfaces(s).findings],
    ['element sheets', ['A3', 'A1'].flatMap((paper) => rb.items.map((i) => L.Sh.elementSheet({ el: { ...i.el, name: rb.labels.get(i.el.id) }, res: i.res, marks: schedule.byElement.get(i.el.id), notes: L.Rd.sheetNotes(i), n: 1, total: 1 }, o(paper))))], ['bending sheets', L.Sh.bendingSheets(schedule.rows, { ...o('A3'), first: 0, total: 9 })],
    ['clip', (({ source, ...c }) => c)(L.Cl.copyClip(s, els.map((e) => ({ kind: 'rc', id: e.id }))).clip)],
    ['clicking', panels.map((e) => { const F = L.El.panelFrame(e), at = (u, v) => [0, 1, 2].map((i) => F.O[i] + F.eu[i] * u + F.ev[i] * v + F.en[i] * F.t / 2); return [e.id, F, L.Pl.gripsOf(e), L.Pl.gripsOf(e, { plan: true }), [[0, 0], [F.U / 2, F.V / 2], [F.U, F.V]].map(([u, v]) => [L.Pl.openingAt(e, at(u, v), { kind: 'hole' }), L.Pl.cutAt(e, at(u, v)), L.Pl.wallAt(els, at(u, v), { reach: 50 })?.id, ...e.open.map((_, i) => ['mid', 'c0', 'c2'].map((part) => L.Pl.dragOpening(e, i, part, at(u, v))))])]; })],
    ['divided', panels.filter((e) => e.kind === 'wall').map((e) => [e.id, change((tx) => tx.splitRc(e.id, 700))])], ['edited', panels.map((e) => [e.id, change((tx) => tx.updateRc(e.id, e.kind === 'wall' ? { z1: e.z1 + 512.5, cover: 45 } : { L: e.L + 512.5, rot: 10 }))])],
  ];
}

/** Maps and typed things as lists, so that nothing of a value is lost on the way; a number to `round` decimals, or whole. */
export function levelText(v, round = null) {
  if (typeof v === 'string') return v;
  const k = 10 ** (round ?? 0), plain = (_, x) => (typeof x === 'number' ? (!Number.isFinite(x) ? String(x) : round === null ? (Object.is(x, -0) ? '-0' : x) : Math.round(x * k) / k + 0) : x instanceof Map ? [...x] : x instanceof Set ? [...x] : x);
  return Array.isArray(v) ? v.map((x) => JSON.stringify(x, plain)).join('\n') : JSON.stringify(v, plain, 1);
}
