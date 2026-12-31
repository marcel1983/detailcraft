/* SPDX-License-Identifier: Apache-2.0 */
/**
 * command-order-ui.js: the order of the commands on the page (the orders themselves: command-order.js). It moves the toolbar's own buttons, never makes a second one, so what each
 * does and shows goes with it, and nothing here knows the model.
 *
 *   mountCommandOrder({ root, tools, print, changed }) → { set, again }
 *     set(order)   the choice of a person: at once, kept, and the notice is answered
 *     again()      puts the toolbar in the order in force and then as the person arranged it, after the shell put back the order it found at the start
 *     changed()    is told after a switch: the report tabs and the layout follow
 * The first call of start() (detailcraft.js) mounts it, before the shell reads the toolbar (app-settings.js) and the ribbons (app-input-ui.js).
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { KEY, TOOLBAR, order, asking, keep, followKept, arranged, asSaved, tabAfter } from './command-order.js';
import { STYLES, STORE, setOrder } from './input-detailcraft.js';

const ARRANGED = 'cc-app-settings:detailcraft', RESET = 'cc-layout-reset';   // the shell's own keys: how a person arranged the toolbar, and "reset the layout in every app"
const FIRST = 5000, LATER = 4000, SEEN = 10000;   // ms: the notice comes after the shell's own offer of a tour (app-newhere.js: 3500), so it finds that one and waits; and it waits again while something else is asked. On the screen for SEEN it was shown, and it does not come at the next visit
const CARDS = '[data-autosave-dialog], .nh-offer:not([data-order-offer]), [data-newhere][data-open="1"]';   // what the shell shows in the same corner

export function mountCommandOrder({ root, tools, print, changed }) {
  const groups = new Map([...tools.querySelectorAll('[data-tool-group]')].map((g) => [g.dataset.toolGroup, g]));
  const rowOf = (g) => groups.get(g).querySelector('.dc-tool-row'), moreOf = (g) => groups.get(g).querySelector('details'), listOf = (g) => moreOf(g)?.querySelector('.dc-menu-list');
  const moving = Object.keys(TOOLBAR).filter((g) => groups.has(g));
  // the name of a child of a row or a menu: its command, 'more' for the menu itself, '-1' '-2' for the lines of a menu
  const nodes = new Map();
  const names = (box) => { let n = 0; return [...(box?.children || [])].map((c) => { const k = c.dataset.act || (c.tagName === 'DETAILS' ? 'more' : c.tagName === 'HR' ? '-' + ++n : null); if (k && k !== 'more' && k[0] !== '-') nodes.set(k, c); return k; }); };
  const lined = (list) => { let n = 0; return list.map((k) => (k === '-' ? '-' + ++n : k)); };
  const page = Object.fromEntries(moving.map((g) => [g, { row: names(rowOf(g)), more: names(listOf(g)) }])), pageGroups = [...groups.keys()];   // the order of the work, as ui.inc has it

  /** The children of `box` as they should stand: nothing is touched when they do already, so the focus and an open menu stay. */
  function put(box, want, before = null) {
    const now = [...box.children].filter((c) => want.includes(c));
    if (now.length === want.length && now.every((c, i) => c === want[i])) return;
    for (const c of want) box.insertBefore(c, before);
  }
  const saved = () => { try { return JSON.parse(localStorage.getItem(ARRANGED))?.order || null; } catch { return null; } };
  function arrange(own = null) {
    const classic = order() === 'classic', held = document.activeElement, table = {};
    for (const g of moving) table[g] = classic && TOOLBAR[g] ? { row: TOOLBAR[g].row ? [...TOOLBAR[g].row, 'more'] : page[g].row, more: lined(TOOLBAR[g].more || []) } : page[g];
    const gone = (g) => classic && TOOLBAR[g] === null;
    const all = new Set(moving.flatMap((g) => [...page[g].row, ...page[g].more]));
    for (const g of moving) for (const part of ['row', 'more']) {
      const box = part === 'row' ? rowOf(g) : listOf(g); if (!box || gone(g)) continue;
      const kids = [...box.children], keys = names(box), at = new Map(keys.map((k, i) => [k ?? kids[i], kids[i]])), wanted = table[g][part];
      const list = arranged([...[...at.keys()].filter((k) => wanted.includes(k) || !all.has(k)), ...wanted.filter((k) => !at.has(k) && nodes.has(k))], wanted);
      const key = (k) => (k === 'more' ? `data-${g}-menu=` : 'data-act=' + k), label = 'g:' + groups.get(g).getAttribute('aria-label'), mine = part === 'row' ? own?.rows?.[label]?.map((s) => list.find((k) => key(k) === s)) : null;
      put(box, asSaved(list, mine).map((k) => at.get(k) || nodes.get(k)));
      // a button of a row and an item of a menu are drawn their own way (detailcraft.css)
      for (const k of wanted) { const b = nodes.get(k); if (!b) continue; b.classList.toggle('dc-tool', part === 'row'); if (part === 'row') b.removeAttribute('role'); else b.setAttribute('role', 'menuitem'); }
    }
    for (const g of moving) if (gone(g) && !groups.get(g).querySelector('button')) groups.get(g).remove();   // empty: its commands are in the groups classic has. One that holds an add-on's button stays
    const now = [...tools.children].filter((c) => c.getAttribute('role') === 'group'), last = now.at(-1), of = new Map([...groups].map(([k, g]) => [g, k]));
    const list = arranged([...now.map((g) => of.get(g) ?? g), ...pageGroups.filter((g) => !gone(g) && !now.includes(groups.get(g)))], pageGroups), node = (k) => groups.get(k) || k;
    put(tools, asSaved(list, own?.groups?.map((s) => list.find((k) => 'g:' + node(k).getAttribute('aria-label') === s))).map(node), last?.nextSibling ?? null);
    root.dataset.order = order();   // detailcraft.css: one row of report tabs, and the height for it
    if (held && held !== document.activeElement && tools.contains(held)) held.focus();
  }
  const again = () => arrange(saved());

  /** The switch, live. The tables of the ribbons first: moving a group makes the shell draw the ribbon again. */
  function show(mine = true) {
    const I = window.ccInput, now = I?.current?.(), id = now && (now.base || now.id), was = I?.styles?.[id]?.tabs;
    setOrder(order()); if (I) setOrder(order(), I.styles, I.commands);
    if (was && JSON.stringify(now.tabs) === JSON.stringify(was)) {   // a ribbon of a person's own keeps its tabs, and the one it was on
      const tab = I.state.tab = tabAfter(was, I.styles[id].tabs, I.state.tab);
      if (mine) try { const s = JSON.parse(localStorage.getItem(STORE)); if (s) localStorage.setItem(STORE, JSON.stringify({ ...s, tab })); } catch { /* this visit only */ }
    }
    again();
    changed();
  }
  function set(which) {
    const was = order(), now = keep(which);
    drop();
    if (now === was) return;
    show();
    print(tr('order.now.' + now));
  }

  // ---- the notice: once, for who used the program before it had this order (command-order.js) ----
  let card = null, watch = null, back = null;
  function drop() {
    if (!card) return;
    const held = card.contains(document.activeElement);
    watch?.disconnect(); card.remove(); card = watch = null;
    if (held) (back?.isConnected ? back : tools.querySelector('[data-act="tool:select"]'))?.focus?.({ preventScroll: true });   // to where the person came from
  }
  function offer() {
    if (!asking() || card || document.documentElement.hasAttribute('data-cc-class') || document.body.classList.contains('app-embedded')) return;   // a class window and one inside Studio ask nothing at the start
    if (document.querySelector('dialog[open], ' + CARDS)) { setTimeout(offer, LATER); return; }   // one question at a time
    const stay = () => set(order()), said = el('p', { role: 'status' });   // the words come after it is on the page: a screen reader then says them, and the focus stays where it was
    card = el('div', { className: 'nh-offer tour-toast', role: 'region', 'aria-label': tr('set.order.legend'), dataset: { orderOffer: '' }, onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); stay(); } }, onfocusin: (e) => { if (e.relatedTarget && !card?.contains(e.relatedTarget)) back = e.relatedTarget; } },   // Esc only from inside: on the page it belongs to the tool in use
      said,
      el('div', { className: 'nh-offer-bar' },
        el('button', { type: 'button', className: 'nh-btn nh-quiet', dataset: { k: 'stay' }, onclick: stay }, tr('order.offer.stay')),
        el('button', { type: 'button', className: 'nh-btn', dataset: { k: 'try' }, onclick: () => set('work') }, tr('order.offer.try'))));
    card.setAttribute('popover', 'manual'); document.body.append(card);
    try { card.showPopover(); } catch { /* no popovers here: it sits in the page */ }
    setTimeout(() => said.append(el('strong', {}, tr('order.offer.title')), ' ', tr('order.offer.text')), 60);
    const shown = card, seen = () => { if (card !== shown) return; if (document.hidden) setTimeout(seen, SEEN); else keep(order()); };   // it stays until it is answered; a window behind others was not seen
    setTimeout(seen, SEEN);
    // the tour or the recovery card came later: this one makes room and comes back after it
    watch = new MutationObserver(() => { if (document.querySelector(CARDS)) { drop(); setTimeout(offer, LATER); } });
    watch.observe(document.body, { childList: true });
    const tour = document.querySelector('[data-newhere]'); if (tour) watch.observe(tour, { attributes: true, attributeFilter: ['data-open'] });
  }
  if (asking()) setTimeout(offer, FIRST);

  // another tab answered the notice or changed the order; the Studio hub asked for the layout of the start
  window.addEventListener('storage', (e) => {
    if (e.key === RESET) setTimeout(again);
    if (e.key !== KEY) return;
    if (followKept()) show(false);
    if (!asking()) drop();
  });
  // "Original order" and "Reset" of the shell put back the buttons as they stood at the start
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-tb-order-reset], [data-layout-reset], [data-settings-reset], .shell-arrange-bar [data-a="reset"], [data-tb-menu]')) again(); });

  arrange();   // the shell then arranges it as the person did
  return { set, again };
}
