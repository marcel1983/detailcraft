/* SPDX-License-Identifier: Apache-2.0 */
/** project.js — one project (server/web/): its versions and who changed what, the people and what each may do, and a copy that was worked on elsewhere brought back: what goes in, what clashes. */
import { S, el, put, t, has, api, btn, field, table, dialog, status, tell, when, size, download } from './parts.js';
import { thing, FIELD, TRUCK, plainly, sayBars, value } from '/assets/apps/detailcraft/dev/central-words.js';
import { clashList } from './clashes.js';
export { thing };

const RIGHTS = ['detail', 'issue', 'status', 'unlock', 'manage'];
const fields = (l, list) => [...new Set(l.map((f) => { const name = FIELD(f.field, list); return 'to' in f && !(list === 'loads' && TRUCK.includes(f.field)) ? t('central.did.set', { field: name, from: plainly(f.from, f.field), to: plainly(f.to, f.field) }) : name; }))].join('; ');
/** One thing an edit did, in the reader's language. */
const did = (d) => (d.how === 'set' ? (d.fields.length ? t('central.did.of', { what: thing(d.what), did: fields(d.fields, d.what.list) }) : thing(d.what)) : t('central.did.' + d.how, { what: thing(d.what) }));
const didList = (l, n) => [...l.map((d) => el('div', {}, did(d))), n > l.length ? el('div', { className: 'note' }, t('central.did.more', { n: n - l.length })) : null];
const NAMES = new Map();   // the names the shop gave its stages
/** Stages of the shop, and what an entry of its log says. */
const stages = (s) => { let l; try { l = JSON.parse(s); } catch { return s + '…'; } return Array.isArray(l) && l.length ? l.map((x) => NAMES.get(x) || (has('prod.stage.' + x) ? t('prod.stage.' + x) : x)).join(', ') + '.' : t('cmp.made.nothing') + '.'; };
const saidOf = (s) => { let e; try { e = JSON.parse(s); } catch { return s + '…'; } return t('cmp.made.k.' + e.k, { stages: stages(JSON.stringify(e.st)).replace(/\.$/, '') }) + '.'; };
const why = (r) => t(has('central.why.' + r.code) ? 'central.why.' + r.code : 'central.why.invalid', { what: thing(r.what), by: r.by || t('central.someone'), piece: r.piece || '', phase: r.phase || 0, right: t('central.right.' + (r.right || 'detail')) });

const kindOf = (v) => (v.now ? t('central.v.now') : t(has('central.v.' + v.kind) ? 'central.v.' + v.kind : 'central.v.auto', { q: v.label }));

