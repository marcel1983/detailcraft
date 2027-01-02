/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-rules.js — what is checked against what, and how. No DOM.
 *
 * state.clashRules = [{ id, kind, a, b, gap, off?, name? }]      Absent = the set to start with (DEFAULT_RULES). With one the file is version 11 (model.js).
 *   kind   'touch' they run into each other by more than `gap` mm (a tolerance)      'clear' nearer than `gap` mm
 *          (against a cloud: 'touch' and 'clear' only; a point deeper in the piece than `gap`, or nearer than it)
 *          'wrench' no room for the socket on the heads and nuts of the bolts of a (gap: how much room, mm)      'twice' the same piece twice in one place (gap: mm)
 *   a, b   a group: GROUPS, 'ref' (all the reference models), 'ref:<id>', 'ref:<id>:type|layer|level|system:<name>', 'cloud' (all the point clouds), 'cloud:<id>'
 *
 *   COVER_GROUPS  the same for sheets, trims, gutters, deck and pour stops: 'sheeting' is all of them. Apart from GROUPS, for only a model that has some is asked about them        usesCoverRules(state) → does a rule that is written name one of them        namesSheets(state) → … one of them that is not the pour stops, which have rules of their own (namesStops)
 *
 *   MASONRY_GROUPS  and for the walls of block and brick (mas/mas-rec.js), apart for the same reason
 *
 *   rulesOf(state) → [rule]      cleanRules(list) → [rule]  untrusted      setRules(tx, list)      sayRule(rule, state) → its name      sayGroup(g, state)
 */
import { t, has } from './i18n.js';

