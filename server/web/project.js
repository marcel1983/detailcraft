/* SPDX-License-Identifier: Apache-2.0 */
/** project.js — one project (server/web/): its versions and who changed what, the people and what each may do, and a copy that was worked on elsewhere brought back: what goes in, what clashes. */
import { S, el, put, t, has, api, btn, field, table, dialog, status, tell, when, size, download } from './parts.js';

const RIGHTS = ['detail', 'issue', 'status', 'unlock', 'manage'];
/** What a thing of the model is called. */
export const thing = (w) => { const k = 'central.thing.' + w.list; return [t(has(k) ? k : 'central.thing.other'), w.name || w.title || w.profile || w.kind || w.type || w.text || (has(k) ? '' : w.list), w.id && w.list !== 'prodLog' ? `(${w.id})` : ''].filter(Boolean).join(' '); };
/** A value as people read it. */
const value = (s) => { if (s === null) return t('central.join.empty'); let v; try { v = JSON.parse(s); } catch { return s + '…'; } return typeof v === 'string' ? v || t('central.join.empty') : typeof v === 'number' ? v.toLocaleString(document.documentElement.lang, { maximumFractionDigits: 3 }) : typeof v === 'boolean' ? t(v ? 'central.yes' : 'central.no') : Array.isArray(v) && v.every((x) => typeof x === 'number') ? v.map((x) => +x.toFixed(2)).join('; ') : s; };
const NAMES = new Map();   // the names the shop gave its stages
/** Stages of the shop, and what an entry of its log says. */
const stages = (s) => { let l; try { l = JSON.parse(s); } catch { return s + '…'; } return Array.isArray(l) && l.length ? l.map((x) => NAMES.get(x) || (has('prod.stage.' + x) ? t('prod.stage.' + x) : x)).join(', ') + '.' : t('cmp.made.nothing') + '.'; };
const said = (s) => { let e; try { e = JSON.parse(s); } catch { return s + '…'; } return t('cmp.made.k.' + e.k, { stages: stages(JSON.stringify(e.st)).replace(/\.$/, '') }) + '.'; };
const why = (r) => t(has('central.why.' + r.code) ? 'central.why.' + r.code : 'central.why.invalid', { what: thing(r.what), by: r.by || t('central.someone'), phase: r.phase || 0, right: t('central.right.' + (r.right || 'detail')) });

