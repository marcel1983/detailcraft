/* SPDX-License-Identifier: Apache-2.0 */
/**
 * small-page.mjs — a stand-in page for the tests of a panel: elements with their attributes, children, events, focus and the few selectors the panels use. Importing it puts
 * document, window and Node in place.   import { Node, tick } from './small-page.mjs'
 */
// ---- a page small enough for the panel ----
const camel = (k) => k.slice(5).replace(/-(.)/g, (_, c) => c.toUpperCase()), kebab = (k) => 'data-' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
const known = new Map(), parsed = (s) => { if (!known.has(s)) known.set(s, s.split(',').map((q) => { const m = /^\s*([a-z0-9]*)((?:\[[^\]]+\]|\.[\w-]+)*)\s*$/i.exec(q); if (!m) throw new Error('selector ' + s); return [m[1].toUpperCase(), [...m[2].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]|\.([\w-]+)/g)].map((x) => x.slice(1))]; })); return known.get(s); };
export class Node {
  constructor(tag) { Object.assign(this, { tagName: String(tag).toUpperCase(), kids: [], attrs: {}, style: {}, on: {}, className: '', parentNode: null, value: '' }); this.dataset = new Proxy({}, { set: (_, k, v) => { this.attrs[kebab(k)] = String(v); return true; }, get: (_, k) => this.attrs[kebab(k)], ownKeys: () => Object.keys(this.attrs).filter((k) => k.startsWith('data-')).map(camel), getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }); this.classList = { add: (c) => { this.className += ' ' + c; }, remove() {}, toggle() {}, contains: (c) => this.className.split(' ').includes(c) }; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  removeEventListener() {}
  dispatchEvent(e) { if (!e.target) Object.defineProperty(e, 'target', { value: this }); for (let at = this; at; at = e.bubbles || at === this ? at.parentNode : null) for (const f of at.on[e.type] || []) f(e); return true; }
  click() { this.dispatchEvent({ type: 'click', target: this, currentTarget: this, preventDefault() {}, stopPropagation() {} }); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = this.defaultValue = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  hasAttribute(k) { return k in this.attrs; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...c) { for (const x of c.flat()) { this.kids.push(x); if (x instanceof Node) x.parentNode = this; } }
  replaceChildren(...c) { if (this.contains(document.activeElement)) document.activeElement = document.body; for (const k of this.children) k.parentNode = null; this.kids = []; this.append(...c); }
  get children() { return this.kids.filter((k) => k instanceof Node); }
  cloneNode() { const q = new Node(this.tagName); Object.assign(q, { className: this.className, value: this.value, attrs: { ...this.attrs } }); q.append(...this.kids.map((k) => (k instanceof Node ? k.cloneNode() : k))); return q; }
  get childNodes() { return this.children; }
  get textContent() { return this.kids.map((c) => (c instanceof Node ? c.textContent : String(c))).join(''); }
  set textContent(v) { this.kids = [String(v)]; }
  get isConnected() { let at = this; while (at.parentNode) at = at.parentNode; return at === document.body; }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
  matches(s) { return parsed(s).some(([tag, need]) => (!tag || tag === this.tagName) && need.every(([k, v, c]) => (c ? this.classList.contains(c) : k in this.attrs && (v === undefined || this.attrs[k] === v)))); }
  closest(s) { for (let at = this; at; at = at.parentNode) if (at.matches(s)) return at; return null; }
  contains(x) { for (let at = x; at; at = at.parentNode) if (at === this) return true; return false; }
  querySelectorAll(s) { return [...this.walk()].filter((q) => q.matches(s)); }
  querySelector(s) { for (const q of this.walk()) if (q.matches(s)) return q; return null; }
  focus() { document.activeElement = this; }
}
for (const k of ['open', 'checked', 'disabled']) Object.defineProperty(Node.prototype, k, { get() { return !!this['_' + k]; }, set(v) { this['_' + k] = !!v; } });
globalThis.document = { on: {}, createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t), addEventListener(k, f) { (this.on[k] ||= []).push(f); }, querySelector: () => null, querySelectorAll: () => [], body: new Node('body'), documentElement: new Node('html'), activeElement: null };
globalThis.Node = globalThis.HTMLElement = Node; globalThis.window = { addEventListener() {}, dispatchEvent() {}, confirm: () => true, localStorage: { getItem: () => null, setItem() {} } };
export const tick = () => new Promise((r) => { setTimeout(r, 0); });
