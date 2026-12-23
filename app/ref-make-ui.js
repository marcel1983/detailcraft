/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-make-ui.js — grid lines and members from the lines of a background: the lines are clicked, taken by layer or by a box of two corners; the list says what each would be and what is
 * refused and why; nothing is made before the button, and it is one step to undo. Grid lines go to the first grid, or make a further one, straight or radial (ref-grid.js). mountRefMake(ctx) → { start(r, what), active(r), panel(r, flat), toggle(i), which(lines) → line, box(b), stop() }
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { gridRows, memberRows, profileIn } from './ref-make.js';
import { gridKind, furtherGrid } from './ref-grid.js';
import { CURVE } from './ref-flat.js';
import { gridTurnAt, gridsOf, cleanGrid, gridFault } from './grids.js';
import { layerShown, lieOn } from './ref-rec.js';
import { getProfile } from './profiles.js';
import { defaultsFor } from './model.js';

const MOST = 3000, SHOWN = 200;
export function mountRefMake(ctx) {
  const { ST, print, btn } = ctx; let now = null, serial = 0;   // { id, what, lines: Set, not: Set of rows left out, label: Map, prof: Map, type, profile, snap, place, as ('' = by what the lines look like), name, level (only the one it lies on), layers: Set taken whole }
  const paint = () => ctx.layer()?.mark(now && ctx.rec(now.id), now ? [...now.lines] : null);
  function start(r, what) {
    if (what === 'grids' && lieOn(r).kind !== 'level') { print(tr('bg.make.no.grid-plane')); return; }
    now = { id: r.id, what, lines: new Set(), not: new Set(), label: new Map(), prof: new Map(), type: 'auto', profile: '', snap: 0, place: 'all', as: '', name: '', level: false, layers: new Set() }; ctx.setJob({ kind: 'lines', id: r.id }); paint(); ctx.again();
  }
  function stop() { if (!now) return; now = null; paint(); }
  function done() { stop(); ctx.setTool('select'); ctx.again(); }
  function toggle(i) { if (!now) return; if (now.lines.has(i)) now.lines.delete(i); else if (now.lines.size >= MOST) { print(tr('bg.make.many', { max: MOST })); return; } else now.lines.add(i); paint(); print(tr('bg.make.chosen', { n: now.lines.size })); ctx.again(); }
  /** Of the lines that run one over the other: one that is chosen (the click takes it away), else the longest for grid lines and the shortest for members (a beam drawn on its grid line). */
  function which(list) {
    const f = now && ctx.store.look(ctx.rec(now.id)).flat; if (!f || list.length < 2) return list[0]; const on = list.find((i) => now.lines.has(i)); if (on !== undefined) return on;
    const len = (i) => Math.hypot(f.xy[4 * i + 2] - f.xy[4 * i], f.xy[4 * i + 3] - f.xy[4 * i + 1]) * (now.what === 'grids' ? -1 : 1); return [...list].sort((a, b) => len(a) - len(b))[0];
  }
  function add(list) { const n = list.filter((i) => !now.lines.has(i)); if (now.lines.size + n.length > MOST) { print(tr('bg.make.many', { max: MOST })); return; } for (const i of n) now.lines.add(i); paint(); print(tr('bg.make.chosen', { n: now.lines.size })); ctx.again(); }
  function box(b) { if (!now) return; const ix = ctx.store.index(ctx.rec(now.id)), got = ix ? ix.inBox(b) : []; ctx.setJob({ kind: 'lines', id: now.id }); add(got); }
  const row = (label, n) => { n.id = 'dc-bgm-' + (++serial); return el('div', { className: 'dc-bg-row' }, el('label', { for: n.id }, label), el('div', {}, n)); };
  const pick = (opts, v, f, data) => { const s = el('select', { className: 'dc-select', dataset: data }, ...opts.map(([a, b]) => el('option', { value: a }, b))); s.value = v; s.addEventListener('change', () => { f(s.value); ctx.again(); }); return s; };
  const p1 = (p) => p.map((v) => Math.round(v)).join(', ');
  function panel(r, flat) {
    serial = 0; const st = ST.model.state, n = now, lines = [...n.lines].filter((i) => i < flat.n), grids = n.what === 'grids', out = [el('p', { className: 'dc-sub' }, tr(grids ? 'bg.grids' : 'bg.members')), el('p', { className: 'dc-note' }, tr(grids ? 'bg.make.how.grids' : 'bg.make.how.members'))];
    const num = new Uint32Array(flat.layers.length); for (let i = 0; i < flat.n; i++) if (!flat.flag[i]) num[flat.lay[i]]++;
    const lay = pick([['', tr('bg.make.layer.choose')], ...flat.layers.map((l, i) => [String(i), l, num[i]]).filter((x) => x[2] && layerShown(r, x[1])).map(([v, l, c]) => [v, (l.name || tr('bg.layer.none')) + ' (' + c + ')'])], '', () => {}, { bgTakeLayer: '' }); lay.addEventListener('change', () => { if (lay.value === '') return; const k = Number(lay.value), o = []; for (let i = 0; i < flat.n; i++) if (flat.lay[i] === k && !flat.flag[i]) o.push(i); n.layers.add(k); add(o); });
    const job = ctx.jobOf(); out.push(el('div', { className: 'dc-bg-acts' }, el('span', { dataset: { bgChosen: String(lines.length) } }, tr('bg.make.chosen', { n: lines.length })), row(tr('bg.make.layer'), lay), btn(tr('bg.make.click'), () => ctx.setJob({ kind: 'lines', id: r.id }), { on: job?.kind === 'lines', data: { bgTakeClick: '' } }), btn(tr('bg.make.box'), () => ctx.setJob({ kind: 'box', id: r.id }), { on: job?.kind === 'box', data: { bgTakeBox: '' } }), btn(tr('bg.make.clear'), () => { n.lines.clear(); n.not.clear(); n.layers.clear(); n.label.clear(); paint(); ctx.again(); }, { off: !lines.length, data: { bgTakeNone: '' } }), btn(tr('bg.make.leave'), done, { link: true, data: { bgLeave: '' } })));
    out.push(...(grids ? gridPart(r, flat, lines, st) : memberPart(r, flat, lines, st))); return out;
  }
  const refusals = (no) => { const m = new Map(); for (const x of no) m.set(x.why, (m.get(x.why) || 0) + (x.n || 1)); return m.size ? [el('ul', { className: 'dc-bg-notes', dataset: { bgRefused: '' } }, ...[...m].map(([k, c]) => el('li', {}, tr('bg.make.refused', { n: c, why: tr('bg.make.no.' + k) }))))] : []; };
  const tick = (key, label) => { const i = el('input', { type: 'checkbox', checked: !now.not.has(key), 'aria-label': label }); i.addEventListener('change', () => { if (i.checked) now.not.delete(key); else now.not.add(key); ctx.again(); }); return i; };
  const table = (cols, rows) => el('table', { className: 'dc-table', dataset: { bgRows: '' } }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, ''), ...cols.map((c) => el('th', { scope: 'col' }, tr('bg.make.col.' + c))))), el('tbody', {}, ...rows));
  /** The lines chosen, and the arcs of the layers taken whole: they are the rings of a radial grid, and nothing in the first one. */
  function withArcs(flat, lines) { if (!now.layers.size) return lines; const have = new Set(lines), out = [...lines]; for (let i = 0; i < flat.n && out.length < 4 * MOST; i++) if (flat.flag[i] === CURVE && now.layers.has(flat.lay[i]) && !have.has(i)) out.push(i); return out; }
  function gridPart(r, flat, lines, st) {
    const arcs = withArcs(flat, lines), as = now.as || (lines.length ? gridKind(r, flat, arcs) : 'main'), to = row(tr('bg.make.as'), pick([['main', tr('bg.make.as.main')], ['rect', tr('bg.make.as.rect')], ['radial', tr('bg.make.as.radial')]], as, (v) => { now.as = v; now.not.clear(); now.label.clear(); }, { bgAs: '' }));
    return [to, ...(as === 'main' ? firstPart(r, flat, lines, st) : furtherPart(r, flat, arcs, st, as, new Set(lines)))];
  }
  function furtherPart(r, flat, lines, st, kind, own) {
    const n = now, F = furtherGrid(st, r, flat, lines, kind), rad = kind === 'radial', name = (g) => n.label.get(g.key) ?? g.label, use = F.rows.filter((g) => !n.not.has(g.key)), out = [];
    if (!n.name) { const taken = new Set((st.moreGrids || []).map((g) => g.name.toUpperCase())); let k = 2; while (taken.has('G' + k)) k++; n.name = 'G' + k; }
    const nm = el('input', { type: 'text', className: 'dc-input', maxLength: 8, value: n.name, dataset: { bgGridName: '' }, autocomplete: 'off' }); nm.addEventListener('change', () => { n.name = nm.value.trim(); ctx.again(); });
    const L = st.levels.find((l) => Math.abs(l.z - lieOn(r).z) < 0.5); out.push(row(tr('grids.f.name'), nm));
    if (L && st.levels.length > 1) out.push(row(tr('grids.f.levels'), pick([['all', tr('bg.make.levels.all')], ['one', tr('bg.make.levels.one', { name: L.name })]], n.level ? 'one' : 'all', (v) => { n.level = v === 'one'; }, { bgGridLevels: '' })));
    if (F.grid) out.push(el('p', { className: 'dc-note', dataset: { bgGridAt: '' } }, tr(rad ? 'bg.make.found.radial' : 'bg.make.found.rect', { x: String(F.grid.at[0]), y: String(F.grid.at[1]), turn: String(+F.grid.turn.toFixed(3)), cross: String(+(F.grid.cross ?? 90).toFixed(3)) })));
    if (F.rows.length) out.push(table(['axis', rad ? 'from' : 'at', 'label', 'read'], F.rows.map((g) => { const i = el('input', { type: 'text', className: 'dc-input', maxLength: 8, value: name(g), 'aria-label': tr('bg.make.col.label'), dataset: { bgLabel: g.key } }); i.addEventListener('change', () => { n.label.set(g.key, i.value.replace(/[\s,]+/g, '').slice(0, 8)); ctx.again(); }); return el('tr', {}, el('td', {}, tick(g.key, name(g))), el('td', {}, tr(rad ? 'bg.make.axis.' + (g.axis === 'x' ? 'ray' : 'ring') : 'bg.make.axis.' + g.axis + '.more')), el('td', { className: 'n' }, rad && g.axis === 'x' ? +g.at.toFixed(3) + '°' : g.at + ' mm'), el('td', {}, i), el('td', {}, g.read ? tr('bg.make.read', { s: g.read }) : tr('bg.make.unread'), g.off ? ' ' + tr('bg.make.line-off', { d: g.off }) : '', g.had ? ' ' + tr('bg.make.had', { label: g.had }) : '')); })));   // i18n-ignore: numbers with their unit
    out.push(...refusals(F.no.filter((q) => q.why !== 'grid-ring' || own.has(q.i))));   // the bubbles of a layer taken whole are no news
    const pickRows = (a) => use.filter((g) => g.axis === a).map((g) => ({ label: name(g), at: g.at })), next = F.grid && { ...F.grid, name: n.name, x: pickRows('x'), y: pickRows('y'), ...(n.level && L ? { levels: [L.name] } : {}) }, off = Math.max(0, ...use.map((g) => g.off));
    let bad = !lines.length ? '' : F.why ? tr('bg.make.no.' + F.why) : ''; if (next && !bad) { const c = cleanGrid(next, st.levels.map((l) => l.name)); if (c.why) bad = gridFault(c); else if ((st.moreGrids || []).some((g) => g.name.toLowerCase() === c.grid.name.toLowerCase())) bad = tr('grids.err.name-twice', { name: c.grid.name }); }
    if (off > 1) out.push(el('p', { className: 'dc-bg-warn', dataset: { bgLineOff: '' } }, tr('bg.make.line-off.all', { d: off })));
    if (bad) out.push(el('p', { className: 'dc-bg-warn', role: 'alert' }, bad));
    out.push(btn(tr('bg.make.do.further', { n: use.length }), () => { const id = ctx.edit(tr('grids.undo.add'), (tx) => tx.putGrid(next)); if (!id) return; done(); const G = gridsOf(ST.model.state).find((g) => g.id === id); print(tr(G.pre ? 'grids.done.named' : 'grids.done', { name: G.name, line: G.pre + G.x[0].label })); }, { main: true, off: !next || !!bad, data: { bgDo: '' } })); return out;
  }
  function firstPart(r, flat, lines, st) {
    const n = now, G = gridRows(st, r, flat, lines), all = [...G.x, ...G.y], key = (g) => g.axis + g.at, name = (g) => n.label.get(key(g)) ?? g.label, use = all.filter((g) => !n.not.has(key(g)) && !(n.place === 'add' && g.had));
    const out = [row(tr('bg.make.place'), pick([['all', tr('bg.make.place.all')], ['add', tr('bg.make.place.add')]], n.place, (v) => { n.place = v; }, { bgPlaceHow: '' }))];
    if (all.length) out.push(table(['axis', 'at', 'label', 'read'], all.map((g) => { const i = el('input', { type: 'text', className: 'dc-input', maxLength: 8, value: name(g), 'aria-label': tr('bg.make.col.label'), dataset: { bgLabel: key(g) } }); i.addEventListener('change', () => { n.label.set(key(g), i.value.replace(/[\s,]+/g, '').slice(0, 8)); ctx.again(); }); return el('tr', {}, el('td', {}, tick(key(g), name(g))), el('td', {}, tr('bg.make.axis.' + g.axis)), el('td', { className: 'n' }, String(g.at)), el('td', {}, i), el('td', {}, g.read ? tr('bg.make.read', { s: g.read }) : tr('bg.make.unread'), g.had ? ' ' + tr(n.place === 'add' ? 'bg.make.had.skip' : 'bg.make.had', { label: g.had }) : '')); })));
    out.push(...refusals(G.no));
    const axisOf = (a) => { const mine = use.filter((g) => g.axis === a).map((g) => ({ label: name(g), at: g.at })), old = st.grids[a]; return (n.place === 'add' ? [...old.map((g) => ({ ...g })), ...mine] : mine.length ? mine : old.map((g) => ({ ...g }))).sort((p, q) => p.at - q.at); }, next = { x: axisOf('x'), y: axisOf('y') }; let bad = '';
    for (const a of ['x', 'y']) { const L = next[a].map((g) => g.label); if (L.some((s) => !s)) bad = tr('bg.make.err.empty'); else if (new Set(L).size !== L.length) bad = tr('bg.make.err.twice', { label: L.find((s, i) => L.indexOf(s) !== i) }); else if (L.length > 60) bad = tr('model.err.grid-max', { max: 60 }); }
    if (n.place === 'all' && use.length) for (const a of ['x', 'y']) if (!use.some((g) => g.axis === a) && st.grids[a].length) out.push(el('p', { className: 'dc-note' }, tr('bg.make.other.' + a)));
    if (bad) out.push(el('p', { className: 'dc-bg-warn', role: 'alert' }, bad));
    out.push(btn(tr('bg.make.do.grids', { n: use.length }), () => { if (ctx.edit(tr('bg.undo.grids'), (tx) => { tx.setGrids(next); return true; })) { const c = use.length; done(); print(tr('bg.make.done.grids', { n: c })); } }, { main: true, off: !use.length || !!bad, data: { bgDo: '' } })); return out;
  }
  function memberPart(r, flat, lines, st) {
    const n = now, M = memberRows(st, r, flat, lines, { type: n.type, profile: '', snap: n.snap }), key = (m) => 'm' + m.i, known = (s) => profileIn(s, st.profiles)?.name || '', prof = (m) => n.prof.get(key(m)) || m.profile || n.profile || defaultsFor(m.type).profile;
    const all = el('input', { type: 'text', className: 'dc-input', value: n.profile, placeholder: tr('bg.make.profile.default'), dataset: { bgProfile: '' }, autocomplete: 'off' }); all.addEventListener('change', () => { const s = all.value.trim(); if (s && !known(s)) { print(tr('model.err.profile-unknown', { name: s })); all.setAttribute('aria-invalid', 'true'); return; } n.profile = known(s); ctx.again(); });
    const out = [row(tr('bg.make.type'), pick([['auto', tr(lieOn(r).kind === 'level' ? 'bg.make.type.auto.flat' : 'bg.make.type.auto.up')], ...['beam', 'column', 'brace'].map((k) => [k, tr('bg.make.type.' + k)])], n.type, (v) => { n.type = v; }, { bgType: '' })), row(tr('bg.make.profile'), all), row(tr('bg.make.snap'), ctx.numIn(n.snap, (v) => { n.snap = v; ctx.again(); }, { min: 0, max: 600 }))]; const off = M.rows.flatMap((m) => m.notes.filter((q) => q.key === 'near').map((q) => q.d));
    if (off.length) out.push(el('p', { className: 'dc-bg-warn', dataset: { bgOff: '' } }, tr('bg.make.off', { n: off.length, d: Math.ceil(Math.max(...off)) })));
    if (M.rows.length) out.push(table(['type', 'profile', 'read', 'from', 'to', 'notes'], M.rows.slice(0, SHOWN).map((m) => { const i = el('input', { type: 'text', className: 'dc-input', value: prof(m), 'aria-label': tr('bg.make.col.profile'), dataset: { bgRowProfile: String(m.i) }, autocomplete: 'off' }); i.addEventListener('change', () => { const k = known(i.value); if (!k) { i.setAttribute('aria-invalid', 'true'); print(tr('model.err.profile-unknown', { name: i.value.trim() })); return; } n.prof.set(key(m), k); ctx.again(); }); return el('tr', {}, el('td', {}, tick(key(m), prof(m))), el('td', {}, tr('bg.make.type.' + m.type)), el('td', {}, i), el('td', {}, m.read ? tr('bg.make.read', { s: m.read }) : tr('bg.make.unread.profile')), el('td', {}, p1(m.start)), el('td', {}, p1(m.end)), el('td', {}, [...new Set(m.notes.map((q) => tr('bg.make.note.' + q.key, { d: q.d })))].join(', '))); })));
    if (M.rows.length > SHOWN) out.push(el('p', { className: 'dc-note' }, tr('bg.make.more', { n: M.rows.length - SHOWN }))); out.push(...refusals(M.no));
    const use = M.rows.filter((m) => !n.not.has(key(m))), guess = use.filter((m) => !m.read && !n.prof.has(key(m)) && !n.profile).length; if (guess) out.push(el('p', { className: 'dc-bg-warn', dataset: { bgGuess: '' } }, tr('bg.make.guess', { n: guess })));
    out.push(btn(tr('bg.make.do.members', { n: use.length }), () => { const ids = ctx.edit(tr('bg.undo.members'), (tx) => use.map((m) => { const d = defaultsFor(m.type); return tx.addMember({ type: m.type, profile: prof(m), material: materialFor(prof(m), d), start: m.start, end: m.end, position: d.position, phase: ST.curPhase, ...(m.type === 'column' && ST.gridTurn !== false && gridTurnAt(st, m.start) ? { rotation: gridTurnAt(st, m.start).turn } : {}) }); })); if (!ids) return; done(); ctx.setSelection(ids.map((id) => ({ kind: 'member', id }))); print(tr('bg.make.done.members', { n: ids.length })); }, { main: true, off: !use.length, data: { bgDo: '' } })); return out;
  }
  /** The usual steel of a section: that of the default of its kind of shape. */
  function materialFor(name, d) { const k = getProfile(name, ST.model.state.profiles)?.kind; return /^(HSS|RHS|TUBE|PIPE|CHS)/i.test(name) || k === 'HSS' ? defaultsFor('brace').material : k === 'W' || k === 'I' ? defaultsFor('beam').material : /^(L|2L|C|MC|PL)\d/i.test(name) ? 'A36' : d.material; }
  return { start, active: (r) => now?.id === r.id, panel, toggle, which, box, stop };
}