export async function showProject(box, id) {
  const { project: p, info, versions } = await api('p/' + id), manage = p.rights.includes('manage'), again = () => showProject(box, id), base = 'p/' + id;
  const get = async (path, name) => { try { await download(await api(path, path.endsWith('/copy') ? {} : undefined, { blob: true }), name); } catch (e) { tell(e); } };
  const kind = (v) => (v.now ? t('central.v.now') : t(has('central.v.' + v.kind) ? 'central.v.' + v.kind : 'central.v.auto', { q: v.label }));
  const rows = versions.map((v) => el('tr', { className: v.kept ? 'kept' : '' }, el('td', {}, when(v.at)), el('td', {}, v.by || '—'), el('td', {}, v.kept && v.kind !== 'copy' && v.label ? el('strong', {}, v.label) : kind(v)), el('td', { className: 'num' }, size(v.size)), el('td', { className: 'acts' },
    btn(t('central.v.edits'), () => edits(v), { 'aria-label': t('central.v.edits.of', { at: when(v.at) }) }), v.q !== info.q ? el('a', { className: 'button', href: `/p/${id}#compare=${v.q}`, 'aria-label': t('central.v.compare.of', { at: when(v.at) }) }, t('central.v.compare')) : null, btn(t('central.v.file'), () => get(`${base}/file/${v.q}`, `${p.name} ${v.q}.detailcraft`), { 'aria-label': t('central.v.file.of', { at: when(v.at) }) }),
    manage && v.q !== info.q ? btn(t('central.v.back.go'), () => goBack(v), { 'aria-label': t('central.v.back.of', { at: when(v.at) }) }) : null)));
  async function edits(v) { try { const { edits: l } = await api(`${base}/edits/${v.q}`); await dialog({ wide: true, title: t('central.v.edits.of', { at: when(v.at) }), body: [l.length ? table([t('central.when'), t('central.who'), t('central.what')], l.map((e) => el('tr', {}, el('td', {}, when(e.at)), el('td', {}, e.by), el('td', {}, e.label || '—'))), t('central.v.edits')) : el('p', {}, t('central.v.edits.none'))] }); } catch (e) { tell(e); } }
  async function goBack(v) { const too = el('input', { type: 'checkbox' }); const ok = await dialog({ title: t('central.v.back.title'), danger: true, ok: t('central.v.back.do'), body: [el('p', {}, t('central.v.back.text', { at: when(v.at), by: v.by || '—' })), el('p', {}, t('central.v.back.stays')), el('label', { className: 'check' }, too, ' ', t('central.v.back.all')), p.in.length ? el('p', { className: 'warn' }, t('central.v.back.in', { list: p.in.join(', ') })) : null], submit: async () => { await api(base + '/back', { q: v.q, all: too.checked }); return true; } }); if (ok) { await again(); status(t('central.v.back.done')); } }
  async function rename() { const name = el('input', { type: 'text', required: true, maxLength: 80, value: p.name }); if (await dialog({ title: t('central.rename'), ok: t('central.rename.do'), body: [field(t('central.new.name'), name)], submit: async () => { await api(base + '/name', { name: name.value }); return true; } })) await again(); }
  async function remove() { const name = el('input', { type: 'text', required: true, maxLength: 80, autocomplete: 'off' }); if (await dialog({ title: t('central.remove'), danger: true, ok: t('central.remove.do'), body: [el('p', {}, t('central.remove.text')), field(t('central.remove.name', { name: p.name }), name)], submit: async (say) => { if (name.value !== p.name) { say(t('central.remove.differs')); return false; } await api(base + '/remove', { name: name.value }); return true; } })) location.hash = 'projects'; }

  const people = el('div', {});
  put(box, el('div', { className: 'head' }, el('h1', {}, p.name), el('a', { className: 'button main', href: '/p/' + id }, t('central.open'))), el('p', {}, p.in.length ? t('central.in', { list: p.in.join(', ') }) : t('central.in.none')),
    el('section', { className: 'card' }, el('h2', {}, t('central.copies')), el('p', {}, t('central.copies.text')), el('div', { className: 'foot start' }, btn(t('central.copy'), async () => { await get(base + '/copy', p.name + '.detailcraft'); await again(); }, { key: 'copy' }), p.rights.length ? btn(t('central.join'), () => bring(id, versions, again), { key: 'join' }) : null)),
    manage ? el('section', { className: 'card' }, el('h2', {}, t('central.rights')), people) : null,
    el('section', { className: 'card' }, el('h2', {}, t('central.versions')), el('p', {}, t('central.versions.text')), table([t('central.when'), t('central.who'), t('central.v.what'), t('central.size'), t('central.v.do')], rows, t('central.versions'))),
    manage ? el('div', { className: 'foot start' }, btn(t('central.rename'), rename, { key: 'rename' }), S.user.admin ? btn(t('central.remove'), remove, { danger: true, key: 'remove' }) : null) : null);
  if (manage) await showRights(people, id);
}

async function showRights(box, id) {
  const { people, phases } = await api(`p/${id}/people`), names = phases?.length > 1 ? phases : null;
  const set = async (u, rights) => { try { await api(`p/${id}/people`, { user: u.id, rights }); status(t('central.rights.done', { name: u.shown })); } catch (e) { tell(e); } await showRights(box, id); };
  const row = (u) => {
    if (u.admin) return el('tr', {}, el('th', { scope: 'row' }, u.shown), el('td', { colSpan: 7 }, t('central.rights.admin')));
    const r = u.rights, me = u.id === S.user.id, tick = (on, label, f, off = false) => el('td', {}, el('input', { type: 'checkbox', checked: on, disabled: off || me, 'aria-label': `${u.shown}: ${label}`, onchange: (e) => f(e.target.checked) }));
    const some = r ? r.phases : null, pick = el('input', { type: 'text', value: some ? some.join(' ') : '', placeholder: t('central.rights.all'), disabled: !r || me, 'aria-label': `${u.shown}: ${t('central.rights.phases')}`, size: 8, onchange: (e) => { const l = e.target.value.trim() ? e.target.value.split(/[\s,;]+/).filter(Boolean).map(Number) : null; if (l && l.some((n) => !Number.isInteger(n) || n < 1 || n > 999)) { status(t('central.rights.phases.bad'), true); e.target.focus(); return; } set(u, { ...r, phases: l }); } });
    return el('tr', {}, el('th', { scope: 'row' }, u.shown), tick(!!r, t('central.right.look'), (on) => set(u, on ? { rights: [], phases: null } : null)), ...RIGHTS.map((k) => tick(!!r?.rights.includes(k), t('central.right.' + k), (on) => set(u, { rights: on ? [...r.rights, k] : r.rights.filter((x) => x !== k), phases: r.phases }), !r)), el('td', {}, pick));
  };
  put(box, el('p', {}, t('central.rights.text')), table([t('central.name'), t('central.right.look'), ...RIGHTS.map((k) => t('central.right.' + k)), t('central.rights.phases')], people.map(row), t('central.rights')), el('p', { className: 'note' }, t('central.rights.phases.text') + (names ? ' ' + names.map((n) => `${n.n} = ${n.name}`).join(', ') : '')));
}

