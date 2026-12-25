/* SPDX-License-Identifier: Apache-2.0 */
/**
 * zones.js — the zones of a project (server/web/): a plan with them, a list, and for who manages the whole project the form that makes, changes and takes one away. The server decides what a zone may be (app/zone-shape.js).
 *
 *   showZones(box, project, p, changed)       changed(): somebody's rights go by what was just set, so what they reach is another number      zonesFor(u, zones, me) → the window that says in which zones a person works
 */
import { el, put, t, api, btn, field, table, dialog, status } from './parts.js';
import { cleanZone, ZONES } from '/assets/apps/detailcraft/dev/zone-shape.js';
import { zonePlan } from './zone-plan.js';

const num = (v) => v.toLocaleString(document.documentElement.lang), parse = (s) => { const v = String(s).trim().replace(/\s/g, ''); return /^[-+−]?\d+([.,]\d+)?$/.test(v) ? Math.round(Number(v.replace('−', '-').replace(',', '.'))) : NaN; };
const say = (why) => t('central.err.zone-' + why);
/** Corners as they are typed: a line for each, x and y with a space or a semicolon between them. */
function corners(text) { const out = []; for (const l of text.split('\n')) { if (!l.trim()) continue; const p = l.trim().split(/[\s;]+/).map(parse); if (p.length !== 2 || p.some(Number.isNaN)) return null; out.push(p); } return out; }

