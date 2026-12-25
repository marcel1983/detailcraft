/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cad-title.js — the title blocks of a CAD file (cad-sheet.js): which words are the sheet's own, as attributes, and which are of the block. No DOM.
 *
 *   titlePlan(list) → { of: [{ group, atts: [{ tag, item }], logos }], groups: [{ still: [item], defs: [{ tag, item }] }] }
 *     list: [{ items, fields }], what each sheet's title block is made of and what it says (S.cad.fields, title-layout.js). Sheets whose blocks have the same lines are a group and share one
 *     block: its lines and the words that all of them have at the same place. Every other word is an attribute, named for what it says, or TEXT_1, TEXT_2 … when that is not known.
 *   wordsOf(items, fields) → [{ item, parts }] of the texts: parts [{ tag | '', item }] or null for a word of the block. A text that says several things ("A-B1  rev B", or project,
 *     client and drawn by in one line) is one attribute for each, and the words between them.
 * What a text says is known by the field it was filled from (title-block.js drawBlock, `tb`), by the label over it, or by being all of what a field says.
 */
import { t } from './i18n.js';
import { textWidth } from './pdf.js';

const r3 = (v) => Math.round(v * 1000) / 1000, NAMES = { drawing: 'number', revision: 'rev' };
export const tagOf = (f) => (NAMES[f] || f).replace(/^(rev\d)\.rev$/, '$1').replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase().replace(/[^A-Z0-9_]/g, '_');
/** The labels of the built-in title blocks → what is written under each. */
const labels = () => new Map([...['scale', 'model', 'date', 'sheet'].map((k) => ['sheet.tb.' + k, [k]]), ['sheet.tb.drawing', ['number', 'rev']], ['sheet.tb.model-ref', ['ref']], ['sheet.side.drawn', ['drawn']],
  ...['assembly', 'profile', 'material', 'length', 'quantity', 'model', 'date'].map((k) => ['shopdwg.tb.' + k, [k]]), ['shopdwg.tb.part-mark', ['number', 'rev']], ['shopdwg.tb.weight-each', ['weight']], ['shopdwg.tb.total', ['weightTotal']]].map(([k, f]) => [t(k), f]));
const under = (a, b) => Math.abs(a.x - b.x) < 0.5 && a.y > b.y && a.y - b.y < 10;

/** s as pieces [field | '', text], with the values found one after the other; null when none is there. */
function found(s, values) {
  const out = []; let at = 0;
  for (const [f, v0] of values) { const v = String(v0 ?? '').replace(/\s+/g, ' ').trim(), raw = String(v0 ?? ''), use = raw && s.includes(raw, at) ? raw : v, i = use ? s.indexOf(use, at) : -1; if (i < 0) continue; if (i > at) out.push(['', s.slice(at, i)]); out.push([f, use]); at = i + use.length; }
  if (!at) return null;
  if (at < s.length) out.push(['', s.slice(at)]);
  return out;
}
/** The fields that a label of its own names, all of the text when there is one alone. */
const labeled = (s, names, F) => { const has = names.filter((n) => F[n]); return has.length < 2 ? [[has[0] || names[0], s]] : found(s, has.map((n) => [n, F[n]])) || [[names[0], s]]; };

