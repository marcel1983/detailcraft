/* SPDX-License-Identifier: Apache-2.0 */
/**
 * report-tabs.js: the two rows of tabs of the bottom panel. The first row has the stages of the work, the second the tabs of the stage that is open.
 * ui.inc is the one list of them: a stage is a [data-tab-group="<stage>"], and each [data-tab] says in data-of which stage it belongs to.
 *
 *   mountReportTabs(root, { now, open, store }) → { sync, count, restore, arrange }
 *     now() → the id of the tab that is open · open(id) opens one and draws it · store: where the last tabs are kept, localStorage unless given
 *     sync()        shows the open tab and its stage. Called at every drawing, so code that opens a tab by its id needs to know nothing of stages
 *     count(id, n)  the number a tab says in brackets; its stage says the sum of its tabs, so a problem is seen from every stage
 *     arrange(list) one row with every tab, in the order of the list (the classic order, command-order.js), or the two rows again when there is none
 *     restore()     → the tab that was open the last time, or null. Nothing is kept before it is called: the page opens with its own first tab
 *   A stage opens at the tab last used in it. A tab of another stage is taken away with a class and never with `hidden`: the shell turns off a command whose
 *   button is inside [hidden] (app-input-ui.js), and Place > Concrete presses such a tab.
 */
const KEY = 'detailcraft.reportTabs';

export function mountReportTabs(root, { now, open, store = null }) {
  if (!store) { try { store = globalThis.localStorage; } catch { /* a browser that keeps nothing for this page: asking for it throws */ } }
  const strip = root.querySelector?.('.dc-tabs'), row = root.querySelector?.('.dc-tabgroups');
  if (!strip || !row) return { sync() {}, count() {}, restore: () => null, arrange() {} };   // a page with no rows of tabs
  const page = [...strip.querySelectorAll('[data-tab]')], groups = [...row.querySelectorAll('[data-tab-group]')];
  let tabs = page, one = false;   // one: a single row
  const of = new Map(page.map((b) => [b.dataset.tab, b.dataset.of])), last = {}, counts = new Map();
  let keeping = false, kept = '';
  const inGroup = (g) => tabs.filter((b) => b.dataset.of === g);
  const mark = (b, on) => { b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; };

  function sync() {
    const id = now(), g = of.get(id);
    if (!g) return;
    last[g] = id;
    for (const b of groups) mark(b, b.dataset.tabGroup === g);
    for (const b of tabs) { b.classList.toggle('is-off', !one && b.dataset.of !== g); mark(b, b.dataset.tab === id); }
    const text = JSON.stringify({ now: id, last });
    if (keeping && text !== kept) { kept = text; try { store.setItem(KEY, text); } catch { /* none */ } }
  }
  function count(id, n) {
    counts.set(id, n || 0);
    const say = (b, v) => { const s = b?.querySelector('[data-count]'); if (s) s.textContent = v ? '(' + v + ')' : ''; };
    say(tabs.find((b) => b.dataset.tab === id), n);
    const g = of.get(id);
    say(groups.find((b) => b.dataset.tabGroup === g), inGroup(g).reduce((sum, b) => sum + (counts.get(b.dataset.tab) || 0), 0));
  }
  function arrange(list = null) {
    const at = (b) => { const i = list.indexOf(b.dataset.tab); return i < 0 ? list.length : i; }, held = globalThis.document?.activeElement;
    one = !!list; tabs = one ? [...page].sort((a, b) => at(a) - at(b)) : page;
    strip.append(...tabs);
    if (held && strip.contains(held)) held.focus({ preventScroll: true });
    sync();
  }
  function restore() {
    keeping = true;
    let was = null; try { was = JSON.parse(store.getItem(KEY)); } catch { /* none, or not ours */ }
    for (const [g, id] of Object.entries(was?.last || {})) if (of.get(id) === g) last[g] = id;
    return of.has(was?.now) ? was.now : null;
  }

  const openGroup = (g) => open(last[g] || inGroup(g)[0].dataset.tab);
  row.addEventListener('click', (e) => { const b = e.target.closest('[data-tab-group]'); if (b) openGroup(b.dataset.tabGroup); });
  strip.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) open(b.dataset.tab); });
  /** Left and Right open the one beside it in the same row, and go round at the ends. */
  const arrows = (el, list, isOn, press) => el.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const l = list(), i = l.findIndex(isOn), n = l[(i + (e.key === 'ArrowRight' ? 1 : l.length - 1)) % l.length];
    press(n); n.focus();
  });
  arrows(row, () => groups, (b) => b.dataset.tabGroup === of.get(now()), (b) => openGroup(b.dataset.tabGroup));
  arrows(strip, () => (one ? tabs : inGroup(of.get(now()))), (b) => b.dataset.tab === now(), (b) => open(b.dataset.tab));
  return { sync, count, restore, arrange };
}
