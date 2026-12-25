/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foot-more-ui.js — in the panel of a footing: its pedestals, the band of its short bars, top mat, laps and the starters of further columns (foot-rec.js), and the button of its
 * reinforcement drawing.
 *
 *   mountFootMore(ui) → { form(f, set) → [nodes] }   set(patch): a change of the footing, one undo step (footing-stair-ui.js); null when it was refused
 *   ui = { el, field, numIn, selectIn, check, print, barGroups() → select groups, label(bar), state(), fy(), stock(), sheet(id) }
 */
import { BARS, FOOTING_DEFAULTS } from './rebar.js';
import { PED_DEFAULTS, LAP_DEFAULTS, MAX_PEDS, MAX_MORE, inFoot, usesMore } from './foot-rec.js';
import { pedestal, pedHeld, matsOf, lapPlan, lowInBends } from './foot-more.js';
import { innerField } from './inner-ties-ui.js';
import { lapStop } from './foot-check.js';
import { bandOf, rowsOf } from './foot-rows.js';
import { t } from './i18n.js';

const NEW_PED = { ...PED_DEFAULTS, ties: { ...PED_DEFAULTS.ties, above: true } };   // one made now has its lowest tie over the bends of the bars; one that copies another stands as that one does
const mm = (v) => String(Math.round(v));

/** The places on a footing where columns stand, in its own axes, and the size of the base plate there. */
export function columnsOn(state, f) {
  const out = [];
  for (const m of state.members) {
    if (m.type !== 'column') continue;
    const q = m.start[2] <= m.end[2] ? m.start : m.end, [x, y] = inFoot(f, q[0], q[1]);
    if (Math.abs(x) > f.L / 2 || Math.abs(y) > f.B / 2 || q[2] < f.top - f.H || q[2] > f.top + 3000 || out.some((c) => Math.hypot(c.x - x, c.y - y) < 1)) continue;
    const c = state.connections.find((k) => k.type === 'baseplate' && k.column === m.id);
    out.push({ x: Math.round(x), y: Math.round(y), plate: c ? Math.max(c.params.length || 0, c.params.width || 0) : 0 });
  }
  return out.sort((a, b) => a.x - b.x || a.y - b.y);
}
/** A pedestal to begin with: under the first column that has none, 50 mm wider than its plate on each side. */
export function newPed(state, f) {
  const c = columnsOn(state, f).find((q) => !(f.peds || []).some((p) => Math.abs(p.x - q.x) < p.w / 2 && Math.abs(p.y - q.y) < p.d / 2)), last = f.peds?.[f.peds.length - 1], { innerDropped, ...base } = structuredClone(last || NEW_PED), bs = BARS.get(f.mat.barX).set === 'bs';
  if (!last && bs) { base.long.bar = 'H20'; base.ties.bar = 'H12'; }
  const size = c?.plate ? Math.ceil((c.plate + 100) / 50) * 50 : 0; if (size) { base.w = base.d = size; }
  const gap = (n, v) => Math.max(2, Math.ceil((v - 2 * base.cover) / 250) + 1);
  if (!last || size) { base.long.nw = gap(0, base.w); base.long.nd = gap(0, base.d); const poor = () => (2 * (base.long.nw + base.long.nd) - 4) * BARS.get(base.long.bar).area < 0.01 * base.w * base.d; for (const b of BARS.get(base.long.bar).set === 'bs' ? ['H20', 'H25', 'H32'] : ['#6', '#7', '#8', '#9']) if (poor() && BARS.has(b) && BARS.get(b).db > BARS.get(base.long.bar).db) base.long.bar = b;   // thicker bars before more of them: room for the rods
    while (poor() && base.long.nw < 10) { base.long.nw++; base.long.nd++; } }
  if (base.ties.inner && (base.long.nw !== last.long.nw || base.long.nd !== last.long.nd)) delete base.ties.inner;   // the bars it names were those of the other one: this one has the usual crossties
  if (c) { base.x = c.x; base.y = c.y; } else if (last) base.x = Math.min(f.L / 2 - base.w / 2, last.x + 2 * last.w);
  return base;
}

