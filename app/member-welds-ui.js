/* SPDX-License-Identifier: Apache-2.0 */
/**
 * member-welds-ui.js — the switch of the weld symbols on the members' own drawings (member-welds.js): state.sheetSetup.memberWelds, the project's, so everybody
 * makes the same drawings from one file. In the part drawings' window only, in the bar's slot 'mweld' (sheet-tools.js says what a tool and its host are). Part drawings
 * already issued get symbols too and then show as changed: it says how many before it turns them on.
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { memberWeldsOn } from './member-welds.js';

/** The issued part drawings of members that have shop welds: what turning the symbols on or off changes. */
export function issuedWithWelds(state, built, marks) {
  const issued = new Set((state.issues || []).map((x) => x.sheet)), welded = new Set(built.welds.filter((w) => marks.asmOf.get(w.between[0]) === marks.asmOf.get(w.between[1])).flatMap((w) => w.between));
  return issued.size ? marks.parts.filter((r) => issued.has('shop:' + r.mark) && r.ids.some((id) => welded.has(id)) && built.byId.get(r.ids[0])?.profile.kind !== 'PL').length : 0;
}

export function memberWeldTool(host) {
  if (host.kind !== 'shop') return null;
  let asked = false;
  const set = (on) => { asked = false; host.commit(tr(on ? 'mweld.undo.on' : 'mweld.undo.off'), (tx) => tx.setSheetSetup({ memberWelds: on ? true : null })); };
  const box = el('input', { type: 'checkbox' }), label = el('label', {}, box, ' ' + tr('mweld.switch')), ask = el('span', {}), yes = el('button', { type: 'button', className: 'btn-line btn-sm-dc' }, tr('mweld.go')), no = el('button', { type: 'button', className: 'btn-line btn-sm-dc' }, tr('mweld.no'));
  label.title = tr('mweld.switch.title');
  box.addEventListener('change', () => { const n = issuedWithWelds(host.state(), host.ctx.built, host.ctx.marks); if (n) { asked = n; host.sync(); yes.focus(); } else set(box.checked); });
  yes.addEventListener('click', () => { set(!memberWeldsOn(host.state())); box.focus(); });
  no.addEventListener('click', () => { asked = false; host.sync(); box.focus(); });
  return {
    id: 'mweld',
    leave() { asked = false; },
    panel(slot) {
      if (!slot.contains(label)) slot.append(label, ask, yes, no);
      const on = memberWeldsOn(host.state());
      slot.hidden = false; box.checked = asked !== false ? !on : on;
      ask.hidden = yes.hidden = no.hidden = !asked;
      ask.textContent = asked ? tr('mweld.ask', { n: asked }) : '';
    },
  };
}
