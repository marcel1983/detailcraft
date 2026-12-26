/* SPDX-License-Identifier: Apache-2.0 */
/** project.js — one project (server/web/): its versions and who changed what, the people and what each may do, and a copy that was worked on elsewhere brought back: what goes in, what clashes. */
import { S, el, put, t, has, api, btn, field, table, dialog, status, tell, when, size, download } from './parts.js';
import { thing } from '/assets/apps/detailcraft/dev/central-words.js';
import { planView, didList } from './plan-view.js';
import { takeBack } from './take-back.js';
import { showRights } from './rights.js';
import { showZones } from './zones.js';
import { showGuard } from './guard.js';
import { showReserve } from './reserve.js';
import { showAsks } from './asks.js';
import { askErr } from '/assets/apps/detailcraft/dev/asks-words.js';
import { showHistory } from './history.js';
export { thing };

const kindOf = (v) => (v.now ? t('central.v.now') : t(has('central.v.' + v.kind) ? 'central.v.' + v.kind : 'central.v.auto', { q: v.label }));

export async function showProject(box, id, piece = '') {
  const { project: p, info, versions, guard } = await api('p/' + id), manage = p.rights.includes('manage'), whole = manage && !p.phases && !p.kinds && !p.zones, mayBack = whole && p.rights.includes('detail'), again = () => showProject(box, id, piece), base = 'p/' + id;
  const get = async (path, name) => { try { await download(await api(path, path.endsWith('/copy') ? {} : undefined, { blob: true }), name); } catch (e) { tell(e); } };
  const kind = kindOf;
  const what = (v) => { const own = v.kind === 'kept' && v.label, more = v.also || []; return [own ? el('strong', {}, v.label) : kind(v), ...more.map((a) => el('div', {}, el('strong', {}, a.label || t('central.v.kept')), el('span', { className: 'note' }, ' ' + t('central.v.also', { by: a.by || '—', at: when(a.at) })))), v.before ? el('div', { className: 'note' }, t(['del', 'back'].includes(v.before.what) ? 'central.v.before.' + v.before.what : 'central.v.before.set', { by: v.before.by || '—', n: v.before.n, of: v.before.of })) : null, v.copied && v.kind !== 'copy' ? el('div', { className: 'note' }, t('central.v.copy')) : null].filter(Boolean); };
  const rows = versions.map((v) => el('tr', { className: v.kept ? 'kept' : '' }, el('td', {}, when(v.at)), el('td', {}, v.by || '—'), el('td', {}, ...what(v)), el('td', { className: 'num' }, size(v.size)), el('td', { className: 'acts' },
    btn(t('central.v.edits'), () => edits(v), { 'aria-label': t('central.v.edits.of', { at: when(v.at) }) }), v.q !== info.q ? el('a', { className: 'button', href: `/p/${id}#compare=${v.q}`, 'aria-label': t('central.v.compare.of', { at: when(v.at) }) }, t('central.v.compare')) : null, btn(t('central.v.file'), () => get(`${base}/file/${v.q}`, `${p.name} ${v.q}.detailcraft`), { 'aria-label': t('central.v.file.of', { at: when(v.at) }) }),
    v.kind === 'joined' && (whole || (v.byId === S.user.id && p.rights.length)) ? btn(t('central.undo.copy'), () => takeBack(id, again, { q: v.q }), { 'aria-label': t('central.undo.copy.of', { at: when(v.at) }) }) : null, whole && v.kept ? btn(t('central.v.letgo'), () => letGo(v), { 'aria-label': t('central.v.letgo.of', { at: when(v.at) }) }) : null, mayBack && v.q !== info.q ? btn(t('central.v.back.go'), () => goBack(v), { 'aria-label': t('central.v.back.of', { at: when(v.at) }) }) : null)));
  async function edits(v) { try { const { edits: l, more } = await api(`${base}/edits/${v.q}`); await dialog({ wide: true, title: t('central.v.edits.of', { at: when(v.at) }), body: [l.length ? el('p', { className: 'note' }, t('central.v.edits.marks')) : null, l.length ? table([t('central.when'), t('central.who'), t('central.what')], l.map((e) => el('tr', {}, el('td', {}, when(e.at)), el('td', {}, e.by || '—'), el('td', { title: e.label }, ...(e.whole ? [t('central.did.back')] : [e.undid ? el('strong', {}, e.label) : null, ...(e.did?.length ? didList(e.did, e.things) : e.undid ? [] : [e.label || '—'])].filter(Boolean))))), t('central.v.edits')) : el('p', {}, t('central.v.edits.none')), more ? el('p', { className: 'note' }, t('central.v.edits.more', { n: l.length })) : null].filter(Boolean) }); } catch (e) { tell(e); } }
  async function letGo(v) { const list = [v.kind === 'kept' ? v.label : '', ...(v.also || []).map((a) => a.label)].filter(Boolean); if (await dialog({ title: t('central.v.letgo.title'), danger: true, ok: t('central.v.letgo.do'), body: [el('p', {}, t('central.v.letgo.text', { at: when(v.at) })), list.length ? el('p', {}, t('central.v.letgo.names', { list: list.join(', ') })) : null, v.copied ? el('p', { className: 'warn' }, t('central.v.letgo.copy')) : null].filter(Boolean), submit: async () => { await api(base + '/letgo', { q: v.q }); return true; } })) { await again(); status(t('central.v.letgo.done')); } }
  const canAll = p.rights.includes('issue') && p.rights.includes('status');
  async function goBack(v) { const over = el('input', { type: 'checkbox' }), overAt = el('label', { className: 'check', hidden: true }, over, ' ', t('reserve.back.end')); const too = el('input', { type: 'checkbox', disabled: !canAll }); const ok = await dialog({ title: t('central.v.back.title'), danger: true, ok: t('central.v.back.do'), body: [el('p', {}, t('central.v.back.text', { at: when(v.at), by: v.by || '—' })), el('p', {}, t('central.v.back.stays')), el('label', { className: 'check' }, too, ' ', t('central.v.back.all')), canAll ? null : el('p', { className: 'note' }, t('central.v.back.all.no')), p.in.length ? el('p', { className: 'warn' }, t('central.v.back.in', { list: p.in.join(', ') })) : null, overAt].filter(Boolean), submit: async (say) => { try { await api(base + '/back', { q: v.q, all: too.checked, end: over.checked }); return true; } catch (e) { if (e.code === 'reserved') { overAt.hidden = false; say(t('reserve.back', { list: (e.more?.list || []).map((x) => `${x.by || '—'} (${t('reserve.pieces', { n: x.n })}, ${when(x.until)})`).join('; ') })); return false; } const k = 'central.err.right.' + e.more?.right; if (e.code !== 'right' || !has(k)) throw e; say(t(k)); return false; } } }); if (ok) { await again(); status(t('central.v.back.done')); } }
  async function rename() { const name = el('input', { type: 'text', required: true, maxLength: 80, value: p.name }); if (await dialog({ title: t('central.rename'), ok: t('central.rename.do'), body: [field(t('central.new.name'), name)], submit: async () => { await api(base + '/name', { name: name.value }); return true; } })) await again(); }
  async function remove() { const name = el('input', { type: 'text', required: true, maxLength: 80, autocomplete: 'off' }); if (await dialog({ title: t('central.remove'), danger: true, ok: t('central.remove.do'), body: [el('p', {}, t('central.remove.text')), field(t('central.remove.name', { name: p.name }), name)], submit: async (say) => { if (name.value !== p.name) { say(t('central.remove.differs')); return false; } await api(base + '/remove', { name: name.value }); return true; } })) location.hash = 'projects'; }

  // the page, one part under the other: [its title, who sees it, what makes it]; a new part is a line here and a file of its own
  let rightsAt = null, zonesAt = null, heldAt = null, hist = null;   // each shows something of the others, and the history what was done in all of them
  const onRights = () => { void hist?.again(); if (zonesAt) showZones(zonesAt, id, p, onZones).catch(tell); }, onZones = () => { void hist?.again(); if (rightsAt) showRights(rightsAt, id, p, onRights).catch(tell); };
  const parts = [
    ['central.copies', true, (at) => put(at, el('p', {}, t('central.copies.text')), el('div', { className: 'foot start' }, btn(t('central.copy'), async () => { await get(base + '/copy', p.name + '.detailcraft'); await again(); }, { key: 'copy' }), p.rights.length ? btn(t('central.join'), () => bring(id, versions, again), { key: 'join' }) : null))],
    ['central.rights', manage, (at) => { rightsAt = at; return showRights(at, id, p, onRights); }],
    ['central.zones', true, (at) => { zonesAt = at; return showZones(at, id, p, onZones); }],
    ['reserve.req.page', true, (at) => showAsks(at, id, () => { void hist?.again(); if (heldAt) showReserve(heldAt, id, p, () => void hist?.again()).catch(tell); })],
    ['reserve.page', true, (at) => { heldAt = at; return showReserve(at, id, p, () => void hist?.again()); }],
    ['central.guard', whole, (at) => showGuard(at, id, guard, () => void hist?.again())],
    ['central.versions', true, (at) => put(at, el('p', {}, t('central.versions.text')), p.rights.length ? el('div', { className: 'foot start' }, btn(t('central.undo'), () => takeBack(id, again), { key: 'undo' })) : null, table([t('central.when'), t('central.who'), t('central.v.what'), t('central.size'), t('central.v.do')], rows, t('central.versions')))],
    ['central.hist', true, async (at) => { hist = await showHistory(at, id, p, again, piece); }],
  ].filter(([, may]) => may).map(([title, , make]) => { const at = el('div', {}); return { at, make, node: el('section', { className: 'card', dataset: { part: title } }, el('h2', {}, t(title)), at) }; });
  put(box, el('div', { className: 'head' }, el('h1', {}, p.name), el('a', { className: 'button main', href: '/p/' + id }, t('central.open'))), el('p', {}, p.in.length ? t('central.in', { list: p.in.join(', ') }) : t('central.in.none')), parts.map((x) => x.node),
    manage ? el('div', { className: 'foot start' }, whole ? btn(t('central.rename'), rename, { key: 'rename' }) : null, S.user.admin ? btn(t('central.remove'), remove, { danger: true, key: 'remove' }) : null) : null);
  for (const x of parts) await x.make(x.at);
}

