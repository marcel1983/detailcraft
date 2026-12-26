#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar10-drawn.mjs — columns of moment frames (rc/seismic.js, rc-frame.js): what is said has to be so of what is drawn. The button of the zones looks at the drawn ties and names the setting that cures what it
 * cannot; joints left without ties are not for an intermediate or special frame; no quantity without a number; the lap is dimensioned inside the frame of every sheet; every list of bars names the frame. Made-up models.
 *   By hand: column 500 × 500 of 4500 under a beam 600 deep: clear 3900, zone 3900 / 6 = 650 (18.7.5.1); hx 126 → 150, a quarter of 500 = 125 (18.7.5.3). Ties 120 as typed drawn 113.8 apart: first at 56.9 at the most (18.4.3.4).
 *   Shear, intermediate (Table 10.7.6.5.2): 600 × 600, d 482.5: up to 505 kN d / 2 = 241.2, over it d / 4 = 120.6.
 *   Run: node bin/test-detailcraft-bar10-drawn.mjs
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('bar10-drawn'), { ok, same, load } = K;
class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.kids = []; this.dataset = {}; this.attrs = {}; this.on = {}; this.own = ''; this.className = ''; this.value = ''; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  setAttribute(k, v) { this.attrs[k] = v; }
  removeAttribute() {}
  append(...c) { for (const x of c) if (x instanceof Node) this.kids.push(x); else this.own += String(x); }
  replaceChildren(...c) { this.kids = []; this.own = ''; this.append(...c); }
  get textContent() { return this.own + this.kids.map((c) => c.textContent).join(' '); }
  set textContent(v) { this.kids = []; this.own = String(v); }
  *walk() { yield this; for (const c of this.kids) yield* c.walk(); }
  querySelectorAll() { return []; }
}
globalThis.Node = Node; globalThis.document = { createElement: (t) => new Node(t), documentElement: { lang: 'en' }, activeElement: null }; globalThis.window ||= {};
const fs = await import('node:fs'), path = await import('node:path'), { fileURLToPath } = await import('node:url'), up = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(up, '..', 'server')) ? path.join(up, '..') : path.join(up, '..', '..');
const I = await load('i18n.js'), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8')), say = (l) => I.init({ strings: { ...strings('en'), ...strings(l) } }), LANGS = ['en', 'es-MX', 'es-ES'];
const Md = await load('model.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), Fr = await load('rc-frame.js'), Ui = await load('rc-frame-ui.js'), Cu = await load('rc-cols-ui.js'), Sh = await load('rc/sheets.js'), Pa = await load('paper.js'), Pdf = await load('pdf.js'), B2 = await load('bars2.js'), Mk = await load('marks.js'), Ex = await load('export-ui.js'), Rp = await load('report-panel-ui.js'), Ct = await load('bar-cutting-ui.js'), Bs = await load('bar-sent-ui.js'), Bl = await load('bar-list-rec.js');
const EACH = { k: 'each', ends: 135 }, SP = { fc: 28, fy: 420, frame: 'special' }, col = (o = {}) => ({ kind: 'column', x: 0, y: 0, z0: 0, z1: 4500, w: 500, d: 500, cover: 40, long: { bar: '#8', nw: 4, nd: 4 }, top: 'hook', ...o, ties: { bar: '#4', hook: 135, s: 200, first: 50, ends: { len: 600, s: 100 }, inner: EACH, ...(o.ties || {}) } });
const thru = (z, w, h, ax = 'x') => ({ kind: 'beam', a: ax === 'x' ? [-4000, 0, z] : [0, -4000, z], b: ax === 'x' ? [4000, 0, z] : [0, 4000, z], w, h });
const model = (els, set = SP) => { const m = new Md.Model(Md.emptyState('t')); m.change('x', (tx) => { tx.setRcSettings(set); for (const e of els) tx.addRc(e); return true; }); return m; };
const first = (st) => Rd.rcBuild(st).items.find((i) => i.el.kind === 'column'), fails = (it) => it.checks.filter((c) => /^fr-/.test(c.code) && c.status === 'fail').map((c) => c.code), has = (it, code) => it.checks.find((c) => c.code === code), ZONE = ['fr-s', 'fr-zone', 'fr-first', 'fr-mid', 'fr-shear', 'fr-lap-s'];
const flat = (x) => (Array.isArray(x) ? x.map(flat).join(' ') : x instanceof Node ? x.textContent : String(x)), LABELS = new Map([['r1', 'C-1']]);
/** What the button prints or asks, pressed on this model. */
function press(m, answer = true) {
  const out = { print: [], ask: [] }; window.confirm = (s) => { out.ask.push(s); return answer; };
  const app = { getModel: () => m, rb: () => ({ ...Rd.rcBuild(m.state), labels: LABELS, settings: m.state.rc.settings }), print: (s) => out.print.push(s), edit: (label, fn) => m.change(label, fn), field: (a, b) => [a, b], selectIn: () => new Node('select'), numIn: () => new Node('input'), marks: () => ({}) };
  out.form = Ui.frameOwn(app, m.state.rc.elements[0], () => {}); out.project = Ui.frameField(app, () => {}); out.ties = Cu.tiesField(app, () => {}, ''); const b = out.form.flatMap((n) => (n instanceof Node ? [...n.walk()] : [])).find((n) => 'rcFrameZones' in n.dataset); b?.on.click?.[0]?.({}); b?.onclick?.({}); return out;
}

{ // a project whose ties run up past the beams: the button says that something is left, and what cures it
  for (const l of LANGS) {
    say(l); const m = model([col(), thru(4500, 300, 600)]), set = I.t('rc.set.jointTies'), put = I.t('rc.jointties.put'), one = press(m), it = first(m.state);
    ok(fails(it).includes('fr-zone'), l + ': the zones are still not so, as drawn', fails(it)); ok(one.ask[0]?.includes(set) && one.ask[0].includes(put), l + ': asked first, with the setting that cures it', one.ask); const was = JSON.stringify(m.state), two = press(m, false);
    same([two.print, JSON.stringify(m.state) === was], [[], true], l + ': it does not say that all is well, and a no changes nothing'); ok(two.ask[0]?.includes('C-1') && two.ask[0].includes(set) && two.ask[0].includes(put) && two.ask[0].includes(I.t('rc.fit.change.ask')), l + ': it offers the cure', two.ask);
    const c = has(it, 'fr-joint-off'); ok(c?.status === 'note' && Rd.checkText(c).includes(set) && Rd.checkText(c).includes(put), l + ': and so do the checks', c && Rd.checkText(c));
    press(m); same(m.state.rc.settings.jointTies, 'put', l + ': a yes puts it'); const cured = first(m.state); same(fails(cured).filter((k) => ZONE.includes(k)), [], l + ': the cure is one'); same(has(cured, 'fr-joint-off'), undefined, l + ': not said any more'); same(press(m).print, [I.t('rc.fr.zones.same')], l + ': now it may');
  }
  say('en'); const free = model([col()]); press(free); same(press(free).print, [I.t('rc.fr.zones.same')], 'a column without beams'); same(has(first(free.state), 'fr-joint-off'), undefined, 'nothing said of joints there');
}
{ // half the spacing that is drawn, not the one typed
  const m = model([col({ w: 350, d: 800, rot: 90, long: { bar: '#5', nw: 5, nd: 3 }, ties: { s: 250, first: 75, ends: { len: 800, s: 120 }, inner: { k: 'list', w: [1], d: [1], ends: 135 } } }), { ...thru(2500, 250, 400) }, { ...thru(4500, 250, 400) }], { ...SP, frame: 'intermediate', jointTies: 'put' });
  ok(fails(first(m.state)).includes('fr-first'), 'the first tie is too far'); const r = Fr.zonesNext(m.state), it = first(r.next); same(fails(it).filter((k) => ZONE.includes(k)), [], 'after the button it is not'); const f = r.list[0].set.find((q) => q.key === 'first'); same([f.from, f.to % 5, r.edits[0].patch.ties.first === f.to], [75, 0, true], 'what is said is what is done'); same(Fr.zonesNext(r.next).edits, [], 'once');
  const typed = model([col({ w: 350, d: 800, rot: 90, long: { bar: '#5', nw: 5, nd: 3 }, ties: { s: 250, first: 60, ends: { len: 800, s: 120 }, inner: { k: 'list', w: [1], d: [1], ends: 135 } } }), thru(2500, 250, 400), thru(4500, 250, 400)], { ...SP, frame: 'intermediate', jointTies: 'put' }); same(fails(first(Fr.zonesNext(typed.state).next)).filter((k) => ZONE.includes(k)), [], 'also where 60 was typed');
}
{ // a shear over what the wide spacing carries: the button goes by it
  const m = model([col({ z1: 3000, w: 600, d: 600, vs: 600, ties: { s: 230, ends: { len: 600, s: 200 } } })], { ...SP, frame: 'intermediate' }), r = Fr.zonesNext(m.state); same([has(first(m.state), 'fr-shear').status, has(first(r.next), 'fr-shear').status, r.edits[0]?.patch.ties.s], ['fail', 'ok', 120], 'both spacings to a quarter of the depth'); const low = model([col({ z1: 3000, w: 600, d: 600, vs: 400, ties: { s: 230, ends: { len: 600, s: 200 } } })], { ...SP, frame: 'intermediate' }); same(Fr.zonesNext(low.state).edits[0]?.patch.ties.s, undefined, 'with less shear nothing of it');
  const thin = model([col({ z1: 3500, w: 300, d: 500, ties: { s: 200, ends: { len: 600, s: 150 } } })], { ...SP, frame: 'intermediate' }); same([has(first(thin.state), 'fr-shear')?.status, fails(first(Fr.zonesNext(thin.state).next)).filter((k) => ZONE.includes(k))], ['fail', []], 'half the depth holds in the end zones too');
}
{ // joints left without ties are of a frame that resists no earthquake
  const four = [col({ long: { bar: '#8', nw: 3, nd: 3 } }), thru(4500, 450, 600), thru(4500, 450, 600, 'y')], strong = four.map((e) => (e.kind === 'beam' ? { ...e, bot: { bar: '#8', n: 3 }, top: { bar: '#8', n: 3 }, stir: { bar: '#4', s: 150, first: 50 } } : e)), jt = (frame, own) => model(own ? [{ ...strong[0], frame: own }, ...strong.slice(1)] : strong, { ...SP, frame, jointTies: 'open' });
  for (const l of LANGS) {
    say(l); for (const [frame, own] of [['special'], ['intermediate'], [null, 'special']]) { const m = jt(frame, own), it = first(m.state), c = has(it, 'fr-open'), w = c && Rd.checkText(c); ok(it.res.info.runs.joints[0].left, 'the joint is drawn without ties'); same(c?.status, 'fail', [l, frame, own].join(' ') + ': it fails'); ok(w?.includes(I.t('rc.set.jointTies')) && w.includes(I.t('rc.jointties.put')) && !/\{/.test(w), l + ': with what to do', w); const p = press(m, false); for (const k of ['form', 'project', 'ties']) ok(flat(p[k]).includes(I.t('rc.frame.note.open')), [l, frame, own, k].join(' ') + ': the form says it'); ok(Fr.sheetFrame(it, m.state.rc.settings)[0].includes(' ' + fails(it).length + ' ') && fails(it).includes('fr-open'), 'counted on the sheet', Fr.sheetFrame(it, m.state.rc.settings)[0]); }
    for (const [frame, own] of [['ordinary'], [null], ['special', 'none']]) { const m = jt(frame, own); same(has(first(m.state), 'fr-open'), undefined, [l, frame, own].join(' ') + ': no contradiction there'); same(Fr.opposed(m.state), false, 'nor in the form'); }
  }
  say('en'); const put = model(strong, { ...SP, jointTies: 'put' }); same([has(first(put.state), 'fr-open'), Fr.opposed(put.state)], [undefined, false], 'with ties in every joint'); const side = model(strong.slice(0, 2), { ...SP, jointTies: 'open' }); same([first(side.state).res.info.runs.joints[0].left, has(first(side.state), 'fr-open')?.status], [false, 'note'], 'a joint that has its ties all the same: only said');
}
{ // no number, no quantity
  for (const l of LANGS) { say(l); const it = first(model([col({ w: 350, d: 300, pu: 8000, long: { bar: '#8', nw: 2, nd: 2 }, ties: { bar: '#3', hook: 90, inner: null } })]).state), all = it.checks.map((c) => Rd.checkText(c)); same(all.filter((s) => /Infinity|∞|NaN| 0 mm/.test(s)), [], l + ': no infinity'); same([has(it, 'fr-ash-loose')?.ask, has(it, 'fr-ash-loose')?.status, it.checks.some((c) => /^fr-ash-[wd]$/.test(c.code) && c.status === 'ok')], [true, 'note', false], l + ': not checked, and no pass'); }
  say('en'); same(has(first(model([col({ pu: 8000 })]).state), 'fr-ash-loose'), undefined, 'with hooks of 135° it is worked out');
}
{ // the footing's part of the chapter is among what is not checked
  for (const l of LANGS) { say(l); const w = Rd.checkText(has(first(model([col()]).state), 'frame-not-special')); ok(/18\.13\.2\.4/.test(w) && /18\.13\.2\.3/.test(w) && /D, E/.test(w), l, w); } say('en');
}
{ // sheets written the older way: every word inside the frame of the sheet; without rows at the left a column stands where it stood
  const low = col({ z1: 4000, top: 'splice', long: { bar: '#6', nw: 4, nd: 4 } }), high = col({ z0: 4000, z1: 8000, top: 'straight', long: { bar: '#6', nw: 4, nd: 4 } }), wide = { w: 900, d: 900 };
  const left = (st, paper, more) => { const rb = Rd.rcBuild(st); return rb.items.filter((i) => i.el.kind === 'column').map((it) => { const s = Sh.elementSheet({ el: it.el, res: it.res, marks: rb.schedule.byElement.get(it.el.id), notes: [], n: 1, total: 1 }, { paper: Pa.paperOf(paper), textWidth: Pdf.textWidth, w: (k, v) => I.t(k, v), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', ...more }); return { s, x: Math.min(...s.items.flatMap((o) => (o.k === 'text' ? [o.rot ? o.x - o.h : o.x - (o.align === 'center' ? Pdf.textWidth(o.s, o.h) / 2 : 0)] : o.k === 'path' && !o.closed ? o.pts.map((p) => p[0]) : [Infinity]))) }; }); };
  for (const [name, els, set] of [['lap', [low, high], {}], ['lap and joints', [low, high, thru(4000, 300, 500), thru(8000, 300, 500)], { jointTies: 'put' }], ['lap, joints and bends', [{ ...low, w: 550, d: 550 }, high, thru(4000, 300, 500), thru(8000, 300, 500)], { jointTies: 'put', crank: 50 }], ['a wide one', [{ ...low, ...wide }, { ...high, ...wide }], {}]]) {
    const m = model(els, { ...SP, fc: 35, ...set }), r = Fr.lapNext(m.state, 'r2'); ok(!r.why, name + ': there is a lap to raise', r.why); for (const paper of ['A4', 'A3', 'A1']) for (const { s, x } of left(r.next, paper, {})) { ok(x > 10.5, [name, paper].join(' ') + ': inside the frame', x); const end = Math.max(...s.items.filter((o) => o.k === 'text' && !o.rot && !o.bold && /^\d+ #/.test(o.s)).map((o) => o.x + Pdf.textWidth(o.s, o.h)), 0); ok(end < s.w - 10, [name, paper].join(' ') + ': and on the other side', end); }
  }
  const plain = left(model([low, high], { fc: 35, fy: 420 }).state, 'A3', {}); same(plain.map(({ s }) => s.items.some((o) => o.k === 'path' && o.closed && o.pts[0][0] === 30)), [true, true], 'a column with none of that at 30 mm as ever');
}
{ // every list of bars says the frame, and a project that chose none has the files it had
  const files = [], put = async (name, data) => { files.push([name, String(data)]); return true; };
  const make = (set, gen) => { const m = new Md.Model(Md.emptyState('T')); m.change('x', (tx) => { if (gen) tx.setSheetSetup({ sheetGen: 3 }); tx.setRcSettings(set); tx.addRc(col()); return true; }); const ST = { model: m, reportTab: 'bending', settings: { barNames: 'imperial', shapeCodes: 'dc', paper: 'A3' }, built: { problems: [], parts: [], bolts: [] }, marks: { footingMark: new Map(), parts: [], assemblies: [] } }; ST.rcb = Rd.rcBuild(m.state); ST.rcb.labels ||= LABELS; ST.schedule = Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings, B2.barWays(m.state)), ST.rcb); return ST; };
  const csv = async (ST) => { files.length = 0; await Ex.mountExports({ print() {}, safeName: () => 'T', download: put, nestResult() {}, ask() {}, model: ST.model, schedule: ST.schedule, settings: ST.settings, marks: ST.marks, built: ST.built, rcb: ST.rcb }).exportBending(); return files[0][1]; };
  const page = (ST) => { const ui = { countProblems: new Node('i'), countClashes: new Node('i'), report: new Node('div') }; const p = Rp.mountReportPanel({ ST, ui, setTool() {}, select() {}, refForPart() {}, nestPanel() {}, root: new Node('main') }); (p.renderReport || p)(); return ui.report.textContent; };
  for (const l of LANGS) {
    say(l); const ST = make(SP), line = Fr.listFrame(ST.model.state)[0], text = await csv(ST), rows = text.trim().split('\r\n'); ok(line && rows.at(-1).includes(line.split(',')[0]), l + ': the last line of the file', rows.at(-1)); ok(rows.at(-2).startsWith(I.t('rebar.total')), 'under the total'); ok(page(ST).includes(line), l + ': and the list on the screen');
    const none = make({ fc: 28, fy: 420 }); same((await csv(none)), '\ufeff' + (await load('csv.js')).toCsv(Rb.scheduleTable(none.schedule.rows, { codes: 'dc', naming: 'imperial' })), l + ': none chosen, the file as it was'); ok(!page(none).includes(I.t('rc.frame.special')), 'nor on the screen');
  }
  say('en'); const ST = make(SP, true), line = Fr.listFrame(ST.model.state)[0], sheets = []; files.length = 0; const T = Ct.mountBarTables({ ST, root: new Node('main'), print() {}, edit() {}, download: put, safeName: () => 'T', restoreFocus() {}, toPdf: async (p) => { sheets.push(p); return { bytes: new Uint8Array(1), missing: 0 }; } }), boxes = T.more(() => new Node('table')); same(boxes.length, 2, 'by element, and to buy');
  for (const b of boxes) { b.open = true; b.on.toggle[0](); const act = (k) => { const n = [...b.walk()].find((q) => k in q.dataset); return (n.onclick || n.on.click[0])({}); }; await act('barTableCsv'); await act('barTablePdf'); } same(files.filter(([n]) => /csv$/.test(n)).map(([, d]) => d.trim().split('\r\n').at(-1).startsWith(line)), [true, true], 'their files'); same(sheets.map((p) => JSON.stringify(p).includes('special moment frame')), [true, true], 'their pages');
  const was = { no: 1, at: '2026-12-24 08:00', rows: [] }, pages = Bs.changeSheets({ rows: ST.schedule.rows.slice(0, 1).map((r) => ({ m: r.mark, k: 'new', was: 0, now: r.count, row: r })) }, { paper: Pa.paperOf('A3'), textWidth: Pdf.textWidth, ...Bs.changeHead(was), frame: Fr.listFrame(ST.model.state), model: 'M', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d }); ok(JSON.stringify(pages).includes('special moment frame'), 'what changed since a list was sent');
}
K.done();
