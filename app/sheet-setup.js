/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-setup.js — the settings about sheets as one small file, to give to a colleague (Settings › DetailCraft). No DOM.
 *
 *   setupText(settings) → the file: { format, version, settings }, with the settings of ROWS and no others. Who draws stays out of it:
 *     that is a person, not the office
 *   readSetup(text) → { take: Map(key → value), bad: [names], unknown: n }: what the file sets, the settings whose value this version does
 *     not know, and how many entries are no sheet setting. Read as untrusted. Throws an Error whose message is 'not' (no sheet set-up) or
 *     'newer' (from a newer version)
 *   setupChanges(settings, take, names) → [{ key, what, from, to, was, now }]: only what differs, with words for a person.
 *     names: [[title block, its name]] of the title block templates of this browser
 *   withSetup(settings, changes) → settings with all the changes
 *   stillSet(settings, changes) → the changes whose value is still the one that was loaded (the rest was set by hand since)
 *   withoutSetup(settings, changes) → settings as they were before those changes; what was set by hand since stays
 *
 * The units are `sheetUnits` in the file and dims.units in the settings (dim-style.js). `settings` are those in force: detailcraft.js
 * puts what the project keeps itself (draw-setup.js) back into the project.
 *
 * The office's name and address are one setting here: half of one office's address over half of another's would print an address that
 * does not exist. A file without them leaves the ones that are there.
 */
import { t as tr } from './i18n.js';
import { DEFAULT_PAPER, isPaperKey, paperLabel } from './paper.js';
import { CURVE_DEFAULTS, DIM_HEIGHTS, DIM_ORDS, DIM_STYLES, DIM_UNITS, DIM_WEIGHTS, OFFSETS, cleanDims } from './dim-style.js';
import { BUILTIN_BLOCKS } from './title-block.js';
import { OFFICE_BOXES, cleanFields, withField } from './office.js';

export const SETUP_BYTES = 65536;   // the largest file that is read
const FORMAT = 'detailcraft-sheet-setup', VERSION = 1;
export const OFFICE_LENGTH = 80;   // what the boxes of settings.inc take
const OFFICE = Object.values(OFFICE_BOXES).filter(([key]) => key !== 'drawn');

const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const officeOf = (fields) => { const list = cleanFields(fields); return OFFICE.map(([key]) => list.find((f) => f.key === key)?.value || ''); };

/** The office's lines in a file: the four values; null when it names no office; undefined when one of them is no text or too long for its box. */
function readOffice(list) {
  const mine = list.filter((f) => OFFICE.some(([key]) => key === f?.key)), keys = new Set(mine.map((f) => f.key));
  if (keys.size !== mine.length || mine.some((f) => typeof f.value !== 'string')) return undefined;
  const lines = officeOf(mine.map(({ key, value }) => ({ key, value })));
  return lines.some((s) => s.length > OFFICE_LENGTH) ? undefined : lines.some(Boolean) ? lines : null;
}

/** One setting: read(value of a file) → the value, or undefined when it is not one of this setting's. */
const choice = (key, label, words) => ({
  key, say: () => tr(label), get: (s) => s[key] ?? words[0][0], put: (s, v) => ({ ...s, [key]: v }),
  read: (v) => (words.some(([w]) => w === v) ? v : undefined), word: (v) => tr(words.find(([w]) => w === v)[1]),
});
const dim = (key, say, read, word) => ({ key: 'dims.' + key, say, get: (s) => cleanDims(s.dims)[key] ?? CURVE_DEFAULTS[key], put: (s, v) => ({ ...s, dims: cleanDims({ ...s.dims, [key]: v }) }), read: (v) => (read(v) ? v : undefined), word });
const onOff = (key, say) => dim(key, say, (v) => typeof v === 'boolean', (v) => tr(v ? 'set.setup.on' : 'set.setup.off'));

/** A setting that is on or off, outside the dimensions. */
const flag = (key) => ({ key, say: () => tr('set.' + key + '.label'), get: (s) => !!s[key], put: (s, v) => ({ ...s, [key]: v }), read: (v) => (typeof v === 'boolean' ? v : undefined), word: (v) => tr(v ? 'set.setup.on' : 'set.setup.off') });
/** A title block: one of the program's two, or a template by its id (title-block-ui.js). */
const blockWord = (v, names = []) => (v === 'corner' || v === 'side' ? tr('set.block.' + v) : names.find(([k]) => k === v)?.[1] || (BUILTIN_BLOCKS.includes(v.slice(4)) ? tr('tb.name.' + v.slice(4)) : v.slice(4)));