export async function showZones(box, id, p, changed = () => {}) {
  const whole = p.rights.includes('manage') && !p.phases && !p.kinds && !p.zones, base = `p/${id}/zones`; let D = await api(base);
  const again = async () => { await showZones(box, id, p, changed); changed(); }, at = (z) => { const hit = (c) => D.points.find((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) <= 1)?.[2]; return z.pts.map((c) => hit(c) || `(${num(c[0])}; ${num(c[1])})`).join(' · '); }, high = (z) => (z ? t('central.zones.z', { from: num(z[0]), to: num(z[1]) }) : t('central.zones.z.all'));
  const row = (z) => el('tr', {}, el('th', { scope: 'row' }, z.name), el('td', {}, at(z), z.off ? el('p', { className: 'warn' }, t('central.zones.off', { n: z.off })) : null), el('td', {}, high(z.z)), el('td', { className: 'num' }, num(z.edge)), el('td', { className: 'num' }, num(z.n)), D.used ? el('td', {}, D.used[z.id]?.join(', ') || '—') : null,
    whole ? el('td', { className: 'acts' }, btn(t('central.zones.edit'), () => form(z), { 'aria-label': t('central.zones.edit.of', { name: z.name }) }), btn(t('central.zones.drop'), () => drop(z), { 'aria-label': t('central.zones.drop.of', { name: z.name }) })) : null);
  async function drop(z) {
    const l = D.used?.[z.id] || []; if (l.length) { await dialog({ title: t('central.zones.drop.title', { name: z.name }), body: [el('p', {}, t('central.err.zone-used', { why: l.join(', ') }))] }); return; }
    if (await dialog({ title: t('central.zones.drop.title', { name: z.name }), danger: true, ok: t('central.zones.drop'), body: [el('p', {}, t('central.zones.drop.text'))], submit: async () => { await api(base + '/drop', { id: z.id }); return true; } })) { await again(); status(t('central.zones.dropped', { name: z.name })); }
  }
  /** A zone, new or as it is: by lines, by choosing crossings on the plan, or typed. The typed corners are what counts. */
  async function form(z = null) {
    const name = el('input', { type: 'text', required: true, maxLength: ZONES.name, value: z?.name || '' }), typed = el('textarea', { rows: 5, spellcheck: false, oninput: () => draw() }), edge = el('input', { type: 'text', inputMode: 'numeric', className: 'short', value: String(z?.edge ?? ZONES.edge) }), plan = el('div', { className: 'zone-box' }), note = el('p', { className: 'note', role: 'status' });
    typed.value = (z?.pts || []).map((c) => c.join('  ')).join('\n');
    const g = el('select', { onchange: () => fill() }, ...D.grids.map((q, i) => el('option', { value: String(i) }, q.name || t('central.zones.grid.main')))), sel = [0, 1, 2, 3].map(() => el('select', {})), labels = ['x.from', 'x.to', 'y.from', 'y.to'].map((k) => t('central.zones.line.' + k));
    const fill = () => { const q = D.grids[g.value || 0]; sel.forEach((s, i) => { const l = i < 2 ? q.x : q.y; put(s, ...l.map((n, k) => el('option', { value: String(k) }, n))); s.value = String(i % 2 ? l.length - 1 : 0); }); };
    const lines = () => { const q = D.grids[g.value || 0], [a, b, c, d] = sel.map((s) => Number(s.value)); if (a === b || c === d) { note.textContent = t('central.zones.line.same'); return; } typed.value = [[a, c], [b, c], [b, d], [a, d]].map(([i, k]) => q.at[i][k].join('  ')).join('\n'); draw(); };
    const draw = () => { const l = corners(typed.value), r = l?.length > 2 ? cleanZone({ name: 'x', pts: l }) : null; note.textContent = l === null ? say('number') : r?.why ? say(r.why) : r ? t('central.zones.area', { m2: num(Math.round(area(r.zone.pts) / 1e6)) }) : t('central.zones.pick'); const last = document.activeElement?.closest?.('.points') ? document.activeElement.dataset.at : ''; put(plan, zonePlan(D, D.zones.filter((q) => q.id !== z?.id), { corners: l || [], onCorner: toggle })); if (last) plan.querySelector(`[data-at="${CSS.escape(last)}"]`)?.focus(); };
    const toggle = (c) => { const l = corners(typed.value) || [], i = l.findIndex((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) < 10); if (i >= 0) l.splice(i, 1); else l.push([c[0], c[1]]); typed.value = l.map((q) => q.join('  ')).join('\n'); draw(); };
    const every = el('input', { type: 'radio', name: 'zone-z', checked: !z?.z }), some = el('input', { type: 'radio', name: 'zone-z', checked: !!z?.z }), hs = [0, 1].map((i) => el('input', { type: 'text', inputMode: 'numeric', className: 'short', value: z?.z ? String(z.z[i]) : '', 'aria-label': t(i ? 'central.zones.z.to' : 'central.zones.z.from'), oninput: () => { some.checked = true; } })), lv = [0, 1].map((i) => el('select', { 'aria-label': t(i ? 'central.zones.z.to.level' : 'central.zones.z.from.level'), onchange: (e) => { if (e.target.value !== '') { hs[i].value = e.target.value; some.checked = true; } } }, el('option', { value: '' }, t('central.zones.level')), ...D.levels.map(([n, v]) => el('option', { value: String(v) }, `${n} (${num(v)})`))));
    if (D.grids.length) fill(); draw();
    const used = D.used?.[z?.id] || [];
    const done = await dialog({ wide: true, title: z ? t('central.zones.edit.of', { name: z.name }) : t('central.zones.new'), ok: t(z ? 'central.zones.save' : 'central.zones.make'), body: [
      used.length ? el('p', { className: 'warn' }, t('central.zones.whose', { list: used.join(', ') })) : null, field(t('central.zones.name'), name),
      el('div', { className: 'zone-form' }, el('div', {},
        D.grids.length && D.grids.some((q) => q.x.length > 1 && q.y.length > 1) ? el('fieldset', {}, el('legend', {}, t('central.zones.lines')), D.grids.length > 1 ? field(t('central.zones.grid'), g) : null, el('div', { className: 'filters' }, ...sel.map((s, i) => field(labels[i], s))), el('div', { className: 'foot start' }, btn(t('central.zones.lines.use'), lines, { key: 'zone-lines' }))) : null,
        field(t('central.zones.corners'), typed, t('central.zones.corners.note', { n: ZONES.corners })),
        el('fieldset', {}, el('legend', {}, t('central.zones.heights')), el('label', { className: 'check' }, every, ' ', t('central.zones.z.all')), el('br'), el('label', { className: 'check' }, some, ' ', t('central.zones.z.some')), ...[0, 1].map((i) => el('div', { className: 'filters' }, el('span', { className: 'zone-ft' }, t(i ? 'central.zones.z.to' : 'central.zones.z.from')), hs[i], lv[i]))),
        field(t('central.zones.edge'), edge, t('central.zones.edge.note'))), el('div', {}, plan, note)),
    ].filter(Boolean), submit: async (tellIn) => {
      const l = corners(typed.value); if (!l) { tellIn(say('number')); typed.focus(); return false; }
      const zz = some.checked ? hs.map((h) => parse(h.value)) : null; if (zz?.some(Number.isNaN)) { tellIn(say('heights')); return false; }
      const r = cleanZone({ name: name.value, pts: l, z: zz, edge: parse(edge.value) }); if (r.why) { tellIn(say(r.why)); return false; }
      return api(base, { id: z?.id || '', name: r.zone.name, pts: r.zone.pts, z: r.zone.z, edge: r.zone.edge, ...(z ? { was: { name: z.name, pts: z.pts, z: z.z, edge: z.edge } } : {}) });
    } });
    if (done) { await again(); status(done.used.length ? t('central.zones.done.whose', { name: name.value.trim(), list: done.used.join(', ') }) : t('central.zones.done', { name: name.value.trim() })); }
  }
  put(box, el('p', {}, t('central.zones.text')), whole ? el('div', { className: 'foot start' }, btn(t('central.zones.new'), () => form(), { main: true, key: 'zone-new' })) : null,
    D.zones.length ? [table([t('central.zones.name'), t('central.zones.corners.head'), t('central.zones.heights'), t('central.zones.edge.head'), t('central.zones.n'), ...(D.used ? [t('central.zones.who')] : []), ...(whole ? [t('central.v.do')] : [])], D.zones.map(row), t('central.zones')), el('div', { className: 'zone-box' }, zonePlan(D, D.zones)), el('p', { className: 'note' }, t('central.zones.none', { n: D.none, of: D.pieces }) + (D.across.length ? ' ' + t('central.zones.across', { n: D.across.length }) : ''))] : el('p', { className: 'note' }, t('central.zones.empty')));
  if (D.zones.length) box.append(el('p', { className: 'note' }, t('central.zones.not')));
}
const area = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

