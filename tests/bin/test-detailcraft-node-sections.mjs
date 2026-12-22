#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-node-sections.mjs — lettered cross-sections at each group of plates on an assembly drawing.
 *
 *   node bin/test-detailcraft-node-sections.mjs
 *
 * An 8 m column with a base plate and stiffeners and tabs at two floors.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Dw = await load('drawings.js'), N = await load('node-sections.js'), { textWidth } = await load('pdf.js'), T = await load('project-template.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

function column(tabs, profile = 'W12x50') {   // tabs: [level, length of the shear tabs]
  const m = new Md.Model(Md.starterState('Column')); let col;
  m.change('set', (tx) => {
    col = tx.addMember({ type: 'column', profile, start: [0, 0, 0], end: [0, 0, 8000] });
    const ids = [], pl = (p, a, b, rotation, holes = []) => { const id = tx.addMember({ type: 'plate', profile: p, position: 'middle', start: a, end: b, rotation }); ids.push(id); for (const [x, y] of holes) tx.addHole(id, { face: 'plate', x, y, d: 20.6 }); };
    pl('PL25x400', [-225, 0, -12.5], [225, 0, -12.5], 0, [[50, -150], [50, 150], [400, -150], [400, 150]]);
    for (const [z, w] of tabs) {
      for (const d of [-190, 190]) for (const s of [-1, 1]) pl('PL12x120', [-140, s * 64, z + d], [140, s * 64, z + d], 0);
      for (const s of [-1, 1]) pl('PL10x280', [0, s * 5, z], [0, s * w, z], 90, [[w - 50, -90], [w - 50, 0], [w - 50, 90]]);
    }
    tx.setAttach(ids, col, 6);
  });
  const b = build(m.state), k = markParts(b), G = Dw.assemblyGeometry(b, k, col);
  return { b, k, G, sheet: (o) => Dw.drawingSet(m.state, b, k, { date: '2026-12-21', paper: 'A1', ...o }).sheets.find((s) => s.kind === 'assembly') };
}
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), titles = (s) => texts(s).filter((x) => /^[A-Z]–[A-Z] /.test(x));
const overprint = (s) => {
  const box = (i) => { const w = textWidth(i.s, i.h, i.bold), d = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0; return i.rot ? [i.x - 0.75 * i.h, i.y + d, i.x, i.y + d + w] : [i.x + d, i.y, i.x + d + w, i.y + 0.75 * i.h]; };
  const bs = s.items.filter((i) => i.k === 'text' && (!i.rot || Math.abs(i.rot - Math.PI / 2) < 1e-6)).map((i) => [box(i), i.s]), hit = [];
  bs.forEach(([p, a], i) => bs.slice(i + 1).forEach(([q, c]) => { if (Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.2 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.2) hit.push(a + ' / ' + c); }));
  return hit;
};
{
  const Q = column([[3600, 260], [7700, 320]]), nodes = N.nodesOf(Q.G.boxes), secs = N.sectionsOf(Q.G.boxes, (b) => b.mark);
  ok(nodes.map((n) => n.boxes.length).join() === '1,6,6', 'the base and two floors, each a group', nodes.map((n) => n.boxes.length).join());
  ok(secs.map((s) => s.letter + Math.round(s.nodes[0].x0 / 1000)).join() === 'A8,B3,C0', 'A at the top, the base last', secs.map((s) => s.letter + s.nodes[0].x0).join());
  const was = Q.sheet({}), now = Q.sheet({ sections: true });
  ok(titles(now).length === 3 && titles(was).length === 0, 'three sections, none unless asked for', titles(now).join());
  ok(['A', 'B', 'C'].every((l) => texts(now).filter((x) => x === l).length === 2), 'a cut mark above and below the member for each');
  ok(texts(was).some((x) => /end/i.test(x) && /outside/i.test(x)) && !texts(now).some((x) => /outside/i.test(x)), 'instead of the views of the ends');
  ok(new Set(titles(now).map((x) => x.split(' ').pop())).size === 1, 'all at one scale');
  for (const paper of ['A1', 'A2', 'A3']) { const s = Q.sheet({ sections: true, paper, asmDims: 'locate', places: true }), h = overprint(s); ok(titles(s).length === 3 && h.length === 0, paper + ': all there, no text over another', titles(s).join() + ' ' + h.slice(0, 4).join('; ')); }
  ok(Q.sheet({}).hash === was.hash, 'the choice does not stay on for the next set');
  const at = now.items.filter((i) => i.k === 'text' && /^[A-Z]–[A-Z] /.test(i.s)).map((i) => i.y);
  ok(at[0] > at[1] && at[1] > at[2], 'from the top of the sheet down');
}
{
  const Q = column([[3600, 260], [7700, 260]]), s = Q.sheet({ sections: true });
  ok(titles(s).length === 2 && texts(s).filter((x) => x === 'A').length === 4, 'two floors alike share a letter and one section', titles(s).join());
}
{
  const Q = column([1, 2, 3, 4, 5, 6, 7].map((i) => [i * 1050, 200 + i * 20])), s = Q.sheet({ sections: true, paper: 'A4' });
  ok(titles(s).length === 0 && texts(s).some((x) => /outside/i.test(x)), 'too many for the sheet: the views of the ends stay', titles(s).join());
  ok(texts(s).filter((x) => /^[A-H]$/.test(x)).length === 0, 'and no cut mark points at a section that is not there', texts(s).filter((x) => /^[A-H]$/.test(x)).join());
}
{
  const Q = column([[3600, 260]], 'HSS6x6x1/4'), s = Q.sheet({ sections: true });
  ok(titles(s).length === 2, 'a tube is cut the same way', titles(s).join());
}
{
  // the weld symbols go to the sections: every weld on one, its arrow on that section, no two leaders across each other
  const Q = column([[3600, 260], [7700, 320]]), was = Q.sheet({}), now = Q.sheet({ sections: true, asm3d: false });
  const per = new Set(Q.G.welds.map((w) => { const x = Q.G.boxes.find((b) => w.between.includes(b.part.id)); return Math.floor(x.center[0] / 1000) + x.mark; })).size;
  ok(was.welds.length > 0 && now.welds.length === per, 'one symbol for each kind of plate in each section', now.welds.length + ' / ' + per);
  const right = Math.min(...now.items.filter((i) => i.k === 'text' && /^[A-Z]–[A-Z] /.test(i.s)).map((i) => i.x)) - 90;
  ok(now.welds.every((w) => w.x > right), 'none left on the front view');
  const lead = now.items.filter((i) => i.k === 'path' && i.w === 0.18 && !i.dash && !i.closed && (i.pts.length === 2 || i.pts.length === 3) && i.pts[0][0] > right && i.pts[1][0] - i.pts[0][0] > 6 && Math.abs(i.pts[1][1] - i.pts[0][1]) > 0.3).map((i) => i.pts);
  const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])), cross = (a, b) => side(a[0], a[1], b[0]) * side(a[0], a[1], b[1]) < 0 && side(b[0], b[1], a[0]) * side(b[0], b[1], a[1]) < 0;
  ok(lead.length >= per && !lead.some((a, i) => lead.slice(i + 1).some((b) => cross(a, b))), 'and no two leaders cross', lead.length + ' ' + lead.flatMap((a, i) => lead.slice(i + 1).filter((b) => cross(a, b)).map((b) => JSON.stringify([a, b]).replace(/(\.\d)\d+/g, '$1'))).slice(0, 4).join(' '));
}
{
  const m = new Md.Model(Md.starterState('Below')); let beam;
  m.change('set', (tx) => { beam = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 4000], end: [6000, 0, 4000] }); for (const x of [1000, 1100]) tx.addHole(beam, { face: 'bottom', x, y: 45, d: 20.6 }); tx.addHole(beam, { face: 'top', x: 3000, y: -30, d: 17.5 }); });
  const b = build(m.state), k = markParts(b), sheet = (o) => Dw.drawingSet(m.state, b, k, { date: '2026-12-21', paper: 'A1', ...o }).sheets.find((s) => s.kind === 'assembly'), was = sheet({}), s = sheet({ below: true }), dims = s.dims.filter((d) => d.view === 'bottom').map((d) => Math.round(d.value));
  ok(texts(s).some((x) => /^Bottom view/.test(x)) && !texts(was).some((x) => /^Bottom view/.test(x)), 'the view from below, when asked for');
  const half = b.byId.get(beam).profile.width / 2;
  ok(dims.includes(Math.round(half - 45)) || dims.includes(Math.round(half + 45)), 'with the gauge of the holes in that flange', dims.join());
  const holes = (q) => q.items.filter((i) => i.k === 'circle').length;
  ok(holes(s) - holes(was) === 2, 'its two holes, not the one in the far flange', holes(s) + ' ' + holes(was));
  ok(!texts(sheet({ below: true, paper: 'A3' })).some((x) => /^Bottom view/.test(x)), 'left out where there is no room');
  ok(sheet({}).hash === was.hash, 'and it does not stay on for the next set');
}
ok(T.builtinTemplate('latam-steel-building').settings.sections === true && T.builtinTemplate('default').settings.sections === false, 'a template can ask for them');
console.log(`node sections: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
