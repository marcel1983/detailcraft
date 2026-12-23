/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-edit-steps.js — the first four steps of the editor of the user's connections (own-edit-ui.js): the pieces, the joint, what each piece follows, the numbers.
 * Each gives the elements of its page; every change goes through X.set, which refuses what cannot be a connection and says why.
 *
 *   ownSteps(X, F) → { pieces(), joint(), follows(), nums() }     X: the editor's own things (see own-edit-ui.js); F: own-edit-fields.js
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { ROLES } from './own-def.js';
import { nameAt, roleText } from './own-solve.js';
import { isFormula } from './own-num.js';
import { answer, axisText as axisName } from './own-propose.js';
import { titleOf } from './own-trial.js';
import { show } from './own-edit-fields.js';
import * as E from './own-edit.js';

const AX = ['x', 'y', 'z'];
export function ownSteps(X, F) {
  const own = () => X.own(), btn = (label, onclick, more = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-dc' + (more.danger ? ' btn-danger' : ''), dataset: more.data || {}, onclick }, label);
  const at = (where, key) => (patch) => X.set(E.setAt(own(), where, key, patch));
  const note = (text) => el('p', { className: 'dc-note' }, text), head = (text) => el('h3', { className: 'dc-sub' }, text);
  const axisText = (a) => axisName(own().place, a);
  const bodyName = (k) => (/^p\d/.test(k) ? nameAt(own(), 'pieces.' + k) : roleText(k));
  const bodies = () => [...ROLES[own().place].map((r) => [r, roleText(r)]), ...own().pieces.map((p) => [p.key, p.name])];
  /** One thing in the list, closed until it is wanted; opening it shows it in the picture. */
  function card(key, title, sub, ...kids) {
    const d = el('details', { className: 'dc-own-card' + (X.piece() === key ? ' is-on' : ''), open: X.open.has(key), dataset: { ownCard: key } }, el('summary', {}, el('strong', {}, title), ' ', el('span', { className: 'dc-own-sub' }, sub)), el('div', { className: 'dc-own-fields' }, ...kids));
    d.addEventListener('toggle', () => { if (d.open === X.open.has(key)) return; if (d.open) { X.open.add(key); X.show(key); } else X.open.delete(key); });
    return d;
  }
  const drop = (r) => { if (r.why) { X.say(r.why, true); return; } if (X.set(r.own) !== false) X.say(r.welds || r.bolts ? tr('own.ed.dropped.with', { welds: r.welds || 0, bolts: r.bolts || 0 }) : tr('own.ed.dropped')); };
  const sizeText = (p) => { const b = X.tried()?.built?.byId.get(X.tried().id + '.' + p.key); return b ? b.profileName + ' × ' + show(b.length) : X.tried()?.ok ? tr('own.ed.not-here') : p.profile || ''; };

  function pieces() {
    const d = own(), out = [];
    out.push(F.row(tr('own.ed.name'), F.text('name', X.name(), (v) => X.name(v)), X.fid('name')), note(tr('own.place.' + d.place) + (titleOf(d) ? ' ' + tr('own.ed.made', { on: titleOf(d) }) : '')), head(tr('own.ed.pieces')));
    if (!d.pieces.length) out.push(note(tr('own.ed.no-pieces')));
    d.pieces.forEach((p) => {
      const set = at('pieces', p.key), k = p.key;
      out.push(card(k, p.name, sizeText(p),
        F.row(tr('own.ed.piece.name'), F.text(k + '-name', p.name, (v) => set({ name: v })), X.fid(k + '-name')),
        F.row(tr('own.ed.steel'), F.choice(k + '-steel', X.materials(), p.steel, (v) => set({ steel: v })), X.fid(k + '-steel')),
        ...(p.profile ? [F.row(tr('own.ed.section'), F.choice(k + '-prof', X.profiles(), p.profile, (v) => set({ profile: v })), X.fid(k + '-prof'))] : p[p.thick[1]].size !== undefined ? [F.row(tr('own.ed.thick'), F.num(k + '-thick', p[p.thick[1]].size, (v) => set({ [p.thick[1]]: { ...p[p.thick[1]], size: v } })), X.fid(k + '-thick'))] : []),
        F.row(tr('own.ed.on'), F.choice(k + '-on', [['', tr('own.ed.on.none')], ...ROLES[d.place].map((r) => [r, roleText(r)]), ...d.pieces.filter((q) => q !== p).map((q) => [q.key, q.name])], p.on || '', (v) => { const r = E.putOn(own(), k, v || undefined); if (r.why) { X.say(r.why, true); X.redraw(); } else X.set(r.own); }), X.fid(k + '-on')),
        F.when(k, p.when, (w) => set({ when: w })),
        el('div', { className: 'dc-actions' }, btn(tr('own.ed.copy'), () => { const r = E.copyPiece(own(), k); X.open.add(r.key); X.open.delete(k); if (X.set(r.own) !== false) { X.show(r.key); X.say(tr('own.ed.copied')); } }, { data: { ownCopy: k } }), btn(tr('own.ed.remove'), () => drop(E.dropPiece(own(), k)), { danger: true, data: { ownDrop: k } }))));
    });
    out.push(el('div', { className: 'dc-actions' }, btn(tr('own.ed.add-plate'), () => { const all = X.tried()?.planes, r = E.addPlate(own(), (q) => !!all && all[q.split('.')[1][0]].includes(q)); X.open.add(r.key); if (X.set(r.own) !== false) { X.show(r.key); X.say(tr('own.ed.added-plate')); } }, { data: { ownAddPlate: '' } })));
    out.push(head(tr('own.ed.bolts')));
    d.bolts.forEach((g) => out.push(boltCard(g)));
    if (d.pieces.length) {
      const pick = { a: d.pieces[d.pieces.length - 1].key, b: ROLES[d.place][0] };
      out.push(el('div', { className: 'dc-own-add' }, el('span', {}, tr('own.ed.add-bolts.of')), F.choice('ab-a', d.pieces.map((p) => [p.key, p.name]), pick.a, (v) => { pick.a = v; }, tr('own.ed.piece')), F.choice('ab-b', bodies(), pick.b, (v) => { pick.b = v; }, tr('own.ed.other')),
        btn(tr('own.ed.add-bolts'), () => { if (pick.a === pick.b) { X.say(tr('own.ed.two'), true); return; } const r = E.addBolts(own(), pick.a, pick.b); X.open.add(r.key); if (X.set(r.own) !== false) X.show(r.key); }, { data: { ownAddBolts: '' } })));
    }
    out.push(head(tr('own.ed.welds')));
    d.welds.forEach((w, i) => out.push(weldCard(w, i)));
    if (d.pieces.length) {
      const pick = { a: d.pieces[d.pieces.length - 1].key, b: ROLES[d.place].at(-1) };
      out.push(el('div', { className: 'dc-own-add' }, el('span', {}, tr('own.ed.add-weld.of')), F.choice('aw-a', d.pieces.map((p) => [p.key, p.name]), pick.a, (v) => { pick.a = v; }, tr('own.ed.piece')), F.choice('aw-b', bodies(), pick.b, (v) => { pick.b = v; }, tr('own.ed.other')),
        btn(tr('own.ed.add-weld'), () => { if (pick.a === pick.b) { X.say(tr('own.ed.two'), true); return; } X.set(E.addWeld(own(), pick.a, pick.b).own); }, { data: { ownAddWeld: '' } })));
    }
    return out;
  }
  function boltCard(g) {
    const k = g.key, set = at('bolts', k), n = X.tried()?.sol?.groups.find((q) => q.g.key === k)?.spots.length, d = own();
    const through = g.through.map((q, i) => el('li', {}, bodyName(q.on), ' ', ...(/^p\d/.test(q.on) ? [] : [F.choice(k + '-w' + i, [['', tr('own.ed.wall.any')], ['0', tr('own.ed.wall.0')], ['1', tr('own.ed.wall.1')], ['2', tr('own.ed.wall.2')]], q.wall === undefined ? '' : String(q.wall), (v) => set({ through: g.through.map((x, j) => { if (j !== i) return x; const { wall, ...y } = x; return v === '' ? y : { ...y, wall: Number(v) }; }) }), tr('own.ed.wall'))]),
      ...(g.through.length > 1 ? [btn(tr('own.ed.remove'), () => set({ through: g.through.filter((_, j) => j !== i) }))] : [])));
    const free = bodies().filter(([b]) => !g.through.some((q) => q.on === b));
    return card(k, nameAt(d, 'bolts.' + k), n === undefined ? tr('own.ed.not-here') : tr(g.open ? 'own.ed.holes.n' : g.rod ? 'own.ed.rods.n' : 'own.ed.bolts.n', { n, d: show(X.tried()?.value(g.d)) }),
      F.row(tr('own.ed.piece.name'), F.text(k + '-name', nameAt(d, 'bolts.' + k), (v) => set({ name: v })), X.fid(k + '-name')),
      ...(g.open ? [] : [F.row(tr('own.num.bolt'), F.num(k + '-d', g.d, (v) => set({ d: v })), X.fid(k + '-d'))]), F.row(tr('own.num.hole'), F.num(k + '-hole', g.hole, (v) => set({ hole: v, ...(g.open ? { d: v } : {}) })), X.fid(k + '-hole')),
      ...(g.open ? [] : [F.row(tr('own.ed.grade'), F.text(k + '-grade', g.grade, (v) => set({ grade: v }), { max: 20 }), X.fid(k + '-grade'))]),
      ...(g.over !== undefined ? [F.row(tr('own.ed.over'), F.num(k + '-over', g.over, (v) => set({ over: v })), X.fid(k + '-over'))] : g.length !== undefined ? [F.row(tr('own.ed.length'), F.num(k + '-len', g.length, (v) => set({ length: v })), X.fid(k + '-len'))] : []),
      ...(g.rod ? [F.row(tr('own.ed.proj'), F.num(k + '-proj', g.rod.proj, (v) => set({ rod: { ...g.rod, proj: v } })), X.fid(k + '-proj')), F.row(tr('own.ed.embed'), F.num(k + '-embed', g.rod.embed, (v) => set({ rod: { ...g.rod, embed: v } })), X.fid(k + '-embed'))] : []),
      el('p', { className: 'dc-own-lab' }, tr('own.ed.through')), el('ul', { className: 'dc-own-through' }, ...through),
      ...(free.length ? [F.choice(k + '-more', [['', tr('own.ed.through.more')], ...free], '', (v) => { if (v) set({ through: [...g.through, { on: v }] }); }, tr('own.ed.through.more'))] : []),
      F.when(k, g.when, (w) => set({ when: w })),
      el('div', { className: 'dc-actions' }, btn(tr('own.ed.remove'), () => drop(E.dropBolts(own(), k)), { danger: true, data: { ownDrop: k } })));
  }
  function weldCard(w, i) {
    const k = 'w' + i, set = at('welds', i), size = w.size === undefined ? '' : show(X.tried()?.value(w.size));
    return card(k, nameAt(own(), 'welds.' + (i + 1)), (size ? size + ' mm, ' : '') + tr('own.ed.weld.between', { a: bodyName(w.on[0]), b: bodyName(w.on[1]) }),
      ...(w.size === undefined ? [] : [F.row(tr('own.num.weld'), F.num(k + '-size', w.size, (v) => set({ size: v })), X.fid(k + '-size'))]),
      ...(w.long !== undefined ? [F.row(tr('own.ed.weld.long'), F.num(k + '-long', w.long, (v) => set({ long: v })), X.fid(k + '-long'))] : []),
      F.row(tr('own.ed.weld.goes'), F.choice(k + '-goes', [...(w.long !== undefined ? [['long', tr('own.ed.weld.long')]] : w.line ? [['line', tr('own.ed.weld.line')]] : []), ['along', tr('own.weld.line')], ['around', tr('own.weld.around')]], w.line ? 'line' : w.long !== undefined ? 'long' : w.around ? 'around' : 'along', (v) => { if (v === 'line' || v === 'long') return; const r = E.weldGoes(own(), i, v); if (r.why) { X.say(r.why, true); X.redraw(); } else X.set(r.own); }), X.fid(k + '-goes')),
      ...(w.kind === 'fillet' && !w.around ? [F.tick(k + '-both', tr('own.ed.weld.both'), w.both, (v) => set({ both: v || undefined }))] : []), F.tick(k + '-field', tr('own.ed.weld.field'), w.field, (v) => set({ field: v || undefined })),
      F.when(k, w.when, (c) => set({ when: c })), el('div', { className: 'dc-actions' }, btn(tr('own.ed.remove'), () => drop(E.dropWeld(own(), i)), { danger: true, data: { ownDrop: k } })));
  }

  function joint() {
    const d = own(), beam = d.place === 'column' || d.place === 'girder', out = [note(tr('own.place.' + d.place))], put = (patch) => { const n = { ...structuredClone(own()), ...patch }; for (const k of Object.keys(n)) if (n[k] === undefined) delete n[k]; return X.set(n); };
    if (d.place === 'column') out.push(F.row(tr('own.ed.face'), F.choice('face', [['flange', tr('own.face.flange')], ['web', tr('own.face.web')]], d.face, (v) => put({ face: v })), X.fid('face')));
    if (beam) out.push(F.row(tr('own.ed.slope'), F.num('slope', d.slope || 0, (v) => { if (typeof v !== 'number' || v < 0 || v > 30) { X.say(tr('own.ed.slope.bad'), true); return false; } return put({ slope: v || undefined }); }), X.fid('slope')), F.tick('adds', tr('own.ed.adds'), d.adds, (v) => put({ adds: v || undefined })), note(tr('own.ed.adds.note')));
    if (d.place === 'foot' || d.place === 'top') out.push(F.tick('adds', tr('own.ed.adds.foot'), d.adds, (v) => put({ adds: v || undefined })), note(tr('own.ed.adds.note.foot')));
    out.push(head(tr('own.ed.ends')), note(tr('own.ed.ends.note')));
    for (const r of d.place === 'pair' ? ['a', 'b'] : [ROLES[d.place][0]]) {
      const T = d.ends?.[r], ends = (v) => { const e = { ...(own().ends || {}) }; if (v) e[r] = v; else delete e[r]; return put({ ends: Object.keys(e).length ? e : undefined }); };
      out.push(F.tick('end-' + r, tr('own.ed.end', { who: roleText(r) }), !!T, (v) => ends(v ? ['joint.x', r === 'b' ? -10 : 10] : null))); if (T) out.push(F.tie('end-' + r, 'x', T, null, ends, tr('own.ed.end.at')));
    }
    if (beam) {
      out.push(head(tr('own.ed.copes')));
      (d.copes || []).forEach((c, i) => { const set = (patch) => put({ copes: own().copes.map((x, k) => (k === i ? { ...x, ...patch } : x)) }); out.push(el('div', { className: 'dc-own-card is-flat' }, el('strong', {}, tr('own.ed.cope.' + c.side)), el('p', { className: 'dc-own-lab' }, tr('own.ed.cope.x')), F.tie('cope' + i + 'x', 'x', c.x, null, (T) => set({ x: T }), tr('own.ed.cope.x')), el('p', { className: 'dc-own-lab' }, tr('own.ed.cope.z')), F.tie('cope' + i + 'z', 'z', c.z, null, (T) => set({ z: T }), tr('own.ed.cope.z')), el('div', { className: 'dc-actions' }, btn(tr('own.ed.remove'), () => { const l = own().copes.filter((_, k) => k !== i); put({ copes: l.length ? l : undefined }); }, { danger: true })))); });
      const free = ['top', 'bottom'].filter((s) => !(d.copes || []).some((c) => c.side === s)), T = X.tried();
      if (free.length) out.push(el('div', { className: 'dc-actions' }, ...free.map((s) => btn(tr('own.ed.cope.add.' + s), () => { if (own().slope) { X.say(tr('own.bad.cope'), true); return; } const has = T?.planes.x.includes('support.x1'), z = s === 'top' ? ['support.zi1', 'support.zm', 'beam.zm'] : ['support.zi0', 'support.zm', 'beam.zm'], P = d.place === 'girder' ? z.find((q) => T?.planes.z.includes(q)) || 'beam.zm' : 'beam.zm', by = P === 'beam.zm' ? (s === 'top' ? 1 : -1) * Math.round((T?.names.get('beam_d') || 200) / 3) : s === 'top' ? -20 : 20; put({ copes: [...(own().copes || []), { side: s, x: d.place === 'girder' && has ? ['support.x1', 12] : ['joint.x', 60], z: [P, by] }] }); }))));
    }
    return out;
  }

  const HOW = { lo: 'lo', hi: 'hi', mid: 'mid', both: 'both' }, howOf = (s) => (s.lo && s.hi ? 'both' : s.lo ? 'lo' : s.hi ? 'hi' : 'mid');
  function spanRow(p, a) {
    const s = p[a], how = howOf(s), k = p.key + '-' + a, across = p.profile && a !== p.long[1], set = (v) => X.set(E.setAt(own(), 'pieces', p.key, { [a]: v })), tie = (q) => F.tie(k + q, a, s[q], p.key, (T) => set({ ...s, [q]: T }), tr('own.ed.tie.' + q));
    return el('fieldset', { className: 'dc-own-side' }, el('legend', {}, axisText(a)),
      F.choice(k + '-how', Object.keys(HOW).filter((h) => !(across && h === 'both')).map((h) => [h, tr('own.how.' + h + (across ? '.section' : ''))]), how, (h) => { const v = E.heldAs(own(), X.tried(), p.key, a, h); if (!v) { X.say(tr('own.ed.how.no'), true); X.redraw(); return; } set(v); }, tr('own.ed.how')),
      ...['lo', 'mid', 'hi'].filter((q) => s[q]).map(tie), ...(s.size !== undefined ? [F.row(tr('own.ed.size'), F.num(k + '-size', s.size, (v) => set({ ...s, size: v })), X.fid(k + '-size'))] : []));
  }
  function rowsOf(g, side, a) {
    const s = g[side], k = g.key + '-' + side, set = (v) => X.set(E.setAt(own(), 'bolts', g.key, { [side]: v })), body = [];
    if (s.at) s.at.forEach((T, i) => body.push(F.tie(k + '-at' + i, a, T, g.key, (v) => set({ at: s.at.map((x, j) => (j === i ? v : x)) }), tr('own.ed.row.n', { n: i + 1 }))));
    else {
      const q = ['lo', 'mid', 'hi'].find((x) => s[x]), n = X.tried()?.value(s.n);
      body.push(F.choice(k + '-how', ['lo', 'mid', 'hi'].map((h) => [h, tr('own.how.row.' + h)]), q, (h) => { const l = X.tried()?.sol?.groups.find((x) => x.g.key === g.key)?.spots.map((x) => x[side === 'a' ? 0 : 1]); if (!l?.length) { X.say(tr('own.ed.how.no'), true); X.redraw(); return; } const [u, v] = [Math.min(...l), Math.max(...l)], now = q === 'lo' ? u : q === 'hi' ? v : (u + v) / 2, then = h === 'lo' ? u : h === 'hi' ? v : (u + v) / 2, T = s[q], off = Math.round((then - now) * 1000) / 1000; const { [q]: _, ...rest } = s; set({ [h]: [T[0], isFormula(T[1]) ? (off ? T[1] + (off < 0 ? '-' : '+') + Math.abs(off) : T[1]) : Math.round((T[1] + off) * 1000) / 1000], ...rest }); }, tr('own.ed.how')), F.tie(k + '-T', a, s[q], g.key, (T) => set({ ...s, [q]: T }), tr('own.how.row.' + q)),
        F.row(tr('own.ed.rows'), F.num(k + '-n', s.n, (v) => set({ ...s, n: v, ...(s.step === 0 ? { step: 75 } : {}) })), X.fid(k + '-n')), ...(n !== 1 ? [F.row(tr('own.ed.step'), F.num(k + '-step', s.step, (v) => set({ ...s, step: v })), X.fid(k + '-step'))] : []));
    }
    return el('fieldset', { className: 'dc-own-side' }, el('legend', {}, axisText(a)), ...body);
  }
  function corners(p) {
    const la = p.long[1], wa = AX.find((a) => a !== la && a !== p.thick[1]), set = (i, j, T) => X.set(E.setAt(own(), 'pieces', p.key, { pts: p.pts.map((q, k) => (k === i ? q.map((x, m) => (m === j ? T : x)) : q)) })), key = p.key + '-c';
    const d = el('details', { className: 'dc-own-corners', open: X.open.has(key) }, el('summary', {}, tr('own.ed.corners', { n: p.pts.length })), note(tr('own.ed.corners.note')),
      ...(X.open.has(key) ? p.pts.map((q, i) => el('div', { className: 'dc-own-corner' }, el('span', {}, String(i + 1)), F.tie(key + i + 'a', la, q[0], null, (T) => set(i, 0, T), axisText(la)), F.tie(key + i + 'b', wa, q[1], null, (T) => set(i, 1, T), axisText(wa)))) : []));
    d.addEventListener('toggle', () => { if (d.open === X.open.has(key)) return; if (d.open) X.open.add(key); else X.open.delete(key); X.redraw(); });
    return d;
  }
  function follows() {
    const d = own(), out = [], asks = X.asks();
    if (asks.length) {
      out.push(head(tr('own.ed.asks')), note(tr('own.ed.asks.note')));
      asks.forEach((q, i) => {
        if (!q.options.length) { out.push(note(q.text)); return; }
        const who = q.at.split('.')[1], box = el('fieldset', { className: 'dc-own-ask' }, el('legend', {}, nameAt(d, q.at) + (AX.includes(q.at.split('.')[2]) ? ': ' + axisText(q.at.split('.')[2]) : '')), ...q.options.map((o, j) => {
          const r = el('input', { type: 'radio', name: X.fid('ask' + i), id: X.fid('ask' + i + '-' + j), checked: X.answers.get(q.at) === j }); r.addEventListener('change', () => { if (X.set(answer(own(), q.at, o)) !== false) { X.answers.set(q.at, j); X.show(who); } }); return el('label', { className: 'dc-own-tick', for: r.id }, r, ' ', o.text);
        })); box.addEventListener('focusin', () => X.show(who)); out.push(box);
      });
    }
    out.push(head(tr('own.ed.sides')), note(tr('own.ed.sides.note.' + (d.place === 'pair' || d.place === 'foot' || d.place === 'top' ? d.place : 'beam'))));
    for (const p of d.pieces) out.push(card(p.key, p.name, sizeText(p), ...(p.profile || p.pts ? [] : [F.row(tr('own.ed.lay'), F.choice(p.key + '-lay', AX.map((a) => [a, axisText(a)]), p.thick[1], (a) => { const r = E.layAlong(own(), X.tried(), p.key, a); if (r.why) { X.say(r.why, true); X.redraw(); } else X.set(r.own); }), X.fid(p.key + '-lay'))]), ...AX.map((a) => spanRow(p, a)), ...(p.pts ? [corners(p)] : [])));
    for (const g of d.bolts) { const [aa, ba] = AX.filter((a) => a !== g.axis); out.push(card(g.key, nameAt(d, 'bolts.' + g.key), '', rowsOf(g, 'a', aa), rowsOf(g, 'b', ba))); }
    return out;
  }

  function nums() {
    const d = own(), out = [note(tr('own.ed.nums.note'))], set = (key) => (patch) => { const n = structuredClone(own()), i = n.nums.findIndex((x) => x.key === key); n.nums[i] = { ...n.nums[i], ...patch }; for (const k of Object.keys(n.nums[i])) if (n.nums[i][k] === undefined) delete n.nums[i][k]; return X.set(n); };
    if (!d.nums.length) out.push(note(tr('own.ed.nums.none')));
    if (d.nums.length > 1) out.push(el('div', { className: 'dc-actions' }, ...[[true, 'own.ed.nums.hide'], [false, 'own.ed.nums.show']].map(([h, k]) => btn(tr(k), () => X.set({ ...structuredClone(own()), nums: own().nums.map(({ hide, ...n }) => ({ ...n, ...(h ? { hide: true } : {}) })) }), { data: { ownHide: h ? '1' : '0' } }))));
    const spare = new Set(E.unused(d)); for (const n of d.nums) {
      const k = 'n-' + n.key, s = set(n.key), limit = (q) => { const i = el('input', { type: 'text', id: X.fid(k + '-' + q), className: 'dc-input dc-num', value: n[q] ?? '', placeholder: tr('own.ed.no-limit'), autocomplete: 'off' }); i.addEventListener('change', () => { if (!i.value.trim()) { s({ [q]: undefined }); return; } const r = E.readFormula(i.value, own()); if (typeof r.v !== 'number') { X.say(r.why || tr('own.ed.limit.plain'), true); i.setAttribute('aria-invalid', 'true'); return; } s({ [q]: r.v }); }); return i; };
      out.push(el('div', { className: 'dc-own-numrow', dataset: { ownNum: n.key } },
        F.text(k + '-name', n.name, (v) => s({ name: v }), { label: tr('own.ed.piece.name') }), F.num(k + '-v', n.v, (v) => s({ v }), n.name), F.tick(k + '-show', tr('own.ed.num.show'), !n.hide, (v) => s({ hide: v ? undefined : true })), ...(spare.has(n.key) ? [el('p', { className: 'dc-note dc-own-spare', dataset: { ownSpare: n.key } }, tr('own.ed.num.spare'))] : []),
        el('details', { open: X.open.has(k), ontoggle: (e) => { if (e.currentTarget.open) X.open.add(k); else X.open.delete(k); } }, el('summary', {}, tr('own.ed.num.more', { key: n.key })), el('div', { className: 'dc-own-fields' },
          F.row(tr('own.ed.num.key'), F.text(k + '-key', n.key, (v) => { if (X.kept(n.key)) { X.say(tr('own.ed.key.kept'), true); X.redraw(); return; } const r = E.renameNum(own(), n.key, v.trim()); if (r.why) { X.say(r.why, true); X.redraw(); } else X.set(r.own); }, { max: 24 }), X.fid(k + '-key')),
          F.row(tr('own.ed.num.min'), limit('min'), X.fid(k + '-min')), F.row(tr('own.ed.num.max'), limit('max'), X.fid(k + '-max')), F.tick(k + '-whole', tr('own.ed.num.whole'), n.whole, (v) => s({ whole: v || undefined })),
          el('div', { className: 'dc-actions' }, btn(tr('own.ed.remove'), () => { const r = E.dropNum(own(), n.key); if (r.why) X.say(r.why, true); else if (X.set(r.own) !== false) X.say(tr('own.ed.num.dropped', { name: n.name, v: String(n.v), n: r.n })); }, { danger: true, data: { ownDropNum: n.key } }))))));
    }
    out.push(el('div', { className: 'dc-actions' }, btn(tr('own.ed.num.add'), () => { const r = E.addNum(own(), tr('own.ed.num.new', { n: own().nums.length + 1 }), 100); X.open.add('n-' + r.key); X.set(r.own); }, { data: { ownAddNum: '' } })));
    return out;
  }
  return { pieces, joint, follows, nums };
}
