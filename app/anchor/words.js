/* SPDX-License-Identifier: Apache-2.0 */
/**
 * anchor/words.js — what a person said of the concrete round the anchors, as lines of a report: only what was said, in the words of the panel. No DOM.
 *
 *   ancWord(t, key, value) → text
 *   ancItems(anc, t, { show, unitName, toShown, typedName, set, base, wall, site }) → [[what, value]]
 */
import { SIDES } from './rec.js';

/** A choice of the panel in words. */
export const ancWord = (t, key, v) => t((v === 'yes' || v === 'no') && key !== 'cracked' ? 'anc.' + v : 'anc.f.' + key + '.' + v);

export function ancItems(a, t, { show, unitName, toShown, typedName, set, base = true, wall = false, site = false }) {
  const out = [], len = (key, v) => { if (v) out.push([t('anc.f.' + key, { u: unitName('mm', set) }), show(v, 'mm', set)]); }, pick = (key, v) => out.push([t('anc.f.' + key), ancWord(t, key, v)]), num = (key, v) => { if (v !== undefined) out.push([t('anc.f.' + key), String(v)]); }, val = (key, kind, v) => { if (v !== undefined) out.push([t('anc.f.' + key, { u: typedName(kind, set) }), String(Math.round(toShown(v, kind, set) * 1000) / 1000)]); };
  pick('ed', a.ed || '19'); if (site) { len('ha', a.ha); len('cover', a.cover); } if (!wall && base) pick('from', a.from || 'foot'); val(wall ? 'fc.wall' : 'fc', 'stress', a.fc);
  if (wall || a.from === 'typed') { for (const s of SIDES) out.push([t('anc.f.edge.' + s + (wall ? '.wall' : ''), { u: unitName('mm', set) }), a.edges?.[s] ? show(a.edges[s], 'mm', set) : t('anc.far')]); len('ha', a.ha); len('cover', a.cover); }
  pick('cracked', a.un ? 'no' : 'yes'); if (a.lam) out.push([t('anc.f.lam'), t('anc.f.lam.' + Math.round(a.lam * 100))]); pick('supN', a.supN ? 'yes' : 'no'); pick('supV', a.supV ? 'yes' : 'no'); if (a.bar) pick('bar', a.bar); if (a.ed === '25') pick('red', a.red ? 'yes' : 'no');
  if (base || site) { pick('end', a.end || 'nut'); len('eh', a.end === 'hook' && a.eh); len('wash-side', a.wash?.side); len('wash-t', a.wash?.t); }
  if (base) { len('tip', a.tip); if (a.torq) pick('torq', 'yes'); pick('shear', a.shear || 'none'); if (a.tight) pick('tight', 'yes'); }
  if (a.end === 'post' && a.post) { const p = a.post; if (p.name) out.push([t('anc.f.p-name'), p.name]); num('p-cat', p.cat); for (const k of ['np', 'nsa', 'vsa']) val('p-' + k, 'force', p[k]); num('p-kc', p.kc); for (const k of ['cac', 'smin', 'camin', 'hmin']) len('p-' + k, p[k]); }
  for (const [k, list] of [['barN', ['at', 'top', 'deep']], ['barV', ['long']]]) if (a[k]) { pick(k, 'yes'); out.push([t('anc.f.bar-size'), a[k].bar || '']); num('bar-legs', a[k].legs); for (const f of list) len('bar-' + f, a[k][f]); val('bar-fy', 'stress', a[k].fy); }
  if (a.seis) { pick('seis', 'yes'); pick('seis-n', a.seis.N || 'none'); pick('seis-v', a.seis.V || 'none'); len('stretch', a.seis.stretch); }
  return out;
}