/** In which zones somebody works. Says what he had and gets; the server refuses what the one who gives has not himself. */
export async function zonesFor(id, u, zones, me) {
  const has = u.rights.zones, mine = me.zones, gone = (has || []).filter((z) => !zones.some((q) => q.id === z)), every = el('input', { type: 'radio', name: 'where', checked: !has, disabled: !!mine }), some = el('input', { type: 'radio', name: 'where', checked: !!has }), ticks = zones.map((z) => el('input', { type: 'checkbox', value: z.id, checked: !!has?.includes(z.id), disabled: !!mine && !mine.includes(z.id) && !has?.includes(z.id), onchange: () => { some.checked = true; } }));
  return dialog({ title: t('central.zones.for', { name: u.shown }), ok: t('central.kinds.do'), body: [el('p', {}, t('central.zones.for.text')), el('div', { className: 'choices' }, el('label', { className: 'check' }, every, ' ', t('central.zones.every')), el('label', { className: 'check' }, some, ' ', t('central.zones.some')), ...zones.map((z, i) => el('label', { className: 'check in' }, ticks[i], ' ', z.name))), zones.length ? null : el('p', { className: 'warn' }, t('central.zones.for.none')), gone.length ? el('p', { className: 'warn' }, t('central.zones.for.gone', { n: gone.length })) : null, el('p', { className: 'note' }, t('central.zones.not'))].filter(Boolean),
    submit: async (tellIn) => { const l = ticks.filter((x) => x.checked).map((x) => x.value); if (some.checked && !l.length) { tellIn(t('central.zones.for.tick')); return false; } await api(`p/${id}/people`, { user: u.id, rights: { ...u.rights, zones: every.checked ? null : l } }); return true; } });
}
