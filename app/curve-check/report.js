/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-check/report.js — the check of rolled members in words, and its report: tables for reportPdf (frame/frame-pdf.js) and for a CSV. No DOM. Units and numbers as aisc/report.js.
 *
 *   lsText(row, t) · whereText(row, t, set) · whyText(row, t) · saidText(x, t, set)      x = from-frame.js checkRolled's members
 *   rolledTables({ members, method, t, set, date }) → [{ title, head, rows, numeric }] · rolledPdf(opts) → { bytes, missing } · rolledCsv(opts)
 *   rolledProblems(x, t) → the shared Problems of what is over 1
 */
import { saidStatus } from '../aisc/strength.js';
import { show, unitName, refText, needText, availText, ratioText, inputsText } from '../aisc/report.js';
import { reportPdf } from '../frame/frame-pdf.js';
import { reportCsv } from '../frame/frame-report.js';

const long = (v, set) => [show(v, 'mm', set), unitName('mm', set)].join(' ');
export const lsText = (row, t) => t('curve.chk.ls.' + row.id.toLowerCase());
export function whereText(row, t, set = 'si') {
  const v = row.vars || {}, out = [];
  if (Number.isFinite(v.s)) out.push(t('curve.chk.at', { s: long(v.s, set) }));
  if (Number.isFinite(v.a)) out.push(t('curve.chk.span', { a: long(v.a, set), b: long(v.b, set) }));
  return out.join(', ') || t('curve.chk.whole');
}
const stOf = (s) => (s.main ? 'main' : saidStatus(s));
export const whyText = (row, t) => t('curve.chk.why.' + row.why, { m: row.vars?.m || '', r: Number.isFinite(row.vars?.r) ? row.vars.r.toFixed(1) : '' });
export function saidText({ said, len }, t, set = 'si') {
  if (said.why) return t('curve.chk.said.' + said.why);
  return [said.held ? t('curve.chk.said.held', { list: said.held.map((s) => long(s, set)).join('; ') }) : t('curve.chk.said.no-held'), said.feet ? t('curve.chk.feet') + ': ' + t('curve.chk.feet.' + said.feet) : t('curve.chk.said.no-feet')].join('. ') + '. ' + t('curve.chk.said.len', { l: long(len, set) });
}
export function verdict(res, t, set) {
  const s = res.summary, g = s.governing;
  return [t('curve.chk.st.' + stOf(s)) + '.', g ? t('curve.chk.worst', { r: ratioText(s.worst), ls: lsText(g, t), where: whereText(g, t, set) }) : '', s.open ? t('curve.chk.open', { n: s.open }) : ''].filter(Boolean).join(' ');
}

export function rolledTables({ members, method, t, set = 'si', date = '', full = false }) {
  const T = [{ title: t('curve.chk.rep.data'), head: [t('aisc.rep.item'), t('aisc.rep.value')], rows: [
    [t('aisc.f.method'), t('aisc.f.method.' + method)], [t('curve.chk.rep.code'), t('curve.chk.rep.codes')], [t('curve.chk.full.short'), t(full ? 'curve.chk.yes' : 'curve.chk.no')],
    [t('aisc.col.req') + ', ' + t('aisc.col.avail'), t('aisc.rep.units', { f: unitName('N', set), m: unitName('Nmm', set), s: unitName('MPa', set), l: unitName('mm', set) })], ...(date ? [[t('aisc.rep.date'), date]] : []), [t('aisc.rep.reviewer'), '_'.repeat(60)]] },
  { title: t('curve.chk.rep.all'), head: [t('curve.chk.col.member'), t('curve.chk.col.profile'), t('aisc.col.state'), t('aisc.col.ratio')], numeric: [3], rows: members.map((x) => [x.name, x.profile + ' ' + x.grade, t('curve.chk.st.' + stOf(x.res.summary)), x.res.summary.worst === null ? '' : ratioText(x.res.summary.worst)]) }];
  for (const x of members) {
    const done = x.res.rows.filter((r) => r.status !== 'not-checked'), open = x.res.rows.filter((r) => r.status === 'not-checked'), title = x.name + ', ' + x.profile;
    T.push({ title, head: [t('aisc.rep.item'), t('aisc.rep.value')], rows: [[t('aisc.rep.result'), verdict(x.res, t, set)], [t('curve.chk.rep.said'), saidText(x, t, set)]] });
    if (done.length) T.push({ title: title + ': ' + t('aisc.rep.rows'), numeric: [3, 4, 5], head: [t('aisc.col.ls'), t('aisc.col.where'), t('aisc.col.ref'), t('aisc.col.req'), t('aisc.col.avail'), t('aisc.col.ratio'), t('aisc.col.state'), t('aisc.col.case')],
      rows: done.map((r) => [lsText(r, t), whereText(r, t, set), refText(r), needText(r, set), availText(r, t, set), ratioText(r.ratio), t('aisc.row.' + r.status), r.vars?.case || '']) });
    if (open.length) T.push({ title: title + ': ' + t('aisc.open.title'), head: [t('aisc.col.ls'), t('aisc.col.where'), t('aisc.col.ref'), t('aisc.col.why')], rows: open.map((r) => [lsText(r, t), whereText(r, t, set), refText(r), whyText(r, t)]) });
    if (done.length) T.push({ title: title + ': ' + t('aisc.rep.inputs'), head: [t('aisc.col.ls'), t('aisc.col.inputs')], rows: done.map((r) => [lsText(r, t), inputsText(r, method, set)]) });
  }
  const as = [...new Set(members.flatMap((x) => x.res.assume))];
  if (as.length) T.push({ title: t('aisc.assume.title'), head: ['', t('aisc.col.note')], rows: as.map((k, i) => [String(i + 1), t('curve.chk.as.' + k)]) });
  return T;
}
export function rolledPdf(o) {
  const { t } = o;
  return reportPdf(rolledTables(o), { title: t('curve.chk.rep.title'), sub: [o.name, o.date].filter(Boolean).join('   '), paper: o.set === 'us' ? 'letter' : 'a4', page: (n, all) => t('aisc.aid') + '   ' + t('aisc.rep.page', { n, of: all }), continued: t('aisc.rep.cont') });
}
export const rolledCsv = (o) => reportCsv([{ title: o.t('curve.chk.rep.title'), head: [o.t('aisc.aid')], rows: [] }, ...rolledTables(o)]);

export function rolledProblems(x, t) {
  return x.res.rows.filter((r) => r.status === 'fail').map((r) => {
    const vars = { label: x.name, component: lsText(r, t), pct: Number.isFinite(r.ratio) ? Math.round(r.ratio * 100) : '∞' };
    return { id: 'rolled:' + x.id + ':' + r.id, code: 'rolled.over', severity: 'error', msg: { key: 'curve.chk.prob', vars }, text: t('curve.chk.prob', vars), about: [{ kind: 'member', id: x.id, label: x.name }], source: { kind: 'check', name: 'detailcraft.rolled' },
      found: { value: Math.round(r.ratio * 1000) / 1000, unit: 'Ru/Rn' }, req: { op: '<=', value: 1, unit: 'Ru/Rn' }, ...(r.vars?.case ? { part: r.vars.case } : {}) };
  });
}
