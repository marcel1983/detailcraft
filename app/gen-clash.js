/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-clash.js — do the pieces of a form run into each other or into what they are joined to? Asked on the copy its picture is made from, before it is in the model.
 * The answer is that of the clash check by rules (clash-run.js): steel on steel, bolts on steel, and steel that is there twice. No DOM.
 *   *lookInto(T) → a generator (yields now and then, so that the window stays alive); returns { n, first: [a, b] or null }      T: what trial() of gen-view.js gave
 */
import { clashRun } from './clash-run.js';
import { DEFAULT_RULES } from './clash-rules.js';
import { markParts } from './marks.js';

const ASKED = new Set(['steel-steel', 'bolts-steel', 'twice-steel']);
export function* lookInto(T) {
  const st = T.model.state, tag = T.made.id + ':', mine = new Set(st.members.filter((m) => m.gen?.startsWith(tag)).map((m) => m.id)), names = new Map(st.members.map((m) => [m.id, [m.name, m.profile].filter(Boolean).join(' ')]));
  const g = clashRun({ state: st, built: T.built, marks: markParts(T.built, {}), rules: DEFAULT_RULES.filter((q) => ASKED.has(q.id)) }); let r;
  for (;;) { r = g.next(); if (r.done) break; yield; }
  const is = (x) => mine.has(x.member), hit = r.value.items.filter((i) => is(i.a) || is(i.b) || (!i.a.member && !i.b.member)), one = hit.find((i) => i.rule !== 'twice-steel') || hit[0], word = (x) => names.get(x.member) || x.name || x.mark || '';
  return { n: hit.length, first: one ? [word(one.a), word(one.b)] : null };
}
