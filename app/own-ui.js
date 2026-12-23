/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-ui.js — the commands of the user's own connections: My connections…, Save as my connection…, Make my own from this…, Take apart…
 *   mountOwnUi(ctx) → { list(), save(), from(id?), apart(id?), can() → { save, from, apart }, props }
 *   ctx: { ST, print, edit, ask, root, restoreFocus, selected, setSelection, field, selectIn, materialOptions, profileOptions, download, fileHost() }
 * What cannot be done is said in a window of its own, since the reason is often a sentence or two.
 */
import { t as tr } from './i18n.js';
import { isOwn } from './conn-own.js';
import { ownOf, freeName } from './own-carry.js';
import { readJoint, readConnection, sortMarked } from './own-read.js';
import { proposeOwn } from './own-propose.js';
import { planApart, takeApart } from './own-apart.js';
import { jointWhere, connTitle } from './conn-names.js';
import { mountOwnEditor } from './own-edit-ui.js';
import { mountOwnList } from './own-list-ui.js';
import { mountOwnProps } from './own-props-ui.js';

export function mountOwnUi(ctx) {
  const { ST, print, selected, setSelection } = ctx, nowhere = { getItem: () => null, setItem: () => { throw new Error(tr('own.lib.no-store')); } };
  const storage = () => { try { return window.localStorage || nowhere; } catch { return nowhere; } };
  const say = (title, text) => { print(text); void ctx.ask({ title, text, buttons: [['cancel', tr('own.ok'), 'btn-plot']] }); };
  const more = { ...ctx, storage, joint: (c) => jointWhere(ST.model.state, ST.marks, c), saveMarked: () => save() };
  const openEditor = mountOwnEditor(more), { open: openList } = mountOwnList({ ...more, openEditor });
  const theConn = (id) => { if (id) return ST.model.connection(id); const s = selected(); return s.length === 1 && s[0].kind === 'conn' ? ST.model.connection(s[0].id) : null; };
  const aName = () => freeName(tr('own.new'), ST.model.state.ownConns || []);
  function start(R, title) { if (R.error) { say(title, R.error); return; } const { own, asks } = proposeOwn(R, { name: aName() }); openEditor({ own, reading: R, asks, dirty: true }); }
  /** From the plates, bolts and other pieces that are marked. */
  function save() {
    const c = theConn(); if (c) { from(c.id); return; }
    const ids = selected().filter((r) => r.kind === 'member').map((r) => r.id), { pieces, members } = sortMarked(ST.model.state, ids);
    start(ids.length ? readJoint(ST.model.state, ST.built, { pieces, ...(members.length ? { members } : {}) }) : { error: tr('own.read.none') }, tr('page.tool.ownsave'));
  }
  /** From a joint a connection made. One made with a connection of the user's already: that one is changed. */
  function from(id = null) {
    const c = theConn(id); if (!c) { say(tr('own.from'), tr('own.need-joint')); return; }
    const own = isOwn(c) && ownOf(ST.model.state, c); if (own) { openEditor({ own, id: own.id, conn: c.id }); return; }
    start(readConnection(ST.model.state, ST.built, c.id), tr('own.from'));
  }
  async function apart(id = null) {
    const c = theConn(id); if (!c || !isOwn(c)) { say(tr('own.apart'), tr(c ? 'own.apart.how' : 'own.need-joint')); return; }
    const p = planApart(ST.model.state, c.id); if (!p.ok) { say(tr('own.apart'), p.why); return; }
    const name = connTitle(ST.model.state, ST.marks, c), a = await ctx.ask({ title: tr('own.apart'), text: tr('own.apart.text', { name }), buttons: [['cancel', tr('own.ed.leave.no'), 'btn-line'], ['yes', tr('own.apart.do'), 'btn-plot']] }); if (a !== 'yes') return;
    const built = ST.built, state = ST.model.state, ids = ctx.edit(tr('own.undo.apart'), (tx) => takeApart(tx, built, state, c.id)); if (!ids) return;
    setSelection(ids.map((m) => ({ kind: 'member', id: m }))); print(tr('own.apart.done', { n: ids.length }));
  }
  const props = mountOwnProps({ ...ctx, openEditor, openList, apart, from });
  const can = () => { const s = selected(), c = theConn(); return { save: s.some((r) => r.kind === 'member') || !!c, from: !!c, apart: isOwn(c) }; };
  return { list: () => openList(null), save, from, apart, can, props };
}