export function wordsOf(items, F = {}) {
  const L = labels(), heads = new Set(['dwg.rev.rev', 'dwg.rev.date', 'dwg.rev.desc', 'sheet.side.status', 'sheet.side.approved', 'sheet.side.checked'].map((k) => t(k))), texts = items.filter((it) => it.k === 'text' && String(it.s).trim()), out = [], left = new Set(['title', 'subtitle', 'project', 'client', 'drawn', 'status', 'sheet', 'number', 'mark', 'date', 'scale', 'model', 'ref'].filter((f) => F[f] && F[f] !== '—'));
  const foot = { drawing: ['number', 'rev'], sheet: ['sheet'], scale: ['scale'], date: ['date'], ref: ['ref'] }, log = [...(F.revisions || [])].reverse(); let label = null, rows = false, row = -1;
  for (const it of texts) {
    const s = String(it.s); let got = null;
    if (it.tb) got = it.tb.fields.length === 1 && (it.tb.line || it.tb.bare) ? [[it.tb.fields[0][0], s]] : found(s, it.tb.fields);
    else if (label && under(label, it) && !L.has(s)) got = labeled(s, L.get(String(label.s)), F);
    else if (L.has(s)) got = null;
    else if (heads.has(s)) { if (s === t('dwg.rev.desc')) rows = true; }
    else if (rows && row + 1 < log.length && s === log[row + 1].rev) { row++; got = [['rev' + (row + 1), s]]; }
    else if (rows && row >= 0 && s === log[row].date) got = [['rev' + (row + 1) + '.date', s]];
    else if (rows && row >= 0 && String(log[row].note || '').includes(s)) got = [['rev' + (row + 1) + '.note', s]];
    else {
      const f = [...left].find((k) => String(F[k]) === s) || ['title', 'subtitle', 'project', 'status'].find((k) => s.length > 2 && String(F[k] || '').includes(s));   // whole, or one line of it
      if (f) { left.delete(f); got = [[f, s]]; } else got = line(s, F, foot);
    }
    label = !it.tb && L.has(s) ? it : null;
    out.push({ item: it, parts: got && partsOf(it, got) });
  }
  return out;
}
/** A line of several things with three spaces between them: subtitle, project, "Client: …", or "Scale: …" at the foot of an office's block. */
function line(s, F, foot) {
  const out = []; let any = false, rest = s;
  if (F.subtitle && s.startsWith(F.subtitle + '   ')) { out.push(['subtitle', F.subtitle], ['', '   ']); rest = s.slice(F.subtitle.length + 3); any = true; }
  rest.split('   ').forEach((q, i) => {
    if (i) out.push(['', '   ']);
    const own = ['client', 'drawn'].find((k) => F[k] && q.endsWith(': ' + F[k])), k = Object.keys(foot).find((n) => q.startsWith(t('tb.f.' + n) + ': '));
    if (q === F.project && q) out.push(['project', q]); else if (own) out.push(['', q.slice(0, q.length - F[own].length)], [own, F[own]]);
    else if (k) { const head = t('tb.f.' + k) + ': '; out.push(['', head], ...labeled(q.slice(head.length), foot[k], F)); } else { out.push(['', q]); return; }
    any = true;
  });
  return any ? out : null;
}
/** The pieces of a text as texts of their own, each where it was. */
function partsOf(it, got) {
  if (got.length === 1) return [{ tag: tagOf(got[0][0]), item: it }];
  const w = (s) => textWidth(s, it.h, it.bold), all = w(String(it.s)), x0 = it.align === 'center' ? -all / 2 : it.align === 'right' ? -all : 0, c = Math.cos(it.rot || 0), n = Math.sin(it.rot || 0), out = [], join = []; let at = '';
  for (const [f, s] of got) { const last = join[join.length - 1]; if (last && !f && !last[0]) last[1] += s; else join.push([f, s]); }
  for (const [f, s] of join) { const lead = f ? 0 : s.length - s.trimStart().length, d = x0 + w(at + s.slice(0, lead)); if (s.trim()) out.push({ tag: f && tagOf(f), item: { ...it, align: 'left', x: it.x + d * c, y: it.y + d * n, s: s.trim() } }); at += s; }
  return out;
}

export function titlePlan(list) {
  const groups = new Map(), of = list.map(({ items, fields }) => {
    const lines = items.filter((it) => it.k !== 'text' && it.k !== 'image'), key = JSON.stringify(lines.map(({ vw, rl, ...q }) => q)); if (!groups.has(key)) groups.set(key, { lines, all: [], still: [], defs: [], names: new Map() });
    const group = groups.get(key), one = { group, logos: items.filter((it) => it.k === 'image'), words: wordsOf(items, fields) }; group.all.push(one); return one;
  });
  const print = ({ s, x, y, h, align, rot, bold }) => JSON.stringify([s, r3(x), r3(y), r3(h), align, r3(rot || 0), !!bold]);
  for (const g of groups.values()) {
    const seen = new Map(); for (const o of g.all) for (const k of new Set(o.words.flatMap(({ item, parts }) => (!parts ? [item] : parts[0].tag || parts[0].item.x !== item.x ? [] : [parts[0].item])).map(print))) seen.set(k, (seen.get(k) || 0) + 1);
    const shared = (it) => seen.get(print(it)) === g.all.length, fixed = new Map();
    for (const o of g.all) {
      const used = new Set(); o.atts = [];
      const add = (tag0, item, place) => { let tag = tag0; if (!tag) { if (!g.names.has(place)) g.names.set(place, 'TEXT_' + (g.names.size + 1)); tag = g.names.get(place); } for (let i = 2; used.has(tag); i++) tag = (tag0 || 'TEXT') + '_' + i; used.add(tag); o.atts.push({ tag, item }); if (!g.defs.some((d) => d.tag === tag)) g.defs.push({ tag, item }); };
      for (const { item, parts } of o.words) (parts || [{ tag: '', item }]).forEach((p, i) => {   // before the first that changes, a word can be the block's; after it, it goes where that one's width leaves it
        if (!p.tag && !i && p.item.x === item.x && shared(p.item)) fixed.set(print(p.item), p.item); else add(p.tag, p.item, JSON.stringify([r3(item.x), r3(item.y), r3(item.rot || 0), i]));
      });
    }
    g.still = [...g.lines, ...fixed.values()];
  }
  return { of: of.map(({ group, atts, logos }) => ({ group, atts, logos })), groups: [...groups.values()] };
}