export function mountFootMore(ui) {
  const { el, field, numIn, selectIn, check, print } = ui, open = new Set();
  const button = (text, onclick, data, title = '') => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: data, ...(title ? { title } : {}), onclick }, text);
  const fold = (id, key, title, nodes, force = false) => { const d = el('details', { className: 'dc-block', dataset: { footFold: key }, open: force || open.has(id + key) }, el('summary', { className: 'dc-sub' }, title), ...nodes); d.addEventListener('toggle', () => { if (d.open) open.add(id + key); else open.delete(id + key); }); return d; };
  const grid = (...rows) => el('div', { className: 'dc-props' }, ...rows.flat()), bar = (v, go) => selectIn(ui.barGroups(), v, go);

  /** The laps the mats have, each by its name; why there are none. */
  function lapWords(f) {
    const all = matsOf(f).map((m) => [m, lapPlan(f, m)]), has = all.filter(([, p]) => p.at), stop = [...new Set(all.map(([m, p]) => lapStop(f, m, p)).filter(Boolean).map((x) => t(...x)))];
    const list = (apart) => [...new Set(has.filter(([, p]) => p.apart === apart).map(([m, p]) => t(m.key[0] === 'u' ? 'foot.sheet.upper-half' : 'foot.sheet.lower-half') + ' ' + ui.label(m.b.name) + ' ' + mm(p.len) + (p.clause ? ' (' + p.clause + ')' : '')))].join(', ');
    return [...[true, false].filter(list).map((apart) => t(apart ? 'foot.lap.says' : 'foot.lap.beside', { list: list(apart) })), ...stop].join(' ') || t('foot.lap.short');
  }

  function form(f, set) {
    const out = [], id = f.id, put = (patch) => set(usesMore({ ...f, ...patch }) && f.fy === undefined ? { ...patch, fy: ui.fy() } : patch), num = (key, v, go, o) => field(t('foot.f.' + key), numIn(v, go, o));
    const list = (key) => ({ at: (i, patch) => put({ [key]: f[key].map((p, k) => (k === i ? { ...p, ...patch } : p)) }), out: (i) => put({ [key]: f[key].length > 1 ? f[key].filter((_, k) => k !== i) : null }) });

    // the pedestals
    const P = list('peds'), peds = (f.peds || []).map((p, i) => {
      const G = pedestal(f, p), long = (patch) => P.at(i, { long: { ...p.long, ...patch } }), ties = (patch) => P.at(i, { ties: { ...p.ties, ...patch } });
      const few = p.ties.above ? p.ties.low - G.zs.low.length : 0, notes = [t('foot.ped.has', { n: G.n, bar: ui.label(p.long.bar), pct: (G.As / G.Ag * 100).toFixed(2), ties: G.zs.low.length + G.zs.main.length + G.zs.top.length, top: G.zs.top.length })]; if (G.lap) notes.push(G.lap.req ? t('foot.ped.lap', { len: mm(G.lap.len), req: mm(G.lap.req), clause: G.lap.clause }) : t('foot.ped.lap-none', { len: mm(G.lap.len) })); if (few > 0) notes.push(t('foot.ped.low-few', { n: G.zs.low.length, of: p.ties.low }));
      return fold(id, 'ped' + i, t('foot.ped.name', { n: i + 1, size: [p.w, p.d, p.h].map(mm).join(' × ') }), [grid(num('px', p.x, (v) => P.at(i, { x: v })), num('py', p.y, (v) => P.at(i, { y: v })), num('w', p.w, (v) => P.at(i, { w: v }), { min: 150 }), num('d', p.d, (v) => P.at(i, { d: v }), { min: 150 }), num('h', p.h, (v) => P.at(i, { h: v }), { min: 100 }), num('cover', p.cover, (v) => P.at(i, { cover: v }), { min: 20 }),
        field(t('foot.f.long'), bar(p.long.bar, (v) => long({ bar: v }))), num('nw', p.long.nw, (v) => long({ nw: v }), { min: 2, step: 1 }), num('nd', p.long.nd, (v) => long({ nd: v }), { min: 2, step: 1 }),
        field(t('foot.f.join'), selectIn([['one', t('foot.join.one')], ['lap', t('foot.join.lap')]], p.long.join, (v) => long({ join: v }))), p.long.join === 'lap' ? num('ped-lap', p.long.lap, (v) => long({ lap: v }), { min: 0 }) : [],
        field(t('foot.f.tie'), bar(p.ties.bar, (v) => ties({ bar: v }))), num('tie-s', p.ties.s, (v) => ties({ s: v }), { min: 40 }), field(t('foot.f.tie-hook'), selectIn([['135', '135°'], ['90', '90°']], String(p.ties.hook), (v) => ties({ hook: Number(v) }))),
        num('tie-top', p.ties.top, (v) => ties({ top: v }), { min: 0, step: 1 }), num('tie-low', p.ties.low, (v) => ties({ low: v }), { min: 0, step: 1 }),
        innerField(ui, { id: 'dc-foot-inner' + i, label: t('foot.f.cross'), inner: p.ties.inner || (p.ties.cross ? { k: 'rule' } : null), nw: p.long.nw, nd: p.long.nd, w: p.w, d: p.d, gaps: [G.gapW, G.gapD], bars: G.n, state: pedHeld(p, G), checked: G.code === 'aci',
          set: (v) => { const usual = !v || (v.k === 'rule' && !v.ends); P.at(i, { ties: { ...p.ties, cross: !!v, inner: usual ? undefined : v }, innerDropped: undefined }); } })),   // none or the usual ones are written as they always were; what was lost of a choice goes with the next one
        el('p', { className: 'dc-note' }, notes.join(' ')), el('div', { className: 'dc-actions' }, ...(!p.ties.above && lowInBends(p, G) > 0.5 ? [button(t('foot.ped.low-up'), () => ties({ above: true }), { footPedLowUp: String(i) })] : []), ...(p.innerDropped ? [button(t('bar2.keep-inner'), () => P.at(i, { innerDropped: undefined }), { footPedInnerOk: String(i) })] : []), button(t('foot.ped.remove'), () => P.out(i), { footPedOut: String(i) }))], false);
    });
    const addPed = () => {
      const p = newPed(ui.state(), f), s = f.starters, cols = columnsOn(ui.state(), f), inside = s.on && ((Math.abs(p.x) < p.w / 2 && Math.abs(p.y) < p.d / 2) || (cols.length > 0 && !cols.some((c) => Math.hypot(c.x, c.y) < 300))), n = (f.peds || []).length; open.add(id + 'peds').add(id + 'ped' + n);
      if (put({ peds: [...(f.peds || []), p], ...(inside ? { starters: { on: false } } : {}) }) !== null) print(t(inside ? 'foot.ped.added-off' : 'foot.ped.added', { n: n + 1 }));
    };
    out.push(fold(id, 'peds', t('foot.ped.title') + (peds.length ? ' (' + peds.length + ')' : ''), [...peds, ...(peds.length ? [] : [el('p', { className: 'dc-note' }, t('foot.ped.none'))]), el('div', { className: 'dc-actions' }, ...(peds.length < MAX_PEDS ? [button(t('foot.ped.add'), addPed, { footPedAdd: '' })] : []))]));

    // the short bars closer together under the column
    const B = bandOf(f), R = f.band && !B.why ? rowsOf(f, B.along) : null;
    if (f.band || !B.why) out.push(fold(id, 'band', t('foot.band.title') + (f.band ? ' ✓' : ''), [grid(field(t('foot.band.on'), check(!!f.band, (v) => { open.add(id + 'band'); put({ band: v || null }); }))),
      el('p', { className: 'dc-note' }, R ? t('foot.band.says', { n: R.zones[R.band.zone].n, all: R.n, wide: mm(B.wide), way: B.along === 'x' ? 'L' : 'B', list: R.zones.map((z) => z.n + ' @' + mm(z.s)).join(' + ') }) : B.why ? t('foot.warn.band-' + B.why) : t('foot.band.none', { pct: mm(B.share * 100), wide: mm(B.wide), way: B.along === 'x' ? 'L' : 'B' }))]));

    // the top mat
    const u = f.upper, up = (patch) => put({ upper: { ...u, ...patch } });
    out.push(fold(id, 'upper', t('foot.upper.title') + (u ? ' ✓' : ''), [grid(field(t('foot.upper.on'), check(!!u, (v) => { open.add(id + 'upper'); put({ upper: v ? { barX: f.mat.barX, sX: f.mat.sX, barY: f.mat.barY, sY: f.mat.sY } : null }); })), ...(u ? [field(t('foot.f.ux'), bar(u.barX, (v) => up({ barX: v }))), num('usx', u.sX, (v) => up({ sX: v }), { min: 50 }), field(t('foot.f.uy'), bar(u.barY, (v) => up({ barY: v }))), num('usy', u.sY, (v) => up({ sY: v }), { min: 50 })] : [])), ...(u ? [el('p', { className: 'dc-note' }, t('foot.upper.note'))] : [])]));

    // laps by the stock length
    const l = f.lap, lap = (patch) => put({ lap: { ...l, ...patch } }), says = l ? lapWords(f) : '';
    out.push(fold(id, 'lap', t('foot.lap.title') + (l ? ' ✓' : ''), [grid(field(t('foot.lap.on'), check(!!l, (v) => { open.add(id + 'lap'); put({ lap: v ? { ...LAP_DEFAULTS, stock: ui.stock() } : null }); })), ...(l ? [num('stock', l.stock, (v) => lap({ stock: v }), { min: 3000 }), num('lap', l.len, (v) => lap({ len: v }), { min: 0 })] : [])), el('p', { className: 'dc-note' }, l ? says : t('foot.lap.none'))]));

    // starters of further columns
    const M = list('more'), more = (f.more || []).map((s, i) => fold(id, 'more' + i, t('foot.more.name', { n: i + 1, x: mm(s.x), y: mm(s.y) }), [grid(num('px', s.x, (v) => M.at(i, { x: v })), num('py', s.y, (v) => M.at(i, { y: v })), field(t('app.foot.bar'), bar(s.bar, (v) => M.at(i, { bar: v }))), ...['nx', 'ny'].map((k) => field(t('app.foot.' + k), numIn(s[k], (v) => M.at(i, { [k]: v }), { min: 1, step: 1 }))), ...['sx', 'sy'].map((k) => field(t('app.foot.' + k), numIn(s[k], (v) => M.at(i, { [k]: v }), { min: 50 }))), field(t('app.foot.projection'), numIn(s.projection, (v) => M.at(i, { projection: v }), { min: 0 })), field(t('app.foot.hook'), check(s.hook, (v) => M.at(i, { hook: v })))),
      el('div', { className: 'dc-actions' }, button(t('foot.more.remove'), () => M.out(i), { footMoreOut: String(i) }))]));
    const addMore = () => {
      const { on, ...s } = f.more?.[f.more.length - 1] || f.starters || FOOTING_DEFAULTS.starters, has = [...(f.starters.on ? [{ x: 0, y: 0 }] : []), ...(f.more || []), ...(f.peds || [])], at = columnsOn(ui.state(), f).find((c) => !has.some((q) => Math.hypot(q.x - c.x, q.y - c.y) < 100)) || { x: Math.round(f.L / 4), y: 0 }, n = (f.more || []).length; open.add(id + 'more').add(id + 'more' + n);
      put({ more: [...(f.more || []), { ...s, x: at.x, y: at.y }] });
    };
    out.push(fold(id, 'more', t('foot.more.title') + (more.length ? ' (' + more.length + ')' : ''), [...more, el('div', { className: 'dc-actions' }, ...(more.length < MAX_MORE ? [button(t('foot.more.add'), addMore, { footMoreAdd: '' }, t('foot.more.add.title'))] : []))]));
    if (usesMore(f)) out.push(grid(num('fy', f.fy, (v) => set({ fy: v }), { min: 200 })));
    out.push(el('div', { className: 'dc-actions' }, button(t('foot.sheet.open'), () => ui.sheet(id), { footSheet: '' })));
    return out;
  }
  return { form };
}
