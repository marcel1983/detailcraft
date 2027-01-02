/* SPDX-License-Identifier: Apache-2.0 */
/**
 * command-order.js: the order of the commands. Two orders of the same commands: "work" (the order of the work: model, assistants, connect, reinforcement, edit, output) and
 * "classic" (the groups and tabs the program had before). A person chooses in Settings › DetailCraft; who already used the program stays on classic until asked (command-order-ui.js).
 * No DOM here. The table of "work" is the page itself: ui.inc for the toolbar and the report tabs. What classic does another way is TOOLBAR and REPORTS below.
 * The ribbons have both tables in input-detailcraft.js, the toolbox in workspace-detailcraft.js.
 *
 *   order()              the order in force on this page
 *   asking()             is the notice still to be answered
 *   keep(order, asked)   → the order in force, kept in this browser when it keeps anything
 *   followKept()         reads what another tab kept → did the order change
 *
 * detailcraft.js imports this module before any other: decide() runs once, while the browser still holds only what earlier visits left.
 */
export const KEY = 'detailcraft.order', ORDERS = ['classic', 'work'];

/** What the program leaves in a browser at every visit: its own keys, and those the shell keeps for it. What every app of the site shares says nothing about this one. */
const ours = (k) => k.startsWith('detailcraft.') || k.endsWith(':detailcraft') || k.endsWith('.detailcraft');
const read = (text) => { try { const v = JSON.parse(text); return ORDERS.includes(v?.order) ? { order: v.order, asked: v.asked !== false } : null; } catch { return null; } };

/** The order for this browser, decided once: → { order, asked }. `get` gives the storage, and may throw (a private window): then the order of the work, for this visit, and nobody is asked. */
export function decide(get = () => globalThis.localStorage) {
  try {
    const store = get(); let now = read(store.getItem(KEY));
    if (now?.asked) return now;
    if (!now) {
      let before = false;
      for (let i = 0; i < store.length && !before; i++) before = ours(store.key(i));
      now = { order: before ? 'classic' : 'work', asked: !before };
    }
    try { store.setItem(KEY, JSON.stringify(now)); } catch { now.asked = true; }   // full, or not allowed: the answer could not be kept either, so no question at every visit
    return now;
  } catch { return { order: 'work', asked: true }; }
}
let now = typeof document === 'undefined' ? { order: 'work', asked: true } : decide();

export const order = () => now.order;
export const asking = () => !now.asked;
export function keep(next, asked = true) {
  now = { order: ORDERS.includes(next) ? next : now.order, asked };
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* this visit only */ }
  return now.order;
}
export function followKept() {
  let kept = null; try { kept = read(localStorage.getItem(KEY)); } catch { /* none */ }
  if (!kept) return false;   // the browser's data was cleared: this page stays as it is
  const was = now.order; now = kept; return was !== now.order;
}

/**
 * The toolbar of classic: group → { row, more }, the commands (data-act) of the row and of its More menu; '-' is a line. Only what is not as in ui.inc is here, and null is a group
 * classic does not have. A command that came later than classic stands at the end of the menu of its old group, so no button of before moves.
 */
export const TOOLBAR = {
  place: {
    row: ['tool:select', 'tool:beam', 'tool:column', 'tool:brace', 'tool:plate', 'tool:footing', 'tool:stair', 'plant', 'gen'],
    more: ['tool:shape', 'tool:taper', 'tool:bolt', 'tool:weld', 'tool:handweld', 'background', 'cloud', 'refmodel',
      'rc:wall', 'rc:slab', 'tool:opening', '-', 'tool:gwall', '-', 'rc:column', 'rc:beam', 'tool:bar', 'grids',
      'gen:portal', 'gen:truss', 'gen:purlins', 'plant:platform', 'gen:spiral', 'plant:rack', 'gen:tank', 'gen:shell', 'cover:sheets', 'cover:drain', 'cover:profile', 'cover:deck', 'cover:studs', 'cover:stops', '-', 'tool:mwall', 'tool:mtie'],
  },
  assist: null,
  connect: {
    row: ['endplates', 'baseplate'],
    more: ['sheartabs', 'clipangles', 'thruplates', 'moments', 'weldflanges', 'splice', 'mitre', 'gusset', 'tierod', 'slots', 'tiefootings', 'purlins', 'similar', 'boltlengths', 'ownlist', 'ownsave', 'ownapart', 'connect-node'],
  },
  rebar: null,
  output: {
    more: ['markrules', 'bending', 'rc-sheets', 'rc-mesh', 'weldlist', 'weldreport', 'report', 'production', 'send', 'pnest', 'loads', 'xlsx', 'ownreports', 'sitebolts', 'kiss', 'exchange', 'bcf', 'nc-check', 'cutdxf', 'ids', 'takeout', 'measure'],
  },
};

/** The report tabs of classic: one row with all of them. */
export const REPORTS = ['problems', 'bom', 'bending', 'rc', 'phases', 'welds', 'nest', 'pnest', 'clashes', 'analysis', 'erection', 'autopilot', 'congestion', 'foundation', 'corbel', 'dapped', 'framing', 'supply', 'backgrounds', 'refmodels', 'clouds', 'topics', 'prod', 'compare', 'sheets', 'masonry'];

/** `list` in the order of `table`; what the table does not name (a button another module put in) stays right after the one it follows. */
export function arranged(list, table) {
  const at = new Map(table.map((x, i) => [x, i])), out = list.filter((x) => at.has(x)).sort((a, b) => at.get(a) - at.get(b));
  list.forEach((x, i) => { if (!at.has(x)) out.splice(i ? out.indexOf(list[i - 1]) + 1 : 0, 0, x); });
  return out;
}

/** `list` as a person arranged it on the screen (`saved`: the shell's app-settings.js): what was arranged takes the places of what was arranged, the rest stays. */
export function asSaved(list, saved) {
  if (!Array.isArray(saved)) return list;
  const known = saved.filter((k) => list.includes(k)); let i = 0;
  return list.map((k) => (known.includes(k) ? known[i++] : k));
}

/** The tab a person was on, in the other order: the same one, or where most of its commands are there. */
const TAB_TWIN = { modify: 'edit', edit: 'modify', home: 'modeling', assist: 'modeling', review: 'drawings' };
export function tabAfter(before, after, at) {
  const name = (t) => String(t?.label).slice(8), names = after.map(name), was = name(before[at]);
  for (const n of [was, TAB_TWIN[was], was === 'review' ? 'output' : 'home']) if (names.includes(n)) return names.indexOf(n);
  return 0;
}
