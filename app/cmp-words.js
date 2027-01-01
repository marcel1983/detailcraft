/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-words.js — a comparison (cmp-diff.js, cmp-shop.js) in words, for the screen and the reports alike. No DOM.
 *
 *   mountWords(R, A, B) → { title(row), place(row), changes(row) → [text], state(row), how(row), effects(row) → [text], group(id), sheet(s), kgText(kg) }
 *   sayMark(m) → text of a line of reissue().marks · sayWay(R), sayLeft() → the notes that go with every result
 */
import { t, has } from './i18n.js';
import { connTitle, kindWords } from './conn-names.js';
import { paramLabel, PARAM_CHOICES } from './connections.js';
import { STAIR_FORM } from './stair-form.js';
import { RAIL_FORM } from './rail-form.js';
import { placeOf } from './site-places.js';
import { ofConcrete, sayBars } from './central-words.js';
import { lenText, weightText, weightUnit } from './dim-style.js';
import { tankWords } from './tank-cmp.js';
import { shapeName, shapeSays, trimsSay, drainsSay, deckSays, fastenerText } from './cover/cover-words.js';
import { coversMade } from './cover/cover-build.js';

const foot = (k) => 'app.foot.' + k, stair = (k) => 'app.stair.' + k;
/** The fields of a stair with turns, landings and storeys go by the names of its form; the older kinds keep theirs. */
const stairNames = () => Object.fromEntries([...STAIR_FORM.flatMap((g) => g.fields.map(([p]) => p)).filter((p) => !['width', 'stringer', 'material', 'going', 'tread.t', 'tread.nosing'].includes(p)).map((p) => [p, 'stair.sc.f.' + p]), ['storeys', 'stair.sc.g.storeys'], ['lands', 'stair.sc.g.lands'], ['opening', 'stair.sc.g.opening'], ['hold.on', 'stair.sc.col.on'], ...RAIL_FORM.flatMap((g) => g.fields.map(([p]) => ['rail.' + p, 'stair.rl.f.' + p])), ['rail', 'stair.rl.g.rail'], ['rail.at', 'stair.rl.g.at'], ['pts', 'stair.rl.own.g.line'], ['side', 'stair.rl.own.f.side'], ['stand', 'stair.rl.own.f.stand'], ['under', 'stair.rl.own.f.under'], ['on', 'stair.sc.col.on'], ['tubeMaterial', 'stair.sc.f.tubeMaterial']]);
const FIELD = {
  footings: { x: foot('cx'), y: foot('cy'), top: foot('top'), L: foot('l'), B: foot('b'), H: foot('h'), rotation: 'app.f.rotation', concrete: foot('concrete'), 'mat.barX': foot('long'), 'mat.barY': foot('short'), 'mat.sX': 'cmp.f.sx', 'mat.sY': 'cmp.f.sy', 'mat.cover': foot('cover'), 'mat.hooks': foot('hooks'), 'lap.stock': 'foot.f.stock', 'lap.len': 'foot.f.lap', fy: 'foot.f.fy', 'upper.barX': 'foot.f.ux', 'upper.sX': 'foot.f.usx', 'upper.barY': 'foot.f.uy', 'upper.sY': 'foot.f.usy', peds: 'foot.ped.title', band: 'foot.band.title', more: 'foot.more.title', 'starters.on': foot('starters'), 'starters.bar': 'cmp.f.starter', 'starters.nx': foot('nx'), 'starters.ny': foot('ny'), 'starters.sx': foot('sx'), 'starters.sy': foot('sy'), 'starters.projection': foot('projection'), 'starters.hook': foot('hook') },
  stairs: { no: 'app.f.name', x: foot('cx'), y: foot('cy'), z: stair('z'), dir: stair('dir'), rise: stair('rise'), going: stair('going'), width: stair('width'), maxRiser: stair('max-riser'), stringer: stair('stringer'), material: 'app.f.material', 'tread.t': stair('tread-t'), 'tread.nosing': stair('nosing'), ...stairNames() },
  bolts: { d: 'cmp.f.d', length: 'cmp.k.cut', grade: 'cmp.f.grade' }, welds: { size: 'cmp.f.size', type: 'cmp.f.type', sizeFar: 'cmp.f.far', len: 'cmp.f.len', pitch: 'cmp.f.pitch', sides: 'cmp.f.sides' }, levels: { z: 'cmp.f.z', name: 'app.f.name' }, grids: { at: 'cmp.f.at', label: 'app.f.name', depth: 'cmp.f.depth' }, phases: { name: 'app.f.name' }, genericWalls: { t: 'gwall.t', type: 'gwall.type' },
  masonry: Object.fromEntries(['piece.key', 'piece.l', 'piece.h', 'piece.t', 'piece.from', 'joint', 'head', 'bond', 'start', 'mortar', 'waste', 'waste.pieces', 'waste.mortar'].map((k) => [k, 'mas.f.' + k])),
  covers: Object.fromEntries(['kind', 'shape', 'wide', 't', 'label', 'kg', 'finish', 'colour', 'start', 'way', 'last', 'ends', 'lap', 'bearing', 'max', 'min', 'step', 'siteHole', 'over.eave', 'over.ridge', 'over.left', 'over.right', 'joints', 'open', 'sky.made', 'sky.t', 'sky.kg', 'sky.colour', 'edges', 'trims', 'drains', 'plane', 'outline', 'on', 'fix.ends', 'fix.field', 'fix.edge', 'fix.strip', 'fix.stitch', 'fix.screw', 'fix.stitchScrew', 'deck.support', 'deck.pattern', 'deck.side', 'deck.sideEvery', 'deck.dir', 'deck.low', 'deck.places', 'deck.cuts', 'deck.treats', 'deck.stops'].map((k) => [k, 'cover.f.' + (/^(fix\.(ends|field|edge)|sky\..*)$/.test(k) ? k : k.split('.').at(-1))])),
  coverShapes: { cover: 'cover.f.wide', pitch: 'cover.f.pitch', depth: 'cover.f.depth', top: 'cover.f.top', base: 'cover.f.base', coil: 'cover.f.coil', kg: 'cover.f.kg', kgT: 'cover.f.t', minSlope: 'cover.f.minSlope', source: 'cover.f.source', form: 'cover.f.form', legs: 'cover.f.legs', lapped: 'cover.f.lapped', sideLap: 'cover.f.sideLap', laps: 'cover.f.laps', maxLen: 'cover.f.maxLen', gauges: 'cover.f.gauges', drawn: 'cover.f.drawn', 'printed.cover': 'cover.f.printed.cover', 'printed.wide': 'cover.f.printed.wide', 'fix.ends': 'cover.f.fix.ends', 'fix.field': 'cover.f.fix.field', 'fix.stitch': 'cover.f.stitch', 'fix.screw': 'cover.f.screw', 'fix.stitchScrew': 'cover.f.stitchScrew', seam: 'cover.f.seam', maxSpan: 'cover.f.maxSpan', 'said.pitch': 'cover.f.said.pitch', 'said.cover': 'cover.f.said.cover', 'clips.n': 'cover.f.clips.n', 'clips.kind': 'cover.f.clips.kind', 'clips.screws': 'cover.f.clips.screws' },
  trimShapes: { legs: 'cover.f.legs', back: 'trim.back', source: 'cover.f.source' },
};
/** The trims, or the gutters, that are in one list and not, or otherwise, in the other. */
const apart = (x, y) => (x || []).filter((q) => !(y || []).some((z) => JSON.stringify(z) === JSON.stringify(q)));
const ANY = { phase: 'cmp.k.phase', name: 'app.f.name', label: 'app.f.name', hidden: 'cmp.f.hidden' }, PLAIN = new Set(['lapped', 'no', 'rotation', 'dir', 'deck.dir', 'starters.nx', 'starters.ny', 'n', 'kg', 'sky.kg', 'minSlope', 'fix.ends', 'fix.field', 'fix.edge', 'clips.n', 'clips.screws']);
/** The key of a setting's name, or '': for who says it somewhere else (server/naming.mjs). */
export const fieldKey = (list, f) => (Object.hasOwn(FIELD, list) && Object.hasOwn(FIELD[list], f) ? FIELD[list][f] : Object.hasOwn(ANY, f) ? ANY[f] : '');
const num = (v) => String(Math.round(v * 1000) / 1000), mm = (v) => (Number.isFinite(v) ? lenText(Math.round(v * 10) / 10) : String(v)), signed = (v) => (v > 0 ? '+' : '\u2212') + mm(Math.abs(v)), none = () => t('cmp.none'), val = (v) => (v === null || v === undefined || v === '' ? none() : typeof v === 'boolean' ? t(v ? 'cmp.yes' : 'cmp.no') : typeof v === 'number' ? num(v) : String(v).slice(0, 80));
export const kgText = (kg, sign = false) => (sign ? (kg > 0 ? '+' : kg < 0 ? '\u2212' : '') : '') + weightText(sign ? Math.abs(kg) : kg) + ' ' + weightUnit();
const by = (d) => ['x', 'y', 'z'].map((a, i) => (Math.abs(d[i]) > 0.5 ? a + ' ' + signed(d[i]) : '')).filter(Boolean).join(', ');
const pair = (label, a, b) => t('cmp.pair', { what: label, a, b });