export async function showProject(box, id) {
  const { project: p, info, versions } = await api('p/' + id), manage = p.rights.includes('manage'), whole = manage && !p.phases, again = () => showProject(box, id), base = 'p/' + id;
  const get = async (path, name) => { try { await download(await api(path, path.endsWith('/copy') ? {} : undefined, { blob: true }), name); } catch (e) { tell(e); } };
  const kind = kindOf;
  const what = (v) => { const own = v.kind === 'kept' && v.label, more = v.also || []; return [own ? el('strong', {}, v.label) : kind(v), ...more.map((a) => el('div', {}, el('strong', {}, a.label || t('central.v.kept')), el('span', { className: 'note' }, ' ' + t('central.v.also', { by: a.by || '—', at: when(a.at) })))), v.copied && v.kind !== 'copy' ? el('div', { className: 'note' }, t('central.v.copy')) : null].filter(Boolean); };
  const rows = versions.map((v) => el('tr', { className: v.kept ? 'kept' : '' }, el('td', {}, when(v.at)), el('td', {}, v.by || '—'), el('td', {}, ...what(v)), el('td', { className: 'num' }, size(v.size)), el('td', { className: 'acts' },
    btn(t('central.v.edits'), () => edits(v), { 'aria-label': t('central.v.edits.of', { at: when(v.at) }) }), v.q !== info.q ? el('a', { className: 'button', href: `/p/${id}#compare=${v.q}`, 'aria-label': t('central.v.compare.of', { at: when(v.at) }) }, t('central.v.compare')) : null, btn(t('central.v.file'), () => get(`${base}/file/${v.q}`, `${p.name} ${v.q}.detailcraft`), { 'aria-label': t('central.v.file.of', { at: when(v.at) }) }),
    whole && v.kept ? btn(t('central.v.letgo'), () => letGo(v), { 'aria-label': t('central.v.letgo.of', { at: when(v.at) }) }) : null, whole && v.q !== info.q ? btn(t('central.v.back.go'), () => goBack(v), { 'aria-label': t('central.v.back.of', { at: when(v.at) }) }) : null)));
  async function edits(v) { try { const { edits: l, more } = await api(`${base}/edits/${v.q}`); await dialog({ wide: true, title: t('central.v.edits.of', { at: when(v.at) }), body: [l.length ? el('p', { className: 'note' }, t('central.v.edits.marks')) : null, l.length ? table([t('central.when'), t('central.who'), t('central.what')], l.map((e) => el('tr', {}, el('td', {}, when(e.at)), el('td', {}, e.by || '—'), el('td', { title: e.label }, ...(e.whole ? [t('central.did.back')] : e.did?.length ? didList(e.did, e.things) : [e.label || '—'])))), t('central.v.edits')) : el('p', {}, t('central.v.edits.none')), more ? el('p', { className: 'note' }, t('central.v.edits.more', { n: l.length })) : null].filter(Boolean) }); } catch (e) { tell(e); } }
  async function letGo(v) { const list = [v.kind === 'kept' ? v.label : '', ...(v.also || []).map((a) => a.label)].filter(Boolean); if (await dialog({ title: t('central.v.letgo.title'), danger: true, ok: t('central.v.letgo.do'), body: [el('p', {}, t('central.v.letgo.text', { at: when(v.at) })), list.length ? el('p', {}, t('central.v.letgo.names', { list: list.join(', ') })) : null, v.copied ? el('p', { className: 'warn' }, t('central.v.letgo.copy')) : null].filter(Boolean), submit: async () => { await api(base + '/letgo', { q: v.q }); return true; } })) { await again(); status(t('central.v.letgo.done')); } }
  const canAll = p.rights.includes('issue') && p.rights.includes('status');
  async function goBack(v) { const too = el('input', { type: 'checkbox', disabled: !canAll }); const ok = await dialog({ title: t('central.v.back.title'), danger: true, ok: t('central.v.back.do'), body: [el('p', {}, t('central.v.back.text', { at: when(v.at), by: v.by || '—' })), el('p', {}, t('central.v.back.stays')), el('label', { className: 'check' }, too, ' ', t('central.v.back.all')), canAll ? null : el('p', { className: 'note' }, t('central.v.back.all.no')), p.in.length ? el('p', { className: 'warn' }, t('central.v.back.in', { list: p.in.join(', ') })) : null].filter(Boolean), submit: async () => { await api(base + '/back', { q: v.q, all: too.checked }); return true; } }); if (ok) { await again(); status(t('central.v.back.done')); } }
  async function rename() { const name = el('input', { type: 'text', required: true, maxLength: 80, value: p.name }); if (await dialog({ title: t('central.rename'), ok: t('central.rename.do'), body: [field(t('central.new.name'), name)], submit: async () => { await api(base + '/name', { name: name.value }); return true; } })) await again(); }
  async function remove() { const name = el('input', { type: 'text', required: true, maxLength: 80, autocomplete: 'off' }); if (await dialog({ title: t('central.remove'), danger: true, ok: t('central.remove.do'), body: [el('p', {}, t('central.remove.text')), field(t('central.remove.name', { name: p.name }), name)], submit: async (say) => { if (name.value !== p.name) { say(t('central.remove.differs')); return false; } await api(base + '/remove', { name: name.value }); return true; } })) location.hash = 'projects'; }

  const people = el('div', {});
  put(box, el('div', { className: 'head' }, el('h1', {}, p.name), el('a', { className: 'button main', href: '/p/' + id }, t('central.open'))), el('p', {}, p.in.length ? t('central.in', { list: p.in.join(', ') }) : t('central.in.none')),
    el('section', { className: 'card' }, el('h2', {}, t('central.copies')), el('p', {}, t('central.copies.text')), el('div', { className: 'foot start' }, btn(t('central.copy'), async () => { await get(base + '/copy', p.name + '.detailcraft'); await again(); }, { key: 'copy' }), p.rights.length ? btn(t('central.join'), () => bring(id, versions, again), { key: 'join' }) : null)),
    manage ? el('section', { className: 'card' }, el('h2', {}, t('central.rights')), people) : null,
    el('section', { className: 'card' }, el('h2', {}, t('central.versions')), el('p', {}, t('central.versions.text')), table([t('central.when'), t('central.who'), t('central.v.what'), t('central.size'), t('central.v.do')], rows, t('central.versions'))),
    manage ? el('div', { className: 'foot start' }, btn(t('central.rename'), rename, { key: 'rename' }), S.user.admin ? btn(t('central.remove'), remove, { danger: true, key: 'remove' }) : null) : null);
  if (manage) await showRights(people, id, p.phases);
}

