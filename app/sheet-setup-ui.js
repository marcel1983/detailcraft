/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-setup-ui.js — "Sheet set-up file" in Settings › DetailCraft (settings.inc): save the settings about sheets as a file, load one, and
 * one step back. A file only shows what it would change; "Use this set-up" sets all of it in one go. The rules are in sheet-setup.js.
 *
 *   mountSheetSetup({ dlg, settings: () → the settings, take(settings), mine?, blocks?, download(name, text, type), print(text) }) → { refresh() }
 *     dlg       the Settings dialog
 *     take      keeps and applies a whole set of settings, then calls refresh(). false (or a promise of it): it was not done, and nothing is said here
 *     mine()    is what the last file changed still that of the open model? The step back is for no other
 *     blocks()  the title block templates of this browser, [[title block, its name]]
 *     download  false (or a promise of it): not saved
 *     refresh   the settings changed: the list of changes and the step back follow
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { SETUP_BYTES, setupText, readSetup, setupChanges, withSetup, stillSet, withoutSetup } from './sheet-setup.js';

// a file's name on the page: control and direction marks become spaces
const shown = (name) => String(name || '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 80);

export function mountSheetSetup({ dlg, settings, take, mine = () => true, blocks = () => [], download, print }) {
  const box = dlg.querySelector('[data-sheet-setup]');
  if (!box) return { refresh() {} };
  const q = (name) => box.querySelector('[data-setup-' + name + ']');
  const file = q('file'), list = q('list'), ask = q('ask'), back = q('back');
  let pending = null, before = [], turn = 0;   // the file that waits for an answer; what the last one changed; which file was picked last

  const say = (text) => { q('says').textContent = text; };
  function refresh() {
    before = mine() ? stillSet(settings(), before) : [];
    back.hidden = !before.length;
    const changes = pending ? setupChanges(settings(), pending.take, blocks()) : [];
    ask.hidden = list.hidden = !changes.length;
    list.replaceChildren(...changes.map((c) => el('li', {}, tr('set.setup.change', { what: c.what, from: c.from, to: c.to }))));
    if (pending) say([changes.length ? tr('set.setup.ask', { file: pending.name, n: changes.length }) + ' ' + tr('set.setup.redraw') : tr('set.setup.same', { file: pending.name }),
      pending.bad.length ? tr('set.setup.bad', { list: pending.bad.join('; ') }) : '', pending.unknown ? tr('set.setup.unknown', { n: pending.unknown }) : ''].filter(Boolean).join(' '));
    return changes;
  }
  function drop(text = '') { pending = null; turn++; say(text); refresh(); }

  q('save').addEventListener('click', async () => {
    const name = tr('set.setup.file') + '.json';
    if ((await download(name, setupText(settings()), 'application/json')) === false) return;
    drop(tr('set.setup.saved', { file: name }));
  });
  q('load').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    drop();
    const mine = turn, name = shown(f.name);
    let read = null, why = '';
    try { read = readSetup(f.size > SETUP_BYTES ? '' : await f.text()); } catch (err) { why = ['not', 'newer'].includes(err.message) ? tr('set.setup.' + err.message, { file: name }) : tr('file.open.failed', { error: err.message || String(err) }); }
    if (mine !== turn) return;   // another file, or the dialog was closed meanwhile
    if (!read) { say(why); return; }
    pending = { ...read, name };
    if (refresh().length) q('use').focus(); else pending = null;   // nothing to ask
  });
  q('use').addEventListener('click', async () => {
    const changes = pending ? setupChanges(settings(), pending.take) : [], said = tr('set.setup.done', { n: changes.length });
    drop();
    if (!changes.length) return;
    if ((await take(withSetup(settings(), changes))) === false) return;
    before = changes;
    refresh(); say(said); print(said);
    back.focus();
  });
  q('cancel').addEventListener('click', () => { drop(); q('load').focus(); });
  back.addEventListener('click', async () => {
    const changes = stillSet(settings(), before), said = tr('set.setup.back-done', { n: changes.length });
    before = []; drop();
    if ((await take(withoutSetup(settings(), changes))) === false) { before = changes; refresh(); return; }
    say(said); print(said);
    q('load').focus();
  });
  dlg.addEventListener('close', () => drop());                                   // no answer is a no
  dlg.addEventListener('cc-settings-reset', () => { before = []; drop(); });   // the start values: nothing to go back to
  refresh();
  return { refresh };
}
