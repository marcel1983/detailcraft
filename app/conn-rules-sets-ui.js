/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-rules-sets-ui.js: the window "Rule sets" of the Connect all tab: the rules of the project (saved in the list of this computer or as a file), this computer's list, and the office standard, which is a file. What a set
 * brings is shown before it comes in, and no connection of the model is changed by it. The sets themselves: conn-rules-library.js.
 *
 *   openRuleSets(app, { done() }) → the window      app: that of conn-rules-views.js; done(): rules came in, so the nodes are shown
 *   changesFrom(state) → { changed: [rule], fresh: [rule], gone: n }      what is not as the standard of the project had it
 */
import { el } from './ui-util.js';
import { t, has as hasKey } from './i18n.js';
import { openDialog } from './notes-dialogs.js';
import { changedHere, asStandard, rulePrint, RULE_NAME } from './conn-rules.js';
import { packOf, packText, readPack, comparePack, takePack, readSets, heldSet, keepSet, forgetSet, isSize, RULES_FILE_MB } from './conn-rules-library.js';
import { commandOf } from './conn-nodes.js';
import { ruleTitle, forText, putText, numberOf } from './conn-rules-tell.js';

const btn = (label, onclick, data, { main = false, off = false } = {}) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', disabled: off, dataset: data, onclick }, label);
const low = (s) => String(s || '').toLowerCase(), said = (e) => e.message || String(e);

export function changesFrom(state) {
  const rec = state.connRules, was = rec?.from?.was; if (!was) return { changed: [], fresh: [], gone: 0 }; const ids = new Set(rec.rules.map((r) => r.id));
  return { changed: rec.rules.filter((r) => was[r.id] && was[r.id] !== rulePrint(r, state)), fresh: rec.rules.filter((r) => !was[r.id]), gone: Object.keys(was).filter((id) => !ids.has(id)).length };
}