async function showRights(box, id, mine = null) {
  const { people, phases } = await api(`p/${id}/people`), names = phases?.length > 1 ? phases : null;
  const set = async (u, rights) => { try { await api(`p/${id}/people`, { user: u.id, rights }); status(t('central.rights.done', { name: u.shown })); } catch (e) { tell(e); } await showRights(box, id, mine); };
  const row = (u) => {
    if (u.admin) return el('tr', {}, el('th', { scope: 'row' }, u.shown), el('td', { colSpan: 7 }, t('central.rights.admin')));
    const r = u.rights, me = u.id === S.user.id, tick = (on, label, f, off = false) => el('td', {}, el('input', { type: 'checkbox', checked: on, disabled: off || me, 'aria-label': `${u.shown}: ${label}`, onchange: (e) => f(e.target.checked) }));
    const some = r ? r.phases : null, pick = el('input', { type: 'text', value: some ? some.join(' ') : '', placeholder: t('central.rights.all'), disabled: !r || me, 'aria-label': `${u.shown}: ${t('central.rights.phases')}`, size: 8, onchange: (e) => { const l = e.target.value.trim() ? e.target.value.split(/[\s,;]+/).filter(Boolean).map(Number) : null; if (l && l.some((n) => !Number.isInteger(n) || n < 1 || n > 999)) { status(t('central.rights.phases.bad'), true); e.target.focus(); return; } set(u, { ...r, phases: l }); } });
    return el('tr', {}, el('th', { scope: 'row' }, u.shown), tick(!!r, t('central.right.look'), (on) => set(u, on ? { rights: [], phases: mine } : null)), ...RIGHTS.map((k) => tick(!!r?.rights.includes(k), t('central.right.' + k), (on) => set(u, { rights: on ? [...r.rights, k] : r.rights.filter((x) => x !== k), phases: r.phases }), !r)), el('td', {}, pick));
  };
  put(box, el('p', {}, t('central.rights.text')), table([t('central.name'), t('central.right.look'), ...RIGHTS.map((k) => t('central.right.' + k)), t('central.rights.phases')], people.map(row), t('central.rights')), el('p', { className: 'note' }, t('central.rights.phases.text') + (names ? ' ' + names.map((n) => `${n.n} = ${n.name}`).join(', ') : '')));
}

