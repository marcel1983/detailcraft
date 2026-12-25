#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tank-10th.mjs — a tank calculated with the 10th edition of API 650 keeps its figures, its report and its steel, word for word and in three languages, whatever is added for later editions; so do
 * AWWA D100 and a tank without a standard. The marks in GOLD were taken from the program as it was before the 13th edition came (tests of the whole text, not of single figures). DOM-free.
 *   node bin/test-detailcraft-tank-10th.mjs                     TANK_APP=<folder of another build> TANK_DUMP=<folder>: writes the texts there, to be compared by hand
 *
 * Two things are left out of the texts, because they were changed on purpose: the note that says the edition is an old one, and the row of an allowance typed for the shell alone in a tank to Appendix J (its own test).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.TANK_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), DUMP = process.env.TANK_DUMP || '', load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { calcTank } = await load('tank/calc.js'), R = await load('tank/report.js'), W = await load('tank/words.js'), Z = await load('tank/sizes.js'), I = await load('i18n.js'), { cleanRec, buildGen } = await load('gen-kinds.js'), { getProfile } = await load('profiles.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const LANGS = ['en', 'es-MX', 'es-ES'], words = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, `lang/${l}.json`), 'utf8'))])), use = (l) => I.init({ locale: l, strings: words[l] });
const T = (dia, hs, mat, o = {}, ts = []) => ({ code: 'api650-10', dia, liquid: { G: 1, ca: 0 }, courses: hs.map((h, i) => ({ h, mat: Array.isArray(mat) ? mat[i] ?? mat.at(-1) : mat, ...(ts[i] ? { t: ts[i] } : {}) })), ...o }), n = (k, h) => Array(k).fill(h), own = (name, fy, fu) => ({ steels: [{ name, fy, fu }] }), G = (g, ca, more = {}) => ({ liquid: { G: g, ca, ...more } });
const full = (r, ts, D = 12000) => ({ bottom: { t: ts, kind: 'lap', out: D / 2 - 4 - r }, ring: { t: 8, in: D / 2 - 4 - r - 40, out: D / 2 + 64 }, foot: { in: 8, out: 8 } });

/** The tanks: metric and US plates, 3 to 60 m, the three methods, every steel, short and over, with and without a bottom, annular plates and a top. */
const TANKS = {
  a1: T(12000, n(4, 1800), 'A36'), a2: T(12000, n(4, 1800), 'A36', {}, [4, 4.7625, 5, 6]), a3: T(12000, n(4, 1800), 'A36', { units: 'us' }, [4.7625, 6, 6.35, 5]), a4: T(12000, n(4, 1800), 'A36', { ...G(1, 1.5), ...full(606, 6) }, [8, 6, 6, 6]), a5: T(12000, n(4, 1800), 'A36', { ...G(0.85, 1.5), units: 'us', ...full(620, 6.35) }, [7.9375, 6.35, 6.35, 6.35]),
  a6: T(12000, n(4, 1800), 'A36', { method: 'appA', E: 0.85 }), a7: T(12000, n(4, 1800), 'A36', { method: 'appA', E: 0.7, ...G(0.8, 1), bottom: { t: 16, kind: 'butt', out: 6040 }, foot: { in: 6, out: 6 } }, [14, 12.7, 8, 6]), a8: T(12000, n(4, 1800), 'A36', { top: { a: 64, b: 64, t: 6.4, at: 'edge' }, roof: { kind: 'supported' } }),
  b1: T(20000, n(5, 2400), 'A36', G(0.9, 2)), b2: T(20000, n(5, 2400), 'E 355 C'), b3: T(20000, n(5, 2400), 'E 355 C', { units: 'us' }, n(5, 6.35)), b4: T(20000, n(5, 2400), 'E 275 C', { bottom: { kind: 'lap', t: 6 } }), b5: T(20000, n(5, 2400), 'A573-70', { bottom: { kind: 'butt', t: 8, out: 10070 }, foot: { in: 6, out: 6 } }, n(5, 6.6858)), b6: T(20000, n(5, 2400), 'S275JR', own('S275JR', 275, 430)), b7: T(20000, n(5, 2400), ['A516-70', 'A516-70', 'A36']),
  b8: T(20000, n(5, 2400), 'A36', {}, [6.35, 8, 10, 6, 5]), b9: T(20000, n(5, 2400), 'A36', { roof: { kind: 'open' }, top: { a: 65, b: 65, t: 6 }, water: 'drinking' }),
  c1: T(3000, n(3, 2000), 'A36'), c2: T(3000, n(3, 2000), 'A36', { method: 'shop', E: 0.7, ...G(1, 0), bottom: { kind: 'disc', t: 6, out: 1540 }, foot: { in: 5, out: 5 } }), c3: T(5000, n(3, 2000), 'A283 C', { method: 'shop', E: 0.85, units: 'us', roof: { kind: 'self' } }), c4: T(5000, n(3, 2000), 'A36', { method: 'shop', E: 0.85, bottom: { kind: 'lap', t: 6 }, roof: { kind: 'supported' } }), c5: T(9000, n(5, 2400), 'A36', { roof: { kind: 'supported' }, top: { a: 50, b: 50, t: 5 } }), c6: T(9000, n(5, 2400), 'A36', { units: 'us', diaAt: 'out' }), c7: T(9000, n(5, 2400), 'A36', { diaAt: 'in', roof: { kind: 'open' } }),
  d1: T(40000, n(6, 2400), 'A573-70', { ring: { t: 6 } }, n(6, 13.8)), d2: T(60000, n(6, 2400), 'A573-70', { ring: { t: 6 } }, n(6, 20)), d3: T(30000, n(5, 2400), 'A573-70'), d4: T(50000, n(9, 2400), 'E 355 C', { ring: { t: 8, in: 24000, out: 25100 }, bottom: { kind: 'lap', t: 7, out: 24100 }, foot: { in: 12, out: 14 } }, n(9, 30)), d5: T(36000, n(6, 2000), 'A516-65', G(1.2, 1)), d6: T(16000, n(5, 1500), 'A36', G(1, 1, { level: 6500, from: 'overflow' })), d7: T(16000, n(5, 1500), 'A36', G(1, 1, { level: 6500 })),
  e1: T(25000, n(5, 2400), 'Grade 235', {}, n(5, 10)), e2: T(25000, n(5, 2400), 'Grade 250'), e3: T(25000, n(5, 2400), 'Grade 275', { units: 'us' }), e4: T(25000, n(5, 2400), 'S235JR'), e5: T(25000, n(5, 2400), 'A36', own('A36', 200, 320)), e6: T(25000, n(5, 2400), 'X1', { given: { Sd: 120, St: 130, by: 'E', doc: 'D-1' } }), e7: T(25000, n(5, 2400), 'A36', { given: { Sd: 200, St: 150, s: 100 }, E: 0.85 }), e8: T(20000, n(5, 2400), ['A516-60', 'A516-55', 'A285 C', 'A573-58', 'A573-65'], G(1, 3)),
  f1: { liquid: { G: 1, ca: 0 }, code: 'api650-10', ...Z.startFrom('5000'), courses: Z.startFrom('5000').courses.map((c) => ({ ...c, mat: 'A36' })) }, f2: { liquid: { G: 1, ca: 0 }, code: 'api650-10', units: 'us', ...Z.startFrom('10000'), courses: Z.startFrom('10000').courses.map((c) => ({ ...c, mat: 'A36', t: null })) }, f3: T(70000, [2400], 'A36'), f4: T(6500, [2400], 'A36', { method: 'shop', E: 0.85 }), f5: T(9000, [2400], 'A36', { method: 'appA' }), f6: T(12000, [2400, 2400], 'Z', { method: 'appA', E: 0.85, ...own('Z', 120, 300) }),
  w1: T(12000, n(4, 1800), 'A36', { code: 'awwa-d100-21' }), w2: T(20000, n(5, 2400), 'A573-70', { code: 'awwa-d100-21', ...G(0.9, 2), ...full(606, 8, 20000) }), w3: T(12000, n(4, 1800), 'A36', { code: 'awwa-d100-21', units: 'us', E: 0.85, water: 'drinking', roof: { kind: 'open' } }),
};
/** The forms: what is made of a tank, and what is said of it. */
const S = (o) => ({ kind: 'tank', code: 'api650-10', liquid: { G: 1, ca: 0 }, dia: 12000, courses: n(4, 1800).map((h) => ({ h, t: null, mat: 'A36' })), stock: { l: 6000, w: 1830, trimL: 10, trimW: 10 }, ...o }), at = (k, h, mat, t = null) => n(k, h).map((q) => ({ h: q, t, mat }));
const FORMS = {
  g1: S({}), g2: S({ bottom: { kind: 'lap' }, ring: {} }), g3: S({ bottom: { kind: 'strip', groove: 'square' }, ring: { mat: 'A573-70' }, cover: 'supported', top: {} }), g4: S({ bottom: { kind: 'butt' }, cover: 'open', rings: { at: [3000, 6500] } }), g5: S({ dia: 20000, bottom: { kind: 'lap' }, ring: { back: 'none' }, courses: at(5, 1800, 'E 355 C') }), g6: S({ dia: 9000, units: 'us', bottom: { kind: 'lap', over: 20, lap: 20 }, ring: { inside: 400, outside: 30 } }),
  g7: S({ dia: 3000, method: 'shop', E: 0.85, bottom: { kind: 'butt', ca: 0 }, liquid: { G: 1, ca: 1 } }), g8: S({ dia: 3000, method: 'shop', E: 0.85, bottom: { kind: 'lap' }, ring: {} }), g9: S({ dia: 1700, bottom: { kind: 'disc' } }), g10: S({ bottom: { kind: 'lap' } }), g11: S({ courses: [3, 8, 6, 5].map((t) => ({ h: 1500, t, mat: 'A36' })), bottom: { kind: 'butt', t: 5, beyond: 20 }, foot: { in: 3, out: 4 } }), g12: S({ code: 'awwa-d100-21', bottom: { kind: 'lap' }, ring: {} }), g13: S({ dia: 20000, courses: at(5, 1800, 'A36', 14), bottom: { kind: 'butt', t: 14 }, ring: { t: 16 } }),
};
const same = (rows) => rows.filter((r) => !r.some((c) => c === '@@old')), hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10), out = {}, put = (k, l, text) => { (out[k] ||= {})[l] = hash(text); if (DUMP) { fs.mkdirSync(DUMP, { recursive: true }); fs.writeFileSync(path.join(DUMP, `${k}.${l}.txt`), text); } };
for (const l of LANGS) {
  use(l); const old = W.noteText({ code: 'old', vars: {} }, I.t, 'si');
  for (const [k, raw] of Object.entries(TANKS)) { const r = calcTank(raw); put(k, l, r.ok ? JSON.stringify(R.tankTables(r, { t: I.t, date: '2026-01-01' }).map((q) => ({ ...q, rows: same(q.rows.map((x) => x.map((c) => (c === old ? '@@old' : c)))) })), null, 1) : r.problems.map((p) => W.problemText(p, I.t, raw.units)).join('\n')); }
  for (const [k, raw] of Object.entries(FORMS)) { const c = cleanRec(raw); if (!c) { ok(false, k + ': not read'); continue; } const r = buildGen(c, { profileOf: (q) => getProfile(q) }); put(k, l, JSON.stringify({ say: r.problems.map((p) => [I.t('gen.prob.' + p.code, p.fills), !!p.hard]), ...(l === 'en' ? { members: r.members, welds: r.welds, made: { ...r.stats, calc: undefined } } : {}) }, null, 1)); }
}
const GOLD = /*gold*/{
  a1: ['3df7945650', '67fb710e7f', '715f9cf8c6'],
  a2: ['b44b86f8e5', 'd495450cef', 'bf8c4609da'],
  a3: ['de83173944', '8fbbeadfcd', '85f9cac67d'],
  a4: ['1d3660ddca', '4d45f0ae45', 'b99aeddeab'],
  a5: ['b413191a0e', '543c5ffb04', '34c8df255f'],
  a6: ['a1e1b8b44d', '64c2ac3836', 'b2b5d39ad4'],
  a7: ['0797d4e1eb', 'b74ed73b02', 'a0b579fe78'],
  a8: ['78c610019f', '70d640ab24', '2285da2508'],
  b1: ['15f744bbf9', '5cec517eb2', '951b83b5bb'],
  b2: ['1246ad7ab7', 'be7d8f90e5', 'c2b6cadc69'],
  b3: ['378eb74770', '3f4cae6c7b', '6bc1e0b8fc'],
  b4: ['0474837200', '8a6449079f', '8142aa5030'],
  b5: ['71d0efe70d', '7ad6b313e9', 'daa6dd9e5c'],
  b6: ['f273174dc2', 'b3188cc7e4', '9afaa8bd0e'],
  b7: ['b8e47276b5', '48aca25faa', '32e70107c2'],
  b8: ['55292afda7', '8bec81fb54', '11c638f733'],
  b9: ['6b1aba9139', 'fc2bc184b2', '41f26d84a9'],
  c1: ['68490624c4', '6e1da214c9', 'a5c14eb463'],
  c2: ['3b87d22055', '90442c8082', 'f284892238'],
  c3: ['01dcdf54ec', '0096bd06c0', 'ccd3aca693'],
  c4: ['a176114c88', '9a67e80702', '477e929dd8'],
  c5: ['3a2da282cc', '80ae2f042d', '622c5b14b7'],
  c6: ['bf6dbcbc8f', '15b2c0e5ba', '4dc2b193df'],
  c7: ['51bf664ed0', '0ec57cfe60', '5e1adfa5aa'],
  d1: ['ede95dfe1c', '4bb379855b', 'd4752d4857'],
  d2: ['d08d3e12da', '7a08fbee33', 'b6b60e5678'],
  d3: ['aa70256d20', '7a5095b94e', '61c6b88ac8'],
  d4: ['06c8b489a3', '8ac3f8f3b3', '4deff37f01'],
  d5: ['d288b94722', '4e523695e3', '8e51a8fcd0'],
  d6: ['2d746cdca2', 'd5cc5b9c0f', 'c992ed308a'],
  d7: ['22bcf45674', '8feb350f7e', '9a11a9ca84'],
  e1: ['8c2c5e31b4', '3bc5251200', 'f776d0f229'],
  e2: ['030ed32b82', 'e9821238a1', '1876448d32'],
  e3: ['e4b2c9c6c0', 'ec67483129', 'f9d544ba25'],
  e4: ['c29ec0c9b5', '544f710480', 'ff5f723a5b'],
  e5: ['83fc316908', '52c719b02c', 'bc2ed838b9'],
  e6: ['d5973369c1', '168faf265c', 'cd46f87a9d'],
  e7: ['16b432fda8', '78f6e25506', '32a3800657'],
  e8: ['c8b2a12a47', '545e05f5b0', 'b78054b286'],
  f1: ['bab3335d2e', 'ee4b94857c', '7bf622d562'],
  f2: ['f09679ceb2', 'bc75945de7', '43b7bdd00f'],
  f3: ['c9b8871911', 'b4457a5f17', 'b4457a5f17'],
  f4: ['a5d828a475', '65aa72aa4b', '65aa72aa4b'],
  f5: ['14e5e8f71a', '41a13649a6', 'c7822c3b5e'],
  f6: ['467ca907d5', '4b80ef3464', '326156e22c'],
  w1: ['95f46fa7b2', '6268b17452', '6cff772bb3'],
  w2: ['dc01bf2290', 'b7eb18ffbc', '07b2bef54e'],
  w3: ['e0bb3cb3bc', '6496d733e5', 'cb1febecfe'],
  g1: ['4596470e5a', '7698cd4dd3', '7698cd4dd3'],
  g2: ['9b6a8c8a2f', '2fe59284a9', '2fe59284a9'],
  g3: ['1659757cc7', 'e003100aef', 'e003100aef'],
  g4: ['25a9516982', '6d6b453dd4', '6d6b453dd4'],
  g5: ['5b7522d80c', '7f74937b30', '7f74937b30'],
  g6: ['f62de896ee', '5d5d3c78d4', '5d5d3c78d4'],
  g7: ['0b38400e4e', '6d4b0e5e04', '6d4b0e5e04'],
  g8: ['ffb33bc08f', 'f9ca1be0e1', 'f9ca1be0e1'],
  g9: ['9f70d371c2', 'afd3a8d297', 'afd3a8d297'],
  g10: ['b47244f01e', '9f6aba8230', '9f6aba8230'],
  g11: ['aee9bb117f', 'a35dd4e58b', '6d2ff19779'],
  g12: ['d469ae7339', '1dcc875902', '1dcc875902'],
  g13: ['7154c3c918', 'f855228005', 'f855228005'],
}/*gold*/;
if (process.env.TANK_GOLD) { const f = fileURLToPath(import.meta.url); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\/\*gold\*\/.*?\/\*gold\*\//s, () => '/*gold*/{\n' + Object.entries(out).map(([k, v]) => `  ${k}: ['${LANGS.map((l) => v[l]).join("', '")}'],`).join('\n') + '\n}/*gold*/')); console.log('marks written'); process.exit(0); }
for (const [k, v] of Object.entries(out)) LANGS.forEach((l, i) => ok(v[l] === GOLD[k]?.[i], `${k}, ${l}: its text is not the one it had (TANK_DUMP writes it)`));
ok(Object.keys(GOLD).length === Object.keys(out).length, 'every tank has its mark');
console.log(`${fail ? 'FAIL' : 'ok'} tank, 10th edition: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
