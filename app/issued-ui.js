/* SPDX-License-Identifier: Apache-2.0 */
/**
 * issued-ui.js — the "Sheets as issued" window: every issue of every sheet, shown and downloaded as it was printed (issue-copies.js), also when the sheet has
 * changed since or is no longer in the set.
 *
 *   mountIssued({ model, edit, print, root, formats, draw, pdf, cad }) → { open(kind, sheet id), sync(button, kind) }
 *     kind 'dwg' (the drawing set's sheets) or 'shop' (the part drawings') · formats: the option elements of the Drawings window · draw(canvas, sheet)
 *     pdf(sheets, name, title), cad(sheets, format, name) (one file, or a zip of several) → what they left out, as a list of sentences, or null: not saved
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { sheetLog } from './issues.js';
import { readCopy, copiesOf, olderCopies } from './issue-copies.js';

/** Which window a sheet belongs to: part drawings are 'shop:<mark>', their templates, and sheets with several parts. */
const isShop = (id) => /^(shop|parts):/.test(id);

export function mountIssued({ model, edit, print, root, formats, draw, pdf, cad }) {
  const dlg = root.querySelector('[data-issued]'), q = (n) => dlg.querySelector('[data-issued-' + n + ']');
  const mine = (kind) => (model().state.issues || []).filter((x) => isShop(x.sheet) === (kind === 'shop'));
  const sync = (button, kind) => { if (button) button.disabled = !mine(kind).length; };
  if (!dlg) return { open() {}, sync };
  const sheetSel = q('sheet'), revSel = q('rev'), status = q('status'), none = q('none'), canvas = q('canvas'), fmt = q('format'), one = q('one'), all = q('all'), drop = q('drop'), note = q('note');
  let kind = 'dwg', shown = null, turn = 0;
  fmt.append(...formats.map((o) => o.cloneNode(true)));

  const issue = () => (model().state.issues || []).find((x) => x.id === revSel.value) || null;
  const text = (x) => (x?.copy ? model().issueCopies.get(x.copy) : null);
  const stored = (h) => model().issueCopies.get(h);
  /** The last issue of every sheet of this window. */
  const last = () => [...new Map(mine(kind).map((x) => [x.sheet, x])).values()];
  const size = (chars) => (chars >= 1e6 ? tr('issued.size.mb', { n: (chars / 1e6).toFixed(1) }) : tr('issued.size.kb', { n: Math.max(1, Math.round(chars / 1e3)) }));

  function fill(sheet, id = null) {
    const list = last().sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
    sheetSel.replaceChildren(...list.map((x) => el('option', { value: x.sheet }, x.number)));
    sheetSel.value = list.some((x) => x.sheet === sheet) ? sheet : list[0]?.sheet ?? '';
    fillRevs(id);
  }
  function fillRevs(id = null) {
    const log = sheetLog(model().state.issues, sheetSel.value).reverse();
    revSel.replaceChildren(...log.map((x) => el('option', { value: x.id }, tr(text(x) ? 'issued.rev' : 'issued.rev.none', { rev: x.rev, date: x.date }))));
    revSel.value = log.some((x) => x.id === id) ? id : log[0]?.id ?? '';
    const c = copiesOf(model().state.issues, model().issueCopies), old = olderCopies(model().state.issues).length;
    note.textContent = c.n ? tr('issued.note', { n: c.n, size: size(c.chars) }) : '';
    drop.hidden = !old;
    all.disabled = !last().some(text);
    return show();
  }
  async function show() {
    const x = issue(), copy = text(x), my = ++turn;
    const sh = copy ? await readCopy(copy, stored) : null;
    if (my !== turn) return;   // another one was chosen while this one was opened
    shown = sh ? { ...sh, rev: x.rev } : null;
    status.textContent = x ? tr(x.note ? 'issued.st.note' : 'issued.st', { number: x.number, rev: x.rev, date: x.date, note: x.note }) : '';
    none.hidden = !!sh || !x;
    none.textContent = sh || !x ? '' : tr(!x.copy ? 'issued.none' : copy ? 'issued.damaged' : 'issued.away');
    canvas.hidden = !sh;
    one.disabled = !sh;
    paint();
  }
  const paint = () => { if (shown && dlg.open) draw(canvas, shown); };
  const fileOf = (x) => tr('issued.file', { number: x.number, rev: x.rev });
  async function save(sheets, name, title, left = 0) {
    const f = fmt.value, said = f === 'pdf' ? await pdf(sheets, name, title) : await cad(sheets, f, name);
    if (said) print([tr('issued.saved', { n: sheets.length }), ...(left ? [tr('issued.left', { n: left })] : []), ...said].join(' '));
  }
  one.addEventListener('click', () => { if (shown) save([shown], fileOf(shown), fileOf(shown)); });
  all.addEventListener('click', async () => {
    const list = last(), sheets = [];
    for (const x of list) { const sh = text(x) && await readCopy(text(x), stored); if (sh) sheets.push({ ...sh, rev: x.rev }); }
    if (sheets.length) await save(sheets, tr('issued.file.all'), tr('issued.title.all', { name: model().state.name }), list.length - sheets.length);
  });
  drop.addEventListener('click', () => {
    const ids = olderCopies(model().state.issues), at = [sheetSel.value, revSel.value];
    if (!ids.length || !edit(tr('issued.undo.drop'), (tx) => tx.dropIssueCopies(ids))) return;
    fill(...at);
    print(tr('issued.dropped', { n: ids.length }));
  });
  sheetSel.addEventListener('change', () => fillRevs());
  revSel.addEventListener('change', show);
  q('close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { shown = null; turn++; });
  return {
    open(k, sheet) {
      kind = k;
      if (!mine(kind).length) return;
      dlg.showModal();
      fill(sheet);
      requestAnimationFrame(paint);
      revSel.focus();
    },
    sync,
  };
}