export function sayWay(R) { const out = [t(R.match.way === 'ids' ? 'cmp.way.ids' : 'cmp.way.place')], n = {}; for (const l of ['members', 'connections']) for (const p of R.match.lists[l].pairs) n[p.how] = (n[p.how] || 0) + 1; if (R.match.way === 'ids') { const k = (n.place || 0) + (n.line || 0) + (n.near || 0); if (k) out.push(t('cmp.way.some', { n: k })); } else if (n.line || n.near) out.push(t('cmp.way.loose', { n: (n.line || 0) + (n.near || 0) })); if (R.match.shift) out.push(t('cmp.shift', { by: by(R.match.shift) })); return out; }
export const sayLeft = () => t('cmp.left');
export const sayMark = (m) => (m.state === 'changed' ? (m.was ? t('cmp.m.swapped', { mark: m.mark, was: m.was }) : t('cmp.m.changed', { mark: m.mark })) : m.state === 'renamed' ? t('cmp.m.renamed', { was: m.was, mark: m.mark }) : m.state === 'count' ? t('cmp.m.count', { mark: m.mark, a: m.na, b: m.nb }) : m.state === 'new' ? t('cmp.m.new', { mark: m.mark, n: m.nb }) : t('cmp.m.gone', { mark: m.was, n: m.na }));

