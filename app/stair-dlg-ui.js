/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-dlg-ui.js: the window of a stair with turns, landings and storeys: its fields (stair-form.js), its picture in plan and elevation (stair-picture.js), what is wrong and what it
 * comes to; and the short block of such a stair in the properties. Nothing is in the model before the button is pressed; it is one undo step. steelstair/ and stair-room.js decide.
 *
 *   mountStairDlg(ctx) → { openStair({ id?, from? }), stairBlock(x) → [nodes], startBlock() → [nodes] }
 *     openStair: a new stair, or the one with that id; one of the older kinds is shown in this form and changed only when the button is pressed
 *     startBlock: the button in the options of the Stair tool, and what a click puts when one waits to be put (ctx.opts.scRec)
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { getProfile, catalogGroups } from './profiles.js';
import { rodProfile } from './rod-section.js';
import { commitBoxes, numSaid } from './num-box.js';
import { lenText, weightText, weightUnit } from './dim-style.js';
import { nodes } from './model.js';
import { gridsOf } from './grids.js';
import { RULES } from './steelstair/steelstair.js';
import { moreRule } from './steelstair/stair-rules.js';
import { defaults2, clean2, landOf, SHAPES, HOLDS, MAX_STOREYS } from './steelstair/stair-rec.js';
import { build2 } from './steelstair/stair-make.js';
import { sayProblem, steelOf } from './stair.js';
import { defaultJoints, jointPicks } from './steelstair/stair-joint-rec.js';
import { roomOf, openingFor, nearSteel, nearHead } from './stair-room.js';
import { STAIR_FORM, at, withAt, lossesOf, fromOlder } from './stair-form.js';
import { stairPicture } from './stair-picture.js';
import { stairRods, mainKey, stairName } from './stair-model.js';
import { build } from './build.js';
import { railFields, railRows, railChecks } from './rail-ui.js';
import { mountRailDlg } from './rail-dlg-ui.js';   // a railing by itself
import { railDefaults, railAt } from './steelstair/rail-rec.js';
import { stretchesOf } from './steelstair/rail-stair.js';
import { mountStairCheck } from './stair-check-ui.js';   // strength

const WAIT = 200, NEAR = 1500;
/** '10+9' or '10 9' as risers of each flight; [] when left empty; null when it is none. */
export function risersText(text) { const w = String(text).trim(); if (!w) return []; const l = w.split(/[\s,;+]+/).map(Number); return l.length <= 12 && l.every((n) => Number.isInteger(n) && n >= 2 && n <= 60) ? l : null; }

