#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, `lang/${l}.json`), 'utf8'));
const I = await load('i18n.js'); I.init({ strings: words('en') });
const { Model } = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { cleanRec, buildGen } = await load('gen-kinds.js'), { clashCheck } = await load('clash.js'), { getProfile } = await load('profiles.js'), { markParts } = await load('marks.js');
const T1 = { kind: 'tank', dia: 12000, courses: [8, 6, 6, 6].map((t) => ({ h: 1800, t, mat: 'A36' })), stock: { l: 6000, w: 1830, trimL: 10, trimW: 10 } };
const FEET = { foot: { in: 8, out: 8 } };
for (const [n, x] of Object.entries({
  lap: { bottom: { kind: 'lap', t: 6 }, ring: { t: 8, inside: 646, outside: 56 } }, strip: { bottom: { kind: 'strip', t: 6 }, ring: { t: 8, inside: 646, outside: 56 } }, stripAlone: { bottom: { kind: 'strip', t: 8, beyond: 40, groove: 'square' } }, butt: { bottom: { kind: 'butt', t: 8, beyond: 40, groove: 'x' } },
})) {
  const r = buildGen(cleanRec({ ...T1, ...FEET, ...x }), { profileOf: (q) => getProfile(q) }); console.log('==', n, r.problems.map((p) => (p.hard ? 'HARD ' : '') + I.t('gen.prob.' + p.code, p.fills)), r.stats.bottom, r.stats.strip);
  const m = new Model(); let o; const t0 = Date.now(); m.change('t', (tx) => { o = putGen(tx, { rec: { ...T1, ...FEET, ...x }, tr: I.t }); }); const b = build(m.state); console.log(o.notes, Date.now() - t0, 'ms', b.problems.map((p) => p.text).slice(0, 5), b.problems.length, clashCheck(m.state, b).clashes.slice(0,9).map((c) => JSON.stringify(c, (k, v) => (k === 'loops' ? 0 : v)).slice(0, 300) + [c.a, c.b].map((q) => m.state.members.find((z) => z.id === (q?.id || q))?.gen)), 'clashes', m.state.welds.length, 'welds', JSON.parse(m.toJSON()).version, new Set(markParts(b).partMark.values()).size, 'marks of', b.parts.length);
  fs.mkdirSync('/work/.cc-test/models', { recursive: true }); fs.writeFileSync(`/work/.cc-test/models/${n}.json`, m.toJSON());
}
