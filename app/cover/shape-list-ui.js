/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/shape-list-ui.js — "My sheet profiles": those of the project and those kept on this computer, with what can be done with each: change, copy, keep, send as a file, delete.
 *
 *   mountShapeList(ctx) → { list() }       ctx: what shape-ui.js has, with { asks, open, copy, free, pickFile, textOf, fileNameOf }
 *   takeIn(tx, shapes, own, free) → { added: [name], same: [name] }      shapes that come in: one that is there already is not put in twice, and one with the name of another gets a name of its own
 */
import { el } from '../ui-util.js';
import { t as tr } from '../i18n.js';
import { OWN, shapeOf, checkShape } from './shapes.js';
import { usesOf } from './shape-use.js';
import { toFile, fromFile, readMine, writeMine, withShape, without, wouldReplace, sameShape, FILE_BYTES } from './shape-list.js';
import { thumbScene } from './shape-draw.js';
import { sceneOn, newSvg } from './shape-ask.js';
import { shapeWhy } from './cover-words.js';

export function takeIn(tx, shapes, own, free) {
  const added = [], same = [], there = [...own]; for (const s of shapes) { if (there.some((q) => sameShape(q, s))) { same.push(s.name); continue; } const r = checkShape({ ...s, name: free(s.name, there) }); if (!r.ok) throw new Error(shapeWhy(r)); tx.addCoverShape(r.s); there.push(r.s); added.push(r.s.name); } return { added, same };
}