/** A copy that was worked on somewhere else. */
async function bring(id, versions, again) {
  const file = el('input', { type: 'file', accept: '.detailcraft,.json', required: true }), box = el('div', {}), base = 'p/' + id;
  let plan = null, take = {}, pickQ = null;
  const FIELD = (c) => (c.field ? t(has('central.field.' + c.field) ? 'central.field.' + c.field : 'central.field.other', { field: c.field }) : '');
  function show() {
    NAMES.clear(); for (const [k, name] of plan.stages || []) NAMES.set(k, name);
    const radio = (c, v, label) => { const i = el('input', { type: 'radio', name: c.id, checked: (take[c.id] || 'theirs') === v, disabled: v === 'mine' && !c.can, onchange: async () => { if (v === 'mine') take[c.id] = 'mine'; else delete take[c.id]; plan = { ...plan, ...(await api(base + '/look', { id: plan.id, take })) }; show(); } }); return el('label', { className: 'check' }, i, ' ', label); };
    const text = (c) => (c.why === 'status' ? [stages(c.theirs) + ' ' + t('central.join.status.theirs'), said(c.mine) + ' ' + t('central.join.status.mine')] : c.why === 'both' ? [value(c.theirs), value(c.mine)] : c.why === 'gone' ? [t('central.join.deleted'), t('central.join.changed')] : c.why === 'changed' ? [t('central.join.changed'), t('central.join.deleted')] : [t('central.join.theirs-new'), t('central.join.mine-new')]);
    put(box, el('p', {}, t('central.join.things', { n: plan.things }) + (plan.same ? ' ' + t('central.join.same', { n: plan.same }) : '')),
      ...(plan.clashes.length ? [el('h3', {}, t('central.join.clashes', { n: plan.clashes.length + plan.more })), el('p', {}, t('central.join.clashes.text')), table([t('central.what'), t('central.join.theirs'), t('central.join.mine')], plan.clashes.map((c) => { const [a, b] = text(c); return el('tr', {}, el('th', { scope: 'row' }, thing(c.what), c.field ? el('div', { className: 'note' }, FIELD(c)) : null, c.what.n > 1 ? el('div', { className: 'note' }, t('central.join.status.n', { n: c.what.n })) : null), el('td', {}, radio(c, 'theirs', a)), el('td', {}, radio(c, 'mine', b))); }), t('central.join.clashes', { n: plan.clashes.length })), plan.more ? el('p', { className: 'warn' }, t('central.join.more', { n: plan.more })) : null] : []),
      ...(plan.refused.length ? [el('h3', {}, t('central.join.refused', { n: plan.refused.length })), el('ul', { className: 'scroll' }, ...plan.refused.map((r) => el('li', {}, why(r))))] : []));
  }
  async function look() {
    const f = file.files[0]; if (f.size > 200e6) throw Object.assign(new Error('large'), { code: 'large' });
    const r = await api(base + '/plan', { q: pickQ }, { file: f });
    if (r.need) {   // the file does not say which version it was made from: a person does
      const s = el('select', { onchange: () => { pickQ = Number(s.value); } }, ...versions.map((v) => el('option', { value: String(v.q) }, `${when(v.at)} · ${v.by || '—'} · ${v.label || (v.now ? t('central.v.now') : '')}`)));
      pickQ = Number(s.value); put(box, el('p', { className: 'warn' }, t(r.old ? 'central.join.old' : r.other ? 'central.join.other' : 'central.join.unknown')), field(t('central.join.which'), s)); return;
    }
    plan = r; take = {}; show();
  }
  const done = await dialog({ wide: true, title: t('central.join'), ok: t('central.join.look'), body: [el('p', {}, t('central.join.text')), field(t('central.join.file'), file), box], submit: async (say) => {
    if (!plan) { say(t('central.wait')); try { await look(); } finally { say(''); } if (plan) { file.disabled = true; box.closest('form').querySelector('[type=submit]').textContent = t('central.join.do'); } return false; }
    const r = await api(base + '/join', { id: plan.id, take, q: plan.q });
    if (r.again) { plan = { ...plan, ...r }; show(); say(t('central.join.again')); return false; }
    if (r.failed) { say(t(has('central.why.' + r.failed) ? 'central.why.' + r.failed : 'central.why.invalid', { what: t('central.join'), by: '' })); return false; }
    return r;
  } });
  if (done) { await again(); status(done.things ? t('central.join.done', { n: done.things }) : t('central.join.nothing')); }
}
