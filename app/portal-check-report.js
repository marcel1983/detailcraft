/* SPDX-License-Identifier: Apache-2.0 */
/**
 * portal-check-report.js — the strength check of a portal frame in words, and its report. No DOM. Units and numbers as aisc/report.js and stair-check/report.js.
 *
 *   verdict(res, t) · whatText(row, t) · limitsText(row, t) · limitRows(res, t, set) · lists(res, t) → { missing, doubt, open }
 *   portalTables({ rec, res, t, set, date, name }) · portalPdf(opts) → { bytes, missing } · portalCsv(opts)
 */
import { show, unitName } from './aisc/report.js';
import { qShow, qUnit } from './stair-check/report.js';
import { reportPdf } from './frame/frame-pdf.js';
import { reportCsv } from './frame/frame-report.js';
import { whyText } from './frame/frame-status.js';

const K = 'gen.chk.', u = (v, k, set) => show(v, k, set) + ' ' + unitName(k, set), q = (v, k, set) => [qShow(v, k, set), qUnit(k, set)].filter(Boolean).join(' ');
export const failText = (why, t) => t(K + 'bad.' + why);
/** How much of a strength is used, as the Analysis tab writes it. Over it, never rounded down to 100. */
export const useText = (u) => ((u > 1 ? Math.ceil(u * 1000 - 1e-6) : Math.round(u * 1000)) / 10).toFixed(1) + ' %';
export const verdict = (res, t) => (res.ok ? t(K + 'st.' + (res.alone && res.status === 'ok' ? 'rows-ok' : res.status)) + (res.util === null ? '' : ' ' + t(K + 'worst', { r: useText(res.util) })) : failText(res.why, t));
const cold = (r) => r.role === 'purlin' || r.role === 'girt';
export const memberText = (role, t) => t('gen.f.portal.' + role);
/** Enough, and only for what was given while a load is missing. */
export const stateText = (r, t, res) => t(K + 'row.' + (r.status === 'ok' && (res?.missing.length || (cold(r) && res?.doubt.includes('wind-parts'))) ? 'given' : r.status));
export const whatText = (r, t) => (cold(r) ? (r.why ? t(K + 'cold.why.' + r.why) : t(K + 'cold.' + r.id) + (r.part ? ', ' + t(K + 'cold.part') : '')) : r.why ? whyText({ torsion: 0 }, r.why, t) : r.id ? t('frame.des.check.' + r.id) : '');
/** Why a sheet pulled off a row is not counted as holding it: what of the section is out of the limits of that rule. */
export const limitsText = (r, t) => t(K + 'cold.limits', { what: r.limits.map((k) => t(K + 'cold.lim.' + k)).join('; ') });
export const ratioOf = (r) => (r.util === null ? '' : useText(r.util));
export function limitRows(res, t, set) {
  return ['sag', 'psag', 'sway', 'drift'].filter((k) => res[k]).map((k) => { const d = res[k]; return { k, over: d.over, name: t(K + 'lim.' + k), text: t(K + 'lim.v', { v: u(d.v, 'mm', set), n: Math.round(d.L / Math.max(d.v, 1e-6)), max: Math.round(d.limit) }) }; });
}
export function lists(res, t) {
  return { missing: res.missing.map((k) => (k === 'wind' && res.wind?.bad ? t(K + 'windbad.' + (res.wind.bad === 'valley' ? 'valley' : 'other')) : t(K + 'miss.' + k))), doubt: res.doubt.map((k) => t(K + 'doubt.' + k)), open: res.open.map((k) => t(K + 'open.' + k)) };
}
export const feetText = (res, t, set) => t(K + 'feet.v', { down: u(res.reactions.down, 'N', set), up: u(res.reactions.up, 'N', set), push: u(res.reactions.push, 'N', set) });
export function loadRows(rec, res, t, set) {
  const c = rec.check, no = (k) => t(K + (res.missing.includes(k) ? 'notgiven' : 'none')), rows = res.alone ? [] : [[t(K + 'f.base'), t(K + 'base.' + c.base)], [t(K + 'width'), u(res.width, 'mm', set)]];
  for (const k of res.alone ? ['dead', 'live', 'snow'] : ['dead', 'wall', 'live', 'snow']) rows.push([t(K + 'f.' + k), c[k] ? q(c[k], 'kPa', set) : no(k)]);
  rows.push([t(K + 'f.sheet'), c.sheet ? t(K + 'sheet.' + c.sheet) : t(K + 'notgiven')]);
  rows.push([t(K + 'g.wind'), res.wind?.qh ? t(K + 'wind.v', { v: q(c.wind.v, 'm/s', set), e: c.wind.exp, kzt: c.wind.kzt, enc: t(K + 'enc.' + c.wind.enc), q: q(res.wind.qh / 1000, 'kPa', set) }) : res.wind?.bad ? lists(res, t).missing[res.missing.indexOf('wind')] : no('wind')]);
  if (res.alone) return rows;
  rows.push([t(K + 'g.seis'), res.seis ? t(K + 'seis.v', { sds: c.seis.sds, sd1: c.seis.sd1, ie: c.seis.ie, rho: c.seis.rho, r: res.seis.R, sys: t(K + 'sys.' + c.seis.sys), cs: res.seis.Cs.toFixed(3), w: u(res.seis.W, 'N', set), v: u(res.seis.V, 'N', set) }) : no('seis')]);
  for (const k of ['lbCol', 'lbRaf']) rows.push([t(K + 'f.' + k), c[k] ? u(c[k], 'mm', set) : t(K + 'lb.ends')]);
  return rows;
}
export function portalTables({ rec, res, t, set = 'si', date = '', name = '' }) {
  const kv = [t('aisc.rep.item'), t('aisc.rep.value')], L = lists(res, t), note = ['', t('aisc.col.note')], numbered = (list) => list.map((s, i) => [String(i + 1), s]);
  const T = [{ title: t(res.alone ? 'gen.kind.purlins' : 'gen.kind.portal'), head: kv, rows: [...(name ? [[t('stair.chk.rep.stair'), name]] : []), [t('stair.chk.rep.sizes'), ['col', 'mid', 'raf', 'purlin', 'girt'].filter((k) => res.rows.some((r) => r.role === k)).map((k) => memberText(k, t) + ' ' + res.rows.find((r) => r.role === k).name).join('; ') + '; ' + [...(res.alone ? [] : [rec.material]), ...(res.rows.some(cold) ? [rec.coldMat] : [])].join('; ')],
    [t(K + 'shape'), res.alone ? t(K + 'shape.rows', { bays: res.as.bays, h: u(res.lines.eave, 'mm', set), a: Math.round(res.lines.theta * 10) / 10 }) : t(K + 'shape.v', { spans: rec.spans, bays: rec.bays, h: u(rec.h, 'mm', set), s: rec.slope, roof: t('gen.c.portal.roof.' + rec.roof) })], [t('aisc.rep.result'), verdict(res, t)], [t('stair.chk.rep.code'), t(K + 'codes')], ...(date ? [[t('aisc.rep.date'), date]] : []), [t('aisc.rep.reviewer'), '_'.repeat(60)]] }];
  if (L.missing.length || L.doubt.length) T.push({ title: t(K + 'missing'), head: note, rows: numbered([...L.missing, ...L.doubt]) });
  T.push({ title: t('stair.chk.rep.families'), head: [t('stair.chk.col.who'), t('stair.chk.col.section'), t('aisc.col.ls'), t('aisc.col.ref'), t(K + 'use'), t('aisc.col.state'), t('stair.chk.col.combo')], numeric: [4], rows: res.rows.map((r) => [memberText(r.role, t), r.name, [whatText(r, t), ...(r.limits ? [limitsText(r, t)] : [])].join('. '), r.clause || '', ratioOf(r), stateText(r, t, res), r.set]) });
  T.push({ title: t(K + 'limits'), head: kv, rows: limitRows(res, t, set).map((r) => [r.name, r.text + (r.over ? '. ' + t(K + 'row.over') : '')]) });
  T.push({ title: t('stair.chk.rep.loads'), head: kv, rows: loadRows(rec, res, t, set) });
  if (!res.alone) { T.push({ title: t(K + 'feet'), head: kv, rows: [[t(K + 'feet.max'), feetText(res, t, set)]] });
  T.push({ title: t(K + 'cases'), head: kv, rows: ['D', 'Lr', 'S', 'WL', 'WR', 'WA', 'E'].filter((k) => res.model.cases.some((c) => c.id === k || (k[0] === 'W' && c.name.startsWith(k)))).map((k) => [k, t(K + 'case.' + k)]) });
  T.push({ title: t('stair.chk.rep.combos'), head: [t('stair.chk.col.combo'), t('stair.chk.col.factors')], rows: res.model.combos.filter((c) => c.id.endsWith('a')).map((c) => [c.name, c.factors.filter((f) => !/^N(D|Lr|S)/.test(f.case)).map((f, i) => (f.f < 0 ? '- ' : i ? '+ ' : '') + Math.round(Math.abs(f.f) * 1e3) / 1e3 + ' ' + res.model.cases.find((q) => q.id === f.case).name).join(' ')]) }); }
  T.push({ title: t('aisc.assume.title'), head: note, rows: numbered([...(res.alone ? [] : ['dam', 'plane', 'snow', 'wind', 'held']), ...(res.rows.some((r) => cold(r) && r.util !== null) ? ['rows', 'rowsheet', 'rowwind'] : [])].map((k) => t(K + 'as.' + k))) });
  T.push({ title: t(K + 'open'), head: note, rows: numbered(L.open) });
  return T.filter((x) => x.rows.length);
}
export function portalPdf(o) {
  const { t } = o;
  return reportPdf(portalTables(o), { title: t(K + 'title' + (o.res.alone ? '.rows' : '')), sub: [o.name, o.date].filter(Boolean).join('   '), paper: o.set === 'us' ? 'letter' : 'a4', page: (n, all) => t('aisc.aid') + '   ' + t('aisc.rep.page', { n, of: all }), continued: t('aisc.rep.cont') });
}
export const portalCsv = (o) => reportCsv([{ title: o.t(K + 'title' + (o.res.alone ? '.rows' : '')), head: [o.t('aisc.aid')], rows: [] }, ...portalTables(o)]);
