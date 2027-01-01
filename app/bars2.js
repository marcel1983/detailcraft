/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bars2.js — what a project says of its concrete and its bars that programs before file version 21 do not know, in one place: is there any, and the project without it. No DOM.
 *
 *   sheetSetup.sheetGen 3        the lists of bars are written the newer way (sheet-gen.js barListOn)
 *   rc.settings                  the steel's name, the lengths bars are bought in, the factors of hooks … (rc/bar-settings.js)
 *   ties.inner of a column or a pedestal     the ties of the bars between the corners (rc/inner-ties.js)
 *   barLists                     the lists of bars that were sent (bar-list-rec.js)
 *   sheetSetup.planConcrete      true: the concrete is drawn on the general plans; the project's own, never the browser's
 *
 *   usesBars2(state)             has it any of them (model.js writes file version 21)
 *   usesBars3(state)             has it what programs before file version 31 do not know of it: ties.inner 'hoops' (the further closed ties), foundation.soil.fc (the strength given for footings whose text says none)
 *   usesBars4(state)             has it what programs before file version 35 do not know of it: the sheets of the columns laid out clear of the bars, stirrups that stop at the columns and beams that cross with
 *                                their bars one under the other (settings.fit), a beam that is said to go below or above (under)
 *   usesBars5(state)             has it what programs before file version 41 do not know of it: the sheets of the beams laid out clear of the bars too (settings.sheet 3), their bars set
 *                                beside those of the columns (settings.fitGap)
 *   usesBars6(state)             has it what programs before file version 45 do not know of it: the bars of the columns bent into the lap of a narrower one above (settings.crank, crank of a
 *                                column), the ties of the columns in their joints with beams (settings.jointTies), or a list that was sent with such bars
 *   usesBars7(state)             has it what programs before file version 49 do not know of it: the moment frame somebody chose for the columns (settings.frame, frame of a column), a force given for its checks (pu, vs),
 *                                a column whose bars begin over its foot or go on further over its top (start, rise; the rise of a wall is another thing: rc/wall-arc.js)
 *   usesBars8(state)             has it what programs before file version 51 do not know of it: the moment frame said of one beam, or its axial force (frame, pu of a beam)
 *   withoutBars2(state) → null (it has none) | { why } (no copy can be made without it) | { state, left: [what stayed behind, in words] }      older-copy.js; the state given stays as it is
 *   barWays(state) → { on, settings, sent, book }      what the schedule of bars goes by (rebar.js bendingSchedule, rc/schedule.js rcSchedule)
 */
import { t } from './i18n.js';
import { barListOn } from './sheet-gen.js';
import { BAR_KEYS } from './rc/bar-settings.js';
import { cleanSettingsRc } from './rc-detail.js';
import { bookOf } from './bar-sent.js';
import { fitMakes } from './rc-fit.js';
import { colsMakes } from './rc-cols.js';
import { frameMakes } from './rc-frame.js';
import { usesFcGiven } from './foundation.js';

const hoops = (x) => x?.ties?.inner?.k === 'hoops';
export const usesBars3 = (s) => usesFcGiven(s) || !!s.rc?.elements?.some(hoops) || !!s.footings?.some((f) => f.peds?.some(hoops));
export const usesBars6 = (s) => s.rc?.settings?.crank !== undefined || s.rc?.settings?.jointTies !== undefined || !!s.rc?.elements?.some((x) => x.crank !== undefined) || !!s.barLists?.some((l) => l.rows?.some((r) => r.s === 'Z'));
const FRAME = ['frame', 'pu', 'vs', 'start', 'rise'];
export const usesBars7 = (s) => s.rc?.settings?.frame !== undefined || !!s.rc?.elements?.some((x) => x.kind !== 'wall' && FRAME.some((k) => x[k] !== undefined));
const framed = (x) => x.kind === 'beam' && (x.frame !== undefined || x.pu !== undefined);
export const usesBars8 = (s) => !!s.rc?.elements?.some(framed);
export const usesBars5 = (s) => s.rc?.settings?.sheet === 3 || s.rc?.settings?.fitGap !== undefined;
export const usesBars4 = (s) => s.rc?.settings?.sheet !== undefined || s.rc?.settings?.fit !== undefined || !!s.rc?.elements?.some((x) => x.under !== undefined);
const tied = (x) => !!(x?.ties?.inner || x?.innerDropped);
const settings = (s) => BAR_KEYS.filter((k) => s.rc?.settings?.[k] !== undefined);

export const usesBars2 = (s) => barListOn(s) || !!s.barLists?.length || s.sheetSetup?.planConcrete === true || settings(s).length > 0 || !!s.rc?.elements?.some(tied) || !!s.footings?.some((f) => f.peds?.some(tied));

export function withoutBars2(s) {
  if (!usesBars2(s) && !usesBars3(s) && !usesBars4(s) && !usesBars6(s) && !usesBars7(s)) return null;
  const n = (s.rc?.elements || []).filter((x) => x.ties?.inner).length; if (n) return { why: t('bar2.older.inner', { n }) };   // without those ties it would be another column
  const m = fitMakes(s); if (m) return { why: t('bar2.older.beams', { n: m }) };   // with stirrups in the joints and all bars at one level they would be other beams
  const c = colsMakes(s); if (c) return { why: t('bar2.older.cols', { n: c }) };   // with bars that go straight up they would be other columns
  const f = frameMakes(s); if (f) return { why: t('bar2.older.start', { n: f }) };   // with bars that begin at the foot they would be other columns
  const out = { ...s }, left = [], keys = settings(s);
  if (s.rc) out.rc = { ...s.rc, settings: Object.fromEntries(Object.entries(s.rc.settings).filter(([k]) => !BAR_KEYS.includes(k))), elements: s.rc.elements.map(({ innerDropped, under, crank, frame, pu, vs, ...x }) => x) };
  left.push(...keys.map((k) => t('bar2.older.' + (k === 'inner' ? 'set-inner' : k))));
  if (s.rc?.elements?.some((x) => x.under !== undefined)) left.push(t('bar2.older.under'));
  if (s.rc?.elements?.some((x) => x.crank !== undefined)) left.push(t('bar2.older.crank-one'));
  if (s.rc?.elements?.some((x) => x.frame !== undefined || x.pu !== undefined || x.vs !== undefined)) left.push(t('bar2.older.frame-one'));
  if (s.barLists?.length) { delete out.barLists; left.push(t('bar2.older.lists', { n: s.barLists.length })); }
  if (s.sheetSetup?.planConcrete) { const { planConcrete, ...q } = s.sheetSetup; if (Object.keys(q).some((k) => k !== 'v')) out.sheetSetup = q; else delete out.sheetSetup; if (s.rc?.elements?.length) left.push(t('bar2.older.plan')); }   // every new project has it on: only news where there is something to draw
  if (usesFcGiven(s)) { const { fc, ...soil } = s.foundation.soil; out.foundation = { ...s.foundation, soil }; left.push(t('bar2.older.fc', { fc })); }
  if (barListOn(out)) out.sheetSetup = { ...out.sheetSetup, sheetGen: 2 };   // the rest of it is taken out by sheet-gen.js
  return { state: out, left };
}

export const barWays = (s) => ({ on: barListOn(s), settings: s.rc?.settings || cleanSettingsRc({}), sent: s.barLists || [], book: bookOf(s) });