const ROWS = [
  { key: 'paper', say: () => tr('set.paper.label'), get: (s) => s.paper ?? DEFAULT_PAPER, put: (s, v) => ({ ...s, paper: v }), read: (v) => (typeof v === 'string' && isPaperKey(v) ? v : undefined), word: paperLabel },
  { key: 'block', say: () => tr('set.block.label'), get: (s) => s.block ?? 'corner', put: (s, v) => ({ ...s, block: v }), read: (v) => (typeof v === 'string' && /^(corner|side|tpl:[\w-]{1,32})$/.test(v) ? v : undefined), word: blockWord },
  choice('layout', 'set.layout.label', [['standard', 'set.layout.standard'], ['stacked', 'set.layout.stacked']]),
  choice('asmDims', 'set.asm-dims.label', [['all', 'set.asm-dims.all'], ['plates', 'set.asm-dims.plates'], ['locate', 'set.asm-dims.locate']]),
  ...['below', 'sections', 'approval', 'places'].map(flag),
  { ...dim('units', () => tr('set.dims.units'), (v) => DIM_UNITS.includes(v), (v) => tr('set.dims.units.' + v)), key: 'sheetUnits' },
  choice('cadLayers', 'dwg.layers.label', [['dc', 'dwg.layers.dc'], ['ncs', 'dwg.layers.ncs']]),
  dim('style', () => tr('set.dims.style'), (v) => DIM_STYLES.includes(v), (v) => tr('set.dims.style.' + v)),
  dim('h', () => tr('set.dims.h'), (v) => DIM_HEIGHTS.includes(v), (v) => v + ' mm'),
  dim('ord', () => tr('drule.ord'), (v) => DIM_ORDS.includes(v), (v) => tr('drule.ord.' + v)),
  dim('minGap', () => tr('drule.gap'), (v) => typeof v === 'number' && v >= 0 && v <= 50, (v) => (v ? v + ' mm' : tr('drule.gap.auto'))),
  dim('weights', () => tr('set.weights'), (v) => DIM_WEIGHTS.includes(v), (v) => tr('set.weights.' + v)),
  onOff('curves', () => tr('drule.curves')),
  dim('offsets', () => tr('drule.offsets'), (v) => OFFSETS.includes(v), (v) => (v ? String(v) : tr('drule.offsets.auto'))),
  onOff('group', () => tr('set.dims.group')),
  ...['holes', 'edges', 'heights', 'overall'].map((k) => onOff(k, () => tr('set.dims.show') + ' ' + tr('set.dims.' + k))),
  choice('barNames', 'set.rebar.names', [['imperial', 'set.rebar.names.imperial'], ['metric', 'set.rebar.names.metric']]),
  choice('shapeCodes', 'set.rebar.codes', [['dc', 'app.codes.dc'], ['aci', 'app.codes.aci'], ['bs8666', 'app.codes.bs8666']]),
  { key: 'office', say: () => tr('set.setup.office'), get: (s) => officeOf(s.office), read: (v) => (Array.isArray(v) ? readOffice(v) : undefined),
    put: (s, v) => ({ ...s, office: OFFICE.reduce((list, [key, label, params], i) => withField(list, key, tr(label, params), v[i]), s.office) }),
    word: (v) => v.filter(Boolean).join(', ') || tr('set.setup.empty') },
];
const rowOf = (key) => ROWS.find((r) => r.key === key);

export function setupText(settings) {
  const out = {}, dims = {};
  for (const r of ROWS) if (r.key.startsWith('dims.')) dims[r.key.slice(5)] = r.get(settings); else if (r.key !== 'office') out[r.key] = r.get(settings);
  out.dims = dims;
  out.office = cleanFields(settings.office).filter((f) => OFFICE.some(([key]) => key === f.key));
  return JSON.stringify({ format: FORMAT, version: VERSION, settings: out }, null, 1) + '\n';
}

export function readSetup(text) {
  let file = null;
  try { file = String(text).length <= SETUP_BYTES ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!isObject(file) || file.format !== FORMAT || !Number.isInteger(file.version) || file.version < 1) throw new Error('not');
  if (file.version > VERSION) throw new Error('newer');
  if (!isObject(file.settings)) throw new Error('not');
  const entries = Object.entries(file.settings).flatMap(([k, v]) => (k === 'dims' && isObject(v) ? Object.entries(v).map(([d, x]) => ['dims.' + d, x]) : [[k, v]]));
  const take = new Map(), bad = [];
  let unknown = Object.keys(file).length - 3;
  for (const [key, v] of entries) {
    const r = rowOf(key), now = r?.read(v);
    if (!r) unknown++;
    else if (now === undefined) bad.push(r.say());
    else if (now !== null) take.set(key, now);
    if (key === 'office' && Array.isArray(v)) unknown += v.filter((f) => !OFFICE.some(([k]) => k === f?.key)).length;   // who draws, or a field no box shows
  }
  return { take, bad, unknown };
}

export function setupChanges(settings, take, names = []) {
  return ROWS.filter((r) => take.has(r.key)).map((r) => ({ key: r.key, was: r.get(settings), now: take.get(r.key) })).filter((c) => !same(c.was, c.now))
    .map((c) => { const r = rowOf(c.key); return { ...c, what: r.say(), from: r.word(c.was, names), to: r.word(c.now, names) }; });
}
export const withSetup = (settings, changes) => changes.reduce((s, c) => rowOf(c.key).put(s, c.now), settings);
export const stillSet = (settings, changes) => changes.filter((c) => same(rowOf(c.key).get(settings), c.now));
export const withoutSetup = (settings, changes) => stillSet(settings, changes).reduce((s, c) => rowOf(c.key).put(s, c.was), settings);
