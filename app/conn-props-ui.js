/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-props-ui.js: detailcraft.js's 3 bindings for this topic, moved out of start() unchanged (0.11 PERF.71 round two + PERF.78 panel sections, perf-finish-11 r2 civil-detail; no behaviour change).
 * mountConnProps(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { studNote } from './studs.js';
import { byName, connTitle } from './conn-names.js';
import { t as tr, has as hasKey } from './i18n.js';
import { effectiveBoltClass } from './joint-check.js';
import { BOLT_CLASSES } from './frame/frame-joint-en.js';
import { jointBlock } from './joint-check-ui.js';   // 0.13 FX.745: the EN 1993-1-8 check of this connection
import { CHECK_KEYS, GIRDER_KEYS, COLWEB_KEYS, SIGNED_KEYS, PLACE_KEYS, likeConnections, paramLabel, PARAM_CHOICES, PARAM_HELP } from './connections.js';
import { isBeamEnd, kindHas, kindAsk, hidden, laterParams, likeFields } from './conn-kinds.js';
import { boltLen } from './bolt-text.js';
import { ruleText } from './bolt-rule.js';
import { el, fillDl } from './ui-util.js';
import { getProfile } from './profiles.js';
import { basePlateBlock } from './conn-base-ui.js';
import { hatSlopeBlock } from './conn-hat-ui.js';   // a plate on a column: its slope from a beam or a plane
import { shopRefusal } from './shop.js';
import { nodeName } from './model.js';
import { bracingBlocks } from './conn-bracing-ui.js';   // braces on one gusset
import { mountConnTemplates } from './conn-templates-ui.js';   // 0.14 MW.502
import { pictureSizeMm, OPACITY_MIN } from './picture.js';

export function mountConnProps(ctx) {
  const { ST, print, edit, deleteSelection, openMitre, applySimilar, renderProps, field, numIn, textIn, selectIn } = ctx;

  const { templateBlock } = mountConnTemplates({ ST, print, edit, field, textIn, selectIn, renderProps, ask: ctx.ask, label: (k, type) => paramLabel(type, k), get r1() { return ctx.r1; }, get download() { return ctx.download; }, get fileHost() { return ctx.fileHost; } });

  function connProps(c) {
    const out = [];
    const girder = isBeamEnd(c) && ST.model.member(c.column)?.type === 'beam', info0 = ST.built.infos?.get(c.id), x = { c, girder, info: info0, profile: (id) => ST.built.byId.get(id)?.profile };
    const own = kindHas(c, 'byOwn'), O = ctx.ownUi?.props;   // made with a connection of the user's (own-props-ui.js)
    const joined = (kindAsk(c, 'rows', c, x) || []).map(([k, v]) => [tr(k), v.member !== undefined ? partLabel(v.member) : v.end !== undefined ? (hasKey('app.word.' + v.end) ? tr('app.word.' + v.end) : v.end) : v.text]);
    const dl = el('dl', { className: 'dc-props' });
    for (const [k, v] of joined) dl.append(el('dt', { className: 'k' }, k), el('dd', { className: 'v' }, v));
    if (own) for (const [k, v] of O?.line(c) || []) dl.prepend(el('dt', { className: 'k' }, k), el('dd', { className: 'v' }, v));
    out.push(dl);
    out.push(...ctx.connRules.block(c));
    const p = el('div', { className: 'dc-props dc-block' }, el('p', { className: 'dc-sub' }, tr('app.conn.params')));
    const all = { ...laterParams(c.type), ...c.params };
    for (const [k, v] of Object.entries(all)) {
      if ((GIRDER_KEYS.has(k) && !girder) || (COLWEB_KEYS.has(k) && (girder || ST.built.infos.get(c.id)?.face === 'flange'))) continue;
      if (k === 'plumb' && !(ST.built.infos.get(c.id)?.slope > 0.06)) continue;   // a level beam's tab is plumb either way
      if (k === 'pad' && girder) continue;
      if (hidden(c, all, k, x)) continue;
      if (CHECK_KEYS.has(k)) continue;   // the typed forces of the EN check live in the check block below
      const set = (val) => edit(tr('app.undo.change', { what: paramLabel(c.type, k).toLowerCase() }), (tx) => { const own = kindAsk(c, 'sets', all, k, val); if (own?.no) throw new Error(own.no); return tx.updateConnection(c.id, own || { [k]: val }); });
      const choices = PARAM_CHOICES[k];
      const eff = k === 'boltClass' ? effectiveBoltClass(ST.model.state, { ...c.params, boltClass: '' }) : '';
      const input = k === 'boltClass' ? selectIn([['', eff ? tr('conn.param.bolt-class-project', { cls: eff }) : tr('conn.param.bolt-class-none')], ...BOLT_CLASSES.map((n) => [n, n])], String(v || ''), set)   // FX.1101: never an empty box
        : choices ? selectIn(choices.filter((n) => n === Number(v) || !kindAsk(c, 'notFor', k, n, x)).map((n) => [String(n), tr('app.conn.choice.' + k.toLowerCase() + '.' + n)]), String(v), (val) => set(Number(val)))
        : typeof v === 'number' ? numIn(v, set, SIGNED_KEYS.has(k) ? {} : { min: 0 }) : textIn(v, set, { max: 30 });
      if (PARAM_HELP[k]) input.title = PARAM_HELP[k];
      p.append(...field(paramLabel(c.type, k), input));
    }
    const note = kindAsk(c, 'note', c);
    if (note) p.append(el('p', { className: 'dc-note' }, note));
    if (own) out.push(...(O?.block([c]) || [])); else out.push(p, ...basePlateBlock({ ST, print, edit, renderProps, field, textIn, selectIn }, c), ...hatSlopeBlock({ ST, print, edit, field, selectIn, awaitMember: ctx.awaitMember, mm: ctx.mm, r1: ctx.r1 }, c));
    const bolts = ST.built.bolts.filter((b) => (b.conn === c.id || b.also === c.id)), welds = ST.built.welds.filter((w) => w.conn === c.id);
    const info = el('dl', { className: 'dc-props dc-block' });
    const rows = [[tr('aisc.rep.id'), c.id + ', ' + connTitle(ST.model.state, ST.marks, c)]];   // the number other messages and the report give it, and where it is
    // one row per bolt length (a splice has flange and web bolts)
    const byLen = new Map();
    for (const b of bolts) { const k = b.length + '|' + ctx.r1(b.grip); if (!byLen.has(k)) byLen.set(k, []); byLen.get(k).push(b); }
    for (const g of byLen.values()) rows.push([tr(kindHas(c, 'bolts') || 'app.k.bolts'), tr('app.conn.bolts', { n: g.length, d: g[0].d, length: boltLen(g[0]), grade: g[0].grade, grip: ctx.r1(g[0].grip) })]);
    for (const s of new Set(welds.slice(0, kindAsk(c, 'weldLines', c)).map((w) => tr(w.kind === 'pjp' ? (w.size && w.groove?.depth && w.groove?.angle ? 'app.conn.weld.pjp' : 'app.conn.weld.pjp-pending') : w.kind === 'cjp' ? 'app.conn.weld.cjp' : w.size ? 'app.conn.weld' : 'app.conn.weld.pending', { size: w.size, s: ctx.r1(w.groove?.depth || 0), e: ctx.r1(w.groove?.throat || 0), where: w.where.toLowerCase(), length: ctx.mm(w.length) })))) rows.push([tr('app.k.weld'), s]);
    const plate = ST.built.byId.get(c.id + '.plate') || ST.built.byId.get(c.id + '.angle1');
    const cast = ST.built.byId.get(c.id + '.embed'); if (cast) rows.push([tr('embed.role'), cast.profileName + ' x ' + ctx.r1(cast.length) + ' — ' + (ST.marks.asmMark.get(ST.marks.asmOf.get(cast.id)) || '')], [tr('aisc.pl.studs'), studNote(ST.built.studs.get(cast.id))]);
    if (plate) rows.push([tr(plate.type === 'angle' ? 'app.k.angles' : 'app.k.plate'), plate.profileName + ' x ' + ctx.r1(plate.length) + ' — ' + (ST.marks.partMark.get(plate.id) || '')]);
    for (const [k, v] of rows) info.append(el('dt', { className: 'k' }, k), el('dd', { className: 'v' }, v));
    if (rows.length) out.push(info);
    for (const s of ruleText(bolts)) out.push(el('p', { className: 'dc-note', dataset: { boltNote: '' } }, s));   // where their lengths are from
    if (!own) out.push(el('p', { className: 'dc-note' }, tr('app.conn.note')));
    out.push(...bracingBlocks({ ST, edit, print, field, selectIn, partLabel, refresh: () => ctx.refresh(), kindOf: (id) => getProfile(ST.model.member(id)?.profile, ST.model.state.profiles)?.kind }, c));
    if (!own) out.push(jointBlock({ ST, edit, field, numIn, selectIn, textIn, print, download: ctx.download, fileName: ctx.safeName }, c));
    if (!own) out.push(templateBlock([c]));
    out.push(...(ST.welds?.connBlock(c) || []));   // MW.659: execution class and treatment
    const probs = ST.built.problems.filter((x) => x.ref === c.id);
    if (probs.length) out.push(el('ul', { className: 'dc-msgs' }, ...probs.map((x) => el('li', { className: x.hard ? 'is-hard' : '' }, byName(x.text, ST.model.state, ST.marks)))));
    const n = kindAsk(c, 'similar', ST.model.state, c).length;
    const acts = el('div', { className: 'dc-actions' },
      el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: applySimilar, disabled: !n }, tr('app.conn.similar', { n })));
    const like = likeConnections(ST.model.state, c);
    if (like.length) acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { likeAll: '' }, title: tr('app.conn.like.title'), onclick: () => {
      const params = Object.fromEntries(Object.entries(c.params).filter(([k]) => !PLACE_KEYS.has(k) && !CHECK_KEYS.has(k)));
      if (edit(tr('app.undo.conn-like'), (tx) => { for (const x of like) { tx.updateConnection(x.id, params); const fields = likeFields(c, x); if (fields) tx.setConnFields(x.id, fields); } })) print(tr('app.conn.like.done', { n: like.length }));
    } }, tr('app.conn.like', { n: like.length })));
    if (c.type === 'mitre') acts.prepend(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { mitreOpen: '' }, onclick: () => openMitre({ conn: c }) }, tr('app.conn.mitre-dialog')));
    if (plate && !shopRefusal(plate)) acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: ctx.openShop }, tr('app.btn.plate-drawing')));
    if (!own && ctx.ownUi) acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { ownFrom: '' }, onclick: () => ctx.ownUi.from(c.id) }, tr('own.from')));
    acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: deleteSelection }, tr('app.btn.delete')));
    out.push(acts);
    return out;
  }
  const partLabel = (id) => { const m = ST.model.member(id); return m ? m.profile + ' ' + (ST.marks.partMark.get(id) || '') + ' (' + nodeName(ST.model.state, m.start) + ')' : tr('app.conn.missing'); };

  /** D8.15: a reference picture — where it lies, how big a pixel is, how strong it shows. */
  function pictureProps(p) {
    const upd = (label, patch) => edit(label, (tx) => tx.updatePicture(p.id, patch));
    const [w, h] = pictureSizeMm(p);
    const lv = ST.model.state.levels.find((l) => Math.abs(l.z - p.z) < 0.5);
    const g = el('div', { className: 'dc-props' });
    g.append(...field(tr('pic.f.x'), numIn(p.x, (v) => upd(tr('pic.undo.move'), { x: v }))),
      ...field(tr('pic.f.y'), numIn(p.y, (v) => upd(tr('pic.undo.move'), { y: v }))),
      ...field(tr('pic.f.z'), numIn(p.z, (v) => upd(tr('pic.undo.move'), { z: v }))),
      ...field(tr('pic.f.scale'), numIn(p.mmPerPx, (v) => { if (!(v > 0)) { print(tr('pic.err.value')); renderProps(); return; } upd(tr('pic.undo.scale'), { mmPerPx: v }); })),
      ...field(tr('pic.f.opacity'), numIn(Math.round(p.opacity * 100), (v) => { if (!(v >= OPACITY_MIN * 100 && v <= 100)) { print(tr('pic.err.opacity')); renderProps(); return; } upd(tr('pic.undo.opacity'), { opacity: v / 100 }); })));
    const info = el('dl', { className: 'dc-props dc-block' });
    fillDl(info, [[tr('pic.k.name'), p.name || tr('pic.unnamed')], [tr('pic.k.pixels'), tr('pic.k.pixels.v', { w: String(p.px[0]), h: String(p.px[1]) })], [tr('pic.k.size'), tr('pic.k.size.v', { w: ctx.mm(w), h: ctx.mm(h) })], [tr('pic.k.level'), lv ? lv.name : tr('pic.k.level.none')]]);
    for (const n of info.querySelectorAll('dt')) n.className = 'k';
    for (const n of info.querySelectorAll('dd')) n.className = 'v';
    return [g, info, el('p', { className: 'dc-note' }, tr(p.size === 'paper' ? 'pic.note.paper' : 'pic.note.real')),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: deleteSelection }, tr('app.btn.delete')))];
  }

  return { connProps, pictureProps, templateBlock };
}