/** What a line of a comparison is called, and how its two pieces were found, as codes: cmp.s.* and cmp.how.*. */
export const CHANGE_STATES = Object.freeze(['added', 'gone', 'moved', 'changed']), CHANGE_WAYS = Object.freeze(['id', 'place', 'line', 'near', 'name']);
export const stateCode = (r) => (r.only ? 'mark' : r.state === 'changed' && r.changes.length && r.changes.every((c) => c.cat === 'place' || c.cat === 'mark') ? 'moved' : r.state);

export function mountWords(R, A, B) {
  const S = (r) => (r.state === 'gone' ? A : B), rec = (r) => r.b || r.a, prof = (l, s) => l.map(([n, role, p, m, len]) => `${n} × ${role} ${p}, ${mm(len)}, ${m}`).join('; ') || none(), kind = (k) => (has('weld.kind.' + k) ? t('weld.kind.' + k) : k);
  const boltText = (l) => l.map(([n, d, len, g, k]) => `${n} × ${k === 'ANCHORBOLT' ? t('cmp.rod') + ' ' : ''}${mm(d)} × ${mm(len)} ${g}`.trim()).join('; ') || none(), weldText = (l) => l.map(([n, k, size, w]) => `${n} × ${kind(k)}${size === '' ? '' : ' ' + mm(size)}${has(w) ? ' (' + t(w) + ')' : ''}`).join('; ') || none();
  const choice = (p, v) => { const k = 'app.conn.choice.' + p.toLowerCase() + '.' + v; return PARAM_CHOICES[p] && has(k) ? t(k) : val(v); }, shape = (v) => (v ? t('cmp.yes') : none());
  /** Where the left end of a gutter is: a person finds its downspouts by how far they are from there. The surfaces of a version are made once, and only for this. */
  const laid = new Map(), leftIn = (X, w) => (edge) => { if (!X.built || !w) return null; if (!laid.has(X)) laid.set(X, coversMade(X.state, X.built)); const U = (laid.get(X).get(w.id)?.gutters || []).filter((g) => g.edge === edge).flatMap((g) => g.uv); return U.length ? Math.min(...U) : null; };
  function change(c, r) {
    switch (c.k) {
      case 'moved': return t('cmp.moved', { by: by(c.by) }); case 'start': return t('cmp.start', { by: by(c.by) }); case 'end': return t('cmp.end', { by: by(c.by) });
      case 'type': return pair(t('cmp.k.type'), t('app.type.' + c.a), t('app.type.' + c.b)); case 'position': return pair(t('cmp.k.position'), t('app.pos.' + c.a), t('app.pos.' + c.b));
      case 'rotation': return pair(t('cmp.k.rotation'), num(c.a) + '°', num(c.b) + '°'); case 'cut': return pair(t('cmp.k.cut'), mm(c.a), mm(c.b)) + ' (' + signed(c.b - c.a) + ')';
      case 'holes': return t('cmp.holes', { a: c.a, b: c.b }) + ': ' + ['added', 'gone', 'moved', 'sized'].filter((k) => c[k]).map((k) => t('cmp.holes.' + k, { n: c[k] })).join(', ');
      case 'cuts': return t('cmp.cuts', { a: c.a, b: c.b }); case 'preps': return t('cmp.preps', { a: c.a, b: c.b }); case 'camber': return pair(t('cmp.k.camber'), c.a?.c ? mm(c.a.c) : shape(c.a), c.b?.c ? mm(c.b.c) : shape(c.b));
      case 'shape': case 'outline': case 'curve': case 'bends': case 'shell': case 'react': case 'studs': case 'weld': case 'work': case 'design': case 'extra': case 'ends': case 'reversed': case 'made': case 'unmade': case 'setting': return t('cmp.is.' + c.k);
      case 'locked': return t(c.b ? 'cmp.is.locked' : 'cmp.is.unlocked'); case 'gen': return t(c.b ? 'cmp.is.formed' : 'cmp.is.loose');
      case 'attach': { const m = (X, id) => (id ? X.marks.partMark.get(id) || '?' : none()); return pair(t('cmp.k.attach'), m(A, c.a), m(B, c.b)); } case 'home': return pair(t('cmp.k.home'), val(c.a), val(c.b));
      case 'mark': case 'asmMark': return pair(t('cmp.k.' + c.k), val(c.a), val(c.b)); case 'kind': return pair(t('cmp.k.kind'), kindWords(r.a), kindWords(r.b)); case 'param': return pair(paramLabel(c.type, c.p), choice(c.p, c.a), choice(c.p, c.b));
      case 'joins': return pair(t('cmp.k.joins'), c.a.join('–'), c.b.join('–')); case 'plates': return pair(t('cmp.k.plates'), prof(c.a), prof(c.b)); case 'bolts': return pair(t('cmp.k.bolts'), boltText(c.a), boltText(c.b)); case 'welds': return pair(t('cmp.k.welds'), weldText(c.a), weldText(c.b));
      case 'count': return (c.of ? t('cmp.f.' + c.of) + ': ' : '') + (['added', 'gone', 'changed'].filter((k) => c[k]).map((k) => t('cmp.count.' + k, { n: c[k] })).join(', ') || t('cmp.is.setting'));
      case 'field': return null; default: return pair(has('cmp.k.' + c.k) ? t('cmp.k.' + c.k) : t('cmp.k.other'), val(c.a), val(c.b));
    }
  }
  function changes(r) {
    const out = []; let other = 0; for (const c of r.changes) { if (c.k !== 'field') { out.push(change(c, r)); continue; } if (r.list === 'gens' && rec(r).kind === 'tank') { const w = tankWords(c, { pair, val, mm }); if (w) { out.push(...w); continue; } } const f = c.f.replace(/^rec\./, ''), top = r.list === 'stairs' && c.f.startsWith('joints.heads.'), key = top ? 'stair.sc.f.joints.head' : FIELD[r.list]?.[c.f] || ANY[c.f] || (r.list === 'gens' && has(`gen.f.${rec(r).kind}.${f}`) ? `gen.f.${rec(r).kind}.${f}` : ''), v = (x, X) => (r.list === 'covers' && ['deck.support', 'deck.side'].includes(c.f) && x ? fastenerText(x) : r.list === 'covers' && c.f === 'shape' && x ? shapeName(x, X.state.coverShapes) : ['covers', 'coverShapes'].includes(r.list) && has('cover.v.' + c.f + '.' + x) ? t('cover.v.' + c.f + '.' + x) : ['t', 'kgT', 'sky.t'].includes(c.f) && ['covers', 'coverShapes'].includes(r.list) && typeof x === 'number' ? num(x) + ' mm' : r.list === 'genericWalls' && c.f === 'type' && has('gwall.type.' + x) ? t('gwall.type.' + x) : r.list === 'masonry' && x && has((c.f === 'piece.key' ? 'mas.piece.' : 'mas.v.' + c.f + '.') + x) ? t((c.f === 'piece.key' ? 'mas.piece.' : 'mas.v.' + c.f + '.') + x) : r.list === 'masonry' && /^(mortar|waste\.)/.test(c.f) ? val(x) : typeof x === 'number' && !PLAIN.has(c.f) && FIELD[r.list]?.[c.f] ? mm(x) : typeof x === 'object' && x ? '…' : r.list === 'stairs' && has(`stair.sc.c.${c.f}.${x}`) ? t(`stair.sc.c.${c.f}.${x}`) : val(x)); if (r.list === 'covers' && c.f === 'trims') { const a = trimsSay(apart(c.a, c.b), A.state.trimShapes), b = trimsSay(apart(c.b, c.a), B.state.trimShapes); if (a === b) other++; else out.push(pair(t(key), a, b)); } else if (r.list === 'covers' && c.f === 'drains') { const a = drainsSay(apart(c.a, c.b), leftIn(A, r.a)), b = drainsSay(apart(c.b, c.a), leftIn(B, r.b)); if (a === b) other++; else out.push(pair(t(key), a, b)); } else if (r.list === 'covers' && ['deck.places', 'deck.cuts', 'deck.treats', 'deck.stops'].includes(c.f)) { const a = deckSays(c.f, c.a), b = deckSays(c.f, c.b); if (a === b) other++; else out.push(pair(t(key), a, b)); } else if (['coverShapes', 'trimShapes'].includes(r.list) && ['legs', 'laps', 'gauges'].includes(c.f)) out.push(pair(t(key), shapeSays(c.f, c.a), shapeSays(c.f, c.b))); else if (key && (typeof c.a !== 'object' || c.a === null) && (typeof c.b !== 'object' || c.b === null)) out.push(pair(t(key).replace(/\s*\((mm|ft-in)\)\s*$/, '').trim(), top ? val(c.a && (A.marks.asmMark.get(c.a) || '?')) : v(c.a, A), top ? val(c.b && (B.marks.asmMark.get(c.b) || '?')) : v(c.b, B))); else if ((r.list === 'rc' || r.list === 'settings') && ofConcrete(c.f) && [c.a, c.b].every((q) => q === null || typeof q !== 'object' || sayBars(c.f, q))) out.push(pair(ofConcrete(c.f).replace(/^./u, (q) => q.toUpperCase()), sayBars(c.f, c.a) || val(c.a), sayBars(c.f, c.b) || val(c.b))); else other++; }
    if (other) out.push(t('cmp.others', { n: other })); return out;
  }
  function title(r) {
    const x = rec(r), X = S(r); if (r.list === 'members') return [t('app.type.' + x.type), r.mark || r.wasMark, x.name && x.name !== (r.mark || r.wasMark) ? '(' + x.name + ')' : ''].filter(Boolean).join(' '); if (r.list === 'connections') return connTitle(X.state, X.marks, x).split(', ')[0];
    if (r.list === 'settings') return has('cmp.set.' + r.id) ? t('cmp.set.' + r.id) : t('cmp.set.other'); if (r.list === 'gens') return t('gen.kind.' + x.kind) + (x.rec?.name ? ' ' + x.rec.name : ''); if (r.list === 'footings') return (t('cmp.l.footings') + ' ' + (X.marks.footingMark?.get(x.id) || '')).trim();
    return [t('cmp.l.' + r.list), r.list === 'grids' ? x.label : r.list === 'phases' ? x.n : r.list === 'bolts' ? '' : r.list === 'welds' ? x.no || '' : r.list === 'genericWalls' || r.list === 'masonry' || r.list === 'covers' ? x.name || x.no || '' : x.name || x.label || x.mark || ''].filter((v) => v !== '').join(' ');
  }
  function place(r) { const x = rec(r), X = S(r); if (r.list === 'members') return placeOf(X.state, x.start, x.end) + ', z ' + mm(Math.min(x.start[2], x.end[2])); if (r.list === 'connections') return connTitle(X.state, X.marks, x).split(', ').slice(1).join(', '); return r.at ? placeOf(X.state, r.at, r.at) : ''; }
  const state = (r) => t('cmp.s.' + stateCode(r)), how = (r) => (r.how ? t('cmp.how.' + r.how) : '');
  const effects = (r) => (r.only ? [] : [r.shop && t('cmp.e.shop'), r.asm && t('cmp.e.asm'), r.erect && t('cmp.e.erect'), r.weight && kgText(r.kg, true)].filter(Boolean));
  const group = (id) => { const g = R.groups.get(id); return !g ? t('cmp.g.none') : g.state === 'gone' ? t('cmp.g.gone', { mark: g.wasMark }) : g.state === 'added' ? t('cmp.g.added', { mark: g.mark }) : g.wasMark !== g.mark ? t('cmp.g.was', { mark: g.mark, was: g.wasMark }) : t('cmp.g.mark', { mark: g.mark }); };
  const sheet = (s) => t('cmp.sh.' + s.kind, { name: s.name }); return { title, place, changes, state, how, effects, group, sheet, kgText };
}
