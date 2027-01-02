/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/confined-clash.js — a confined wall (confined.js) in the clash check: its panels, each castillo and dala, and its bars. No DOM. Millimetres.
 *
 *   confinedClash(w, walls, item, { beside, tube, barOf, markOf }) → [[what `put` of clash-mesh.js takes, () => mesh]]
 *     item: that of this wall in rcBuild(state).masonry; beside: bar is laid against bar, so each says its role. Of each piece besides:
 *     confined: the id of the wall · inside: 'k' | 'd', it is a castillo or a dala · top: the dala of the roof
 *   sameWork(a, b, walls) → are two pieces meant to be together: of one wall, of two whose crossing is solved, or a slab and what it lies on: the dala of the roof and the top of the castillos
 *   noteOf(item) → what an item of the result means by the code: a pipe or a duct in a castillo; '' when nothing
 */
import { t } from '../i18n.js';
import { tessellate } from '../rc/bars.js';
import { masName } from './mas-words.js';
import { RULES } from '../codes/ntcm-2023.js';
import { solved } from './confined.js';
import { confinedPieces, homeBars } from './confined-body.js';

const ROLE = { 'mas-k': 'post', 'mas-kt': 'tie', 'mas-d': 'bar', 'mas-dt': 'tie' }, NOT_PIPE = /cuadrad|rectangular|estructural|structural|\b(ptr|hss)\b/i,   // a tube of a steel frame
  SERVICES = /ifc(pipe|duct|flow|cable|sanitary)|(?<!\p{L})((pvc|pipes?|piping|pipework|drain(age|pipe)?s?|plumbing|conduits?|cables?|ducts?|ductwork)(?!\p{L})|(poli|con)?ductos?(?!\p{L})|tub(o|er[ií]a)s?(?!\p{L})|ca[ñn]er[ií]as?(?!\p{L})|bajadas?(?!\p{L})|bajantes?(?!\p{L})|drenajes?(?!\p{L})|desag[uü]es?(?!\p{L})|albañal(es)?(?!\p{L})|sanitari[ao]s?(?!\p{L})|hidr[aá]ulic[ao]s?(?!\p{L}))/iu;   // i18n-ignore (classes, layers and names in other programs' files)

export function confinedClash(w, walls, item, { beside = false, tube, barOf, markOf = () => '' }) {
  const B = confinedPieces(w, walls), key = 'masonry' + w.id, own = { name: masName(w, walls), ref: { kind: 'masonry', id: w.id }, host: key, confined: w.id }, type = new Map(B.parts.map((p) => [p.id, p.type]));
  return [...(B.mesh.idx.length ? [[{ ...own, key, group: 'masonry' }, () => B.mesh]] : []),
    ...B.parts.filter((p) => p.mesh.idx.length).map((p) => [{ ...own, key: key + ':' + p.id, group: 'masonry', mark: p.type, sort: p.type, inside: p.kind, ...(p.why === 'roof' ? { top: true } : {}) }, () => p.mesh]),
    ...homeBars(item).map(({ home, key: k, group: g, pts }) => [{ ...own, key: key + ':' + k, group: 'rebar', name: [g.bar, markOf(g)].filter(Boolean).join(' '), mark: type.get(home) || '', sort: type.get(home) || '', ...(beside ? { role: ROLE[g.role] || 'bar' } : {}) }, () => tube(tessellate(pts, g.rc), (barOf(g.bar)?.db || 10) / 2)])];
}

export function sameWork(a, b, walls) {
  if (!a.confined && !b.confined) return false; if (a.confined === b.confined) return true;
  if (a.confined && b.confined) { const [w, v] = [a, b].map((p) => walls.find((x) => x.id === p.confined)); return !!w && !!v && solved(w, v, walls); }
  const [own, other] = a.confined ? [a, b] : [b, a]; return other.group === 'concrete' && other.name === 'slab' && (!!own.top || (own.inside === 'k' && other.box.hi[2] >= own.box.hi[2] - 1));
}

export function noteOf(item) {
  const own = [item.a, item.b].find((p) => p?.inside === 'k'), other = own === item.a ? item.b : item.a;
  return own && other?.group === 'ref' && SERVICES.test([other.sort, other.name].join(' ')) && !NOT_PIPE.test([other.sort, other.name].join(' ')) ? t('mas.conf.clash.pipe', { k: own.mark, wall: own.name, clause: RULES.pipes.clause }) : '';
}