/** A copy that was worked on somewhere else. */
async function bring(id, versions, again) {
  const file = el('input', { type: 'file', accept: '.detailcraft,.json', required: true }), box = el('div', {}), base = 'p/' + id;
  let plan = null, pickQ = null, timer = 0, asked = 0;
  const left = (o) => t(o.d ? 'central.join.truck.on.day' : 'central.join.truck.on', { load: o.load, date: o.d }), changed = (c) => t('central.join.changed') + (c.did?.length ? ': ' + fields(c.did, c.what.list) : ''), its = (c) => thing(c.was) + (c.did?.length ? ' — ' + fields(c.did, c.what.list) : '');
  const inWords = (s, f) => { let v; try { v = JSON.parse(s); } catch { /* cut short */ } return typeof v === 'string' ? plainly(v, f) : sayBars(f, v) || value(s); };
  /** What each side says of it, and what it is. */
  const gone = (c) => t(/^(grids|levels|profiles)/.test(c.what.list) ? 'central.join.deleted.name' : 'central.join.deleted');
  const said = (c) => (c.why === 'lacks' ? [t('central.join.lacks.theirs'), t('central.join.lacks.mine', { list: c.list.map(did).join('; ') + (c.what.n > c.list.length ? ' …' : '') })] : c.why === 'status' ? [stages(c.theirs) + ' ' + t('central.join.status.theirs'), saidOf(c.mine) + ' ' + t('central.join.status.mine')] : c.why === 'both' ? [inWords(c.theirs, c.field), inWords(c.mine, c.field)] : c.why === 'truck' ? [left(c.theirs), left(c.mine)] : c.why === 'gone' ? [gone(c), changed(c)] : c.why === 'changed' ? [changed(c), t('central.join.deleted')] : [thing(c.what), its(c)]);
  const about = (c) => (c.why === 'lacks' ? [c.day ? t('central.join.lacks.day', { n: c.what.n, date: when(c.day) }) : t('central.join.lacks', { n: c.what.n }), el('div', { className: 'note' }, t('central.join.lacks.why'))] : [thing(c.what), c.field ? el('div', { className: 'note' }, FIELD(c.field, c.what.list)) : null, c.why === 'truck' ? el('div', { className: 'note' }, t('central.join.truck', { list: c.mine.marks })) : c.why === 'number' ? el('div', { className: 'note' }, t('central.join.number')) : c.why === 'twice' ? el('div', { className: 'note' }, t(c.what.list === 'connections' ? 'central.join.twice.joint' : 'central.join.twice')) : c.what.n > 1 ? el('div', { className: 'note' }, t('central.join.status.n', { n: c.what.n })) : null].filter(Boolean));
  // one question to the server when the person has stopped clicking; an answer that is no longer the newest is let go
  const list = clashList({ said, about, onTake: () => { clearTimeout(timer); timer = setTimeout(() => void refresh().catch(tell), 400); } }), head = el('div', {}), foot = el('div', {});
  async function refresh() { clearTimeout(timer); timer = 0; const n = ++asked, r = await api(base + '/look', { id: plan.id, take: list.take }); if (n === asked) { plan = { ...plan, ...r }; show(); } }
  function show() {
    NAMES.clear(); for (const [k, name] of plan.stages || []) NAMES.set(k, name); const into = head.querySelector('.into')?.scrollTop || 0;
    put(head, el('p', {}, t('central.join.things', { n: plan.things }) + (plan.same ? ' ' + t('central.join.same', { n: plan.same }) : '')),
      ...(plan.into?.length ? [el('div', { className: 'scroll into', tabIndex: 0, role: 'region', 'aria-label': t('central.join.into') }, ...didList(plan.into, plan.intoN))] : []), ...(plan.names || []).map((n) => el('p', { className: 'note' }, t('central.join.renamed', { what: t('central.thing.' + n.list), was: n.was, now: n.now }))),
      plan.numbersN ? el('p', { className: 'note', dataset: { numbers: '' } }, t('central.join.numbers', { n: plan.numbersN }) + ' ' + [...new Set(plan.numbers.slice(0, 8).map(thing))].join('; ') + (plan.numbersN > 8 ? ' …' : '.')) : null);
    if (head.querySelector('.into')) head.querySelector('.into').scrollTop = into;
    list.show(plan);
    put(foot, ...(plan.refused.length ? [el('h3', {}, t('central.join.refused', { n: plan.refused.length })), el('ul', { className: 'scroll' }, ...plan.refused.map((r) => el('li', {}, why(r))))] : []));
    if (!list.node.isConnected) put(box, head, list.node, foot);
  }
  async function look() {
    const f = file.files[0]; if (f.size > 200e6) throw Object.assign(new Error('large'), { code: 'large' });
    const r = await api(base + '/plan', { q: pickQ }, { file: f });
    if (r.need) {   // the file does not say which version it was made from: a person does
      const s = el('select', { onchange: () => { pickQ = Number(s.value); } }, ...versions.map((v) => el('option', { value: String(v.q) }, [when(v.at), v.by || '—', [v.kind === 'kept' && v.label ? v.label : kindOf(v), ...(v.also || []).map((a) => a.label)].filter(Boolean).join(', ')].join(' · '))));
      pickQ = Number(s.value); put(box, el('p', { className: 'warn' }, t(r.old ? 'central.join.old' : r.other ? 'central.join.other' : 'central.join.unknown')), field(t('central.join.which'), s)); return;
    }
    plan = r; show();
  }
  const done = await dialog({ wide: true, title: t('central.join'), ok: t('central.join.look'), body: [el('p', {}, t('central.join.text')), field(t('central.join.file'), file), box], submit: async (say) => {
    if (!plan) { say(t('central.wait')); try { await look(); } finally { say(''); } if (plan) { file.disabled = true; box.closest('form').querySelector('[type=submit]').textContent = t('central.join.do'); } return false; }
    clearTimeout(timer); asked++;
    const r = await api(base + '/join', { id: plan.id, take: list.take, q: plan.q });
    if (r.again) { plan = { ...plan, ...r }; show(); say(t('central.join.again')); return false; }
    if (r.failed) { say(t(has('central.why.' + r.failed) ? 'central.why.' + r.failed : 'central.why.invalid', { what: t('central.join'), by: '' })); return false; }
    return r;
  } });
  if (done) { await again(); status(done.things ? t('central.join.done', { n: done.things }) : t('central.join.nothing')); }
}