/** A flat plate as wide as a stair is too limber for a tread: a new stair starts with folded ones. */
const folded = (r) => ({ ...r, tread: { ...r.tread, kind: 'folded' } });
export function mountStairDlg(ctx) {
  const { ST, opts, print, edit, field, numIn, textIn, selectIn, materialOptions, root, restoreFocus, setTool, setSelection, renderProps } = ctx;
  const S = () => ST.model.state, profileOf = (n) => getProfile(n, S().profiles) || rodProfile(n);
  const svg = (tag, a = {}) => { const q = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(a)) q.setAttribute(k, String(v)); return q; };
  const btn = (key, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: data, onclick }, tr(key));
  const high = (z) => (z < 0 ? '−' : '+') + lenText(Math.abs(z));   // a level, with its sign
  const strength = mountStairCheck({ ...ctx, profileOf }), markOf = (x) => (x.gen > 1 ? stairName(S(), x) : ST.marks?.asmMark?.get(x.id + '.' + mainKey(x)) || x.id);
  /** The steel of a stair as the bill of materials will have it: the stair alone, built, with the steel its joints go to. */
  const kgOf = (r) => { const to = new Set(jointPicks(r)), s = { profiles: S().profiles.slice(), members: S().members.filter((m) => to.has(m.id)), connections: [], footings: [], bolts: [], levels: [], stairs: [{ id: 's0', phase: 1, ...r }] }; stairRods(s, r); return build(s).parts.reduce((a, p) => a + (p.member ? 0 : p.weight || 0), 0); };
  const sectionOptions = (kinds, upTo = Infinity) => catalogGroups(S().profiles).map((g) => ({ group: g.label, items: g.names.filter((n) => { const q = profileOf(n); return kinds.includes(q?.kind) && Math.max(q.depth || q.d, q.width || q.bf || q.b || 0) <= upTo; }).map((n) => [n, n]) })).filter((g) => g.items.length);
  const line = (cls, text) => el('li', { className: cls }, text);
  /** What a stair comes to, as rows; for the window and for the properties. */
  function outRows(r, G, room) {
    const st = G.stats, H = [...new Set(G.storeys.map((q) => Math.round(q.riser * 10) / 10))], fill = st.fillKg;
    return [['risers', tr('stair.sc.out.risers.v', { n: st.risers, r: H.map(lenText).join(', ') })], ['going', lenText(G.going)], ['pitch', `${Math.round(G.pitch * 10) / 10}°`], ['flights', tr('stair.sc.out.flights.v', { f: st.flights, l: st.landings })], ['size', `${lenText(st.size.l)} × ${lenText(st.size.w)}`],
      ['kg', `${weightText(kgOf(r))} ${weightUnit()}`], ...(fill ? [['fill', tr('stair.sc.out.fill.v', { m3: st.fillM3, kg: `${weightText(fill)} ${weightUnit()}` })]] : []), ...(G.clips ? [['clips', String(G.clips)]] : []),
      ['head', room.head && Number.isFinite(room.head.v) ? tr(room.headRule ? 'stair.sc.out.head.v' : 'stair.sc.out.head.free', { v: lenText(room.head.v), need: room.headRule ? lenText(Math.round(room.headRule * 10) / 10) : '' }) : tr('stair.sc.out.head.none')],
      ['opening', tr('stair.sc.out.opening.' + room.opening)], ['levels', tr('stair.sc.out.levels.' + room.levels)], ['strength', strength.stateText(r) || tr('stair.sc.out.unchecked')], ['joints', G.joints?.length ? tr('stair.sc.out.joints.v', { n: G.joints.length }) : tr('stair.sc.out.none-yet')], ...(G.ship?.length ? [['ship', shipText(G.ship)]] : []), ['rails', railRows(G)]];
  }
  /** The pieces as they are sent: how many, the longest and the heaviest. */
  const shipText = (l) => tr('stair.sc.out.ship.v', { n: l.length, l: lenText(Math.round(Math.max(...l.map((q) => q.l)))), kg: `${weightText(Math.max(...l.map((q) => q.kg)))} ${weightUnit()}` });
  const outList = (rows) => { const dl = el('dl', { className: 'dc-props dc-block' }); for (const [k, v] of rows) dl.append(el('dt', { className: 'k' }, tr('stair.sc.out.' + k)), el('dd', { className: 'v', dataset: { scOut: k } }, v)); return dl; };
  function ruleNote(id) {
    const list = [...(RULES[id]?.cite || []), ...moreRule(id).cite];
    return el('details', { className: 'dc-fold', dataset: { scCite: '' } }, el('summary', {}, tr('app.stair.gen.sec.rule')), el('ul', { className: 'dc-msgs' }, ...list.map((c) => line(c.checked === 'unverified' ? 'is-hard' : '', `${c.ref}: ${c.says} (${tr('app.stair.gen.checked.' + c.checked)}). ${c.note}`))), el('p', { className: 'dc-note' }, tr('stair.sc.rule-note')));
  }

  function openStair({ id = null, rec: given = null } = {}) {
    const had = id ? ST.model.stair(id) : null; if (id && !had) return null; if (had?.gen === 3) return own.openRail({ id });
    ST.lastFocus = document.activeElement;
    let told = [], rec;
    if (!had) { const lv = S().levels.slice().sort((a, b) => a.z - b.z); rec = given || { ...folded(defaults2()), joints: defaultJoints(), z: lv[0]?.z ?? 0, ...(lv[1] ? { storeys: [{ rise: Math.min(20000, Math.max(300, lv[1].z - lv[0].z)) }], lv: true } : {}) }; if (!given) { const g = gridsOf(S())[0]; rec.x = g?.x?.[0]?.at ?? 0; rec.y = g?.y?.[0]?.at ?? 0; } }
    else if (had.gen === 2) { const { id: _i, phase: _p, ...q } = had; rec = structuredClone(q); }
    else ({ rec, told } = fromOlder(had, profileOf));
    const bad = new Map(), opened = new Map(); let storey = 1, side = 'front', last = null, sure = false, timer = 0;
    const body = el('div', { className: 'dc-plant-body dlg-body-cc' }), dlg = el('dialog', { className: 'dc-dialog dc-plant dc-gen dc-sc', 'aria-labelledby': 'dc-sc-h', dataset: { scDlg: '' } },
      el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-sc-h' }, had ? tr('stair.sc.title.edit', { id: ST.marks?.asmMark?.get(id + '.' + mainKey(had)) || id }) : tr('stair.sc.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('gen.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), body));
    dlg.addEventListener('close', () => { clearTimeout(timer); dlg.remove(); restoreFocus(); });
    root.append(dlg);
    const fields = el('div', { className: 'dc-plant-fields' }), msgs = el('ul', { className: 'dc-msgs', dataset: { scMsgs: '' }, 'aria-live': 'polite' }), out = el('div', { className: 'dc-plant-out' }), asking = el('div', { dataset: { scAsk: '' } });
    const figs = { plan: svg('svg', { class: 'dc-plant-svg dc-sc-svg', role: 'img', 'aria-label': tr('stair.sc.pic.plan') }), elev: svg('svg', { class: 'dc-plant-svg dc-sc-svg', role: 'img', 'aria-label': tr('stair.sc.pic.elev') }) }, picks = el('div', { className: 'dc-actions' });
    const btnOk = btn(had ? 'stair.sc.btn.apply' : 'stair.sc.btn.make', { scApply: '' }, () => commit(), 'btn-plot'), btnPut = btn('stair.sc.btn.put', { scPut: '' }, () => { if (!ready()) return; opts.scRec = structuredClone(last.rec); dlg.close(); setTool('stair'); renderProps(); print(tr('stair.sc.put.say')); });
    const change = (r, redraw = true) => { rec = r; sure = false; if (redraw) fill(); soon(); }, set = (p, v) => { if (v === at(rec, p)) return; let r = withAt(rec, p, v); if (['z', 'storeys'].includes(p)) { const { lv: _l, ...q } = r; r = q; } change(r); };
    bad.delete = (k) => { const had = Map.prototype.delete.call(bad, k); if (had) soon(); return had; };   // put right, even with the value it had before: look again
    const wrong = (p, i, text, why) => { bad.set(p, [text, why]); i.setAttribute('aria-invalid', 'true'); print(why); soon(); }, numOf = (k, name, v, put, o = {}) => numSaid(wrong, k, name, v, (q) => { bad.delete(k); put(q); }, o);

    function input(p, type, o) {
      const v = at(rec, p);
      if (type === 'rule') return selectIn(Object.values(RULES).map((r) => [r.id, r.name]), v, (q) => { const d = defaults2(q), was = defaults2(rec.rule); let r = { ...rec, rule: q }; if (rec.width === was.width || (moreRule(q).width && rec.width < moreRule(q).width)) r.width = d.width; if (rec.tread.riser === was.tread.riser && rec.tread.kind !== 'grating') r = withAt(r, 'tread.riser', d.tread.riser); change(r); });
      if (type === 'n') return numOf(p, tr('stair.sc.f.' + p), v, (q) => set(p, q), { min: o.min, max: o.max });
      if (type === 'm') return selectIn(materialOptions(), v, (q) => set(p, q));
      if (type === 's') { const L = sectionOptions(o.kinds); if (!L.some((g) => g.items.some(([n]) => n === v))) L.unshift({ group: tr('stair.sc.other'), items: [[v, v]] }); return selectIn(L, v, (q) => set(p, q)); }
      if (type === 'rod') { const i = textIn(v, (q) => { const w = /^\d/.test(q.trim()) ? 'ROD ' + q.trim() : q.trim(), r = profileOf(w); if (!r) { wrong(p, i, q, tr('stair.sc.bad.rod', { text: q })); return; } bad.delete(p); set(p, r.name); }, { max: 30 }); return i; }
      return selectIn(o.list.filter((q) => p !== 'tread.carry' || q !== 'weld' || rec.tread.kind !== 'grating').map((q) => [q, tr(`stair.sc.c.${p}.${q}`)]), String(v), (q) => { let r = withAt(rec, p, ['hand', 'sides'].includes(p) ? Number(q) : q);
        if (p === 'tread.kind') { if (q === 'grating') r = { ...r, tread: { ...r.tread, riser: 'open', carry: r.tread.carry === 'weld' ? 'bolt' : r.tread.carry } }; if (q === 'pan' && r.tread.t > 4) r = withAt(r, 'tread.t', 4); if ((q === 'plate' || q === 'folded') && r.tread.t < 5) r = withAt(r, 'tread.t', 6); r = withAt(r, 'land.deck', q === 'grating' ? 'grating' : q === 'pan' ? 'pan' : 'plate'); }
        if (p === 'sides' && q === '1' && !['RHS', 'I'].includes(profileOf(r.stringer)?.kind)) r = { ...r, stringer: 'HSS12x6x3/8', ...(['pan', 'grating'].includes(r.tread.kind) ? { tread: { ...r.tread, kind: 'plate', t: 8 }, land: { ...r.land, deck: 'plate' } } : {}) };
        change(r); });
    }
    function fold(key, open, ...kids) { const d = el('details', { className: 'dc-fold', open: opened.get(key) ?? !!open, dataset: { scGroup: key } }, el('summary', {}, typeof kids[0] === 'string' ? kids.shift() : tr('stair.sc.g.' + key)), ...kids); d.addEventListener('toggle', () => opened.set(key, d.open)); return d; }
    const props = (...kids) => { const p = el('div', { className: 'dc-props' }); p.append(...kids); return p; }, named = (i, k) => { i.dataset.scField = k; if (bad.has(k)) { i.value = bad.get(k)[0]; i.setAttribute('aria-invalid', 'true'); } return i; };

    function place() {
      const all = new Map(); for (const q of nodes(S())) { const name = [q.gy, q.gx].filter(Boolean).join('/'); if (name && !all.has(name) && all.size < 2000) all.set(name, q.p); }
      const now = [...all].find(([, p]) => Math.hypot(p[0] - rec.x, p[1] - rec.y) < 0.5)?.[0] || '', lv = S().levels.slice().sort((a, b) => a.z - b.z), top = rec.z + rec.storeys.reduce((a, q) => a + q.rise, 0), find = (z) => lv.find((l) => Math.abs(l.z - z) < 0.6)?.name || '';
      const lift = (a, b) => { const A = lv.find((l) => l.name === a), B = lv.find((l) => l.name === b); if (!A || !B || B.z - A.z < 300) { print(tr('stair.sc.bad.levels')); fill(); return; } const zs = lv.filter((l) => l.z >= A.z && l.z <= B.z).map((l) => l.z), storeys = zs.slice(1).map((z, i) => ({ ...(rec.storeys[i] || {}), rise: z - zs[i] })); if (storeys.length > MAX_STOREYS || storeys.some((q) => q.rise < 300)) { print(tr('stair.sc.bad.levels')); fill(); return; } for (const [i, q] of storeys.entries()) if (rec.storeys[i] && rec.storeys[i].rise !== q.rise) delete q.risers; change({ ...rec, z: A.z, storeys, lv: true }); };
      const blank = ['', tr('stair.sc.typed')], names = lv.map((l) => [l.name, `${l.name} (${high(l.z)})`]);
      return fold('place', true, props(...(all.size ? field(tr('stair.sc.f.node'), named(selectIn([blank, ...[...all.keys()].map((k) => [k, k])], now, (v) => { const p = all.get(v); if (p) change({ ...rec, x: p[0], y: p[1] }); }), 'node')) : []),
        ...field(tr('stair.sc.f.x'), named(numOf('x', tr('stair.sc.f.x'), rec.x, (v) => set('x', v)), 'x')), ...field(tr('stair.sc.f.y'), named(numOf('y', tr('stair.sc.f.y'), rec.y, (v) => set('y', v)), 'y')), ...field(tr('stair.sc.f.dir'), named(numOf('dir', tr('stair.sc.f.dir'), rec.dir, (v) => set('dir', v)), 'dir')),
        ...(lv.length > 1 ? [...field(tr('stair.sc.f.from'), named(selectIn([blank, ...names], find(rec.z), (v) => v && lift(v, find(top) && lv.find((l) => l.name === find(top)).z > lv.find((l) => l.name === v).z ? find(top) : lv.find((l) => l.z > lv.find((q) => q.name === v).z)?.name)), 'from')), ...field(tr('stair.sc.f.to'), named(selectIn([blank, ...names], find(top), (v) => v && lift(find(rec.z), v)), 'to'))] : []),
        ...field(tr('stair.sc.f.z'), named(numIn(rec.z, (v) => set('z', v)), 'z'))));
    }
    function storeysBlock() {
      const G = last?.G, one = (i, fn) => { const l = rec.storeys.slice(); if (!l[i]) return; const was = l[i]; l[i] = fn(was); if (JSON.stringify(l) === JSON.stringify(rec.storeys)) return; const r = { ...rec, storeys: l }; if (l[i].rise !== was.rise) delete r.lv; change(r); }, less = (q, k) => { const { [k]: _x, ...r } = q; return r; };
      const cell = (c, k) => el('td', {}, named(c, k)), rows = rec.storeys.map((q, i) => { const got = G?.storeys[i]?.risers?.join('+') || '', r = textIn(q.risers ? q.risers.join('+') : '', (v) => { const l = risersText(v); if (!l) { wrong('risers' + i, r, v, tr('stair.sc.bad.risers', { text: v })); return; } bad.delete('risers' + i); one(i, (q) => (l.length ? { ...less(q, 'flights'), risers: l } : less(q, 'risers'))); }, { max: 60 }); r.placeholder = got; r.setAttribute('aria-label', tr('stair.sc.col.risers') + ' ' + (i + 1)); r.size = 8;
        const rise = numOf('rise' + i, tr('stair.sc.col.rise'), q.rise, (v) => one(i, (q) => ({ ...q, rise: v })), { min: 300, max: 20000 }), shape = selectIn([['', tr('stair.sc.same')], ...SHAPES.map((k) => [k, tr('stair.sc.c.shape.' + k)])], q.shape || '', (v) => one(i, (q) => (v ? { ...q, shape: v } : less(q, 'shape')))), hand = selectIn([['', tr('stair.sc.same')], ['1', tr('stair.sc.c.hand.1')], ['-1', tr('stair.sc.c.hand.-1')]], q.hand ? String(q.hand) : '', (v) => one(i, (q) => (v ? { ...q, hand: Number(v) } : less(q, 'hand'))));
        rise.setAttribute('aria-label', tr('stair.sc.col.rise') + ' ' + (i + 1)); shape.setAttribute('aria-label', tr('stair.sc.col.shape') + ' ' + (i + 1)); hand.setAttribute('aria-label', tr('stair.sc.col.hand') + ' ' + (i + 1));
        return el('tr', { dataset: { scStorey: String(i + 1) } }, el('th', { scope: 'row' }, String(i + 1)), cell(rise, 'rise' + i), cell(r, 'risers' + i), ...(rec.storeys.length > 1 ? [cell(shape, 'shape' + i), cell(hand, 'hand' + i)] : [])); });
      const many = numOf('count', tr('stair.sc.f.count'), rec.storeys.length, (v) => { const n = Math.round(v), l = rec.storeys.slice(0, n); if (n === rec.storeys.length) return; while (l.length < n) l.push({ ...l[l.length - 1] }); const r = { ...rec, storeys: l }; delete r.lv; change(r); }, { min: 1, max: MAX_STOREYS, count: true });
      return fold('storeys', true, props(...field(tr('stair.sc.f.count'), named(many, 'count'))), el('div', { className: 'dc-scroll' }, el('table', { className: 'dc-table dc-sc-storeys' }, el('thead', {}, el('tr', {}, ...['no', 'rise', 'risers', ...(rec.storeys.length > 1 ? ['shape', 'hand'] : [])].map((k) => el('th', {}, tr('stair.sc.col.' + k))))), el('tbody', {}, ...rows))), el('p', { className: 'dc-note' }, tr('stair.sc.hint.storeys')));
    }
    /** What holds one landing, where it is not as the others. */
    function landsBlock() {
      const G = last?.G; if (!G?.landings.length) return [];
      /** The steel near it, to tick; what is ticked and is farther off stays in the list. */
      const near = (l, put) => {
        const on = landOf(rec, l.id).on, list = nearSteel(rec, G, l, ST.built?.parts || [], NEAR); for (const m of on) if (!list.some((q) => q.id === m)) list.push({ id: m, v: null });
        if (!list.length) return [tr('stair.sc.pick.none', { v: lenText(NEAR) })];
        return list.map((q) => { const m = S().members.find((x) => x.id === q.id), i = el('input', { type: 'checkbox', checked: on.includes(q.id), dataset: { scPick: q.id } }); i.addEventListener('change', () => put({ on: i.checked ? [...on, q.id] : on.filter((k) => k !== q.id) })); return el('label', { className: 'dc-tick' }, i, ` ${ST.marks?.partMark?.get(q.part || q.id) || q.id} ${m?.profile || ''}${q.v === null ? '' : ` (${lenText(q.v)})`}`); });
      };
      const rows = G.landings.slice(0, 80).map((l) => { const own = rec.lands?.[l.id] || {}, put = (patch) => { const h = { ...own, ...patch }, L = { ...(rec.lands || {}) }; for (const k of Object.keys(h)) if (h[k] === undefined) delete h[k]; if (Object.keys(h).length) L[l.id] = h; else delete L[l.id]; const r = { ...rec, lands: L }; if (!Object.keys(L).length) delete r.lands; change(r); };
        const sel = selectIn([['', tr('stair.sc.same')], ...HOLDS.map((k) => [k, tr('stair.sc.c.hold.kind.' + k)])], own.kind || '', (v) => put({ kind: v || undefined })), kind = landOf(rec, l.id).kind; sel.setAttribute('aria-label', tr('stair.sc.pic.land', { n: l.n }));
        return el('tr', { dataset: { scLand: l.id } }, el('th', { scope: 'row' }, String(l.n)), el('td', {}, high(rec.z + l.z)), el('td', {}, named(sel, 'hold-' + l.id)), el('td', {}, ...(kind === 'structure' ? near(l, put) : []))); });
      const structure = G.landings.some((l) => landOf(rec, l.id).kind === 'structure');
      return [fold('lands', structure, el('div', { className: 'dc-scroll' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['no', 'top', 'hold', 'on'].map((k) => el('th', {}, tr('stair.sc.col.' + k))))), el('tbody', {}, ...rows))), ...(structure ? [el('p', { className: 'dc-note' }, tr('stair.sc.pick.how'))] : []))];
    }
    /** Which steel of the building a flight's head and the hangers go to; the button that makes the joints or takes them away. */
    function jointsBlock() {
      const G = last?.G, J = rec.joints, put = (patch) => { const j = { ...J, ...patch }; for (const k of ['heads', 'up']) if (j[k] && !Object.keys(j[k]).length) delete j[k]; change({ ...rec, joints: j }); };
      const go = el('div', { className: 'dc-actions' }, J ? btn('stair.sc.joints.drop', { scJointsDrop: '' }, () => { const { joints: _j, ...r } = rec; change(r); }) : btn('stair.sc.joints.add', { scJointsAdd: '' }, () => { opened.set('joints', true); change({ ...rec, joints: defaultJoints() }); })); if (!J || !G) return [go];
      const parts = ST.built?.parts || [], name = (q) => `${ST.marks?.partMark?.get(q.part || q.id) || q.id} ${S().members.find((x) => x.id === q.id)?.profile || ''}${q.v == null ? '' : ` (${lenText(q.v)})`}`, out = [];
      if (J.head === 'steel') for (const f of G.flights.filter((q) => !q.above)) {
        const pts = G.rooms.filter((r) => r.flight === f.id && r.to === 'floor-edge').map((r) => r.p), list = pts.length ? nearHead(pts, parts, NEAR) : [], on = J.heads?.[f.id]; if (on && !list.some((q) => q.id === on)) list.push({ id: on, v: null });
        const sel = selectIn([['', tr('stair.sc.head.pick')], ...list.map((q) => [q.id, name(q)])], on || '', (v) => { const h = { ...(J.heads || {}) }; if (v) h[f.id] = v; else delete h[f.id]; put({ heads: h }); }); out.push(...field(tr('stair.sc.head.of', { n: f.n }), named(sel, 'head-' + f.id)));
        if (!list.length) out.push(el('span', {}), el('span', { className: 'dc-note' }, tr('stair.sc.pick.none', { v: lenText(NEAR) })));
      }
      const tops = G.supports.filter((q) => q.kind === 'hanger').map((q) => q.p), ticks = [];
      if (J.hang === 'steel' && tops.length) {
        const list = nearHead(tops, parts, NEAR), up = J.up || []; for (const id of up) if (!list.some((q) => q.id === id)) list.push({ id, v: null });
        for (const q of list) { const i = el('input', { type: 'checkbox', checked: up.includes(q.id), dataset: { scUp: q.id } }); i.addEventListener('change', () => put({ up: i.checked ? [...up, q.id] : up.filter((k) => k !== q.id) })); ticks.push(el('label', { className: 'dc-tick' }, i, ' ' + name(q))); }
        ticks.unshift(el('p', { className: 'dc-note' }, tr(list.length ? 'stair.sc.up.of' : 'stair.sc.pick.none', { v: lenText(NEAR) })));
      }
      return [...(out.length ? [props(...out)] : []), ...ticks, go];
    }
    function group(g) {
      const list = g.fields.filter(([p, , o]) => { const on = !o.when || o.when(rec); if (!on) bad.delete(p); return on; }), p = props();
      for (const [path, type, o] of list) {
        const label = tr('stair.sc.f.' + path);
        if (type === 'b') { const q = el('input', { type: 'checkbox', checked: !!at(rec, path), dataset: { scField: path } }); q.addEventListener('change', () => set(path, q.checked)); p.append(el('label', { className: 'dc-tick dc-gen-tick' }, q, ' ' + label)); continue; }
        p.append(...field(label, named(input(path, type, o), path)));
      }
      const extra = g.group === 'opening' ? [el('div', { className: 'dc-actions' }, btn(rec.opening ? 'stair.sc.open.fit' : 'stair.sc.open.add', { scOpenFit: '' }, () => { const o = last?.G && openingFor(last.rec, last.G, rec.opening || {}); if (o) { opened.set('opening', true); change({ ...rec, opening: o }); } }), ...(rec.opening ? [btn('stair.sc.open.drop', { scOpenDrop: '' }, () => { const { opening: _o, ...r } = rec; change(r); })] : []))] : [];
      if (g.group === 'joints') extra.push(...jointsBlock());
      const hint = ['fin', 'stringer', 'hold', 'opening', 'tread', ...(rec.joints ? ['joints'] : [])].includes(g.group) ? [el('p', { className: 'dc-note' }, tr('stair.sc.hint.' + g.group))] : [];
      return fold(g.group, g.open, p, ...extra, ...hint);
    }
    /** The railing: a button until there is one, then its fields. */
    function railGroup() {
      if (!rec.rail) return [fold('rail-rail', true, tr('stair.rl.g.rail'), el('p', { className: 'dc-note' }, tr('stair.rl.none')), el('div', { className: 'dc-actions' }, btn('stair.rl.add', { rlAdd: '' }, () => { opened.set('rail-rail', true); change({ ...rec, rail: railDefaults(rec.rule) }); })))];
      const G = last?.G, list = G ? stretchesOf(G) : [], hole = !!rec.opening && !rec.opening.shaft;
      return railFields({ fold, props, field, named, numIn, numOf, selectIn, textIn, sectionOptions, materialOptions, profileOf, wrong, bad, btn }, { rail: rec.rail, list, opening: hole, slab: hole && list.some((q) => q.of[0] === 'o' && railAt(rec.rail, q.key, null).kind === 'guard'), steel: true, put: (rail) => change({ ...rec, rail }), drop: btn('stair.rl.drop', { rlDrop: '' }, () => { const { rail: _r, ...r } = rec; for (const k of [...bad.keys()]) if (k.startsWith('rail')) bad.delete(k); change(r); }) });
    }
    function fill() {
      const key = document.activeElement?.dataset?.scField, [shape, ...rest] = STAIR_FORM;
      fields.replaceChildren(place(), group(shape), storeysBlock(), ...rest.flatMap((g) => (g.group === 'opening' ? [...landsBlock(), group(g), ...railGroup()] : [group(g)])));
      if (key) fields.querySelector(`[data-sc-field="${key}"]`)?.focus();
    }

    const soon = () => { clearTimeout(timer); asking.replaceChildren(); btnOk.disabled = btnPut.disabled = true; timer = setTimeout(look, WAIT); };
    function look() {
      if (!dlg.isConnected) return;
      const q = clean2(rec), before = last?.G; last = null;
      if (bad.size || !q.ok) { msgs.replaceChildren(...(bad.size ? [...bad.values()].map((b) => line('is-hard', b[1])) : [line('is-hard', tr('stair.sc.bad.field', { name: nameOf(q.error) }))])); out.replaceChildren(); for (const f of Object.values(figs)) f.replaceChildren(); return; }
      const r = q.stair, G = build2(r, { profileOf, steel: steelOf(ST.built?.parts) }), room = roomOf(r, G, { id, parts: ST.built?.parts || [], levels: S().levels, profiles: S().profiles }), probs = [...G.problems, ...room.problems].map(sayProblem);
      last = { rec: r, G, room }; btnOk.disabled = btnPut.disabled = !G.parts.length;
      const word = (p) => tr(p.text, p.fills), seen = new Map(); for (const p of probs) { const w = word(p); if (!seen.has(w)) seen.set(w, !!p.hard); }
      const all = [...seen].sort((a, b) => b[1] - a[1]); msgs.replaceChildren(...told.map((k) => line('is-warn', tr('stair.sc.from.' + k))), ...(all.length ? all.slice(0, 14).map(([w, h]) => line(h ? 'is-hard' : 'is-warn', w)) : [line('is-ok', tr('stair.sc.ok'))]), ...(all.length > 14 ? [line('', tr('stair.sc.more', { n: all.length - 14 }))] : []));
      out.replaceChildren(outList(outRows(r, G, room)), ...railChecks(G), ruleNote(r.rule));
      const shape = (g) => g && JSON.stringify([g.landings.map((l) => [l.id, l.z]), g.storeys.map((x) => x.risers), rec.rail ? stretchesOf(g).map((x) => x.key) : 0]); if (shape(before) !== shape(G)) fill();
      draw();
    }
    const nameOf = (path) => { const k = 'stair.sc.f.' + path, w = tr(k); return w === k ? tr('stair.sc.col.' + path) : w; };
    function draw() {
      if (!last) return; const { G, room, rec: r } = last, n = G.storeys.length; storey = Math.min(storey, n);
      const sel = n > 1 ? [el('label', { className: 'dc-tick' }, tr('stair.sc.pic.storey') + ' ', (() => { const q = selectIn(G.storeys.map((x) => [String(x.n), String(x.n)]), String(storey), (v) => { storey = Number(v); draw(); }); q.dataset.scStoreyPic = ''; return q; })())] : [];
      picks.replaceChildren(...sel, ...['front', 'end'].map((v) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-pressed': String(v === side), dataset: { scSide: v }, onclick: () => { side = v; draw(); } }, tr('stair.sc.pic.' + v))));
      const P = stairPicture(r, G, { storey, side, say: tr, len: lenText, room, profileOf });
      for (const k of ['plan', 'elev']) paint(figs[k], P[k]);
    }
    function paint(fig, { items, box, unit }) {
      const f = (v) => Math.round(v * 10) / 10, pad = unit; fig.replaceChildren(); fig.setAttribute('viewBox', [box[0] - pad, box[1] - pad, box[2] - box[0] + 2 * pad, box[3] - box[1] + 2 * pad].map(f).join(' '));
      for (const i of items) { if (i.k === 'text') { const q = svg('text', { x: f(i.x), y: f(i.y), 'font-size': f(i.h), 'text-anchor': i.anchor, ...(i.turn ? { transform: `rotate(-90 ${f(i.x)} ${f(i.y)})` } : {}), class: `dc-sc-text${i.halo ? ' dc-sc-halo' : ''}${i.c ? ' dc-sc-t-' + i.c : ''}` }); q.textContent = i.s; fig.append(q); } else fig.append(svg(i.k === 'poly' ? 'polygon' : 'polyline', { points: i.pts.map((p) => p.map(f).join(',')).join(' '), class: 'dc-sc-' + i.c, 'vector-effect': 'non-scaling-stroke' })); }
    }

    function ready() { if (!commitBoxes(fields, 'input[type="text"]')) return false; clearTimeout(timer); look(); return !!last?.G.parts.length && !bad.size; }
    function commit() {
      if (!ready()) return;
      if (had && !sure) {
        const now = ST.model.stair(id); if (!now) { print(tr('stair.err.gone')); return; }
        const keys = (ST.built?.parts || []).filter((p) => p.stair === id).map((p) => p.id.slice(id.length + 1)), l = lossesOf(S(), id, keys, last.G.parts.map((p) => p.key));
        if (l.n) { const rows = ['welds', 'marks', 'dims', 'notes'].filter((k) => l[k]).map((k) => line('is-warn', tr('stair.sc.loss.' + k, { n: l[k] })));
          asking.replaceChildren(el('div', { className: 'dc-block dc-gen-ask', role: 'alertdialog', 'aria-label': tr('stair.sc.loss.title') }, el('p', { className: 'dc-sub' }, tr('stair.sc.loss.title')), el('ul', { className: 'dc-msgs' }, ...rows), el('p', { className: 'dc-note' }, tr('stair.sc.loss.note')), el('div', { className: 'dc-actions' }, btn('stair.sc.loss.go', { scGo: '' }, () => { sure = true; commit(); }, 'btn-plot'), btn('gen.ask.cancel', { scCancel: '' }, () => asking.replaceChildren()))));
          asking.querySelector('button')?.focus(); return; }
      }
      const r = structuredClone(last.rec), done = edit(tr(had ? 'app.undo.stair' : 'app.undo.place.stair'), (tx) => { if (!had) return tx.addStair({ ...r, boltStd: true, phase: ST.curPhase }); tx.updateStair(id, { ...r, opening: r.opening || null, lands: r.lands || null, rail: r.rail || null, joints: r.joints || null, ...(r.lv ? {} : { lv: false }) }); return id; });
      if (done === null) return;
      dlg.close(); if (!had) { opts.scRec = null; setTool('select'); setSelection([{ kind: 'stair', id: done }]); }
      print(tr(had ? 'stair.sc.done.edit' : 'stair.sc.done', { id: done, n: last.G.stats.risers, r: lenText(Math.round(last.G.storeys[0].riser * 10) / 10), f: last.G.stats.flights, l: last.G.stats.landings }));
    }

    body.replaceChildren(el('div', { className: 'dc-plant-cols' }, el('div', { className: 'dc-plant-left' }, fields), el('div', { className: 'dc-plant-right' }, msgs, picks, el('figure', { className: 'dc-plant-fig' }, el('figcaption', { className: 'dc-note' }, tr('stair.sc.pic.plan')), figs.plan), el('figure', { className: 'dc-plant-fig' }, el('figcaption', { className: 'dc-note' }, tr('stair.sc.pic.elev')), figs.elev), out)),
      el('div', { className: 'dc-gen-foot' }, asking, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('span', { className: 'dc-note' }, tr('stair.sc.foot')), btn('stair.chk.btn.open', { scStrength: '' }, () => { if (ready()) strength.openCheck({ rec: last.rec, name: had ? markOf(had) : '', save: (r) => { rec = r; sure = false; fill(); look(); return !!last; } }); }), ...(had ? [] : [btnPut]), btnOk)));
    look(); fill(); draw();
    dlg.showModal(); return dlg;
  }

  const own = mountRailDlg({ ...ctx, profileOf, sectionOptions, btn, outList, svg, ruleNote, kgOf });
  function stairBlock(x) {
    if (x.gen === 3) return own.railBlock(x);
    const st = tr('stair.sc.btn.open'), open = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { scOpen: x.id }, onclick: () => openStair({ id: x.id }) }, st);
    if (x.gen !== 2) return [el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { scOpen: x.id }, onclick: () => openStair({ id: x.id }) }, tr('stair.sc.btn.turn')))];
    const G = build2(x, { profileOf, steel: steelOf(ST.built?.parts) }), room = ST.built?.stairRooms?.get(x.id) || roomOf(x, G, { id: x.id, parts: ST.built?.parts || [], levels: S().levels, profiles: S().profiles }), probs = (ST.built?.problems || []).filter((q) => q.ref === x.id);
    const check = btn('stair.chk.btn.open', { scStrength: x.id }, () => { const { id: _i, phase: _p, ...rec } = x; strength.openCheck({ rec, name: markOf(x), save: (r) => edit(tr('app.undo.stair'), (tx) => { tx.updateStair(x.id, { ...r, opening: r.opening || null, lands: r.lands || null, rail: r.rail || null, joints: r.joints || null }); return x.id; }) !== null }); });
    return [el('div', { className: 'dc-actions' }, open, check), outList(outRows(x, G, room)), ...railChecks(G), ...(probs.length ? [el('ul', { className: 'dc-msgs' }, ...probs.map((q) => line(q.hard ? 'is-hard' : 'is-warn', q.text)))] : []), ruleNote(x.rule)];
  }
  function startBlock() {
    const go = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { scNew: '' }, onclick: () => openStair({ rec: opts.scRec ? structuredClone(opts.scRec) : null }) }, tr('stair.sc.btn.new'));
    const alone = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rlNew: '' }, onclick: () => own.openRail({}) }, tr('stair.rl.own.new'));
    if (!opts.scRec) return [el('div', { className: 'dc-actions' }, go, alone), el('p', { className: 'dc-note' }, tr('stair.sc.new.note')), el('p', { className: 'dc-note' }, tr('stair.rl.own.note'))];
    return [el('p', { className: 'dc-note', dataset: { scWaiting: '' } }, tr('stair.sc.put.say')), el('div', { className: 'dc-actions' }, go, btn('stair.sc.put.stop', { scStop: '' }, () => { opts.scRec = null; renderProps(); }))];
  }
  return { openStair, stairBlock, startBlock, beamsBlock: own.beamsBlock };
}