export function openRuleSets(app, { done } = {}) {
  const S = () => app.getModel().state, store = () => app.storage?.() || null, units = (fn) => (app.withUnits ? app.withUnits(fn) : fn()), box = el('div', { dataset: { setList: '' } }), model = app.getModel(); let D = null, differ = false, asked = '';
  const name = el('input', { type: 'text', className: 'dc-input', id: 'dc-set-name', maxLength: RULE_NAME, dataset: { setName: '' } }); name.value = S().connRules?.from?.name || S().name || '';
  const same = () => { if (app.getModel() === model) return true; D.close(); return false; };   // another project was opened under the window
  /** The rules of the project as a set of the name that was typed. The revision goes up when the standard it came from is saved again with changes. */
  function mine() {
    const rec = S().connRules, n = name.value.trim(); if (!rec) return null; if (!n) { D.tell(t('rules.set.need-name')); name.focus?.(); return null; }
    const f = rec.from, known = f && low(f.name) === low(n), rev = known ? f.rev + (changedHere(S()) ? 1 : 0) : 1, r = packOf(S(), n, rev); if (!r.pack.rules.length) { D.tell(t('rules.lib.none', { dropped: r.left })); return null; } return r;
  }
  const told = (r, text) => [text, r.left ? t('rules.set.skipped', { n: r.left }) : ''].filter(Boolean).join(' ');
  function keep() {
    if (!same()) return; const r = mine(); if (!r) return; const q = store();
    try { if (heldSet(q, r.pack) === 'other' && asked !== 'keep:' + low(r.pack.name)) { asked = 'keep:' + low(r.pack.name); D.tell(t('rules.set.over', { name: r.pack.name })); return; } const is = keepSet(q, r.pack); asked = ''; draw(); D.tell(told(r, t('rules.set.kept.' + is, { name: r.pack.name }))); } catch (e) { D.tell(said(e)); }
  }
  async function save() {
    if (!same()) return; const r = mine(); if (!r) return; const from = S().connRules; let ok = false; try { ok = await app.download(t('rules.set.file') + ' ' + r.pack.name.replace(/[\\/:*?"<>|]+/g, '-') + '.json', packText(r.pack), 'application/json'); } catch (e) { D.tell(said(e)); return; }
    if (!ok || !same()) return; if (S().connRules === from && (from.from?.name !== r.pack.name || from.from.rev !== r.pack.rev || changedHere(S()))) app.edit(t('rules.set.undo.save'), (tx) => { tx.setConnRules(asStandard(tx.s.connRules, tx.s, r.pack.name, r.pack.rev)); return true; });   // from now on the project has its rules from that file
    app.rerender(); draw(); D.tell(told(r, t('rules.set.saved', { name: r.pack.name, rev: r.pack.rev })));
  }
  async function open() {
    let files; try { files = await app.fileHost().openFile({ types: [{ description: t('rules.set.kind'), extensions: ['.json'] }] }); } catch (e) { D.tell(t('file.open.failed', { error: said(e) })); return; } const f = files?.[0]; if (!f || !same()) return;
    try { if (f.size > RULES_FILE_MB * 1048576) throw new Error(t('rules.lib.big', { max: RULES_FILE_MB })); const r = readPack(await f.text()); if (same()) bring(r.pack, { standard: true, dropped: r.dropped }); } catch (e) { D.tell(said(e)); }
  }
  const bring = (pack, o) => { D.close(); openPack(app, pack, { ...o, done, back: () => openRuleSets(app, { done }) }); };
  function difference(rec) {
    const c = changesFrom(S()), line = (key) => (r) => el('li', {}, t(key, { n: numberOf(rec, r.id), name: ruleTitle(r) }) + ' ' + putText(S(), r)); return units(() => el('ul', { className: 'dc-msgs', dataset: { setDiff: '' } }, ...c.changed.map(line('rules.set.diff.changed')), ...c.fresh.map(line('rules.set.diff.new')), ...(c.gone ? [el('li', {}, t('rules.set.diff.gone', { n: c.gone }))] : [])));
  }
  function draw() {
    const rec = S().connRules, r = rec && packOf(S(), 'x'), n = rec ? changedHere(S()) : 0, sets = readSets(store()), out = [el('h4', {}, t('rules.set.project'))];
    if (!rec) out.push(el('p', { className: 'dc-note' }, t('rules.set.none')));
    else out.push(el('p', { dataset: { setMine: '' } }, [t('rules.set.has', { n: rec.rules.length, tpl: r.pack.templates.length }), rec.from ? t('rules.set.from', { name: rec.from.name, rev: rec.from.rev }) : '', rec.from ? t(n ? 'rules.set.changed' : 'rules.set.equal', { n }) : ''].filter(Boolean).join(' ')),
      ...(n && differ ? [difference(rec)] : []), el('div', { className: 'dc-tb-row' }, el('label', { for: 'dc-set-name' }, t('rules.set.name')), name),
      el('div', { className: 'dc-actions' }, ...(n ? [btn(t(differ ? 'rules.set.diff.hide' : 'rules.set.diff'), () => { differ = !differ; draw(); box.querySelector?.('[data-set-see]')?.focus(); }, { setSee: '' })] : []), btn(t('rules.set.keep'), keep, { setKeep: '' }, { off: !!sets.newer }), ...(app.download ? [btn(t('rules.set.save'), () => void save(), { setSave: '' })] : [])));
    out.push(el('h4', {}, t('rules.set.list'))); if (sets.newer) out.push(el('p', { className: 'dc-note' }, t('rules.lib.store'))); else if (!sets.sets.length) out.push(el('p', { className: 'dc-note' }, t('rules.set.list.none')));
    else out.push(el('table', { className: 'dc-table', dataset: { setTable: '' } }, el('tbody', {}, ...sets.sets.map((p, i) => el('tr', { dataset: { setRow: i } }, el('td', { className: 'dc-wrap' }, p.name), el('td', {}, t('rules.set.has', { n: p.rules.length, tpl: p.templates.length })), el('td', {}, btn(t('rules.set.bring'), () => { if (same()) bring(p, {}); }, { setBring: i }), ' ', btn(t(asked === 'drop:' + low(p.name) ? 'rules.set.drop.sure' : 'rules.set.drop'), () => {
      if (asked !== 'drop:' + low(p.name)) { asked = 'drop:' + low(p.name); draw(); box.querySelector?.('[data-set-drop="' + i + '"]')?.focus(); return; } asked = ''; try { forgetSet(store(), p.name); draw(); D.tell(t('rules.set.dropped', { name: p.name })); } catch (e) { D.tell(said(e)); }
    }, { setDrop: i })))))));
    if (app.fileHost) out.push(el('h4', {}, t('rules.set.office')), el('p', { className: 'dc-note' }, t('rules.set.office.how')), el('div', { className: 'dc-actions' }, btn(t('rules.set.open'), () => void open(), { setOpen: '' })));
    box.replaceChildren(...out);
  }
  name.addEventListener('input', () => { asked = ''; }); draw(); D = openDialog(app.root, { title: t('rules.sets.title'), wide: true, body: [box], buttons: [['close', t('note.close')]] }); D.dlg.dataset.ruleSets = ''; return D;
}

/** What a set brings, what is chosen of it, and then its coming in: one undo step. */
function openPack(app, pack, { standard = false, dropped = 0, done, back }) {
  const model = app.getModel(), S = () => model.state, use = new Set(), table = el('div', {}), units = (fn) => (app.withUnits ? app.withUnits(fn) : fn()); let D = null, version = model.version;
  const size = el('input', { type: 'checkbox', dataset: { setSize: '' } }); const sizeNow = S().connRules?.rules.find(isSize) || pack.rules.find(isSize), askSize = !sizeNow?.off; size.checked = standard && low(S().connRules?.from?.name) !== low(pack.name);   // opened again, after what was decided the first time, it is left as it is
  const row = (a, b, data = {}) => el('tr', { dataset: data }, el('td', { className: 'dc-wrap' }, a), el('td', { className: 'dc-wrap' }, b)), title = (r) => (r.name ? r.name + ' (' + forText(r) + ')' : ruleTitle(r));
  const shown = { connRules: { rules: pack.rules }, connTemplates: pack.templates, ownConns: pack.owns.list };
  function draw() {
    const c = comparePack(S(), pack, use), eq = c.rules.filter((o) => o.is === 'same').length, rows = []; if (eq) rows.push(row(t('rules.set.what.same', { n: eq }), t('rules.set.stay'), { setIs: 'same' }));
    for (const o of c.rules) if (o.is === 'new') rows.push(row(t('rules.set.what.new', { name: title(o.rule) }) + ' ' + putText(shown, o.rule), t('rules.set.added'), { setIs: 'new' }));
      else if (o.is === 'other') { const mine = S().connRules.rules.find((r) => r.id === o.mine), A = all(shown, o.rule), B = all(S(), mine), s = el('select', { className: 'dc-select', dataset: { setUse: o.i }, 'aria-label': t('rules.set.which', { name: ruleTitle(o.rule) }) }, el('option', { value: 'mine' }, t('rules.set.use.mine')), el('option', { value: 'its' }, t('rules.set.use.its'))); s.value = use.has(o.i) ? 'its' : 'mine'; s.addEventListener('change', () => { if (s.value === 'its') use.add(o.i); else use.delete(o.i); draw(); table.querySelector?.('[data-set-use="' + o.i + '"]')?.focus(); });
        rows.push(row([t('rules.set.what.other', { name: ruleTitle(o.rule) }), el('br'), el('span', { className: 'dc-note' }, t('rules.set.its', { text: A })), el('br'), el('span', { className: 'dc-note' }, t('rules.set.mine', { text: B })), ...(A === B ? [el('br'), el('span', { className: 'dc-note', dataset: { setInside: '' } }, t('rules.set.inside'))] : [])], s, { setIs: 'other' })); }
    for (const x of c.templates) { const k = 'input.cmd.connect.' + commandOf(pack.templates.find((q) => q.type === x.type && q.name === x.name)); rows.push(row(t('rules.set.what.tpl', { name: (hasKey(k) ? t(k) + ': ' : '') + x.name }), t(x.as === x.name ? 'rules.set.added' : 'rules.set.as', { name: x.as }), { setIs: 'tpl' })); }
    for (const x of c.owns) rows.push(row(t('rules.set.what.own', { name: x.name }), t(x.as === x.name ? 'rules.set.added' : 'rules.set.as', { name: x.as }), { setIs: 'own' })); if (c.here.length) rows.push(row(t('rules.set.what.here', { n: c.here.length }), t('rules.set.stay'), { setIs: 'here' }));
    table.replaceChildren(el('table', { className: 'dc-table', dataset: { setCompare: '' } }, el('thead', {}, el('tr', {}, el('th', {}, t('rules.set.brings')), el('th', {}, t('rules.set.in')))), el('tbody', {}, ...rows)));
  }
  /** All that a rule says, so that two that are not the same do not read the same. */
  function all(state, r) { return [forText(r), putText(state, r), r.next ? t('rules.set.next') : '', r.off ? t('rules.set.off') : ''].filter(Boolean).join('. '); }
  units(draw);
  D = openDialog(app.root, { title: t(standard ? 'rules.set.open.title' : 'rules.set.bring.title', { name: pack.name, rev: pack.rev }), wide: true, body: [...(dropped ? [el('p', { className: 'dc-note', dataset: { setDropped: '' } }, t('rules.set.dropped-parts', { n: dropped }))] : []), table, ...(!askSize ? [] : [el('label', { className: 'dc-note-check' }, size, ' ' + t('rules.set.size-off'))]), el('p', { className: 'dc-note' }, t('rules.set.calm'))], buttons: [[() => { D.close(); back?.(); }, t('app.ask.cancel')], [() => {
    if (app.getModel() !== model) { D.close(); return; } if (model.version !== version) { version = model.version; units(draw); D.tell(t('rules.set.again')); return; }   // the project changed under the window: what is shown is told again
    let r = null; if (app.edit(t('rules.set.undo.bring'), (tx) => { r = takePack(tx, pack, { use, sizeOff: askSize && size.checked }); return true; }) === null || !r) return; D.close(); app.print([t('rules.set.came', { name: pack.name, added: r.added, replaced: r.replaced }), ...r.left].join(' ')); done?.(); app.rerender(); app.renderProps?.();
  }, t('rules.set.bring'), true]] }); D.dlg.dataset.rulePack = ''; return D;
}