export const RULE_KINDS = Object.freeze(['touch', 'clear', 'wrench', 'twice']);
export const GROUPS = Object.freeze(['steel', 'members', 'plates', 'stairs', 'bolts', 'anchors', 'footings', 'concrete', 'rebar', 'generic']);   // generic: the generic walls (gwall.js)
export const COVER_GROUPS = Object.freeze(['sheeting', 'sheets', 'trims', 'gutters', 'stops']), MASONRY_GROUPS = Object.freeze(['masonry']);
export const MAX_RULES = 100, WRENCH_ROOM = 60;
const R = (id, kind, a, b, gap, off = false) => Object.freeze({ id, kind, a, b, gap, ...(off ? { off: true } : {}) });
export const DEFAULT_RULES = Object.freeze([
  R('steel-steel', 'touch', 'steel', 'steel', 1), R('bolts-steel', 'touch', 'bolts', 'steel', 1), R('steel-footings', 'touch', 'steel', 'footings', 1), R('steel-concrete', 'touch', 'steel', 'concrete', 1),
  R('footings-footings', 'touch', 'footings', 'footings', 1), R('footings-concrete', 'touch', 'footings', 'concrete', 1), R('concrete-concrete', 'touch', 'concrete', 'concrete', 10, true), R('anchors-steel', 'touch', 'anchors', 'steel', 1), R('anchors-rebar', 'touch', 'anchors', 'rebar', 1),
  R('steel-ref', 'touch', 'steel', 'ref', 1), R('bolts-ref', 'touch', 'bolts', 'ref', 1), R('anchors-ref', 'touch', 'anchors', 'ref', 1), R('footings-ref', 'touch', 'footings', 'ref', 1, true), R('concrete-ref', 'touch', 'concrete', 'ref', 1, true),
  R('steel-ref-clear', 'clear', 'steel', 'ref', 50, true),
  R('wrench-steel', 'wrench', 'bolts', 'steel', WRENCH_ROOM), R('wrench-ref', 'wrench', 'bolts', 'ref', WRENCH_ROOM),
  R('twice-steel', 'twice', 'steel', 'steel', 1), R('twice-bolts', 'twice', 'bolts', 'bolts', 1), R('twice-ref', 'twice', 'ref', 'ref', 1, true),
]);
/** What is checked against a laser scan when there is one and the rules are still those to start with. */
export const CLOUD_RULES = Object.freeze([R('steel-cloud', 'touch', 'steel', 'cloud', 10), R('steel-cloud-clear', 'clear', 'steel', 'cloud', 50, true)]), CLOUD = /^cloud(:pc-\d{1,9})?$/, isCloud = (g) => CLOUD.test(g);
const ID = /^[a-z][a-z0-9-]{0,40}$/, REF = /^ref(:rm-\d{1,9}(:(type|layer|level|system):[^\u0000-\u001f\u007f]{0,200})?)?$/;
export const okGroup = (g) => typeof g === 'string' && (GROUPS.includes(g) || COVER_GROUPS.includes(g) || MASONRY_GROUPS.includes(g) || REF.test(g) || CLOUD.test(g));
const word = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
export function cleanRule(x) {
  if (!x || typeof x !== 'object' || !ID.test(x.id) || !RULE_KINDS.includes(x.kind) || !okGroup(x.a) || !okGroup(x.b) || typeof x.gap !== 'number' || !(x.gap >= 0 && x.gap <= 5000)) return null;
  if ((isCloud(x.a) || isCloud(x.b)) && ((isCloud(x.a) && isCloud(x.b)) || (x.kind !== 'touch' && x.kind !== 'clear'))) return null;
  if (x.kind === 'wrench' && x.a !== 'bolts' && x.a !== 'anchors') return null; if ((x.kind === 'clear' || x.kind === 'wrench') && !(x.gap > 0)) return null;
  const name = word(x.name, 120); return { id: x.id, kind: x.kind, a: x.a, b: x.b, gap: x.gap, ...(x.off === true ? { off: true } : {}), ...(name ? { name } : {}) };
}
export function cleanRules(list) { const out = [], seen = new Set(); let dropped = 0; for (const x of Array.isArray(list) ? list : []) { const c = out.length < MAX_RULES ? cleanRule(x) : null; if (c && !seen.has(c.id)) { seen.add(c.id); out.push(c); } else dropped++; } return { list: out, dropped }; }
/** Bar against bar, in a project that sets the bars of its beams beside those of the columns (rc/aside.js); older projects would wake up with a thousand of them. */
export const BAR_RULES = Object.freeze([R('rebar-rebar', 'touch', 'rebar', 'rebar', 1)]), besideBars = (s) => !!s.rc?.settings?.fit && s.rc.settings.fitGap > 0;
/** What is checked against the generic walls in a project that has them. Anchor rods, footings and concrete may well go into a wall that is there: off. */
export const GENERIC_RULES = Object.freeze([R('steel-generic', 'touch', 'steel', 'generic', 1), R('bolts-generic', 'touch', 'bolts', 'generic', 1), R('wrench-generic', 'wrench', 'bolts', 'generic', WRENCH_ROOM), R('anchors-generic', 'touch', 'anchors', 'generic', 1, true), R('footings-generic', 'touch', 'footings', 'generic', 1, true), R('concrete-generic', 'touch', 'concrete', 'generic', 1, true)]);
/** What is checked against the sheets, trims, gutters and downspouts in a project that has some (cover/cover-clash.js). Screws hold sheets, and trims are fitted round steel: off. */
export const COVER_RULES = Object.freeze([R('sheeting-ref', 'touch', 'sheeting', 'ref', 5), R('sheets-steel', 'touch', 'sheets', 'steel', 5), R('sheets-concrete', 'touch', 'sheets', 'concrete', 5), R('sheets-footings', 'touch', 'sheets', 'footings', 5), R('gutters-steel', 'touch', 'gutters', 'steel', 5), R('gutters-concrete', 'touch', 'gutters', 'concrete', 5), R('gutters-footings', 'touch', 'gutters', 'footings', 5), R('sheets-bolts', 'touch', 'sheets', 'bolts', 5, true), R('trims-steel', 'touch', 'trims', 'steel', 5, true), R('trims-bolts', 'touch', 'trims', 'bolts', 5, true), R('sheets-generic', 'touch', 'sheets', 'generic', 5, true)]);
/** And against the pour stops, where there are some. Apart from the others, or the rules that a project without them starts with would change. */
export const STOP_RULES = Object.freeze([R('stops-steel', 'touch', 'stops', 'steel', 5), R('stops-concrete', 'touch', 'stops', 'concrete', 5), R('stops-footings', 'touch', 'stops', 'footings', 5), R('stops-bolts', 'touch', 'stops', 'bolts', 5, true)]);
export const hasStops = (s) => !!s.covers?.some((w) => w.kind === 'deck' && w.on?.slab && w.deck?.stops?.some((q) => (q.kind || 'sheet') === 'sheet')), namesStops = (s) => !!s.clashRules?.some((r) => r.a === 'stops' || r.b === 'stops');
export const usesCoverRules = (s) => !!s.clashRules?.some((r) => COVER_GROUPS.includes(r.a) || COVER_GROUPS.includes(r.b));
export const namesSheets = (s) => !!s.clashRules?.some((r) => [r.a, r.b].some((g) => g !== 'stops' && COVER_GROUPS.includes(g)));
/** What is checked against the walls of block and brick in a project that has them. Columns and ties of concrete are cast against them: off. */
export const MASONRY_RULES = Object.freeze([R('masonry-steel', 'touch', 'masonry', 'steel', 1), R('masonry-ref', 'touch', 'masonry', 'ref', 1), R('masonry-concrete', 'touch', 'masonry', 'concrete', 1, true)]);
/** The set to start with for this model. */
export const firstRules = (s) => (s.pointClouds?.length || besideBars(s) || s.genericWalls?.length || s.covers?.length || s.masonry?.length ? [...DEFAULT_RULES, ...(s.pointClouds?.length ? CLOUD_RULES : []), ...(besideBars(s) ? BAR_RULES : []), ...(s.genericWalls?.length ? GENERIC_RULES : []), ...(s.covers?.length ? COVER_RULES : []), ...(hasStops(s) ? STOP_RULES : []), ...(s.masonry?.length ? MASONRY_RULES : [])] : DEFAULT_RULES);
export const rulesOf = (s) => (s.clashRules?.length ? s.clashRules : firstRules(s));
/** Puts the rules in the model; the set to start with is not written. */
export function setRules(tx, list) { const c = cleanRules(list); if (!c.list.length || c.dropped) throw new Error(t('clash.rule.err')); if (JSON.stringify(c.list) === JSON.stringify(firstRules(tx.s))) delete tx.s.clashRules; else tx.s.clashRules = c.list; }
export const newRuleId = (list) => { let v; do v = 'own-' + Math.floor(1e8 + Math.random() * 9e8); while (list.some((r) => r.id === v)); return v; };

export function sayGroup(g, s) {
  if (GROUPS.includes(g) || COVER_GROUPS.includes(g) || MASONRY_GROUPS.includes(g)) return t('clash.group.' + g); if (g === 'ref') return t('clash.group.ref'); if (g === 'cloud') return t('clash.group.cloud'); if (isCloud(g)) { const r = (s?.pointClouds || []).find((x) => 'cloud:' + x.id === g); return r ? r.name || t('pc.unnamed') : t('clash.group.gone'); } const [, id, by] = g.split(':'), r = (s?.refModels || []).find((x) => x.id === id), name = r ? r.name || t('rm.unnamed') : t('clash.group.gone');
  return by ? t('clash.group.of', { what: g.split(':').slice(3).join(':') || t('rm.nothing'), by: t('rm.by.' + by), name }) : name;
}
export const sayRule = (r, s) => r.name || t('clash.rule.say.' + r.kind, { a: sayGroup(r.a, s), b: sayGroup(r.b, s), gap: String(r.gap) });
export const sayKind = (k) => t(has('clash.kind.' + k) ? 'clash.kind.' + k : 'clash.kind.touch');
