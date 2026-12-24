/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/seismic-words.js — a prequalified connection's name and what the engineer gave for its check, in words. No DOM.
 *
 *   seismicName(conn, t) → 'Reduced beam section (radius cut)' or ''
 *   seismicItems(conn, t, { show, unitName, toShown, typedName, set }) → [[name, value]] for the report (report.js gives its own units)
 */
import { seismicOf } from '../conn-seismic.js';

const N = { rbs: 1, wufw: 2, bfp: 3, '4e': 1, '4es': 2, '8es': 3 };
export const seismicName = (conn, t) => { const k = seismicOf(conn); return k ? t('app.conn.choice.' + (conn.type === 'moment' ? 'preq' : 'epreq') + '.' + N[k]) : ''; };

export function seismicItems(conn, t, { show, unitName, toShown, typedName, set }) {
  if (!seismicOf(conn)) return [];
  const s = conn.design?.seis || {}, u = unitName('mm', set), f = typedName('force', set), none = t('aisc.f.frame.none'), len = (v) => (v ? show(v, 'mm', set) : none);
  return [[t('aisc.seis.title', { name: seismicName(conn, t) }), t('aisc.seis.note')], [t('aisc.f.frame'), t('aisc.f.frame.' + (s.frame || 'none'))], [t('aisc.f.lc', { u }), len(s.lc)],
    [t('aisc.f.vg', { u: f }), s.vg === undefined ? none : String(Math.round(toShown(s.vg, 'force', set) * 100) / 100)], [t('aisc.f.lb', { u }), len(s.lb)], [t('aisc.f.slab'), t('aisc.f.slab.' + (s.slab === undefined ? 'none' : s.slab ? '1' : '0'))]];
}
