#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** test-detailcraft-issue-qty.mjs — a part drawing issued for six and now for three needs to be issued again: its quantity is in the title block, which its hash leaves out. DOM-free. */
import { six, full, issue, statusOf, shopOf, dwgOf, eq, ok, done, load, Md, Is } from '../tools/detailcraft-test/send-kit.mjs';

const b1 = (m) => statusOf(m, shopOf, 'shop:b1');
{ // six, then three
  const { m, ids } = six(), list = await issue(m, shopOf); eq(list.map((x) => [x.sheet, x.rev, x.qty]), [['shop:b1', 'A', { b1: 6 }], ['shop:b2', 'A', { b2: 1 }]], 'an issue says how many it asks for');
  eq([b1(m).changed, b1(m).qtyWas], [false, undefined], 'as issued: nothing to do'); m.change('del', (tx) => tx.removeMembers(ids.slice(3, 6))); const s = b1(m); eq([s.changed, s.onlyQty, s.qtyWas], [true, true, { b1: 6 }], 'three left: to be issued again, and why');
  const again = await issue(m, shopOf); eq(again.map((x) => [x.sheet, x.rev, x.qty]), [['shop:b1', 'B', { b1: 3 }]], 'only that one, as rev B'); eq(b1(m).changed, false, 'then it is right'); m.undo(); m.undo(); eq(b1(m).changed, false, 'undone: six again, as issued');
  const back = Md.readModel(m.toJSON()); eq(back.state.issues.map((x) => x.qty), m.state.issues.map((x) => x.qty), 'in the file'); eq(back.warnings, [], 'without a warning');
}
{ // an issue from before the quantity was kept: by the pieces of its kept mark; without one, nothing is known and nothing is said
  const { m, ids } = six(); await issue(m, shopOf); for (const x of m.state.issues) delete x.qty; eq(b1(m).changed, false, 'an older issue, the same pieces'); m.change('del', (tx) => tx.removeMembers(ids.slice(3, 6))); eq(b1(m).changed, true, 'an older issue, fewer pieces'); m.state = { ...m.state, keptMarks: undefined }; eq(b1(m).changed, false, 'with no mark kept nobody knows how many there were');
}
{ // the assembly drawing says it on the sheet itself
  const { m, ids } = six(); await issue(m, dwgOf, (s) => s.kind === 'assembly'); eq(statusOf(m, dwgOf, 'assembly:B1').changed, false, 'the assembly as issued'); m.change('del', (tx) => tx.removeMembers(ids.slice(3, 6))); eq(statusOf(m, dwgOf, 'assembly:B1').changed, true, 'the assembly asks for it as before');
}
{ // from a file or a colleague: only marks and whole numbers
  const { m } = six(); await issue(m, shopOf); const j = JSON.parse(m.toJSON()); j.issues[0].qty = { b1: 6, 'x y': 3, b3: -1, b4: 1.5, b5: '2', __proto__: 4 }; eq(Md.readModel(j).state.issues[0].qty, { b1: 6 }, 'the rest is left out'); j.issues[0].qty = [3]; ok(!('qty' in Md.readModel(j).state.issues[0]), 'a list is none');
  const L = await load('live.js'), a = new Md.Model(), b = new Md.Model(), text = m.toJSON(); a.load(text); b.load(text); ok(L.SCHEMA >= 24, 'a program that does not know it is not let in'); const la = L.createLive(() => a), lb = L.createLive(() => b), wire = []; la.bind({ c: 1, on() {}, localChange: (o) => wire.push(o) }); lb.bind({ c: 2, on() {}, localChange() {} });
  a.change('d', (tx) => tx.removeMembers([a.state.members[0].id])); for (const o of wire.splice(0)) lb.apply(o.ops, o); await issue(a, shopOf); for (const o of wire.splice(0)) lb.apply(o.ops, o); eq(b.state.issues.at(-1).qty, { b1: 5 }, 'a colleague has it too');
}
done('issue quantity');
