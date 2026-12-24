/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-list-ui.js — "My connections": those of the project and those kept on this computer, with what can be done with each; and the page that puts one at
 * many joints at once, saying beforehand where it cannot go and why.
 *
 *   mountOwnList(ctx) → { open(id to put at joints | null) }
 *   ctx: { ST, print, edit, ask, root, restoreFocus, setSelection, selected, download, fileHost, storage, joint(conn), openEditor(o), saveMarked() }
 */
import { newOne } from './conn-kinds.js';
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { placeType, sameOwn } from './own-def.js';
import { useCount } from './own-use.js';
import { fromModel, libraryText, readLibrary, readKept, keep, forget, compareOwn, takeIn } from './own-library.js';
import { sampleBase, tryAt, placesFor, saysAt, titleOf } from './own-trial.js';
import { jointPicture, bestSide } from './own-picture.js';
import { drawJoint } from './own-picture-ui.js';
import { groupPlaces } from './own-edit-try.js';

const small = (tried) => jointPicture(tried, { yaw: bestSide(tried).yaw });
export function mountOwnList(ctx) {
  const { ST, print, root } = ctx, btn = (label, onclick, more = {}) => el('button', { type: 'button', className: (more.main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc' + (more.danger ? ' btn-danger' : ''), disabled: !!more.off, title: more.title, dataset: more.data || {}, onclick }, label);
  const pics = new Map();   // the small picture of each, by its uid and content
  function thumb(own, profiles) {
    const k = own.uid + ':' + own.rev + ':' + JSON.stringify(own).length, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'dc-own-thumb'); svg.setAttribute('aria-hidden', 'true');
    if (!pics.has(k)) { let p = null; try { const b = sampleBase({ ...ST.model.state, profiles }, own); p = b && small(tryAt(b, own)); } catch { /* no picture then */ } pics.set(k, p); }
    drawJoint(svg, pics.get(k)); return svg;
  }
  function open(placing = null) {
    let page = placing ? { id: placing } : null, ids = null, off = new Set(), side = 0, told = { key: '', map: null }, seen = new Set();   // seen: places whose tick was set once from what is said there
    const msg = el('p', { className: 'dc-own-msg', role: 'status', dataset: { ownListMsg: '' } }), body = el('div', { className: 'dc-own-listbody dlg-body-cc' }), h = el('h2', { className: 'dc-h', id: 'dc-ownl-h' }), foot = el('div', { className: 'dc-dlg-foot dlg-foot-cc' });
    const dlg = el('dialog', { className: 'dc-dialog dc-own-list', 'aria-labelledby': 'dc-ownl-h', dataset: { ownList: '' } }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, h, el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('own.ed.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), body, msg, foot));
    const say = (s, bad = false) => { msg.textContent = s; msg.classList.toggle('is-bad', bad); };
    const change = (label, fn) => { try { const r = ST.model.change(label, fn); return r === undefined ? true : r; } catch (e) { say(e.message || String(e), true); return null; } };
    const store = (fn) => { try { fn(); return true; } catch (e) { say(e.message || String(e), true); return false; } };
    const lib = () => readKept(ctx.storage()), projects = () => ST.model.state.ownConns || [];
    async function save(l, name) { if (await ctx.download(name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-') + '.json', libraryText(l), 'application/json')) say(tr('own.lib.saved', { n: l.list.length })); }
    async function load() {
      let files; try { files = await ctx.fileHost().openFile({ types: [{ description: tr('own.lib.kind'), extensions: ['.json'] }] }); } catch (e) { say(tr('file.open.failed', { error: e.message || String(e) }), true); return; } if (!files?.[0]) return;
      if (files[0].size > 2.5 * 1048576) { say(tr('own.lib.big', { max: 2 }), true); return; }
      let got; try { got = readLibrary(await files[0].text()); } catch (e) { say(e.message, true); return; }
      if (!got.list.length) { say(tr('own.lib.none', { dropped: got.dropped }), true); return; }
      const r = change(tr('own.undo.load'), (tx) => takeIn(tx, got)); if (!r) return; draw(); say([tr('own.lib.loaded', { n: r.ids.size }), got.dropped ? tr('own.warn.dropped', { n: got.dropped }) : '', ...r.left].filter(Boolean).join(' '), !!(got.dropped || r.left.length));
    }
    function card(own, profiles, where, ...acts) { return el('li', { className: 'dc-own-item', dataset: { ownItem: own.name } }, thumb(own, profiles), el('div', {}, el('strong', {}, own.name), el('p', { className: 'dc-note' }, [tr('own.place.' + own.place), titleOf(own) && tr('own.ed.made', { on: titleOf(own) }), where].filter(Boolean).join(' ')), el('div', { className: 'dc-actions' }, ...acts))); }
    function list() {
      h.textContent = tr('own.list'); const mine = projects(), L = lib(), st = ST.model.state, out = [el('p', { className: 'dc-note' }, tr('own.list.note') + ' ' + tr('own.strength')), el('h3', { className: 'dc-sub' }, tr('own.list.project'))];
      if (!mine.length) out.push(el('p', { className: 'dc-note' }, tr('own.list.project.none')));
      out.push(el('ul', { className: 'dc-own-items' }, ...mine.map((d) => { const n = useCount(st, d.id), k = L.list.find((x) => x.uid === d.uid); return card(d, st.profiles, tr('own.list.used', { n }) + (k ? ' ' + tr(sameOwn(k, d) ? 'own.list.kept' : 'own.list.kept-other') : ''),
        btn(tr('own.put'), () => { page = { id: d.id }; ids = null; off.clear(); seen.clear(); side = 0; say(''); draw(); }, { main: true, data: { ownPut: d.id } }), btn(tr('own.change'), () => { dlg.close(); ctx.openEditor({ own: d, id: d.id }); }, { data: { ownChange: d.id } }),
        btn(tr('own.copy'), () => { dlg.close(); const { id: _, uid, rev, ...x } = structuredClone(d); ctx.openEditor({ own: { ...x, name: x.name }, dirty: true }); }, { data: { ownDup: d.id } }), btn(tr('own.keep'), () => { let r; if (store(() => { r = keep(ctx.storage(), ST.model.state, d.id); })) { draw(); say(tr('own.keep.' + r, { name: d.name })); } }, { off: !!k && sameOwn(k, d), data: { ownKeep: d.id } }),
        btn(tr('own.export'), () => void save(fromModel(ST.model.state, [d.id]), d.name), { data: { ownExport: d.id } }), btn(tr('own.ed.remove'), () => { if (change(tr('own.undo.remove', { name: d.name }), (tx) => { tx.removeOwn(d.id); return true; })) { draw(); say(tr('own.removed', { name: d.name })); } }, { danger: true, off: n > 0, title: n ? tr('own.err.used', { name: d.name, n }) : undefined, data: { ownRemove: d.id } })); })));
      out.push(el('h3', { className: 'dc-sub' }, tr('own.list.computer'))); if (L.newer) out.push(el('p', { className: 'dc-note' }, tr('own.lib.store'))); else if (!L.list.length) out.push(el('p', { className: 'dc-note' }, tr('own.list.computer.none')));
      out.push(el('ul', { className: 'dc-own-items' }, ...L.list.map((d) => { const is = compareOwn(d, st); return card(d, L.profiles, tr('own.list.is.' + is),
        btn(tr('own.bring'), () => { const r = change(tr('own.undo.bring', { name: d.name }), (tx) => takeIn(tx, L, [d.uid])); if (r) { draw(); say(r.left.length ? r.left.join(' ') : tr('own.brought', { name: ST.model.state.ownConns.find((x) => x.id === r.ids.get(d.uid)).name }), !!r.left.length); } }, { main: is === 'none', off: is === 'same', data: { ownBring: d.uid } }), btn(tr('own.export'), () => void save({ list: [d], profiles: L.profiles }, d.name)),
        btn(tr('own.forget'), async () => { if (is !== 'same') { const a = await ctx.ask({ title: tr('own.forget'), text: tr('own.forget.text', { name: d.name }), buttons: [['cancel', tr('own.ed.leave.no'), 'btn-plot'], ['yes', tr('own.forget'), 'btn-line']] }); if (a !== 'yes') return; } if (store(() => forget(ctx.storage(), d.uid))) { draw(); say(tr('own.forgot', { name: d.name })); } }, { danger: true, data: { ownForget: d.uid } })); })));
      foot.replaceChildren(btn(tr('own.save-marked'), () => { dlg.close(); ctx.saveMarked(); }, { data: { ownNew: '' } }), btn(tr('own.import'), () => void load(), { data: { ownImport: '' } }), btn(tr('own.export-all'), () => void save(fromModel(ST.model.state, projects().map((d) => d.id)), tr('own.lib.file')), { off: !mine.length, data: { ownExportAll: '' } }), el('span', { className: 'dc-own-gap' }), btn(tr('own.ed.close'), () => dlg.close()));
      return out;
    }
    function put() {
      const own = projects().find((d) => d.id === page.id); if (!own) { page = null; return list(); }
      const st = ST.model.state, marked = ctx.selected().filter((r) => r.kind === 'member').map((r) => r.id), some = marked.some((id) => ST.model.member(id)); if (ids === null) ids = some; const all = placesFor(st, own, ids ? marked : null).filter((p) => p.where !== 'other' || ids), can = all.filter((p) => !p.why), key = (j) => JSON.stringify(j);
      const at = own.id + ':' + own.rev + ':' + side + ':' + can.map((p) => key(p.place)).join(); if (told.key !== at) told = { key: at, map: can.length ? saysAt(st, own, can.map((p) => p.place), side) : new Map() };
      for (const p of can) { const k = side + key(p.place); if (seen.has(k)) continue; seen.add(k); if (told.map.get(key(p.place))?.mixed) off.add(key(p.place)); }
      const n = can.filter((p) => !off.has(key(p.place))).length;
      h.textContent = tr('own.put.title', { name: own.name }); const out = [el('p', { className: 'dc-note' }, tr('own.place.' + own.place) + ' ' + tr('own.strength'))];
      const radio = (v, label, dis) => { const r = el('input', { type: 'radio', name: 'dc-own-scope', id: 'dc-own-scope-' + v, checked: ids === !!v, disabled: dis }); r.addEventListener('change', () => { ids = !!v; draw(); }); return el('label', { className: 'dc-own-tick', for: r.id }, r, ' ', label); };
      out.push(radio(1, some ? tr('own.put.marked', { n: marked.length }) : tr('own.put.marked.none'), !some), radio(0, tr('own.put.all')));
      const sides = own.place === 'foot' || own.place === 'top' ? [0, 1, 2, 3] : [0, 1], s = el('select', { id: 'dc-own-side', className: 'dc-select' }, ...sides.map((q) => el('option', { value: String(q) }, tr('own.side.' + q)))); s.value = String(side); s.addEventListener('change', () => { side = Number(s.value); draw(); });
      out.push(el('div', { className: 'dc-own-row' }, el('label', { for: 'dc-own-side' }, tr('own.side')), el('div', { className: 'dc-own-in' }, s)));
      if (!all.length) out.push(el('p', { className: 'dc-note', dataset: { ownNoPlace: '' } }, tr(ids ? 'own.put.none.marked' : 'own.put.none')));
      const names = new Map(), spot = (j) => { const m = ST.model.member(j.beam || j.a || j.column), q = m[j.end || j.aEnd]; return { joint: ctx.joint({ type: placeType(own.place), ...j, extra: {} }), x: String(Math.round(q[0])), y: String(Math.round(q[1])) }; }; for (const p of all) { const l = spot(p.place).joint; names.set(l, (names.get(l) || 0) + 1); }
      const named = (j) => { const s = spot(j); return names.get(s.joint) > 1 ? tr('own.put.spot', s) : s.joint; };   // two joints of one name: where each is
      for (const g of groupPlaces(st, all, told.map)) {
        const box = el('fieldset', { className: 'dc-own-places' + (g.why ? ' is-no' : ''), dataset: { ownPlaces: g.why ? 'no' : g.says.length ? 'warn' : 'yes' } }, el('legend', {}, g.text + ' (' + g.list.length + ')'));
        if (g.why) box.append(el('p', { className: 'dc-note' }, g.why));
        else if (g.says.length) box.append(el('ul', { className: 'dc-msgs' }, ...g.says.map((s) => el('li', {}, s)), ...(g.mixed ? [el('li', {}, tr('own.put.mixed'))] : [])));
        if (!g.why && g.list.length > 1) box.append(el('div', { className: 'dc-actions' }, btn(tr('own.put.group.all'), () => { for (const j of g.list) off.delete(key(j)); draw(); }), btn(tr('own.put.group.none'), () => { for (const j of g.list) off.add(key(j)); draw(); })));
        for (const j of g.list.slice(0, 300)) { const label = named(j); if (g.why) { box.append(el('p', { className: 'dc-own-lab' }, label)); continue; } const c = el('input', { type: 'checkbox', checked: !off.has(key(j)), dataset: { ownSpot: '' } }); c.addEventListener('change', () => { if (c.checked) off.delete(key(j)); else off.add(key(j)); draw(); }); box.append(el('label', { className: 'dc-own-tick' }, c, ' ', label)); }
        if (g.list.length > 300) box.append(el('p', { className: 'dc-note' }, tr('own.plan.more', { n: g.list.length - 300 }))); out.push(box);
      }
      foot.replaceChildren(btn(tr('own.put.back'), () => { page = null; say(''); draw(); }, { data: { ownBackList: '' } }), el('span', { className: 'dc-own-gap' }), btn(tr('own.put.do', { n }), () => {
        const rows = can.filter((p) => !off.has(key(p.place))).map((p) => ({ type: placeType(own.place), ...p.place, extra: { own: own.id, ...(side ? { side } : {}) } })), made = change(tr('own.undo.put', { name: own.name }), (tx) => rows.map((r) => tx.addConnection(newOne(tx.s, r)))); if (!made) return;
        dlg.close(); ctx.setSelection(made.map((id) => ({ kind: 'conn', id }))); const bad = made.filter((id) => ST.built.problems.some((p) => p.ref === id && p.hard)).length; print(tr('own.put.done', { name: own.name, n: made.length }) + (bad ? ' ' + tr('own.put.bad', { n: bad }) : ''));
      }, { main: true, off: !n, data: { ownDo: '' } }));
      return out;
    }
    function draw() { const top = body.scrollTop, a = document.activeElement, i = [...body.querySelectorAll('input,button,select')].indexOf(a); body.replaceChildren(...(page ? put() : list())); body.scrollTop = top; if (i >= 0) [...body.querySelectorAll('input,button,select')][i]?.focus({ preventScroll: true }); }
    dlg.addEventListener('close', () => { dlg.remove(); ctx.restoreFocus(); });
    ST.lastFocus = document.activeElement; root.append(dlg); draw(); dlg.showModal();
  }
  return { open };
}