export function mountShapeList(ctx) {
  const { ST, root, asks, open, copy } = ctx, { btn } = asks, own = () => ST.model.state.coverShapes || [];
  function list() {
    const msg = el('p', { className: 'dc-own-msg', role: 'status', dataset: { spListMsg: '' } }), body = el('div', { className: 'dc-own-listbody dlg-body-cc' }), foot = el('div', { className: 'dc-dlg-foot dlg-foot-cc' });
    const dlg = el('dialog', { className: 'dc-dialog dc-own-list', 'aria-labelledby': 'dc-spl-h', dataset: { spProfiles: '' } }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-spl-h' }, tr('cover.sp.list.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('own.ed.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), body, msg, foot));
    const say = (s, bad = false) => { msg.textContent = s; msg.classList.toggle('is-bad', bad); }, leave = (fn) => () => { dlg.close(); fn(); }, store = () => ctx.storage();
    const save = async (shapes, name) => { if (await ctx.download(ctx.fileNameOf(name) + '.json', toFile(shapes), 'application/json')) say(tr('cover.sp.file.saved', { n: shapes.length })); };
    function bring(shapes, dropped = 0) {
      let r = null; if (shapes.every((s) => own().some((q) => sameShape(q, s)))) r = { added: [], same: shapes }; else { const e = ctx.edit(tr('cover.undo.shape'), (tx) => { r = takeIn(tx, shapes, own(), ctx.free); return true; }); if (e === null) { say(tr('cover.sp.not-saved'), true); return; } }
      draw(); say([r.added.length ? tr('cover.sp.brought', { n: r.added.length, list: r.added.slice(0, 10).join(', ') }) : '', r.same.length ? tr('cover.sp.brought.same', { n: r.same.length }) : '', dropped ? tr('cover.sp.file.dropped', { n: dropped }) : ''].filter(Boolean).join(' '), dropped > 0);
    }
    async function load() {
      try { const f = await ctx.pickFile(tr('cover.sp.file.kind'), '.json'); if (!f) return; if (f.size > FILE_BYTES) { say(tr('cover.file.big'), true); return; } const r = fromFile(await ctx.textOf(f)); if (r.error) { say(tr('cover.file.' + r.error), true); return; } bring(r.list, r.dropped.length); } catch (e) { say(tr('file.open.failed', { error: e.message || String(e) }), true); }
    }
    async function keep(s) {
      const M = readMine(store()), had = wouldReplace(M.list, s); if (had && (await ctx.ask({ title: tr('cover.sp.keep.mine'), text: tr('cover.sp.mine.replace', { name: s.name }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['go', tr('cover.sp.mine.replace.go'), 'btn-plot']] })) !== 'go') return;
      const ok = writeMine(store(), withShape(M.list, s)); draw(); say(tr(ok ? 'cover.sp.mine.kept' : 'cover.sp.mine.failed'), !ok);
    }
    async function forget(s) {
      if ((await ctx.ask({ title: tr('cover.sp.delete.title', { name: s.name }), text: tr('cover.sp.mine.forget'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['go', tr('cover.sp.delete.go'), 'btn-line btn-danger']] })) !== 'go') return;
      const ok = writeMine(store(), without(readMine(store()).list, s.name)); draw(); say(ok ? tr('cover.sp.deleted', { name: s.name }) : tr('cover.sp.mine.failed'), !ok);
    }
    const card = (s, where, ...acts) => el('li', { className: 'dc-own-item', dataset: { spItem: s.name } }, sceneOn(newSvg('dc-sp-thumb'), thumbScene(s)), el('div', {}, el('strong', {}, s.name), el('p', { className: 'dc-note' }, [tr('cover.v.form.' + s.form) + '.', tr('cover.sp.list.sizes', { w: asks.units().len(s.cover), h: asks.units().len(s.depth) }), tr('cover.f.source') + ': ' + s.source + '.', where].filter(Boolean).join(' ')), el('div', { className: 'dc-actions' }, ...acts)));
    function draw() {
      const M = readMine(store()), mine = own().map((q) => shapeOf(q.id, own())).filter(Boolean), out = [el('p', { className: 'dc-note' }, tr('cover.sp.no-strength')), el('h3', { className: 'dc-sub' }, tr('own.list.project'))];
      if (!mine.length) out.push(el('p', { className: 'dc-note' }, tr('cover.sp.list.none')));
      out.push(el('ul', { className: 'dc-own-items' }, ...mine.map((s) => { const n = usesOf(ST.model.state, s.key), k = M.list.find((q) => q.name.toLowerCase() === s.name.toLowerCase()), plain = own().find((q) => q.id === s.key); return card(s, tr('cover.sp.list.used', { n: n.length }) + (k ? ' ' + tr(sameShape(k, plain) ? 'cover.sp.list.kept' : 'cover.sp.list.kept-other') : ''),
        btn(tr('cover.sp.edit'), leave(() => open({ id: s.key, done: () => list() })), { cls: 'btn-plot', data: { spEdit: s.key } }), btn(tr('cover.sp.copy'), leave(() => copy(s.key, () => list())), { data: { spCopy: s.key } }), btn(tr('own.keep'), () => void keep(plain), { off: M.locked || (!!k && sameShape(k, plain)), data: { spKeep: s.key } }), btn(tr('cover.sp.file.save'), () => void save([plain], s.name), { data: { spExport: s.key } }),
        btn(tr('cover.sp.delete'), async () => { if (await asks.remove(s.key)) { draw(); say(tr('cover.sp.deleted', { name: s.name })); } }, { data: { spDelete: s.key } })); })));
      out.push(el('h3', { className: 'dc-sub' }, tr('own.list.computer'))); if (M.locked) out.push(el('p', { className: 'dc-note' }, tr('cover.sp.mine.locked'))); else if (!M.list.length) out.push(el('p', { className: 'dc-note' }, tr('cover.sp.list.mine.none')));
      out.push(el('ul', { className: 'dc-own-items' }, ...M.list.map((q, i) => { const s = shapeOf('m', [{ ...q, id: 'm' }]), there = own().some((x) => sameShape(x, q)); return s && card(s, tr('cover.sp.list.is.' + (there ? 'same' : own().some((x) => x.name.toLowerCase() === q.name.toLowerCase()) ? 'other' : 'none')), btn(tr('own.bring'), () => bring([q]), { cls: there ? 'btn-line' : 'btn-plot', off: there || own().length >= OWN.most, data: { spBring: String(i) } }),
        btn(tr('cover.sp.copy'), leave(() => open({ from: { ...s, key: '' }, done: () => list() })), {}), btn(tr('cover.sp.file.save'), () => void save([q], q.name), {}), btn(tr('cover.sp.delete'), () => void forget(q), { off: M.locked, data: { spForget: String(i) } })); }).filter(Boolean)));
      const top = body.scrollTop; body.replaceChildren(...out); body.scrollTop = top; foot.replaceChildren(btn(tr('cover.sp.new'), leave(() => open({ done: () => list() })), { data: { spNew: '' } }), btn(tr('cover.sp.file.open'), () => void load(), { data: { spImport: '' } }), btn(tr('cover.sp.file.all'), () => void save(own(), tr('cover.sp.list.title')), { off: !mine.length, data: { spExportAll: '' } }), el('span', { className: 'dc-own-gap' }), btn(tr('own.ed.close'), () => dlg.close()));
    }
    dlg.addEventListener('close', () => { dlg.remove(); ctx.restoreFocus(); }); ST.lastFocus = document.activeElement; root.append(dlg); draw(); dlg.showModal(); return dlg;
  }
  return { list };
}