/** A copy that was worked on somewhere else. */
async function bring(id, versions, again) {
  const file = el('input', { type: 'file', accept: '.detailcraft,.json', required: true }), box = el('div', {}), V = planView(box, id); let pickQ = null;
  async function look() {
    const f = file.files[0]; if (f.size > 200e6) throw Object.assign(new Error('large'), { code: 'large' });
    const r = await api('p/' + id + '/plan', { q: pickQ }, { file: f });
    if (r.need) {   // the file does not say which version it was made from: a person does
      const s = el('select', { onchange: () => { pickQ = Number(s.value); } }, ...versions.map((v) => el('option', { value: String(v.q) }, [when(v.at), v.by || '—', [v.kind === 'kept' && v.label ? v.label : kindOf(v), ...(v.also || []).map((a) => a.label)].filter(Boolean).join(', ')].join(' · '))));
      pickQ = Number(s.value); put(box, el('p', { className: 'warn' }, t(r.old ? 'central.join.old' : r.other ? 'central.join.other' : 'central.join.unknown')), field(t('central.join.which'), s)); return;
    }
    V.show(r);
  }
  const done = await dialog({ wide: true, title: t('central.join'), ok: t('central.join.look'), body: [el('p', {}, t('central.join.text')), field(t('central.join.file'), file), box], submit: async (say) => {
    if (!V.plan) { say(t('central.wait')); try { await look(); } finally { say(''); } if (V.plan) file.disabled = true; return false; }
    return V.join(say);
  } });
  if (done) { await again(); status((done.things ? t('central.join.done', { n: done.things }) : t('central.join.nothing')) + (done.asked?.made ? ' ' + t('reserve.req.join.done', { n: done.asked.made }) : done.asked?.failed ? ' ' + t('reserve.req.join.bad', { why: askErr({ code: done.asked.failed, more: done.asked }) }) : '')); }
}
