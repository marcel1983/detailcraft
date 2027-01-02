/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view3d.js — the DetailCraft model in three.js: true profile extrusions (copes cut, holes shown as dark
 * cylinders), bolts and anchor rods, footings (see-through) with their bars, grids with labels, levels,
 * and the grid-intersection nodes members are placed on. Z up, scene in meters (the model is mm).
 * Renders on demand.
 *
 *   const v = new View3D(canvas, { onPick(ref|null), onNode(node), onHoverNode(node|null) });
 *   v.setModel(state, built, marks);  v.setSelection(refs);  v.setMode('3d' | 'plan' | 'elevation', { level, grid });
 *   v.placing = true; v.rubberFrom = [x,y,z] | null;  v.fit();
 *   v.ghost = [[a, b], …] | null  — lines relative to the hovered node, drawn there while placing (paste follows the pointer)
 *   v.showBolts = false hides bolts and anchor rods (and they are not picked) — Settings › DetailCraft
 *   v.onRender = () => {} runs after each frame (the view cube follows the camera)
 *   v.focusPoint([x, y, z], span) brings a point to the middle of the view, about `span` mm across (D15)
 *   v.hiddenPhases = Set of phase numbers not drawn (and not picked): parts, their bolts, footings (0.4 D13)
 *   v.boxSelect = true (the Select tool): a drag draws a selection window — in Plan and Elevation a plain left drag,
 *     in 3D Shift+drag (a plain drag turns the model). To the right = window (wholly inside, solid), to the left =
 *     crossing (touching, dashed). On release onWindow({ path, mode, add }) gets the four screen corners; the caller
 *     picks with winsel.js through v.project(p) and v.cutPlanes(). Plan / elevation panning moves to the right or
 *     middle button while boxSelect is on.
 *   v.lasso = true (W2.4, Settings › Dragging to select: lasso): the same drag draws a freehand lasso through lasso-core.js —
 *     its mode follows the first sideways move (right = window, left = crossing); Space while dragging cycles window →
 *     crossing → fence. On release onWindow({ path (the thinned screen path), mode, add, lasso: true }).
 *   v.dragParts = { can(ref), start(ref) → { points, ghost } | null, move(offset, node), end(offset), cancel() } (D2): with the
 *     Select tool, pressing on a part that is already selected and dragging moves the selection — across the level in
 *     3D and Plan (Ctrl/Cmd held in 3D: up and down), within the elevation's plane in Elevation. The held part's points
 *     snap onto grid intersections (transform.js snapOffset), else the offset goes in 10 mm steps; a dashed ghost
 *     follows. Esc (v.cancelDrag()) drops it. A press on an unselected part still turns or pans the view.
 *   v.endGrips = { list() → [{ key, p }], start(g) → { points, ghost, move(offset, node), end(offset), cancel() } | null }: a grip
 *     on each end of the one selected member; pressing on one and dragging moves only that end (stretching the member), with
 *     the same planes and snapping as dragParts; the ghost's second points follow the pointer, its first stay put.
 *   Touch (0.4 S.8): a tap selects or places (a finger may wander 12 px; grid intersections snap from 34 px away), a long
 *     press (0.55 s) calls onLongPress(ref) — the app adds the part to the selection or takes it out, as Shift+click
 *     does — and one finger on a selected part drags it as the mouse does. Two fingers pinch and pan (OrbitControls).
 *   Reference pictures (0.8 D8.15, picture.js): state.pictures drawn as see-through textured planes lying on their level, under
 *     the steel (2 mm below the level, no depth writes, drawn first), at the picture's opacity; picked last (anything else
 *     in front wins); selected = a blue outline. v.pictureSrc = (hash) → PNG data URL (the Model keeps the PNGs, not the
 *     state); textures are kept by hash between rebuilds and let go when no picture uses them.
 *   An elevation of a numbered line, of a line of a further grid or of a named plane comes as modeOpts.plane (work-plane.js) in place of modeOpts.grid.
 *   v.workPlane = { …PLANE, name } | null is drawn, and a drag in 3D stays in it; v.snapper(x, y, touch) → { p, kind } | null says what the pointer
 *     catches while a point is asked for (snap-ui.js); without it, a grid crossing. v.dragSpots() → [point]: the ends a drag within a plane catches too.
 * ref = { kind: 'member'|'conn'|'footing'|'stair'|'picture'|'gwall'|'masonry'|'cover', id }. v.genericOn = false: the generic walls (gwall.js) are not drawn.
 */
import { pieceKey, boltOff } from './view-hidden.js';
import { applyLook } from './view-look.js';
import { copeDepthAt, copeSloped } from './cope.js';
import { slotsOf, shellOf, sideTriangles } from './part-cuts.js';   // slots in tubes
import { tessellate as tessellateOutline, arcStep } from './plate.js';
import { bendPoint, turnAt, stations, onCut, axesAt } from './curve.js';   // a member rolled to an arc
import { formed as formedAt, turnAt as foldAt, breaks as foldBreaks } from './bend.js';   // a plate bent on a press brake
import { CoverLayer } from './cover/cover-view.js';
import * as THREE from 'three';
import { sameWay } from './curve-line.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clipLoopV, endX } from './geom.js';
import { nodes as gridNodes } from './model.js';
import { barPolyline, BARS } from './rebar.js';
import { barOf as rcBarOf } from './rc-detail.js';   // 0.9 RC.1
import { tessellate } from './rc/bars.js';
import { isArc } from './rc/wall-arc.js';   // a concrete wall on an arc
import { meshWires, MESH_OUTLINE_ABOVE } from './rc/mesh.js';   // MW.407
import { lassoMode, nextMode, thin } from './lasso-core.js';
import { TYPES as GWALL_TYPES, meshOf as gwallMesh } from './gwall.js';   // generic walls
import { piecesOf as masonryPieces } from './mas/mas-body.js';   // walls of block and brick
import { confinedPieces } from './mas/confined-body.js';   // with castillos and dalas
import { snapOffset } from './transform.js';
import { PieceBatch, sightOf } from './view-batch.js';   // the parts of one color, only those in sight
import { BoltZones, PlugZones, cellSize, plainBar } from './view-zones.js';   // bolts and hole plugs by cells
import { TrueView } from './true-view.js';   // holes as real cuts, for the parts that are near
import { drawMoreGrids, drawWorkPlane, drawElevationMarks, planeCuts, shownSpan } from './view3d-planes.js';   // the further grids, the work plane, elevations of any plane
import { snapIn, fromPlane, toPlane } from './work-plane.js';
import { onMouse, panButton } from './input-mouse.js';   // 0.5 IP.3: the menu style's wheel and buttons (input-detailcraft.js)
import { slotDir } from './slot.js';
import { holeSpot } from './profiles.js';
import { hardware } from './bolt-size.js';   // the true sizes of a bolt made by the rule
import { studPoint, STUD_HEADS } from './studs.js';
import { shellShaded } from './shell-solid.js';   // a plate rolled, conical or twisted
import { ConnBoxes } from './conn-boxes.js';   // a box around each connection
import { NodeMarks } from './view3d-nodes.js';   // a mark at each place for a connection
import { pedSeat } from './foot-rec.js';   // the pedestals of a footing

/** Where a hole's dark plugs go along it: one for a round hole, a row of them for a slot. */
function slotPlugs(h) {
  if (!h.slot) return [new THREE.Matrix4()];
  const [c, s] = slotDir(h), n = Math.max(1, Math.ceil(h.slot.run / (h.d / 3)));
  return Array.from({ length: n + 1 }, (_, i) => { const k = (i / n - 0.5) * h.slot.run; return h.face === 'web' ? new THREE.Matrix4().makeTranslation(0, s * k, c * k) : new THREE.Matrix4().makeTranslation(s * k, 0, c * k); });
}

/** The dark plugs of a hole in its part's (u, v, x) axes: through the face, a little proud of both sides. A slot's row turns with the curve or the fold. */
export function holePlugs(p, h) {
  const spot = holeSpot(p.profile, h), c = [spot.u, spot.v, h.x], axis = spot.axis === 'u' ? [1, 0, 0] : [0, 1, 0], len = spot.t + 2;
  const plug = new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...axis)), new THREE.Vector3(h.d, h.d, len));
  return slotPlugs(h).map((off) => {
    let local = off.multiply(plug);
    if (p.curve) local = bentLocal(p.curve, c, local);
    if (p.bends) local = foldedLocal(p.bends, c, local);
    return local;
  });
}

const MM = 0.001;
const SNAP_PX = 18, SNAP_TOUCH = 34, TAP_PX = 5, TAP_TOUCH = 12, LONG_MS = 550;

const GWALL_COLORS = { existing: ['#8b7355', '#c3a983'], drywall: ['#7f9a4a', '#b9cf86'], masonry: ['#b0532f', '#e08a63'], facade: ['#2f8fa3', '#74c6d6'], other: ['#8a6aa8', '#bfa3d8'] };   // of a generic wall by its type, on light and on dark

export class View3D {
  constructor(canvas, { onPick = () => {}, onNode = () => {}, onHoverNode = () => {}, onWindow = () => {}, onOpenConn = () => {} } = {}) {
    this.canvas = canvas;
    this.onPick = onPick; this.onNode = onNode; this.onHoverNode = onHoverNode; this.onWindow = onWindow; this.onOpenConn = onOpenConn;
    this._boxSelect = false;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.localClippingEnabled = true;     // plan/elevation cut the model, never the labels
    this.clipPlanes = [];
    this.scene = new THREE.Scene();
    this.persp = new THREE.PerspectiveCamera(45, 1, 0.05, 2000);
    this.persp.up.set(0, 0, 1);
    this.ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, -1000, 1000);
    this.camera = this.persp;
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f96, 2.0));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(0.5, -0.8, 1);
    this.scene.add(sun);
    this.root = new THREE.Group();
    this.root.scale.setScalar(MM);
    this.root.updateMatrixWorld();   // a model opened before the first frame is drawn is measured with it
    this.scene.add(this.root);
    this.elevMarks = new THREE.Group(); this.elevMarks.scale.setScalar(MM); this.scene.add(this.elevMarks);   // view3d-planes.js
    this.overlay = new THREE.Group();
    this.overlay.scale.setScalar(MM);
    this.scene.add(this.overlay);
    this.connBoxes = new ConnBoxes(this, MM);
    this.nodeMarks = new NodeMarks(this, MM);
    this.mode = '3d';
    this.modeOpts = {};
    this.selection = [];
    this.placing = false;
    this.rubberFrom = null;
    this.cranes = [];     // FX.1098: the Erection tab's cranes [{ name, at: [x, y], hookHeight (mm, 0 = none), reach (mm, the chart's last radius) }], drawn in the overlay
    this.handWelds = null;   // hand-weld-ui.js marks()
    this.partPick = null;    // { click({ ref, point }, { x, y }), move({ x, y } | null) } while a tool picks parts instead of grid nodes
    this.cloudLayer = null;  // pc-view.js: laser scans, the same way
    this.modelLayer = null;  // rmod-view.js: other trades' 3D models, the same way
    this.cmpLayer = null;    // cmp-view.js: a version of the model from before, against this one
    this.coverLayer = new CoverLayer(this, MM);   // the sheets of roofs and walls (cover/cover-view.js)
    this.reserveLayer = null;   // reserve-view.js: pieces somebody has reserved on the shop's server
    this.refLayer = null;    // ref-view.js: the drawings laid under the model, a group of their own beside the scene
    this.weldAt = null;      // (point of the view, what is under it) → the ref of a weld put in by hand there, or null
    this.spotWelds = [];  // MW.659: [{ p, label }] spot welds read from a CSV file, drawn in the overlay
    this.movie = null;    // FX.1098: the erection movie's frame: { segs: [[[x,y,z],[x,y,z]], ...] } (boom, hook line, the load's boxes), in mm
    this.ghost = null;
    this.preview = null;   // [[a, b]] dashed lines: where steel would go (follow-lines-ui.js)
    this.previewFill = null;   // { quads: [[p, q, r, s]], mark, path }: faces drawn with them, see-through; path: a line with its corners, whole and not dashed; mark: in the colour of the grips, for what goes on concrete, where lines alone are lost among its bars (rc-place-ui.js)
    this.showBolts = true;
    this.barsMode = 'show';   // FX.1116: 'show' (the layer color), 'soft' (quiet gray, see-through) or 'hide' reinforcement bars and mesh in 3D
    this.hiddenPhases = new Set();
    this.off = null;   // view-hidden.js: (key) → a piece hidden by itself, or null while none is
    this.look = { steel: 'fill', concrete: 'fill' };   // view-look.js
    try { if (localStorage.getItem('detailcraft.nobatch') === '1') this.batchParts = false; } catch (e) { /* no storage: batched */ }   // a switch for telling a drawing problem from a batching one (0.10 PERF.36)
    this.trueCuts = new TrueView(this);
    this.hoverNode = null;
    this.pickables = [];
    this.pictureSrc = null;
    this.picTex = new Map();   // hash → THREE.Texture, kept between rebuilds
    this.picMats = [];
    this.box = new THREE.Box3();
    this._mouse = null;
    this.makeControls();
    // the menu style's mouse (Settings › DetailCraft › Menus, keys and mouse): which buttons pan the plan and elevations,
    // what each button does in 3D, the wheel's direction and speed (0.5 IP.3)
    onMouse((m) => { this._mouse = m; this.applyMouse(); });
    // the wheel turned round: a copy of the event with the other sign (a pinch, ctrl+wheel, is never turned round)
    canvas.addEventListener('dblclick', (e) => { if (e.button === 0) this.openConnAt(e); });
    canvas.addEventListener('wheel', (e) => {
      if (!this._mouse || this._mouse.wheel !== -1 || e.ctrlKey || e.ccFlipped) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      const f = new WheelEvent('wheel', { deltaX: e.deltaX, deltaY: -e.deltaY, deltaZ: e.deltaZ, deltaMode: e.deltaMode, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey, bubbles: true, cancelable: true });
      f.ccFlipped = true;
      canvas.dispatchEvent(f);
    }, { capture: true, passive: false });
    this.applyTheme();
    new MutationObserver(() => { this.applyTheme(); if (this.state) this.setModel(this.state, this.built, this.marks); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-space'] });
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement);
    this.resizeObserver.observe(canvas);   // a workspace layout (0.7 WS.13) insets the canvas inside its stage
    this.resize();
    this.bindPointer();
  }

  get boxSelect() { return this._boxSelect; }
  set boxSelect(on) {
    on = !!on;
    if (on === this._boxSelect) return;
    this._boxSelect = on;
    if (this.camera.isOrthographicCamera) this.makeControls();
  }

  /** Screen point (CSS px in the canvas) of a model point in mm — for winsel.js. */
  project(p) { return this.toScreen(p); }
  /** DC.132: how far each side of the grid line the elevation view keeps (mm): the app passes the elevation's depth in the mode's options (elevdepth.js); 1000 when it does not. */
  elevDepth() { return Number.isFinite(this.modeOpts.depth) && this.modeOpts.depth > 0 ? this.modeOpts.depth : 1000; }
  /** DC.132: the depth changed while the elevation is shown: cut again, no refit. */
  setDepth(d) { if (this.mode !== 'elevation') return; this.modeOpts = { ...this.modeOpts, depth: d }; this.applyClipping(); }
  /** The view's cut as winsel.js planes (mm): kept where n·p + d ≥ 0. */
  cutPlanes() {
    if (this.mode === 'plan' && this.modeOpts.level) return [{ n: [0, 0, -1], d: this.modeOpts.level.z + 1500 }];
    if (this.mode === 'elevation' && this.modeOpts.grid) { const y = this.modeOpts.grid.at, dp = this.elevDepth(); return [{ n: [0, -1, 0], d: y + dp }, { n: [0, 1, 0], d: -(y - dp) }]; }   // DC.132: the elevation's depth
    if (this.mode === 'elevation' && this.modeOpts.plane) return planeCuts(this.modeOpts.plane, this.elevDepth());
    return [];
  }

  makeControls() {
    const at = this.controls?.target.clone(), cam = this.camera, pos = cam.position.clone(), turn = cam.quaternion.clone();
    this.controls?.dispose();
    this.controls = new OrbitControls(cam, this.canvas);   // it turns the camera to 0,0,0 at once: put back what was looked at
    if (at) { this.controls.target.copy(at); cam.position.copy(pos); cam.quaternion.copy(turn); this.controls.update(); }
    this.controls.enableDamping = false;
    this.controls.screenSpacePanning = true;
    if (this.camera.isOrthographicCamera) {
      this.controls.enableRotate = false;
      // with the Select tool a left drag draws a selection window: pan with the right or middle button
      this.controls.mouseButtons = { LEFT: this._boxSelect ? null : THREE.MOUSE.PAN, MIDDLE: this._boxSelect ? THREE.MOUSE.PAN : THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
      this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    }
    this.applyMouse();
    this.controls.addEventListener('change', () => { this.render(); this.updateHover(); });
  }
  /** The menu style's mouse on the controls (0.5 IP.3). Without a style (or with DetailCraft's own) nothing changes. */
  applyMouse() {
    const m = this._mouse, c = this.controls;
    if (!m || !c) return;
    c.zoomSpeed = m.zoomSpeed;
    if (this.camera.isOrthographicCamera) {
      // plan and elevations: the middle and right buttons pan only where the style says so (the left keeps the selection window)
      const b = c.mouseButtons;
      c.mouseButtons = { LEFT: b.LEFT, MIDDLE: this._boxSelect ? (panButton(1) ? THREE.MOUSE.PAN : null) : b.MIDDLE, RIGHT: panButton(2) ? THREE.MOUSE.PAN : null };
    } else {
      const ACT = { orbit: THREE.MOUSE.ROTATE, pan: THREE.MOUSE.PAN, zoom: THREE.MOUSE.DOLLY, none: null };
      const o = m.orbit3d;
      c.mouseButtons = o ? { LEFT: ACT[o.left], MIDDLE: ACT[o.middle], RIGHT: ACT[o.right] } : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    }
  }

  applyTheme() {
    const cs = getComputedStyle(document.documentElement);
    const t = (n, d) => (cs.getPropertyValue(n).trim() || d);
    this.colors = {
      bg: t('--sheet', '#f3f6f8'), ink: t('--ink', '#17202b'), ink2: t('--ink-2', '#34404e'), grid: t('--line', '#7a8796'),
      column: t('--layer-violet', '#5b3cc4'), beam: t('--layer-cyan', '#00707e'), brace: t('--layer-green', '#17703a'),
      plate: t('--layer-orange', '#a84a00'), bolt: t('--layer-ochre', '#8a6200'), bar: t('--layer-red', '#b3122e'),
      concrete: t('--line', '#7a8796'), pick: t('--layer-blue', '#1e48c8'), sheet2: t('--sheet-2', '#ffffff'),
    };
    this.scene.background = new THREE.Color(this.colors.bg);
    this.mats = {};
    const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(c), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...o });
    for (const k of ['column', 'beam', 'brace', 'plate', 'bolt', 'bar']) this.mats[k] = lam(this.colors[k]);
    this.mats.concrete = lam(this.colors.concrete, { transparent: true, opacity: 0.22, depthWrite: false });
    { const dark = new THREE.Color(this.colors.bg).getHSL({}).l < 0.5 ? 1 : 0; for (const k of GWALL_TYPES) this.mats['gwall-' + k] = lam(GWALL_COLORS[k][dark], { transparent: true, opacity: 0.35, depthWrite: false }); this.mats.gwallEdge = new THREE.LineBasicMaterial({ color: new THREE.Color(this.colors.ink2), transparent: true, opacity: 0.55 });
      this.mats.masonry = lam(dark ? '#c9beb0' : '#a89c8d', { transparent: true, opacity: 0.45, depthWrite: false }); this.mats.masonryEdge = new THREE.LineBasicMaterial({ color: new THREE.Color(this.colors.ink2), transparent: true, opacity: 0.8 }); this.mats.masonryLine = new THREE.LineBasicMaterial({ color: new THREE.Color(this.colors.ink2), transparent: true, opacity: 0.3 }); }
    this.mats.cover = lam(new THREE.Color(this.colors.bg).getHSL({}).l < 0.5 ? '#7f97aa' : '#a3b5c3', { polygonOffset: false });
    this.mats.sky = lam(new THREE.Color(this.colors.bg).getHSL({}).l < 0.5 ? '#d3e6c4' : '#cfe3b4', { polygonOffset: false, transparent: true, opacity: 0.45, depthWrite: false });   // skylight sheets: one sees through them
    this.mats.trim = lam(new THREE.Color(this.colors.bg).getHSL({}).l < 0.5 ? '#a9bccb' : '#7f93a3', { polygonOffset: false });   // the trims at the edges of the sheets: told from them
    this.mats.hole = new THREE.MeshBasicMaterial({ color: new THREE.Color(this.colors.ink) });
    this.mats.pick = lam(this.colors.pick, { emissive: new THREE.Color(this.colors.pick), emissiveIntensity: 0.35 });
    this.mats.pickSky = lam('#' + new THREE.Color(this.colors.pick).lerp(this.mats.sky.color, 0.6).getHexString(), { polygonOffset: false, transparent: true, opacity: 0.7, depthWrite: false });   // those of a selected roof: still told from its steel sheets
    this.mats.pickGlass = lam(this.colors.pick, { transparent: true, opacity: 0.35, depthWrite: false });
    this.mats.edge = new THREE.LineBasicMaterial({ color: new THREE.Color(this.colors.ink), transparent: true, opacity: 0.6 });
    this.mats.grid = new THREE.LineBasicMaterial({ color: new THREE.Color(this.colors.grid), transparent: true, opacity: 0.8 });
    this.mats.gridFaint = new THREE.LineBasicMaterial({ color: new THREE.Color(this.colors.grid), transparent: true, opacity: 0.3 });
    this.mats.node = new THREE.PointsMaterial({ color: new THREE.Color(this.colors.ink2), size: 5, sizeAttenuation: false });
    this.mats.hover = new THREE.MeshBasicMaterial({ color: new THREE.Color(this.colors.pick), depthTest: false, transparent: true, opacity: 0.9 });
    this.mats.pickLine = new THREE.LineBasicMaterial({ color: new THREE.Color(this.colors.pick) });
    const see = (color, opacity) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color), side: THREE.DoubleSide, transparent: true, opacity, depthTest: false, depthWrite: false });
    this.mats.fill = see(this.colors.pick, 0.16); this.mats.markFill = see(0xe67e22, 0.5); this.mats.markLine = new THREE.LineBasicMaterial({ color: 0xe67e22, depthTest: false, transparent: true });
    this.mats.rubber = new THREE.LineDashedMaterial({ color: new THREE.Color(this.colors.pick), dashSize: 150, gapSize: 90, depthTest: false });
    applyLook(this.mats, this.look); this.styleBars(); this.cmpLayer?.themed(); this.connBoxes?.draw(); this.nodeMarks?.themed();
    if (this.clipPlanes) this.applyClipping();
    this.render();
  }

  /** The material of a part: by what it is, or the color something else gives it (partColor(part) → '#rrggbb' | '' : prod-ui.js, by its stage in the shop); paintKey says when those colors change. */
  matOf(p) {
    const c = this.partColor?.(p); if (!c) return p.type === 'plate' || p.type === 'angle' ? 'plate' : p.type === 'stringer' ? 'beam' : p.type;
    const k = 'paint' + c; if (!this.mats[k]) { this.mats[k] = new THREE.MeshLambertMaterial({ color: new THREE.Color(c), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); applyLook(this.mats, this.look, [k]); } return k;
  }

  /** Filled, X-ray or wireframe, for steel and for concrete (view-look.js). An open comparison has the steel its own way, and gives it back when it closes. */
  setLook(look) {
    this.look = { ...look }; const cmp = this.cmpLayer?.on ? this.cmpLayer : null;
    cmp?.fade(false); applyLook(this.mats, this.look); cmp?.fade(true); this.render();
  }

  /** FX.1116: the bars' material by display mode (the bar lines and lap marks are made again from it). */
  styleBars() {
    delete this.mats.barLine; delete this.mats.lapMark;
    if (this.barsMode === 'soft') {
      const soft = new THREE.Color(this.colors.grid);
      this.mats.bar = new THREE.MeshLambertMaterial({ color: soft, side: THREE.DoubleSide, transparent: true, opacity: 0.45, depthWrite: false });
      this.mats.barLine = new THREE.LineBasicMaterial({ color: soft, transparent: true, opacity: 0.45 });
      this.mats.lapMark = this.mats.barLine;
    } else this.mats.bar = new THREE.MeshLambertMaterial({ color: new THREE.Color(this.colors.bar), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  }

  resize() {
    // the canvas's own box (it fills the stage in classic; a workspace layout insets it between its blocks), else the stage's
    const host = this.canvas.clientWidth && this.canvas.clientHeight ? this.canvas : this.canvas.parentElement;
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    this.fitOrtho(false);
    this.render();
  }

  render() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; if (this.small(10)) this.render(); this.cloudLayer?.detail(); this.renderer.render(this.scene, this.camera); this.onRender?.(); this.trueCuts.settle(); });
  }
  renderNow() { this.small(Infinity); this.modelLayer?.detail(); this.cloudLayer?.detail(); this.renderer.render(this.scene, this.camera); }
  /** Before a frame: what the cells of bolts and of hole plugs show (view-zones.js). True: heads and nuts are still to be made, `budget` ms were used. */
  small(budget) {
    if (!this.inc && !this.zones && !this.coverLayer?.any) return false;
    this.camera.updateMatrixWorld();
    const sight = sightOf(this.camera, this.root.matrixWorld, this.renderer.domElement.clientHeight || 600);
    this.inc?.plugs.look(sight); this.coverLayer?.look(sight);
    return !!this.zones?.look(sight, this.showBolts, budget);
  }

  clearGroup(g) {
    g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isBatchedMesh) o.dispose(); if (o.material?.map && !o.material.map.userData.kept) o.material.map.dispose(); });
    g.clear();
  }

  /** Rebuild everything from the model; after an edit that changed only some parts, just those parts (0.11 PERF.36, see updateParts). */
  setModel(state, built, marks) {
    this.trueCuts.pause();
    if (this.updateParts(state, built, marks)) { if (this.mode === 'elevation' && (this.lastUpdate.added || this.lastUpdate.removed)) drawElevationMarks(this); this.connBoxes.sync(); this.nodeMarks.sync(); this.coverLayer?.sync(); this.refLayer?.sync(); this.modelLayer?.sync(); this.cloudLayer?.sync(); this.reserveLayer?.sync(); return; }
    this.inc = null;
    this.state = state; this.built = built; this.marks = marks;
    this.clearGroup(this.root);
    this.recByKey = null;
    this.pickables = [];
    this.box.makeEmpty();
    const addPick = (mesh, ref, matKey) => { mesh.userData.ref = ref; mesh.userData.mat = matKey; this.pickables.push(mesh); this.root.add(mesh); };

    // grids and levels
    const gx = state.grids.x, gy = state.grids.y;
    const levels = state.levels;
    if (gx.length && gy.length) {
      const pad = 1500;
      const x0 = gx[0].at - pad, x1 = gx[gx.length - 1].at + pad, y0 = gy[0].at - pad, y1 = gy[gy.length - 1].at + pad;
      levels.forEach((lv, i) => {
        const pts = [];
        if (!state.gridLevels || state.gridLevels.includes(lv.name)) {
        for (const g of gx) pts.push(g.at, y0, lv.z, g.at, y1, lv.z);
        for (const g of gy) pts.push(x0, g.at, lv.z, x1, g.at, lv.z);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        const gl = new THREE.LineSegments(geo, i === 0 ? this.mats.grid : this.mats.gridFaint); gl.userData.gridMark = true; this.root.add(gl);
        const lab = this.label(lv.name + ' (' + Math.round(lv.z) + ')', [x1 + 300, y0, lv.z], 'start');
        lab.userData.levelZ = lv.z;   // FX.1182: the plan's cut does not clip a sprite, so applyClipping hides the labels of levels above the cut
        lab.userData.gridMark = true; this.root.add(lab);
      });
      const z0 = levels[0].z;
      const mark = (b) => { b.userData.gridMark = true; this.root.add(b); };
      for (const g of gx) mark(this.bubble(g.label, [g.at, y0 - 700, z0]));
      for (const g of gy) mark(this.bubble(g.label, [x0 - 700, g.at, z0]));
      this.box.expandByPoint(new THREE.Vector3(x0, y0, levels[0].z)).expandByPoint(new THREE.Vector3(x1, y1, levels[levels.length - 1].z));
    }
    if (state.moreGrids) drawMoreGrids(this, state);
    // nodes
    this.nodeList = gridNodes(state);
    if (this.nodeList.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(this.nodeList.flatMap((n) => n.p), 3));
      this.nodePoints = new THREE.Points(geo, this.mats.node);
      this.root.add(this.nodePoints);
    }

    // parts
    const holeGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
    holeGeo.rotateX(Math.PI / 2);          // axis along z
    const holes = [];   // only without batches: else each part's are in its record
    const shown = (ph) => !this.hiddenPhases.has(ph || 1);
    // 0.10 PERF.36: a scene of one Mesh + one edge object per part is 2 draw calls a part (1,925 for 948 parts). With batches (view-batch.js) the parts are one object per
    // material, a twin of it for the picked ones, and the edges one for each cell of the model.
    const batch = this.batchParts !== false && typeof THREE.BatchedMesh === 'function';
    const recs = [], edgeChunks = [], partBox = new THREE.Box3();
    this.picked = []; this.batches = [];
    for (const p of built.parts) {
      if (!shown(p.phase) || this.off?.(pieceKey(p))) continue;
      const ent = this.partEntry(p), geo = ent.geo;   // 0.10 PERF.36: one geometry (and its edges) per profile, length and cuts, shared by the parts that are alike and kept between rebuilds
      const matKey = this.matOf(p);
      const f = p.frame;
      const basis = new THREE.Matrix4().makeBasis(v3(f.u), v3(f.v), v3(f.x));
      basis.setPosition(new THREE.Vector3(...f.o).addScaledVector(v3(f.v), p.voff));
      const ref = p.member ? { kind: 'member', id: p.member } : p.stair ? { kind: 'stair', id: p.stair } : { kind: 'conn', id: p.conn };
      let rec = null;
      if (batch) {
        const ch = transformed(ent.edges, basis);
        edgeChunks.push(ch);
        rec = { p, ent, geo, basis, ref, matKey, shared: true, edges: ch, holes: [], wbox: null };
        recs.push(rec);
      } else {
        const m = new THREE.Mesh(geo, this.mats[matKey]);
        m.applyMatrix4(basis);
        addPick(m, ref, matKey);
        const edges = new THREE.LineSegments(ent.edgesGeo, this.mats.edge);
        edges.applyMatrix4(basis);
        this.root.add(edges);
      }
      const wbox = ent.bbox.clone().applyMatrix4(basis);
      partBox.union(wbox);   // the parts' box is kept apart from the rest (grids, footings, pictures) so an update can work it again; joined below
      if (rec) rec.wbox = wbox;
      for (const h of p.holes) {
        for (const q of holePlugs(p, h)) { const hm = basis.clone().multiply(q); if (rec) rec.holes.push(hm); else holes.push(hm); }
      }
    }
    if (holes.length) {
      const holeMesh = new THREE.InstancedMesh(holeGeo, this.mats.hole, holes.length);
      holes.forEach((mx, i) => holeMesh.setMatrixAt(i, mx));
      this.root.add(holeMesh);
    }
    // bolts and rods
    const bolts = built.bolts.filter((b) => shown(b.phase) && !(this.off && boltOff(this.off, b))), g = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
    g.translate(0, 0.5, 0);               // from the head along +y
    this.zones = null;
    if (batch) {
      const thin = plainBar(); thin.translate(0, 0.5, 0);
      this.zones = new BoltZones({ root: this.root, pickables: this.pickables, cell: cellSize(bolts.map((b) => b.head)), full: g, plain: thin, numbers: boltNumbers, place: boltPlace, hardware: (l) => this.boltHardware(l), material: this.mats.bolt });
      this.zones.set(bolts);
    } else if (bolts.length) {
      const im = new THREE.InstancedMesh(g, this.mats.bolt, bolts.length), M = new THREE.Matrix4();
      bolts.forEach((b, i) => im.setMatrixAt(i, boltPlace(b, M)));
      im.userData.bolts = bolts;
      im.visible = this.showBolts;
      addPick(im, null, 'bolt');
      if (bolts.length <= BOLT_DETAIL_MAX) for (const m of this.boltHardware(bolts)) { m.visible = this.showBolts; this.pickables.push(m); this.root.add(m); }
    }
    const studIm = this.studMeshes(built);
    // footings and bars
    for (const ft of built.footings) {
      const f = ft.f;
      if (!shown(f.phase) || this.off?.('footing:' + f.id)) continue;
      const geo = new THREE.BoxGeometry(f.L, f.B, f.H);
      const m = new THREE.Mesh(geo, this.mats.concrete);
      m.position.set(f.x, f.y, f.top - f.H / 2);
      m.rotation.z = (f.rotation || 0) * Math.PI / 180;
      m.renderOrder = 2;
      addPick(m, { kind: 'footing', id: f.id }, 'concrete');
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), this.mats.edge);
      e.position.copy(m.position); e.rotation.copy(m.rotation);
      this.root.add(e);
      for (const P of ft.pockets || []) {   // where a shear lug goes in: its edges, seen through the concrete
        const g = new THREE.BoxGeometry(P.long, P.wide, P.top - P.bottom), k = new THREE.LineSegments(new THREE.EdgesGeometry(g), this.mats.edge);
        k.position.set(P.at[0], P.at[1], (P.top + P.bottom) / 2); k.rotation.z = Math.atan2(P.way[1], P.way[0]);
        g.dispose(); this.root.add(k);
      }
      (f.peds || []).forEach((p, i) => {   // its pedestals
        const q = pedSeat(f, i), g = new THREE.BoxGeometry(p.w, p.d, p.h), b = new THREE.Mesh(g, this.mats.concrete), l = new THREE.LineSegments(new THREE.EdgesGeometry(g), this.mats.edge);
        for (const o of [b, l]) { o.position.set(q.x, q.y, f.top + p.h / 2); o.rotation.z = m.rotation.z; }
        b.renderOrder = 2; addPick(b, { kind: 'footing', id: f.id }, 'concrete'); this.root.add(l); b.updateMatrixWorld();
        this.box.union(new THREE.Box3().setFromObject(b).applyMatrix4(new THREE.Matrix4().makeScale(1 / MM, 1 / MM, 1 / MM)));
      });
      m.updateMatrixWorld();
      this.box.union(new THREE.Box3().setFromObject(m).applyMatrix4(new THREE.Matrix4().makeScale(1 / MM, 1 / MM, 1 / MM)));
      for (const g of this.barsMode === 'hide' ? [] : ft.bars) {
        const r = BARS.get(g.bar).db / 2;
        for (const set of g.sets) {
          const pts = barPolyline(g, set, 4).map((p) => v3(p));
          const path = new THREE.CurvePath();
          for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
          const make = () => new THREE.TubeGeometry(path, pts.length * 2, r, 6, false);
          if (batch) { const tg = make(); tg.deleteAttribute('uv'); recs.push({ geo: tg, basis: new THREE.Matrix4(), ref: { kind: 'footing', id: f.id }, matKey: 'bar', make }); }
          else addPick(new THREE.Mesh(make(), this.mats.bar), { kind: 'footing', id: f.id }, 'bar');
        }
      }
    }
    // reinforced concrete elements and their bars (0.9 RC.1, rc-detail.js): see-through bodies (openings cut), bars as tubes
    // (lines past 3000 bars, so a big slab stays quick); loose bars read from a file pick as themselves
    const rcb = built.rc;
    if (rcb) {
      const nBars = rcb.items.reduce((s, it) => s + it.res.groups.reduce((t2, g) => t2 + g.polys.length, 0), 0) + rcb.loose.reduce((s, g) => s + g.polys.length, 0) + (rcb.hand || []).reduce((s, g) => s + g.polys.length, 0) + (rcb.masonry || []).reduce((s, it) => s + it.res.groups.reduce((t2, g) => t2 + g.polys.length, 0), 0);
      const tubes = nBars <= 3000;
      const drawBar = (pts, r, ref, fine = false) => {
        if (this.barsMode === 'hide') return;
        const v = pts.map((p) => v3(p));
        if (!tubes) { const geo = new THREE.BufferGeometry().setFromPoints(v); const l = new THREE.Line(geo, this.mats.barLine || (this.mats.barLine = new THREE.LineBasicMaterial({ color: this.colors.bar }))); this.root.add(l); return; }
        const path = new THREE.CurvePath();
        for (let i = 1; i < v.length; i++) path.add(new THREE.LineCurve3(v[i - 1], v[i]));
        // MW.1656: a hooked or cranked bar is sampled finely enough for its short bends to show
        const steps = fine ? Math.min(600, Math.max(v.length * 2, Math.ceil(path.getLength() / (2 * r)))) : Math.max(2, v.length * 2);
        const make = () => new THREE.TubeGeometry(path, steps, r, 6, false);
        if (batch) { const tg = make(); tg.deleteAttribute('uv'); recs.push({ geo: tg, basis: new THREE.Matrix4(), ref, matKey: 'bar', make }); }
        else addPick(new THREE.Mesh(make(), this.mats.bar), ref, 'bar');
      };
      /** MW.1656: a fitting's body at the end of a bar: a sleeve, a marked thread or a square plate, in the typed sizes. */
      const drawFit = (poly, f, db, ref) => {
        if (this.barsMode === 'hide') return;
        const n = poly.length, p = v3(f.end ? poly[n - 1] : poly[0]), d = p.clone().sub(v3(f.end ? poly[n - 2] : poly[1])).normalize();
        const long = f.kind === 'headed' ? f.thick || db : f.length || 2 * db;   // mm, as the bar's points are
        const make = () => (f.kind === 'headed' ? new THREE.BoxGeometry(f.side || 3 * db, long, f.side || 3 * db)
          : new THREE.CylinderGeometry(f.kind === 'coupler' ? (f.dia || 1.6 * db) / 2 : db * 0.62, f.kind === 'coupler' ? (f.dia || 1.6 * db) / 2 : db * 0.62, long, 16));
        // a thread lies on the bar's end, a coupler is centred on it, a head sits beyond it
        const at = p.clone().addScaledVector(d, f.kind === 'threaded' ? -long / 2 : f.kind === 'headed' ? long / 2 : 0);
        const basis = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), new THREE.Vector3(1, 1, 1));
        const geo = make();
        this.fitBodies = (this.fitBodies || 0) + 1;
        if (batch) { geo.deleteAttribute('uv'); recs.push({ geo, basis, ref, matKey: 'bar', make }); }
        else { const m = new THREE.Mesh(geo, this.mats.bar); m.applyMatrix4(basis); addPick(m, ref, 'bar'); }
      };
      this.fitBodies = 0;
      for (const it of rcb.items) {
        const el = it.el;
        if (!shown(el.phase) || this.off?.('rc:' + el.id)) continue;
        const B = it.res.body, [a, b, c] = B.size;
        const concrete = (shp, depth, basis, ref) => {
          const geo = new THREE.ExtrudeGeometry(shp, { depth, bevelEnabled: false });
          const m = new THREE.Mesh(geo, this.mats.concrete);
          m.applyMatrix4(basis);
          m.renderOrder = 2;
          addPick(m, ref, 'concrete');
          const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), this.mats.edge);
          e.applyMatrix4(basis);
          this.root.add(e);
          geo.computeBoundingBox();
          this.box.union(geo.boundingBox.clone().applyMatrix4(basis));
        };
        // MW.1506: a member with a dapped end is drawn as its prisms; a column keeps its box and takes the corbels as prisms too
        for (const q of B.solids || []) {
          const basis = new THREE.Matrix4().makeBasis(v3(q.u), v3(q.v), new THREE.Vector3().crossVectors(v3(q.u), v3(q.v)).normalize());
          const n = new THREE.Vector3().setFromMatrixColumn(basis, 2);
          basis.setPosition(new THREE.Vector3(...q.o).addScaledVector(n, -q.width / 2));
          concrete(new THREE.Shape(q.pts.map(([x, y]) => new THREE.Vector2(x, y))), q.width, basis, q.ref ? { kind: 'rc', id: el.id, tab: q.ref.tab, rec: q.ref.id } : { kind: 'rc', id: el.id });
        }
        if (isArc(el)) {   // the mesh of a curved generic wall: its edges are the true ones, not those between the facets
          const g = gwallMesh(el), at = (i) => g.pos.slice(3 * i, 3 * i + 3), geo = new THREE.BufferGeometry(), lines = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(g.idx.flatMap(at), 3)); geo.computeVertexNormals(); geo.computeBoundingBox(); this.box.union(geo.boundingBox);
          const m = new THREE.Mesh(geo, this.mats.concrete); m.renderOrder = 2; addPick(m, { kind: 'rc', id: el.id }, 'concrete');
          lines.setAttribute('position', new THREE.Float32BufferAttribute(g.edges.flatMap(at), 3)); this.root.add(new THREE.LineSegments(lines, this.mats.edge));
        } else if (!B.profile) {
          const shp = new THREE.Shape((B.ring || [[0, 0], [a, 0], [a, b], [0, b]]).map(([u, v]) => new THREE.Vector2(u, v)));   // ring: a wall with a sloped top or a slab by points
          for (const [u0, v0, u1, v1] of B.openings || []) shp.holes.push(new THREE.Path([new THREE.Vector2(u0, v0), new THREE.Vector2(u0, v1), new THREE.Vector2(u1, v1), new THREE.Vector2(u1, v0)]));
          const basis = new THREE.Matrix4().makeBasis(v3(B.ex), v3(B.ey), v3(B.ez));
          basis.setPosition(new THREE.Vector3(...B.o));
          concrete(shp, c, basis, { kind: 'rc', id: el.id });
        }
        for (const g of it.res.groups) {
          const bar = rcBarOf(g.bar);
          for (const pts of g.polys) drawBar(tessellate(pts, g.rc, 4, g.arc ? 1 : undefined), bar.db / 2, { kind: 'rc', id: el.id });
        }
        // MW.501: lap marks (a tick at each end of a lap, or a bracket along it) when laps are drawn as one line
        if (it.res.marks?.length && this.barsMode !== 'hide') {
          const segs = [];
          for (const mk of it.res.marks) segs.push(v3(mk.pts[0]), v3(mk.pts[1]));
          const ls = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segs), this.mats.lapMark || (this.mats.lapMark = new THREE.LineBasicMaterial({ color: this.colors.bar })));
          ls.userData.lapMarks = it.res.marks.length;
          this.root.add(ls);
        }
        // welded mesh (MW.407): every wire as a thin line; above MESH_OUTLINE_ABOVE sheets only each sheet's outline (the tab says so)
        for (const L of this.barsMode === 'hide' ? [] : it.res.info?.mesh || []) {
          const F = it.res.info.frame, segs = [], outline = rcb.mesh.laids.reduce((n, x) => n + x.pieces.length, 0) > MESH_OUTLINE_ABOVE;
          const P = (u, v, n) => v3([F.O[0] + F.eu[0] * u + F.ev[0] * v + F.en[0] * n, F.O[1] + F.eu[1] * u + F.ev[1] * v + F.en[1] * n, F.O[2] + F.eu[2] * u + F.ev[2] * v + F.en[2] * n]);
          for (const p of L.pieces) {
            if (outline && p.edges) for (const [a, b] of p.edges) segs.push(P(...a, L.n.outer), P(...b, L.n.outer));   // of a slab by points (mesh-ring.js)
            else if (outline) { const [u0, v0, u1, v1] = p.rect, n = L.n.outer; const c = [P(u0, v0, n), P(u1, v0, n), P(u1, v1, n), P(u0, v1, n)]; for (let i = 0; i < 4; i++) segs.push(c[i], c[(i + 1) % 4]); }
            else for (const w of meshWires(F, L, p)) segs.push(v3(w[0]), v3(w[1]));
          }
          if (!segs.length) continue;
          const geo = new THREE.BufferGeometry().setFromPoints(segs);
          const ls = new THREE.LineSegments(geo, this.mats.barLine || (this.mats.barLine = new THREE.LineBasicMaterial({ color: this.colors.bar })));
          this.root.add(ls);
        }
      }
      for (const g of rcb.hand || []) {   // MW.1513: bars placed by hand pick as their bar or set
        if (!shown(g.phase) || this.off?.('rchand:' + g.recId)) continue;
        const bar = rcBarOf(g.bar);
        g.polys.forEach((pts) => drawBar(tessellate(pts, g.rc, 4), bar.db / 2, { kind: 'rchand', id: g.recId }, !!g.draw));
        for (const f of g.fits || []) for (const pts of g.polys) drawFit(pts, f, bar.db, { kind: 'rchand', id: g.recId });   // MW.1656
        for (const pts of g.polys) for (const q of pts) this.box.expandByPoint(v3(q));   // MW.1514: Fit takes in bars placed on their own
        // MW.1514: lap marks of a placed bar drawn as one line
        if (g.marks?.length && this.barsMode !== 'hide') {
          const ls = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(g.marks.flatMap((m) => [v3(m.pts[0]), v3(m.pts[1])])), this.mats.lapMark || (this.mats.lapMark = new THREE.LineBasicMaterial({ color: this.colors.bar })));
          ls.userData.lapMarks = g.marks.length;
          this.root.add(ls);
        }
      }
      for (const it of rcb.masonry || []) if (shown(it.el.phase) && !this.off?.('masonry:' + it.el.id)) for (const g of it.res.groups) for (const pts of g.polys) drawBar(tessellate(pts, g.rc, 4), rcBarOf(g.bar).db / 2, { kind: 'masonry', id: it.el.id }, true);   // castillos and dalas
      for (const g of rcb.loose) {
        const bar = rcBarOf(g.bar);
        const seen = this.off ? g.polys.map((_, i) => !this.off('rcbar:' + g.ids[i])) : null;
        g.polys.forEach((pts, i) => { if (!seen || seen[i]) drawBar(tessellate(pts, g.rc, 4), bar.db / 2, { kind: 'rcbar', id: g.ids[i] }); });
        for (const pts of seen ? g.polys.filter((_, i) => seen[i]) : g.polys) for (const p of pts) this.box.expandByPoint(v3(p));
      }
    }
    const edgeLines = recs.length ? this.addBatches(recs, edgeChunks, batch) : null;
    if (state.genericWalls && this.genericOn !== false) this.addGeneric(state.genericWalls, shown, addPick);
    if (state.masonry) this.addMasonry(state.masonry, shown, addPick);
    this.addPictures(state.pictures || [], addPick);
    const restBox = this.box.clone();
    this.box.union(partBox);
    if (batch && edgeLines) {
      // what updateParts needs to change only the parts an edit touched: each shown part's record, the batches by material, the box of everything but the parts
      const parts = new Map(), flat = plainBar(true), at = [];
      flat.rotateX(Math.PI / 2);
      for (const r of recs) if (r.p) { parts.set(r.p, r); for (const m of r.holes) at.push([m.elements[12], m.elements[13], m.elements[14]]); }
      const plugs = new PlugZones({ root: this.root, cell: cellSize(at), full: holeGeo, plain: flat, material: this.mats.hole });
      plugs.addAll(parts.values()); plugs.send();
      this.inc = { key: this.staticKey(state, built), mats: this.mats, parts, edgeLines, plugs, studIm,
        byMat: new Map(this.batches.map((bm) => [bm.userData.mat, bm])), restBox, changes: 0 };
    }
    this.coverLayer?.sync();
    this.applySelection();
    this.connBoxes.sync(); this.nodeMarks.sync();
    this.applyClipping();
    this.refLayer?.sync(); this.modelLayer?.sync(); this.cloudLayer?.sync(); this.reserveLayer?.sync();
    if (!this.fitted && !this.box.isEmpty()) { this.fit(); this.fitted = true; }
    this.render();
  }

  /**
   * The heads, nuts and washers of these bolts, in two instanced meshes (one hexagon for every head and nut, one disc for every washer), for view-zones.js: made for the cells
   * of the model that are near. Those of a bolt whose length is its standard's are that standard's (bolt-size.js); of the others they follow the diameter d: a hexagon 1.6 d across flats, a head 0.65 d and a
   * nut 0.9 d high, a washer 2 d across and 0.18 d thick. A bolt has its head outside at `head`, and its washer and nut past the grip;
   * an anchor rod (no head) has them on the base plate, `proj` below its top. A loose bolt with no grip has its head only.
   * Without batches they are made for all at once, and over BOLT_DETAIL_MAX bolts left out.
   */
  boltHardware(bolts) {
    if (!bolts.length) return [];
    const Y = new THREE.Vector3(0, 1, 0), hexes = [], discs = [];   // [bolt, at, toward, height, size across over that of the shape]
    for (const b of bolts) {
      const a = v3(b.axis), back = a.clone().negate(), at = (s) => v3(b.head).addScaledVector(a, s), H = hardware(b), hex = H ? H.across / 1.6 : b.d, disc = H?.washerOd ? H.washerOd / 2 : b.d, T = H ? H.washer : WASHER_T * b.d, N = H ? H.nut : NUT_H * b.d;
      if (b.kind === 'ANCHORBOLT') {
        if (!(b.proj > 0)) continue;
        const w = H && b.plateWasher ? 0 : T; if (w) discs.push([b, at(b.proj), back, w, disc]); hexes.push([b, at(b.proj - w), back, N, hex]); if (b.lock) hexes.push([b, at(b.proj - w - N), back, N, hex]);   // under a plate washer there is no round one; a second nut on the first
        if (b.level > 0) { if (T) discs.push([b, at(b.level), a, T, disc]); hexes.push([b, at(b.level + T), a, N, hex]); }   // the leveling nut under the plate
      } else {
        const under = b.pack?.head || 0, far = b.grip + (b.pack?.nut || 0);   // washers over slots (conn-slots.js)
        hexes.push([b, at(-under), back, H ? H.head : HEAD_H * b.d, hex]);
        if (b.grip > 0) { discs.push([b, at(far), a, T, disc]); hexes.push([b, at(far + T), a, N, hex]); }
      }
    }
    const make = (geo, list) => {
      if (!list.length) { geo.dispose(); return null; }
      const im = new THREE.InstancedMesh(geo, this.mats.bolt, list.length), q = new THREE.Quaternion(), M = new THREE.Matrix4(), sc = new THREE.Vector3();
      list.forEach(([, p, dir, h, r], i) => { q.setFromUnitVectors(Y, dir); im.setMatrixAt(i, M.compose(p, q, sc.set(r, h, r))); });
      im.userData.bolts = list.map((x) => x[0]); im.userData.ref = null; im.userData.mat = 'bolt';
      return im;
    };
    return [make(seated(HEX_R, 6), hexes), make(seated(1, 12), discs)].filter(Boolean);
  }

  /**
   * The shear studs (studs.js), in one instanced mesh for each size: a shank with its head, whole, so a stud costs one matrix. `old`: what this
   * replaces, { text, meshes }: kept as it is when no stud changed. Picking a stud picks its beam. They are shown and hidden with the bolts.
   */
  studMeshes(built, old = null) {
    const list = [...(built.studs || [])].filter(([, q]) => !this.hiddenPhases.has(q.phase) && !this.off?.('member:' + q.member));
    const text = list.map(([id, q]) => { const p = built.byId.get(id), f = p.frame; return [id, q.member, q.spec.d, q.spec.length, q.side, f.o, f.x, f.v, p.voff, q.at.map((a) => a.x + ',' + a.u).join(' ')].join('|'); }).join(';');
    if (old && old.text === text) return old;
    for (const m of old?.meshes || []) { this.root.remove(m); const i = this.pickables.indexOf(m); if (i >= 0) this.pickables.splice(i, 1); m.geometry.dispose(); m.dispose(); }
    const by = new Map();
    for (const [id, q] of list) { const k = q.spec.d + '|' + q.spec.length; (by.get(k) || by.set(k, { s: q.spec, at: [] }).get(k)).at.push(...q.at.map((a) => ({ ...studPoint(built.byId.get(id), q, a), member: q.member }))); }
    const Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), meshes = [];
    for (const { s, at } of by.values()) {
      const h = STUD_HEADS[s.d], r = s.d / 2, neck = s.length - h.T, im = new THREE.InstancedMesh(new THREE.LatheGeometry([[r, 0], [r, neck], [h.D / 2, neck], [h.D / 2, s.length], [0, s.length]].map(([a, b]) => new THREE.Vector2(a, b)), 10), this.mats.bolt, at.length);
      at.forEach((a, i) => im.setMatrixAt(i, new THREE.Matrix4().compose(v3(a.foot), new THREE.Quaternion().setFromUnitVectors(Y, v3(a.up)), one)));
      im.userData.bolts = at; im.userData.ref = null; im.userData.mat = 'bolt';
      im.visible = this.showBolts;
      this.pickables.push(im); this.root.add(im); meshes.push(im);
    }
    return { text, meshes };
  }

  /** The generic walls (gwall.js): see-through bodies in the color of their type, and their true edges, without the facets of an arc. */
  addGeneric(walls, shown, addPick) {
    const segs = [];
    for (const w of walls) {
      if (!shown(w.phase) || this.off?.('gwall:' + w.id)) continue;
      const m = gwallMesh(w, 2), at = (i) => m.pos.slice(3 * i, 3 * i + 3), geo = new THREE.BufferGeometry(), k = 'gwall-' + w.type;
      geo.setAttribute('position', new THREE.Float32BufferAttribute(m.idx.flatMap(at), 3)); geo.computeVertexNormals(); geo.computeBoundingBox(); this.box.union(geo.boundingBox);   // each face its own corners: flat to the light
      addPick(new THREE.Mesh(geo, this.mats[k]), { kind: 'gwall', id: w.id }, k);
      for (const i of m.edges) segs.push(...at(i));
    }
    if (!segs.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3)); this.root.add(new THREE.LineSegments(geo, this.mats.gwallEdge));
  }

  /** The walls of block and brick (mas/mas-body.js): see-through bodies, their edges, and the line of each course; those of a very large project would only be a grey cloud, and are left out. */
  addMasonry(walls, shown, addPick) {
    const edges = [], lines = [], most = 20000, lineSet = (l, mat) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(l.flat(2), 3)); this.root.add(new THREE.LineSegments(geo, mat)); };
    for (const w of walls) {
      if (!shown(w.phase) || this.off?.('masonry:' + w.id)) continue;
      const { mesh: m0, edges: e, lines: l, parts = [] } = w.way === 'confined' ? confinedPieces(w, walls) : masonryPieces(w);
      for (const [m, mat] of [[m0, 'masonry'], ...parts.map((p) => [p.mesh, 'concrete'])]) {
        if (!m.idx.length) continue; const geo = new THREE.BufferGeometry(), body = new THREE.Mesh(geo, this.mats[mat]); if (mat === 'concrete') body.renderOrder = 2;
        geo.setAttribute('position', new THREE.Float32BufferAttribute(m.idx.flatMap((i) => m.pos.slice(3 * i, 3 * i + 3)), 3)); geo.computeVertexNormals(); geo.computeBoundingBox(); this.box.union(geo.boundingBox);
        addPick(body, { kind: 'masonry', id: w.id }, mat); body.updateMatrixWorld();   // the pointer may ask for what is under it before the next frame is drawn
      }
      for (const p of parts) for (const q of p.edges) edges.push(q);
      for (const q of e) edges.push(q); for (const q of l) lines.push(q);
    }
    if (edges.length) lineSet(edges, this.mats.masonryEdge); if (lines.length && lines.length <= most) lineSet(lines, this.mats.masonryLine);
  }

  /** What a scene holds besides the steel parts and bolts: when this text is the same, an update may keep all of it (0.11 PERF.36). */
  staticKey(state, built) {
    // hidden steel is left to updateParts; hidden concrete is made anew
    const gone = this.off ? [['footing', state.footings], ['rc', state.rc?.elements], ['rchand', state.rc?.placed], ['rcbar', state.rc?.loose], ['gwall', state.genericWalls], ['masonry', state.masonry]].flatMap(([kind, l]) => (l || []).map((x) => kind + ':' + x.id)).filter(this.off) : [];
    return JSON.stringify([state.grids, state.moreGrids || 0, state.gridLevels || 0, state.levels, state.footings, built.footings.map((f) => f.pockets || 0), state.rc || null, state.rc ? [state.dappedEnds || null, state.corbels || null] : null, (state.pictures || []).map((p) => [p.id, p.hash, p.x, p.y, p.z, p.px, p.mmPerPx, p.opacity, !!this.pictureSrc?.(p.hash)]),
      [...this.hiddenPhases].sort(), this.showBolts, this.barsMode, this.mode, ...(this.paintKey ? [this.paintKey] : []), ...(state.genericWalls ? [this.genericOn !== false ? state.genericWalls : 'off'] : []), ...(state.masonry ? [{ masonry: state.masonry }] : []), ...(gone.length ? [gone] : [])]);
  }

  /**
   * 0.11 PERF.36: after an edit, change only the parts that changed. build() hands back the same part object for a part an edit did not touch (its cache),
   * so the parts that went are the old objects not in the new list and the new ones are those not in the old: their batch instances, edge lines and holes
   * are taken out and put in; the rest of the scene (and every other instance) stays as it is. Bolts are compared number by number and only the cells of those that moved
   * are made again. Returns false (and the caller rebuilds everything) when anything else changed (grids, levels, footings, concrete, pictures, phases shown,
   * the theme, the bolts switch), when there is no room left, or when the edit touched more than a quarter of the parts.
   * The picture is the same as a rebuild's: the same instances with the same matrices and geometry, the same edge segments and hole matrices; only their
   * order in the buffers differs (a part that went leaves a gap: its instance is deleted, its edge segments are folded to one point, its holes to nothing).
   */
  updateParts(state, built, marks) {
    const inc = this.inc;
    if (!inc || this.batchParts === false || !built || inc.mats !== this.mats || inc.key !== this.staticKey(state, built)) return false;
    const shown = (ph) => !this.hiddenPhases.has(ph || 1);
    const now = [];
    for (const p of built.parts) if (shown(p.phase) && !this.off?.(pieceKey(p))) now.push(p);
    const keep = new Set();
    const add = [];
    for (const p of now) { if (inc.parts.has(p)) keep.add(p); else add.push(p); }
    const gone = [];
    for (const [p, r] of inc.parts) if (!keep.has(p)) gone.push(r);
    if (add.length + gone.length > Math.max(64, now.length / 4)) return false;
    // room: instances in each batch, vertices for geometries not in it yet, edge floats, hole matrices
    const pos = inc.edgeLines.geometry.attributes.position, arr = pos.array;
    const prepared = [];
    let edgeNeed = 0;
    const needBy = new Map();
    for (const p of add) {
      const ent = this.partEntry(p);
      const matKey = this.matOf(p);
      const bm = inc.byMat.get(matKey);
      if (!bm) return false;
      const nb = needBy.get(bm) || { inst: 0, v: 0, i: 0, geos: new Set() };
      nb.inst++;
      if (!bm.userData.gids.has(ent.geo) && !nb.geos.has(ent.geo)) { nb.geos.add(ent.geo); nb.v += ent.geo.attributes.position.count; nb.i += ent.geo.index ? ent.geo.index.count : 0; }
      needBy.set(bm, nb);
      edgeNeed += ent.edges.length;
      prepared.push({ p, ent, matKey, bm });
    }
    for (const [bm, nb] of needBy) {
      // a deleted instance's id is used again; a geometry needs fresh room at the end of the batch's buffers
      if (bm.instanceCount + nb.inst > bm.maxInstanceCount) return false;
      if (nb.v > bm.unusedVertexCount || (bm.geometry.index && nb.i > bm.unusedIndexCount)) return false;
    }
    const usedE = inc.edgeLines.geometry.userData.used;
    if (usedE + edgeNeed > arr.length) return false;
    const bolts = built.bolts.filter((b) => shown(b.phase) && !(this.off && boltOff(this.off, b)));
    // the bytes that go to the GPU: one range per part changed (a part that went sits anywhere in the buffer; one range from it to the end would send nearly all of it)
    const eR = [];
    const touchE = (a, b) => eR.push([a, b - a]);
    for (const r of gone) {
      r.bm.deleteInstance(r.iid);
      r.bm.userData.refs[r.iid] = undefined;
      const len = r.edges.length;
      if (len) { const x = arr[r.edgeOff], y = arr[r.edgeOff + 1], z = arr[r.edgeOff + 2]; for (let i = r.edgeOff; i < r.edgeOff + len; i += 3) { arr[i] = x; arr[i + 1] = y; arr[i + 2] = z; } touchE(r.edgeOff, r.edgeOff + len); }
      inc.plugs.remove(r);
      inc.parts.delete(r.p);
      const k = r.ref.kind + ':' + r.ref.id, l = this.recByKey.get(k);
      if (l) { const j = l.indexOf(r); if (j >= 0) l.splice(j, 1); if (!l.length) this.recByKey.delete(k); }
    }
    let at = usedE;
    for (const { p, ent, matKey, bm } of prepared) {
      const f = p.frame;
      const basis = new THREE.Matrix4().makeBasis(v3(f.u), v3(f.v), v3(f.x));
      basis.setPosition(new THREE.Vector3(...f.o).addScaledVector(v3(f.v), p.voff));
      const ref = p.member ? { kind: 'member', id: p.member } : p.stair ? { kind: 'stair', id: p.stair } : { kind: 'conn', id: p.conn };
      let gid = bm.userData.gids.get(ent.geo);
      if (gid === undefined) { gid = bm.addGeometry(ent.geo); bm.userData.gids.set(ent.geo, gid); }
      const iid = bm.addInstance(gid);
      bm.setMatrixAt(iid, basis);
      bm.userData.refs[iid] = ref;
      const ch = transformed(ent.edges, basis);
      arr.set(ch, at);
      const r = { p, ent, geo: null, basis, ref, matKey, shared: true, edges: ch, edgeOff: at, holes: [], wbox: ent.bbox.clone().applyMatrix4(basis), bm, iid };
      touchE(at, at + ch.length);
      at += ch.length;
      for (const h of p.holes) {   // as the rebuild draws them
        for (const q of holePlugs(p, h)) r.holes.push(basis.clone().multiply(q));
      }
      inc.plugs.add(r);
      inc.parts.set(p, r);
      const k = ref.kind + ':' + ref.id;
      if (!this.recByKey.has(k)) this.recByKey.set(k, []);
      this.recByKey.get(k).push(r);
    }
    inc.edgeLines.geometry.userData.used = at;
    { const g = inc.edgeLines.geometry, from = g.userData.from; g.setDrawRange(from / 3, (at - from) / 3); }
    if (eR.length) { for (const [a, n] of eR) pos.addUpdateRange(a, n); pos.needsUpdate = true; }
    inc.plugs.send();
    this.zones.set(bolts);
    inc.studIm = this.studMeshes(built, inc.studIm);
    // the box: everything but the parts (kept from the rebuild) and every part shown now
    this.box.copy(inc.restBox);
    for (const r of inc.parts.values()) this.box.union(r.wbox);
    inc.changes += add.length + gone.length;
    this.state = state; this.built = built; this.marks = marks;
    this.lastUpdate = { added: add.length, removed: gone.length, kept: keep.size };   // for tests
    this.applySelection();
    this.render();
    return true;
  }

  /** The geometry of a part with its edge lines (local, 35 degrees) and box, made once per profile, length and cuts (PERF.36). Shared: never edited by a caller. */
  partEntry(p) {
    if (!this.geoCache) this.geoCache = new Map();
    const key = this.partKey(p);
    let ent = this.geoCache.get(key);
    if (!ent) {
      if (this.geoCache.size > 6000) this.geoCache.clear();
      const geo = partGeometry(p);
      geo.deleteAttribute('uv');   // a batch holds geometries of one attribute set; mitred and coped parts have no uv, and no part material uses one
      const eg = new THREE.EdgesGeometry(geo, 35);
      geo.computeBoundingBox();
      ent = { geo, edgesGeo: eg, edges: eg.attributes.position.array, bbox: geo.boundingBox.clone() };
      this.geoCache.set(key, ent);
    }
    return ent;
  }
  /** What tells one part's geometry from another's, its holes left out. */
  partKey(p) {
    const pr = p.profile, loops = pr.loops;
    // the profile is told apart by its name and its measured shape (a model's own profile may share a catalog name, and its sizes can change): width, depth, area, flange
    // (a web and a flange that change places can leave the area as it was) and the outline's size
    return pr.name + '|' + pr.width + '|' + pr.depth + '|' + pr.area + '|' + (pr.tf || 0) + '|' + loops.length + '|' + loops.reduce((n, l) => n + l.length, 0) + '|' + Math.round(p.length * 1000)
      + '|' + (p.cuts.length ? JSON.stringify(p.cuts) : '') + '|' + (p.endCuts ? JSON.stringify(p.endCuts) : '') + (p.shell ? '|s' + JSON.stringify([p.shell.rec, p.shell.H]) : p.outline ? '|' + JSON.stringify(p.outline) : '') + (p.curve ? '|c' + JSON.stringify(p.curve) : '') + (p.bends ? '|f' + JSON.stringify(p.bends.list) : '');
  }

  /**
   * The shown parts (and footing / RC bar tubes) as one BatchedMesh per material and one object for all the parts' edges (PERF.36). `recs`: [{ p | make, geo, basis, ref, matKey }]; `make()` builds a tube's geometry again for the picked copy.
   * 0.11 PERF.36: parts that are alike share one geometry in their batch (an instance each), and every batch, the edge lines and the holes keep room for more,
   * so an edit that changes a few parts changes those instances only (updateParts). `room` false: exactly sized, as before.
   */
  addBatches(recs, edgeChunks, room = true) {
    const byMat = new Map();
    for (const r of recs) { if (!byMat.has(r.matKey)) byMat.set(r.matKey, []); byMat.get(r.matKey).push(r); }
    this.recByKey = new Map();
    this.picked = [];
    for (const [matKey, list] of byMat) {
      let nv = 0, ni = 0;
      const once = new Set();
      for (const r of list) { if (r.shared) { if (once.has(r.geo)) continue; once.add(r.geo); } nv += r.geo.attributes.position.count; ni += r.geo.index ? r.geo.index.count : 0; }
      const extra = room ? Math.max(64, Math.ceil(list.length * 0.05)) : 0, gx = (n) => (room ? n + Math.max(20000, Math.ceil(n * 0.05)) : n);
      const bm = new PieceBatch(list.length + extra, gx(nv), gx(ni), this.mats[matKey]);
      const refs = [], gids = new Map();
      for (const r of list) {
        let gid = r.shared ? gids.get(r.geo) : undefined;
        if (gid === undefined) { gid = bm.addGeometry(r.geo); if (r.shared) gids.set(r.geo, gid); }
        const iid = bm.addInstance(gid);
        bm.setMatrixAt(iid, r.basis);
        refs[iid] = r.ref; r.bm = bm; r.iid = iid;
        if (!r.shared) r.geo.dispose();   // the batch holds the vertices (a shared part geometry stays in the cache)
        r.geo = null;
        const k = r.ref.kind + ':' + r.ref.id;
        if (!this.recByKey.has(k)) this.recByKey.set(k, []);
        this.recByKey.get(k).push(r);
      }
      bm.userData.refs = refs; bm.userData.mat = matKey; bm.userData.gids = gids;
      this.root.add(bm, bm.pickedTwin(this.mats.pick)); this.pickables.push(bm); this.batches.push(bm);
    }
    let n = 0;
    for (const c of edgeChunks) n += c.length;
    const all = new Float32Array(room ? n + Math.max(60000, Math.ceil(n * 0.25 / 6) * 6) : n);   // room for some dozens of edits before all is made again, in whole segments (6 floats): a part-vertex tail would read as NaN
    // the edges of the parts of one cell of the model lie together: a piece of the buffer for each cell, drawn only when in sight
    const withEdges = recs.filter((r) => r.edges), mid = (r) => r.wbox.getCenter(new THREE.Vector3()).toArray(), size = cellSize(withEdges.map(mid), 150), cells = new Map();
    for (const r of withEdges) { const k = mid(r).map((v) => Math.floor(v / size)).join(); (cells.get(k) || cells.set(k, []).get(k)).push(r); }
    const position = new THREE.BufferAttribute(all, 3), box = new THREE.Box3();
    const lines = (from) => { const eg = new THREE.BufferGeometry(); eg.setAttribute('position', position); eg.setDrawRange(from / 3, 0); const l = new THREE.LineSegments(eg, this.mats.edge); this.root.add(l); return l; };
    let at = 0;
    for (const l of cells.values()) {
      const piece = lines(at), from = at;
      box.makeEmpty();
      for (const r of l) { all.set(r.edges, at); r.edgeOff = at; at += r.edges.length; box.union(r.wbox); }
      piece.geometry.setDrawRange(from / 3, (at - from) / 3);
      piece.geometry.boundingBox = box.clone(); piece.geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    }
    const more = lines(at);   // the edges of the parts that edits put in (updateParts): always drawn, as it grows in place
    more.frustumCulled = false;
    more.geometry.userData.from = more.geometry.userData.used = at;
    return more;
  }

  /** Reference pictures (D8.15): a textured plane per picture, flat on its level, under everything else. */
  addPictures(list, addPick) {
    this.picMats = [];
    const used = new Set();
    for (const p of list) {
      const src = this.pictureSrc?.(p.hash);
      if (!src) continue;
      used.add(p.hash);
      let tex = this.picTex.get(p.hash);
      if (!tex) {
        tex = new THREE.TextureLoader().load(src, () => this.render());
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.userData.kept = true;
        this.picTex.set(p.hash, tex);
      }
      const w = p.px[0] * p.mmPerPx, h = p.px[1] * p.mmPerPx;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: p.opacity, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(p.x, p.y, p.z - 2);   // 2 mm under the level: the grid, the steel and their edges draw over it
      m.renderOrder = -1;
      m.userData.picMat = mat;
      addPick(m, { kind: 'picture', id: p.id }, 'picture');
      const q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].flatMap(([a, b]) => [p.x + a, p.y + b, p.z - 1]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
      const outline = new THREE.LineLoop(geo, this.mats.gridFaint);
      m.userData.outline = outline;
      this.root.add(outline);
      this.picMats.push(mat);
      this.box.expandByPoint(new THREE.Vector3(p.x - w / 2, p.y - h / 2, p.z)).expandByPoint(new THREE.Vector3(p.x + w / 2, p.y + h / 2, p.z));
    }
    for (const [h, tex] of this.picTex) if (!used.has(h)) { tex.dispose(); this.picTex.delete(h); }
  }

  label(text, p, align = 'center', size = 340) {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    const font = '600 40px system-ui, sans-serif';
    ctx.font = font;
    const w = Math.ceil(ctx.measureText(text).width) + 16;
    c.width = w; c.height = 56;
    ctx.font = font;
    ctx.fillStyle = this.colors.ink2;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 8, 28);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    s.scale.set(size * w / 56, size, 1);
    s.center.set(align === 'left' ? 1 : align === 'start' ? 0 : 0.5, 0.5);
    s.position.set(...p);
    s.renderOrder = 5;
    return s;
  }
  bubble(text, p) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = this.colors.ink2; ctx.lineWidth = 5;
    ctx.fillStyle = this.colors.sheet2;
    ctx.beginPath(); ctx.arc(48, 48, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = this.colors.ink;
    ctx.font = '700 ' + (text.length > 4 ? Math.max(13, Math.floor(125 / text.length)) : text.length > 2 ? 30 : 44) + 'px system-ui, sans-serif';   // i18n-ignore (a CSS font)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 48, 50);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    s.scale.set(700, 700, 1);
    s.position.set(...p);
    s.renderOrder = 5;
    return s;
  }

  setSelection(refs) { this.selection = refs || []; this.applySelection(); this.connBoxes.draw(); if (this.endGrips || this.lapGrips) this.drawOverlay(); else this.render(); }   // the end grips follow the selection
  applySelection() {
    if (!this.trueCuts.held) this.trueCuts.pause();
    const key = (r) => r && r.kind + ':' + r.id;
    const sel = new Set(this.selection.map(key));
    if (this.recByKey) {   // batched parts: a mark on each picked one, which their batch's twin draws in the picked color (view-batch.js)
      const was = this.picked;
      this.picked = [];
      for (const r of was) r.was = true;
      for (const k of sel) for (const r of this.recByKey.get(k) || []) { this.picked.push(r); if (r.was) r.was = false; else { r.picked = true; r.bm.setPicked(r.iid, true); } }
      for (const r of was) if (r.was) { r.was = r.picked = false; if (r.bm.userData.refs[r.iid] === r.ref) r.bm.setPicked(r.iid, false); }
    }
    for (const m of this.pickables) {
      if (!m.userData.ref) continue;
      const on = sel.has(key(m.userData.ref));
      if (m.userData.mat === 'picture') { m.userData.outline.material = on ? this.mats.pickLine : this.mats.gridFaint; continue; }   // the picture stays itself; its outline shows it is picked
      m.material = on ? (m.userData.mat === 'concrete' || m.userData.ref.kind === 'gwall' || (m.userData.ref.kind === 'masonry' && m.userData.mat !== 'bar') ? this.mats.pickGlass : this.mats.pick) : this.mats[m.userData.mat];
    }
    this.coverLayer?.lit();
    this.trueCuts.resume();
  }

  /** Plan: look down on a level (things more than 1.5 m above it are cut away). Elevation: look north at a lettered grid line (its depth each side kept: 1 m unless the model says otherwise). */
  setMode(mode, opts = {}) {
    this.mode = mode; this.modeOpts = opts; this.refLayer?.modes();
    this.camera = mode === '3d' ? this.persp : this.ortho;
    if (mode === 'plan') this.ortho.up.set(0, 1, 0);
    if (mode === 'elevation') this.ortho.up.set(...(opts.plane && !opts.grid ? opts.plane.v : [0, 0, 1]));
    this.makeControls();
    this.applyClipping();
    this.fit();
  }
  applyClipping() {
    const planes = [];
    if (this.mode === 'plan' && this.modeOpts.level) planes.push(new THREE.Plane(new THREE.Vector3(0, 0, -1), (this.modeOpts.level.z + 1500) * MM));
    if (this.mode === 'elevation' && this.modeOpts.grid) {
      const y = this.modeOpts.grid.at, dp = this.elevDepth();   // DC.132
      planes.push(new THREE.Plane(new THREE.Vector3(0, -1, 0), (y + dp) * MM), new THREE.Plane(new THREE.Vector3(0, 1, 0), -(y - dp) * MM));
    } else if (this.mode === 'elevation' && this.modeOpts.plane) for (const c of this.cutPlanes()) planes.push(new THREE.Plane(new THREE.Vector3(...c.n), c.d * MM));
    this.clipPlanes = planes;
    this.syncLevelLabels();
    for (const [k, m] of Object.entries(this.mats || {})) if (!['hover', 'rubber', 'node', 'refSnap', 'wpSheet', 'wpLine', 'fill', 'markFill', 'markLine', 'markGrip'].includes(k)) { m.clippingPlanes = planes; m.needsUpdate = true; }
    for (const m of this.picMats || []) { m.clippingPlanes = planes; m.needsUpdate = true; }
    drawElevationMarks(this);
    this.refLayer?.clip(planes); this.modelLayer?.clip(planes); this.cloudLayer?.clip(planes); this.cmpLayer?.clip(planes); this.reserveLayer?.clip(planes); this.nodeMarks?.clip(planes);
    this.render();
  }

  /** FX.1182: in a plan only its own level's label shows: the others stand on the same spot, one over the other. */
  syncLevelLabels() {
    const at = this.mode === 'plan' && this.modeOpts.level ? this.modeOpts.level.z : null;
    this.root.traverse((o) => { if (o.isSprite && typeof o.userData.levelZ === 'number') o.visible = at === null || Math.abs(o.userData.levelZ - at) < 0.5; });
  }

  /** Nodes that can be picked in this view. */
  activeNodes() {
    const list = this.nodeList || [];
    if (this.mode === 'plan' && this.modeOpts.level) return list.filter((n) => Math.abs(n.p[2] - this.modeOpts.level.z) < 0.5);
    if (this.mode === 'elevation' && this.modeOpts.grid) return list.filter((n) => Math.abs(n.p[1] - this.modeOpts.grid.at) < 0.5);
    if (this.mode === 'elevation' && this.modeOpts.plane) return list.filter((n) => Math.abs(toPlane(this.modeOpts.plane, n.p)[2]) < 0.5);
    return list;
  }

  fit() {
    if (this.box.isEmpty()) this.box.set(new THREE.Vector3(-5000, -5000, 0), new THREE.Vector3(5000, 5000, 3000));
    const b = this.box.clone(); this.coverLayer?.grow(b); this.refLayer?.grow(b); this.modelLayer?.grow(b); this.cloudLayer?.grow(b); this.cmpLayer?.grow(b); b.min.multiplyScalar(MM); b.max.multiplyScalar(MM);
    const c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3());
    if (this.mode === '3d') {
      const radius = Math.max(size.length() / 2, 1);
      const half = THREE.MathUtils.degToRad(this.persp.fov / 2), dist = radius / Math.sin(Math.min(half, Math.atan(Math.tan(half) * this.persp.aspect))) * (this.persp.aspect > 1.3 ? 0.85 : 1);   // a narrow window, as on a phone, sees less from side to side
      const d = new THREE.Vector3(-0.9, -1.3, 0.85).normalize();
      this.persp.near = Math.max(dist / 1000, 0.01); this.persp.far = dist * 30;
      this.persp.updateProjectionMatrix();
      this.persp.position.copy(c).addScaledVector(d, dist);
      this.controls.target.copy(c);
    } else {
      const plan = this.mode === 'plan', P = this.mode === 'elevation' && !this.modeOpts.grid ? this.modeOpts.plane : null, S = P && shownSpan(this, P);
      if (P) {
        const o = fromPlane(P, S.mid[0], S.mid[1]).map((v) => v * MM);
        this.controls.target.set(...o); this.ortho.position.set(...o.map((v, i) => v + P.n[i] * 100));
      } else if (plan) {
        const z = (this.modeOpts.level?.z ?? 0) * MM;
        this.ortho.position.set(c.x, c.y, z + 100);
        this.controls.target.set(c.x, c.y, z);
      } else {
        const y = (this.modeOpts.grid?.at ?? c.y / MM) * MM;
        this.ortho.position.set(c.x, y - 100, c.z);
        this.controls.target.set(c.x, y, c.z);
      }
      this.orthoSpan = P ? [S.w * MM, Math.max(S.h * MM, 1)] : plan ? [size.x, size.y] : [size.x, Math.max(size.z, 1)];
      this.fitOrtho(true);
    }
    this.controls.update();
    this.render();
    this.updateHover();
  }
  fitOrtho(reset) {
    if (!this.orthoSpan) return;
    const host = this.canvas.parentElement;
    const aspect = Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight);
    const [w, h] = this.orthoSpan;
    const half = Math.max(w / aspect, h) / 2 * 1.15 + 0.5;
    this.ortho.left = -half * aspect; this.ortho.right = half * aspect; this.ortho.top = half; this.ortho.bottom = -half;
    if (reset) this.ortho.zoom = 1;
    this.ortho.near = -1000; this.ortho.far = 1000;
    this.ortho.updateProjectionMatrix();
  }

  /** Brings a model point (mm) to the middle of the view, close up (a clash, D15). */
  focusPoint(p, span = 3000) {
    const c = new THREE.Vector3(p[0] * MM, p[1] * MM, p[2] * MM);
    if (this.mode === '3d') {
      const dir = this.persp.position.clone().sub(this.controls.target).normalize();
      this.controls.target.copy(c);
      this.persp.position.copy(c).addScaledVector(dir, span * MM);
    } else {
      const off = this.ortho.position.clone().sub(this.controls.target);
      this.controls.target.copy(c);
      this.ortho.position.copy(c).add(off);
      const [w, h] = this.orthoSpan || [1, 1];
      this.ortho.zoom = Math.max(1, Math.max(w, h) / (span * MM));
      this.ortho.updateProjectionMatrix();
    }
    this.controls.update();
    this.render();
  }

  /** Screen position (CSS px within the canvas) of a model point (mm). */
  toScreen(p) {
    const v = new THREE.Vector3(p[0] * MM, p[1] * MM, p[2] * MM).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height, behind: v.z > 1 };
  }

  /**
   * PERF.81: toScreen for many points at once. toScreen made a Vector3 and read the canvas rectangle (a layout read) for EVERY point, so
   * one pointer move over a few thousand grid nodes did that a few thousand times. This reads the rectangle once and reuses one vector;
   * the arithmetic is the same two matrix steps, so every answer is the same number.
   */
  screenFn() {
    const r = this.canvas.getBoundingClientRect(), w = r.width, h = r.height, cam = this.camera, v = new THREE.Vector3();
    return (p) => {
      v.set(p[0] * MM, p[1] * MM, p[2] * MM).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
      return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, behind: v.z > 1 };
    };
  }

  nearestNode(px, py, touch = false) {
    if (this.pointPick) return this.pointPick(px, py, touch);   // MW.1513: the bar tool picks faces, edges and ends
    if (this.snapper) return this.snapper(px, py, touch);   // snap-ui.js
    if (this.free) return this.freePoint(px, py, touch);   // FX.852: a point anywhere on a plane
    let best = null, bd = touch ? SNAP_TOUCH : SNAP_PX;
    const toScreen = this.screenFn();   // PERF.81
    for (const n of this.activeNodes()) {
      const s = toScreen(n.p);
      if (s.behind) continue;
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < bd) { bd = d; best = n; }
    }
    return this.refSnap(px, py, best, bd, touch);
  }
  /** A point of a background (ref-view.js) when it is nearer to the pointer than the grid node found. */
  refSnap(px, py, best, bd, touch) { const s = this.nearerRef(this.refLayer?.snap(px, py, touch ? 26 : undefined), this.modelLayer?.snap(px, py, touch ? 26 : undefined)) || (best ? null : this.cloudLayer?.snap(px, py, touch ? 26 : undefined)); return s && (!best || s.d < bd - 3) ? s : best; }

  /** Of a point of a background and one of a reference model (rmod-view.js), the one nearer to the pointer; a corner before a place along an edge. */
  nearerRef(a, b) { if (!a || !b) return a || b || null; const on = (s) => (s.kind === 'on' ? 6 : 0); return b.d + on(b) < a.d + on(a) ? b : a; }

  /** FX.852: the point under the pointer on this.free's plane { n, p, step }: a grid node there when close, else rounded to the step. */
  freePoint(px, py, touch = false) {
    const { n, p, step } = this.free, k = n.findIndex((v) => Math.abs(v) > 0.5);
    let best = null, bd = touch ? SNAP_TOUCH : SNAP_PX;
    const toScreen = this.screenFn();   // PERF.81
    for (const nd of this.nodeList || []) {
      if (Math.abs(nd.p[k] - p[k]) > 0.5) continue;
      const s = toScreen(nd.p), d = Math.hypot(s.x - px, s.y - py);
      if (!s.behind && d < bd) { bd = d; best = nd; }
    }
    { const s = this.refSnap(px, py, best, bd, touch); if (s && Math.abs(s.p[k] - p[k]) < 0.5) best = s; }
    if (best) return best;
    const r = this.canvas.getBoundingClientRect();
    const hit = this.rayPlane({ x: px, y: py, w: r.width, h: r.height }, n, p);
    if (!hit) return null;
    return { p: hit.map((v, i) => (i === k ? p[i] : Math.round(v / step) * step + 0)), free: true };
  }
  updateHover() {
    if (this.partPick) { if (this.hoverNode) this.setHover(null); this.partPick.move(this.lastPointer); return; }
    if (!this.placing || !this.lastPointer) { this.setHover(null); return; }
    this.setHover(this.nearestNode(this.lastPointer.x, this.lastPointer.y));
  }
  setHover(node) {
    const same = (a, b) => (a && b ? a.p.join() === b.p.join() : a === b);
    if (!same(node, this.hoverNode)) { this.hoverNode = node; this.onHoverNode(node); }
    this.drawOverlay();
  }
  drawOverlay() {
    this.clearGroup(this.overlay);
    // MW.1513: the bars the bar tool would make, and the point under the pointer
    for (const list of this.pointPick && this.preview || []) {
      if (list.length < 2) continue;
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(list.map(v3)), this.mats.handLine || (this.mats.handLine = new THREE.LineBasicMaterial({ color: 0xe67e22, depthTest: false, transparent: true })));
      l.renderOrder = 23; this.overlay.add(l);
    }
    if (this.pointPick && this.hoverNode) {
      const m = new THREE.Points(new THREE.BufferGeometry().setFromPoints([v3(this.hoverNode.p)]), new THREE.PointsMaterial({ color: 0xe67e22, size: 9, sizeAttenuation: false, depthTest: false, transparent: true }));
      m.renderOrder = 24; this.overlay.add(m);
    }
    if (this.workPlane) drawWorkPlane(this);
    if (this.placing && this.hoverNode?.ref && !this.free && !this.pointPick) {   // a point of a background: a small mark, so that the lines around it are seen
      const m = this.mats.refSnap || (this.mats.refSnap = new THREE.PointsMaterial({ color: new THREE.Color(this.colors.pick), size: 11, sizeAttenuation: false, depthTest: false, transparent: true, opacity: 0.85 })), s = new THREE.Points(new THREE.BufferGeometry().setFromPoints([v3(this.hoverNode.p)]), m);
      s.renderOrder = 20; this.overlay.add(s);
    } else if (this.placing && this.hoverNode && !this.free && !this.pointPick && this.hoverNode.kind && this.hoverNode.kind !== 'grid') {   // on the steel: a dot that keeps its size on the screen
      const d = new THREE.Points(new THREE.BufferGeometry().setFromPoints([v3(this.hoverNode.p)]), new THREE.PointsMaterial({ color: this.mats.hover.color, size: 12, sizeAttenuation: false, depthTest: false }));
      d.renderOrder = 21; this.overlay.add(d);
    } else if (this.placing && this.hoverNode && !this.free && !this.pointPick) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(140, 16, 12), this.mats.hover);
      s.position.set(...this.hoverNode.p);
      s.renderOrder = 20;
      this.overlay.add(s);
    }
    if (this.placing && this.free) this.drawSketch();   // FX.852
    const cuts = this.splitMarks?.();   // edit-ui.js: Start, End and the cuts of members about to be split
    for (const c of this.cornerMarks?.at || []) { const l = this.label(c.text, c.p, 'center', this.cornerMarks.size); l.renderOrder = 21; l.material.depthTest = false; this.overlay.add(l); }
    for (const c of cuts?.at || []) {   // words of one size on the screen, just past the end they name, however near or far it is
      const l = this.label(c.text, c.p, 'center', 100), wide = l.scale.x / l.scale.y; l.renderOrder = 25; l.frustumCulled = false; this.overlay.add(l);
      l.onBeforeRender = (r, s, cam) => {
        const k = (cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom : 2 * cam.position.distanceTo(v3(c.p).multiplyScalar(MM)) * Math.tan(cam.fov * Math.PI / 360)) / MM / (this.canvas.clientHeight || 1);   // mm to a pixel: the camera is in the units of the scene
        l.scale.set(24 * k * wide, 24 * k, 1); l.position.set(...c.p.map((v, i) => v + c.out[i] * k * (6 + 12 * wide))); l.updateMatrixWorld();
      };
    }
    if (cuts?.lines.length) { const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cuts.lines.map(v3)), this.mats.markLine); l.renderOrder = 24; this.overlay.add(l); }
    if (this.previewFill) this.drawFaces(this.previewFill.quads, this.previewFill.mark);
    if (this.previewFill?.path) this.drawPath(this.previewFill.path);
    if (this.preview?.length) { const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(this.preview.flatMap(([a, b]) => [v3(a), v3(b)])), this.previewFill?.mark ? this.mats.markLine : this.mats.rubber); l.computeLineDistances(); l.renderOrder = 20; this.overlay.add(l); }
    if (this.placing && this.ghost && this.hoverNode) {
      const o = this.hoverNode.p;
      const pts = this.ghost.flatMap(([a, b]) => [v3([a[0] + o[0], a[1] + o[1], a[2] + o[2]]), v3([b[0] + o[0], b[1] + o[1], b[2] + o[2]])]);
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), this.mats.rubber);
      l.computeLineDistances();
      l.renderOrder = 20;
      this.overlay.add(l);
    }
    if (this.partDrag?.moved) {
      const o = this.partDrag.offset;
      const oa = this.partDrag.endOnly ? [0, 0, 0] : o;
      const pts = this.partDrag.ghost.flatMap(([a, b]) => [v3([a[0] + oa[0], a[1] + oa[1], a[2] + oa[2]]), v3([b[0] + o[0], b[1] + o[1], b[2] + o[2]])]);
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), this.mats.rubber);
      l.computeLineDistances();
      l.renderOrder = 20;
      this.overlay.add(l);
      if (this.partDrag.node) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(140, 16, 12), this.mats.hover);
        s.position.set(...this.partDrag.node);
        s.renderOrder = 20;
        this.overlay.add(s);
      }
    }
    if (this.placing && this.rubberFrom) {
      const to = this.hoverNode ? this.hoverNode.p : null;
      const a = new THREE.Mesh(new THREE.SphereGeometry(110, 16, 12), this.mats.hover);
      a.position.set(...this.rubberFrom);
      this.overlay.add(a);
      if (to) {
        const geo = new THREE.BufferGeometry().setFromPoints([v3(this.rubberFrom), v3(to)]);
        const l = new THREE.Line(geo, this.mats.rubber);
        l.computeLineDistances();
        l.renderOrder = 20;
        this.overlay.add(l);
      }
    }
    // MW.631: a grip on each lap of the selected concrete element (the one being dragged follows the pointer)
    if (this.lapGrips) {
      const gm = this.mats.lapGrip || (this.mats.lapGrip = new THREE.MeshBasicMaterial({ color: 0xe67e22, depthTest: false })), gh = this.mats.lapGripOn || (this.mats.lapGripOn = new THREE.MeshBasicMaterial({ color: 0xc0392b, depthTest: false }));
      for (const g of this.lapGrips.list()) {
        const on = this.lapDrag && this.lapDrag.g.key === g.key;
        const sp = new THREE.Mesh(new THREE.SphereGeometry(g.r || 120, 14, 10), on ? gh : gm);
        sp.position.set(...(on ? this.lapDrag.p : g.p)); sp.renderOrder = 22; sp.userData.lapGrip = g.key; this.overlay.add(sp);
      }
    }
    // FX.1358: a grip on each corner of the selected plate, and the shape it is being dragged to
    if (this.cornerGrips) {
      const list = this.cornerGrips.list();
      if (list.length) {
        if (!this.mats.cornerGrip) this.mats.cornerGrip = new THREE.PointsMaterial({ color: 0xe67e22, size: 9, sizeAttenuation: false, depthTest: false, transparent: true });
        this.mats.markGrip ||= this.mats.cornerGrip.clone(); this.mats.markGrip.clippingPlanes = null;   // an opening's grips show in plan also when it is above the cut
        for (const [own, mat] of [[(g) => !g.rc && !g.gw && !g.cv, this.mats.cornerGrip], [(g) => g.rc || g.gw || g.cv, this.mats.markGrip]]) {
          const at = list.filter(own).map((g) => v3(g.p)); if (!at.length) continue;
          const pts = new THREE.Points(new THREE.BufferGeometry().setFromPoints(at), mat);
          pts.renderOrder = 24; this.overlay.add(pts);
        }
      }
      if (this.cornerDrag?.loop) {
        const { loop, g } = this.cornerDrag, mark = !!(g.rc || g.gw || g.cv);   // an opening of a concrete wall or slab, the top of a wall, a generic wall (loop.quads: faces that fill an outline with corners pointing inward)
        if (mark) this.drawFaces(loop.quads || [loop], true);
        const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(this.cornerDrag.loop.map(v3)), mark ? this.mats.markLine : this.mats.rubber);
        l.computeLineDistances(); l.renderOrder = 24; this.overlay.add(l);
      }
    }
    // a grip on each end of the one selected member (its dragged end follows the pointer)
    if (this.endGrips) {
      const gs = this.endGrips.list();
      if (gs.length) {
        const held = this.partDrag?.moved && this.partDrag.grip;
        const at = gs.map((g) => (held && held.key === g.key ? g.p.map((v, i) => v + this.partDrag.offset[i]) : g.p));
        if (!this.mats.endGrip) this.mats.endGrip = new THREE.PointsMaterial({ color: 0x2e86de, size: 11, sizeAttenuation: false, depthTest: false, transparent: true });
        const pts = new THREE.Points(new THREE.BufferGeometry().setFromPoints(at.map((p) => v3(p))), this.mats.endGrip);
        pts.renderOrder = 24;
        this.overlay.add(pts);
      }
    }
    this.drawCranes();
    this.drawSpotWelds();
    this.drawHandWelds();
    this.drawEdgeWelds();
    this.render();
  }

  /** Faces of four corners or more with no corner pointing inward, see-through, over everything. */
  drawFaces(quads, mark) {
    if (!quads?.length) return;
    const m = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(quads.flatMap((q) => q.slice(2).flatMap((_, i) => [0, i + 1, i + 2].map((k) => v3(q[k]))))), mark ? this.mats.markFill : this.mats.fill);
    m.renderOrder = 19; this.overlay.add(m);
  }

  /** The welds put in by hand (hand-weld-ui.js marks): each stretch as a rod of the weld's size, with a thin line over it that shows from afar; one with no weld made in red; the lines to choose from while placing. */
  drawHandWelds() {
    if (!this.handWelds?.length) return;
    const M = this.mats, put = (obj, order) => { obj.renderOrder = order; this.overlay.add(obj); };
    M.hweld ||= { made: 0xb9770e, bad: 0xd7263d, on: 0x2e86de, choice: 0x1e8449 };
    const by = new Map(), up = new THREE.Vector3(0, 1, 0);
    for (const w of this.handWelds) {
      const key = w.choice ? (w.on ? 'on' : 'choice') : w.on ? 'on' : w.bad ? 'bad' : 'made', g = by.get(key) || { pts: [], rods: [], dots: [] };
      by.set(key, g);
      for (const p of w.dots || []) g.dots.push(v3(p));
      if (w.no) { const l = this.bubble(w.no, w.at); l.scale.set(w.tall, w.tall, 1); l.renderOrder = 25; this.overlay.add(l); }   // its number in the list of places
      for (const line of w.lines) for (let i = 0; i + 1 < line.length; i++) { const a = v3(line[i]), b = v3(line[i + 1]); if (a.distanceTo(b) < 0.05) continue; g.pts.push(a, b); g.rods.push([a, b, w.on ? w.r + 2 : w.r]); }
    }
    for (const [key, g] of by) {
      const color = M.hweld[key], over = key !== 'made';
      if (g.pts.length) put(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(g.pts), M['hwLine-' + key] ||= new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: over ? 1 : 0.65 })), 22);
      if (g.dots.length) put(new THREE.Points(new THREE.BufferGeometry().setFromPoints(g.dots), M['hwDot-' + key] ||= new THREE.PointsMaterial({ color, size: 10, sizeAttenuation: false, depthTest: false, transparent: true })), 24);
      if (!g.rods.length || g.rods.length > 5000) continue;
      const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), M['hwRod-' + key] ||= new THREE.MeshBasicMaterial({ color, depthTest: !over, transparent: over, opacity: over ? 0.8 : 1 }), g.rods.length), m = new THREE.Matrix4();
      g.rods.forEach(([a, b, r], i) => { const d = b.clone().sub(a), l = d.length(); rods.setMatrixAt(i, m.compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.divideScalar(l)), new THREE.Vector3(r, l, r))); });
      put(rods, 21);
    }
  }
  /** How far a point (mm) is in front of the camera, along where it looks (mm). */
  depthOf(p) { const d = this.camera.getWorldDirection(new THREE.Vector3()); return new THREE.Vector3(p[0] * MM, p[1] * MM, p[2] * MM).sub(this.camera.position).dot(d) / MM; }

  /** FX.1358: each fillet weld along a plate edge as a red line with a mark at both ends. */
  drawEdgeWelds() {
    if (!this.edgeWelds?.length) return;
    const pairs = [], ends = [];
    for (const l of this.edgeWelds) { for (let i = 1; i < l.length; i++) pairs.push(v3(l[i - 1]), v3(l[i])); ends.push(v3(l[0]), v3(l[l.length - 1])); }
    if (!this.mats.edgeWeld) { this.mats.edgeWeld = new THREE.LineBasicMaterial({ color: 0xc0392b, depthTest: false, transparent: true }); this.mats.edgeEnd = new THREE.PointsMaterial({ color: 0xc0392b, size: 6, sizeAttenuation: false, depthTest: false, transparent: true }); }
    const a = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pairs), this.mats.edgeWeld), b = new THREE.Points(new THREE.BufferGeometry().setFromPoints(ends), this.mats.edgeEnd);
    a.renderOrder = b.renderOrder = 23;
    this.overlay.add(a, b);
  }

  /** MW.659: each spot weld as a round mark that keeps its size on screen, named while there are few enough to read. */
  drawSpotWelds() {
    if (!this.spotWelds?.length) return;
    const geo = new THREE.BufferGeometry().setFromPoints(this.spotWelds.map((s) => v3(s.p)));
    if (!this.mats.spot) this.mats.spot = new THREE.PointsMaterial({ color: 0xc0392b, size: 9, sizeAttenuation: false, depthTest: false, transparent: true });
    const pts = new THREE.Points(geo, this.mats.spot);
    pts.renderOrder = 23;
    this.overlay.add(pts);
    if (this.spotWelds.length <= 60) for (const s of this.spotWelds) if (s.label) { const l = this.label(s.label, [s.p[0], s.p[1], s.p[2] + 300], 'center', 340); l.renderOrder = 23; l.material.depthTest = false; this.overlay.add(l); }
  }

  /**
   * FX.1098: the Erection tab's cranes: the mast up to the highest hook, a small square at that height, the working radius (the chart's last
   * radius) as a dashed ring on the ground, the center, and the crane's name; and the movie's frame (boom, hook line, the load) when it plays.
   */
  drawCranes() {
    const COL = [0xc0392b, 0x2471a3, 0x1e8449, 0xb9770e];
    const top = this.box && !this.box.isEmpty() ? this.box.max.z : 3000;
    (this.cranes || []).forEach((c, i) => {
      const col = COL[i % COL.length], [x, y] = c.at, hh = c.hookHeight > 0 ? c.hookHeight : top + 3000;
      const solid = new THREE.LineBasicMaterial({ color: col, depthTest: false });
      const add = (obj, ord = 19) => { obj.renderOrder = ord; this.overlay.add(obj); return obj; };
      add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([v3([x, y, 0]), v3([x, y, hh])]), solid));
      const q = 500;   // the highest hook: a square at that height, and a short cross on the ground at the center
      add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([v3([x - q, y - q, hh]), v3([x + q, y - q, hh]), v3([x + q, y + q, hh]), v3([x - q, y + q, hh])]), solid));
      add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([v3([x - 900, y, 0]), v3([x + 900, y, 0]), v3([x, y - 900, 0]), v3([x, y + 900, 0])]), solid));
      if (c.reach > 0) {
        const pts = []; for (let k = 0; k < 96; k++) { const a = k / 96 * Math.PI * 2; pts.push(v3([x + c.reach * Math.cos(a), y + c.reach * Math.sin(a), 0])); }
        const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: col, dashSize: 300, gapSize: 200, depthTest: false }));
        ring.computeLineDistances(); add(ring);
      }
      const lab = this.label(c.name || ('Crane ' + (i + 1)), [x, y, hh + 700], 'center', 340);
      lab.renderOrder = 21; lab.material.depthTest = false; this.overlay.add(lab);
    });
    if (this.movie?.segs?.length) {
      const pts = this.movie.segs.flatMap(([a, b]) => [v3(a), v3(b)]);
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe67e22, depthTest: false }));
      l.renderOrder = 22; this.overlay.add(l);
    }
  }

  /** FX.852: the outline being drawn: its corners as dots of a fixed screen size, its edges, and a dashed edge to the pointer. */
  drawSketch() {
    const pts = this.sketch || [], to = this.hoverNode ? this.hoverNode.p : null;
    this.drawPath(pts);
    if (to) this.drawPath([to], 11);
    if (to && pts.length) this.drawPath([pts[pts.length - 1], to], 0);
  }
  /** A line through these places, with dots of a fixed screen size on them (size 0: none). */
  drawPath(list, size = 8) {
    const pts = list.map(v3), color = this.mats.hover.color;
    if (size && pts.length) { const m = new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), new THREE.PointsMaterial({ color, size, sizeAttenuation: false, depthTest: false })); m.renderOrder = 21; this.overlay.add(m); }
    if (pts.length > 1) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, depthTest: false })); l.renderOrder = 20; this.overlay.add(l); }
  }

  /** The part under a canvas point (CSS px) and where the ray meets it (mm), clipping respected. only(ref, material) → may it be taken: a concrete element's bars have its ref too, and only the material ('concrete', 'bar') tells them apart. mat: look at what is of that material only, or of those mat(material) is true for (a pointer that moves asks again and again). */
  pickRef(l, only = null, mat = null) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(l.x / l.w * 2 - 1, -(l.y / l.h) * 2 + 1), this.camera);
    const planes = this.clipPlanes;
    const hits = ray.intersectObjects(mat ? this.pickables.filter((o) => (typeof mat === 'function' ? mat(o.userData.mat) : o.userData.mat === mat)) : this.pickables, false).filter((h) => (h.object.visible || h.object.userData.far) && planes.every((pl) => pl.distanceToPoint(h.point) >= 0));
    if (this.debugPick) this.lastHits = hits.map((h) => ({ mat: h.object.userData.mat, ref: h.object.userData.refs ? h.object.userData.refs[h.batchId] : h.object.userData.ref, batchId: h.batchId, d: h.distance, p: [h.point.x / MM, h.point.y / MM, h.point.z / MM] }));   // for tests
    // solid steel before see-through concrete, then the generic walls, and a reference picture (under everything) last
    const rank = (o) => (o.userData.mat === 'picture' ? 3 : o.userData.mat === 'masonry' || String(o.userData.mat).startsWith('gwall-') ? 2 : o.userData.mat === 'concrete' ? 1 : 0);
    hits.sort((a, b) => rank(a.object) - rank(b.object) || a.distance - b.distance);
    const refOf = (q) => (q.object.userData.bolts ? null : q.object.userData.refs ? q.object.userData.refs[q.batchId] || null : q.object.userData.ref);
    const h = only ? hits.find((q) => only(refOf(q), q.object.userData.mat)) : hits[0];
    const c = !mat || (typeof mat === 'function' ? mat('cover') : mat === 'cover') ? this.coverLayer?.pick(ray.ray, planes, only) : null, sheet = c && (c.soft ? !h : !h || rank(h.object) > 0 || c.distance < h.distance) ? c : null;
    const m = only ? null : this.modelLayer?.pick(l);   // a piece of a reference model in front of it; one that is see-through only when there is nothing of ours
    if (m && (!(sheet && !sheet.soft) ? !h || rank(h.object) === 3 || (!m.soft && m.t * MM < h.distance) : !m.soft && m.t * MM < sheet.distance)) return { ref: null, point: m.p, model: m };
    if (sheet) return { ref: sheet.ref, point: sheet.p, key: sheet.key, normal: only ? sheet.n.map((v) => v * (sheet.n[0] * ray.ray.direction.x + sheet.n[1] * ray.ray.direction.y + sheet.n[2] * ray.ray.direction.z > 0 ? -1 : 1)) : null };
    if (!h) return { ref: null, point: null };
    // MW.1513: the face's normal, toward the viewer (from the hit triangle)
    let normal = null;
    if (only && h.face) {
      const nm = h.face.normal.clone();
      if (h.object.isBatchedMesh) { const m = new THREE.Matrix4(); h.object.getMatrixAt(h.batchId, m); nm.transformDirection(m); }
      nm.transformDirection(h.object.matrixWorld);
      if (nm.dot(ray.ray.direction) > 0) nm.negate();
      normal = [nm.x, nm.y, nm.z].map((v) => (Math.abs(v) < 1e-6 ? 0 : Math.abs(Math.abs(v) - 1) < 1e-6 ? Math.sign(v) : v));
    }
    let ref;
    if (h.object.userData.bolts) { const b = h.object.userData.bolts[h.instanceId]; ref = b && b.conn ? { kind: 'conn', id: b.also && this.off?.('conn:' + b.conn) ? b.also : b.conn } : b && b.member ? { kind: 'member', id: b.member } : null; }
    else if (h.object.userData.refs) ref = h.object.userData.refs[h.batchId] || null;   // a batch of parts: the instance hit
    else ref = h.object.userData.ref;
    return { ref, point: [h.point.x / MM, h.point.y / MM, h.point.z / MM], normal };
  }

  multiKey(e) { return e.shiftKey || e.ctrlKey || e.metaKey; }

  /** The pointer's ray itself, in millimeters: from o along d. */
  ray(l) {
    const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(l.x / l.w * 2 - 1, -(l.y / l.h) * 2 + 1), this.camera);
    const { origin: o, direction: d } = r.ray; return { o: [o.x / MM, o.y / MM, o.z / MM], d: [d.x, d.y, d.z] };
  }

  /** Where the pointer's ray meets a plane (normal n through p, mm); null when parallel. */
  rayPlane(l, n, p) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(l.x / l.w * 2 - 1, -(l.y / l.h) * 2 + 1), this.camera);
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(v3(n).normalize(), v3(p).multiplyScalar(MM));
    const out = new THREE.Vector3();
    return ray.ray.intersectPlane(pl, out) ? [out.x / MM, out.y / MM, out.z / MM] : null;
  }

  bindPointer() {
    let down = null, win = null, drag = null, long = null;
    const touches = new Set();
    const stopLong = () => { if (long) { clearTimeout(long.timer); long = null; } };
    const local = (e) => { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }; };
    const box = document.createElement('div');
    box.className = 'dc-winsel';
    box.hidden = true;
    this.canvas.parentElement.append(box);
    this.winBox = box;
    // the lasso (W2.4, T.5): a freehand path instead of the rectangle when this.lasso is on (Settings)
    const NS = 'http://www.w3.org/2000/svg';
    const lsvg = document.createElementNS(NS, 'svg');
    lsvg.setAttribute('class', 'dc-lasso');
    lsvg.setAttribute('aria-hidden', 'true');
    const lpath = document.createElementNS(NS, 'path');
    lsvg.append(lpath);
    lsvg.style.display = 'none';
    this.canvas.parentElement.append(lsvg);
    const drawLasso = () => {
      const r = this.canvas.getBoundingClientRect(), pr = this.canvas.parentElement.getBoundingClientRect();
      Object.assign(lsvg.style, { display: 'block', left: (r.left - pr.left) + 'px', top: (r.top - pr.top) + 'px', width: r.width + 'px', height: r.height + 'px' });
      const pts = win.path;
      lpath.setAttribute('d', 'M' + pts.map((q) => q.x.toFixed(1) + ' ' + q.y.toFixed(1)).join(' L') + (win.mode === 'fence' ? '' : ' Z'));
      lsvg.setAttribute('class', 'dc-lasso is-' + (win.mode || 'window'));
    };
    const hideLasso = () => { lsvg.style.display = 'none'; };
    window.addEventListener('keydown', (e) => {
      if (!win || !win.lasso || !win.moved || e.key !== ' ') return;
      e.preventDefault(); e.stopPropagation();
      win.mode = nextMode(win.mode || 'window'); win.fixed = true;
      drawLasso();
    }, true);
    const drawBox = () => {
      const a = win.start, b = win.cur;
      Object.assign(box.style, { left: Math.min(a.x, b.x) + 'px', top: Math.min(a.y, b.y) + 'px', width: Math.abs(b.x - a.x) + 'px', height: Math.abs(b.y - a.y) + 'px' });
      box.classList.toggle('is-crossing', win.mode === 'crossing');
      box.hidden = false;
    };
    let markAt = null;   // the mark of a node that was pressed
    // capture phase: decided before OrbitControls sees the press (a Shift+drag in 3D must not pan)
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const touch = e.pointerType === 'touch'; markAt = null;
      if (touch) { touches.add(e.pointerId); if (touches.size > 1) { stopLong(); down = null; if (drag) this.cancelDrag(); return; } }
      down = { x: e.clientX, y: e.clientY, touch };
      // a long press with one finger: the app's Shift+click (add to the selection or take away)
      stopLong();
      if (touch && !this.placing && this._boxSelect) {
        const l0 = local(e);
        long = { x: e.clientX, y: e.clientY, timer: setTimeout(() => {
          const hit = this.pickRef(l0);
          long = null; down = null;
          if (drag) { drag = null; this.partDrag = null; this.canvas.classList.remove('is-dragging'); this.drawOverlay(); }
          if (hit.ref) this.onLongPress?.(hit.ref);
        }, LONG_MS) };
      }
      if (this.placing || !e.isPrimary) return;
      // MW.631: a press on a lap grip drags that lap along its bar
      if (this.lapGrips && !e.altKey) {   // MW.1410: Shift moves every bar of the layer
        const l = local(e), gs = this.lapGrips.list(), px = touch ? 18 : 10;
        let best = null, bd = px;
        for (const g of gs) { const q = this.toScreen(g.p); if (q.behind) continue; const d = Math.hypot(q.x - l.x, q.y - l.y); if (d <= bd) { bd = d; best = g; } }
        if (best) {
          this.lapDrag = { id: e.pointerId, g: best, start: { x: l.x, y: l.y }, moved: false, delta: 0, p: best.p };
          this.lapGrips.begin?.(best);
          e.stopImmediatePropagation();
          try { this.canvas.setPointerCapture(e.pointerId); } catch { /* fine */ }
          return;
        }
      }
      // FX.1358: a press on a corner of the selected plate drags that corner on the plate's plane
      if (this.cornerGrips && this._boxSelect && !e.shiftKey && !e.altKey) {
        const l = local(e), dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        let best = null, bd = touch ? 18 : 9;
        for (const g of this.cornerGrips.list()) {
          if (Math.abs(dir.x * g.n[0] + dir.y * g.n[1] + dir.z * g.n[2]) < 0.15) continue;   // seen edge on: the press is the part's
          const q = this.toScreen(g.p), d = Math.hypot(q.x - l.x, q.y - l.y);
          if (!q.behind && d <= bd) { bd = d; best = g; }
        }
        if (best) {
          this.cornerDrag = { id: e.pointerId, g: best, start: { x: l.x, y: l.y }, moved: false, loop: null };
          this.cornerGrips.begin?.(best);
          e.stopImmediatePropagation();
          try { this.canvas.setPointerCapture(e.pointerId); } catch { /* fine */ }
          return;
        }
      }
      if (!this._boxSelect) return;
      if (!e.shiftKey && !e.altKey && (markAt = this.nodeMarks.under(local(e), touch))) return;   // a press on a mark: neither the steel under it nor a window
      // a press on an end grip of the selected member: drag that end; a press on a selected part: drag it (and the rest of the selection)
      if ((this.dragParts || this.endGrips) && !e.shiftKey && !e.altKey) {
        const l = local(e);
        let grip = null, bd = touch ? 18 : 10;
        for (const g of this.endGrips?.list() || []) { const q = this.toScreen(g.p); if (q.behind) continue; const d = Math.hypot(q.x - l.x, q.y - l.y); if (d <= bd) { bd = d; grip = g; } }
        const hit = grip ? { ref: null, point: grip.p } : this.pickRef(l);
        const api = grip ? this.endGrips.start(grip) : hit.ref && this.dragParts?.can(hit.ref) ? this.dragParts : null;
        if (api) {
          const got = grip ? api : this.dragParts.start(hit.ref);
          if (got) {
            const vertical = this.mode === '3d' && (e.ctrlKey || e.metaKey);
            const mask = this.mode === 'elevation' ? [1, 0, 1] : vertical ? [0, 0, 1] : [1, 1, 0];
            let n = this.mode === 'elevation' ? [0, 1, 0] : [0, 0, 1];
            if (vertical) { const d = new THREE.Vector3(); this.camera.getWorldDirection(d); n = [d.x, d.y, 0]; if (Math.hypot(n[0], n[1]) < 1e-6) n = [0, 1, 0]; }
            const plane = this.mode === 'elevation' ? (this.modeOpts.grid ? null : this.modeOpts.plane) : this.mode === '3d' && !vertical ? this.workPlane : null; if (plane) n = plane.n;
            drag = { id: e.pointerId, start: { x: l.x, y: l.y }, grab: hit.point, n, mask, plane, points: got.points, ref: hit.ref, moved: false, api: grip ? api : this.dragParts };
            this.partDrag = { ghost: got.ghost, offset: [0, 0, 0], node: null, moved: false, endOnly: !!grip, grip };
            e.stopImmediatePropagation();
            try { this.canvas.setPointerCapture(e.pointerId); } catch { /* fine */ }
            return;
          }
        }
      }
      if (touch || (this.mode === '3d' && !e.shiftKey)) return;    // a finger pans or turns; windows are for the mouse
      const l = local(e);
      win = { start: { x: l.x, y: l.y }, cur: { x: l.x, y: l.y }, mode: null, add: e.shiftKey, id: e.pointerId, moved: false, lasso: !!this.lasso, path: [{ x: l.x, y: l.y }], fixed: false };
      if (this.mode === '3d') e.stopImmediatePropagation();
      try { this.canvas.setPointerCapture(e.pointerId); } catch { /* fine */ }
    }, true);
    this.canvas.addEventListener('pointermove', (e) => {
      const l = local(e);
      if (e.pointerType !== 'touch') this.lastPointer = l;
      if (long && Math.hypot(e.clientX - long.x, e.clientY - long.y) > TAP_TOUCH) stopLong();
      if (this.lapDrag && e.pointerId === this.lapDrag.id) {
        const D = this.lapDrag;
        if (!D.moved && Math.hypot(l.x - D.start.x, l.y - D.start.y) > 3) { D.moved = true; this.canvas.classList.add('is-dragging'); }
        if (!D.moved) return;
        const s0 = this.toScreen(D.g.p), s1 = this.toScreen([D.g.p[0] + D.g.a[0] * 1000, D.g.p[1] + D.g.a[1] * 1000, D.g.p[2] + D.g.a[2] * 1000]);
        const ux = (s1.x - s0.x) / 1000, uy = (s1.y - s0.y) / 1000, uu = ux * ux + uy * uy;
        if (uu < 1e-9) return;   // the bar points at the eye: no way to read a distance
        D.delta = ((l.x - D.start.x) * ux + (l.y - D.start.y) * uy) / uu;
        D.all = e.shiftKey;
        const r = this.lapGrips.move(D.g, D.delta, D.all);
        if (r && r.p) D.p = r.p;
        this.drawOverlay();
        return;
      }
      if (this.cornerDrag && e.pointerId === this.cornerDrag.id) {   // FX.1358
        const D = this.cornerDrag;
        if (!D.moved && Math.hypot(l.x - D.start.x, l.y - D.start.y) > 3) { D.moved = true; this.canvas.classList.add('is-dragging'); }
        if (!D.moved) return;
        const q = this.rayPlane(l, D.g.n, D.g.p);
        if (!q) return;
        D.loop = this.cornerGrips.move(D.g, q);
        this.drawOverlay();
        return;
      }
      if (drag && e.pointerId === drag.id) {
        if (!drag.moved && Math.hypot(l.x - drag.start.x, l.y - drag.start.y) > (e.pointerType === 'touch' ? TAP_TOUCH : TAP_PX)) { drag.moved = true; this.partDrag.moved = true; this.canvas.classList.add('is-dragging'); }
        if (!drag.moved) return;
        const q = this.rayPlane(l, drag.n, drag.grab);
        if (!q) return;
        const raw = [0, 1, 2].map((i) => (drag.mask[i] || drag.plane ? q[i] - drag.grab[i] : 0));
        const nodes = [...this.activeNodes().map((nd) => nd.p), ...(this.refLayer?.near(drag.points.map((p) => p.map((v, i) => v + raw[i])), drag.plane || null) || []), ...(this.modelLayer?.near(drag.points.map((p) => p.map((v, i) => v + raw[i])), drag.plane || null) || [])];
        const r = drag.plane ? snapIn(drag.plane, raw, drag.points, [...nodes, ...(this.dragSpots?.() || [])], this.screenFn(), { px: SNAP_PX }) : snapOffset(raw, drag.points, nodes, this.screenFn(), { mask: drag.mask, px: SNAP_PX });   // PERF.81: one rectangle read, not one per projection
        this.partDrag.offset = r.offset; this.partDrag.node = r.node;
        drag.api.move(r.offset, r.node);
        this.drawOverlay();
        return;
      }
      if (win && e.pointerId === win.id) {
        win.cur = { x: l.x, y: l.y };
        if (!win.moved && Math.hypot(l.x - win.start.x, l.y - win.start.y) > 5) win.moved = true;
        if (win.lasso) {
          win.path.push({ x: l.x, y: l.y });
          if (win.moved) { if (!win.fixed) win.mode = win.mode || lassoMode(win.start, win.cur, 6); drawLasso(); }
          return;
        }
        if (win.moved) { win.mode = lassoMode(win.start, win.cur, 1) || win.mode || 'window'; drawBox(); }
        return;
      }
      if (this.placing) this.updateHover();
    });
    this.canvas.addEventListener('pointerleave', () => { this.lastPointer = null; if (this.placing) this.setHover(null); });
    const endWindow = (e, cancel) => {
      const w = win;
      win = null;
      box.hidden = true;
      hideLasso();
      try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* fine */ }
      if (!cancel && w?.moved && w.lasso) { this.onWindow({ path: thin(w.path, 2), mode: w.mode || 'window', add: w.add, lasso: true }); return true; }
      if (!cancel && w?.moved) { this.onWindow({ path: [w.start, { x: w.cur.x, y: w.start.y }, w.cur, { x: w.start.x, y: w.cur.y }], mode: w.mode || 'window', add: w.add }); return true; }
      return false;
    };
    const endDrag = (e) => {
      const d = drag;
      drag = null;
      const off = this.partDrag?.offset || [0, 0, 0];
      this.partDrag = null;
      this.canvas.classList.remove('is-dragging');
      try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* fine */ }
      this.drawOverlay();
      return { d, off };
    };
    this.canvas.addEventListener('pointercancel', (e) => { touches.delete(e.pointerId); stopLong(); if (this.cornerDrag) { this.cornerDrag = null; this.canvas.classList.remove('is-dragging'); this.cornerGrips?.cancel?.(); this.drawOverlay(); } if (this.lapDrag) { const D = this.lapDrag; this.lapDrag = null; this.canvas.classList.remove('is-dragging'); this.lapGrips?.cancel?.(D.g); this.drawOverlay(); } if (win) endWindow(e, true); if (drag) { const { d } = endDrag(e); d.api?.cancel(); } down = null; });
    /** Esc while dragging a window: drop it. */
    this.cancelWindow = () => { if (!win) return false; win = null; box.hidden = true; hideLasso(); return true; };
    /** FX.1358: Esc while dragging a plate corner: nothing was changed yet. */
    this.cancelCorner = () => { if (!this.cornerDrag) return false; this.cornerDrag = null; this.canvas.classList.remove('is-dragging'); this.cornerGrips?.cancel?.(); this.drawOverlay(); return true; };
    /** Esc while dragging parts: put them back (nothing was changed yet). */
    this.cancelDrag = () => { if (!drag) return false; const api = drag.api; drag = null; this.partDrag = null; this.canvas.classList.remove('is-dragging'); this.drawOverlay(); api?.cancel(); return true; };
    this.canvas.addEventListener('pointerup', (e) => {
      touches.delete(e.pointerId);
      stopLong();
      if (this.lapDrag && e.pointerId === this.lapDrag.id) {
        const D = this.lapDrag; this.lapDrag = null; down = null;
        this.canvas.classList.remove('is-dragging');
        try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* fine */ }
        if (D.moved) this.lapGrips.end(D.g, D.all); else this.lapGrips.cancel?.(D.g);
        this.drawOverlay();
        return;
      }
      if (this.cornerDrag && e.pointerId === this.cornerDrag.id) {   // FX.1358
        const D = this.cornerDrag; this.cornerDrag = null; down = null;
        this.canvas.classList.remove('is-dragging');
        try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* fine */ }
        if (D.moved) this.cornerGrips.end(D.g); else this.cornerGrips.cancel?.(D.g);
        this.drawOverlay();
        return;
      }
      if (drag && e.pointerId === drag.id) {
        const { d, off } = endDrag(e);
        down = null;
        if (d.moved) { if (off.some((v) => v !== 0)) d.api.end(off); else d.api.cancel(); }
        else if (d.ref) { const l = local(e); this.onPick((!this.multiKey(e) && this.weldAt?.(l, this.pickRef(l))) || d.ref, e, d.ref.kind === 'cover' ? this.pickRef(l) : undefined); }    // a press without a drag is a click
        else d.api.cancel?.(true);                // a click on a grip: nothing
        return;
      }
      if (win && e.pointerId === win.id && endWindow(e, false)) { down = null; return; }
      if (e.button !== 0 || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > (down.touch ? TAP_TOUCH : TAP_PX)) { down = null; return; }
      const touch = down.touch;
      down = null;
      const l = local(e);
      this.lastPointer = touch ? null : l; this.lastTap = touch ? l : null;   // a finger leaves no pointer behind, only the place of its tap (rc-place-ui.js)
      if (this.partPick) { this.partPick.click(this.pickRef(l), l); return; }
      if (markAt) { const k = markAt; markAt = null; this.nodeMarks.onPick?.(k); return; }
      if (this.placing) {
        const n = this.nearestNode(l.x, l.y, touch);
        if (n) this.onNode(n);
        return;
      }
      const hit = this.pickRef(l);
      this.onPick((!this.multiKey(e) && this.weldAt?.(l, hit)) || hit.ref, e, hit);
    });
  }

  /** A double click on a connection, or in its box, opens it. */
  openConnAt(e) {
    if (this.placing || this.partPick) return;
    const r = this.canvas.getBoundingClientRect(), l = { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }, id = this.connBoxes.under(l, this.pickRef(l), MM);
    if (id) { e.preventDefault(); this.onOpenConn(id); }
  }

  snapshot() { this.trueCuts.finish(); this.renderNow(); return this.canvas.toDataURL('image/png'); }
}

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
/** Bolt hardware, in bolt diameters: the hexagon's corner radius (1.6 d across flats), the heights of a head and a nut, a washer's thickness. */
const HEX_R = 0.8 / Math.cos(Math.PI / 6), HEAD_H = 0.65, NUT_H = 0.9, WASHER_T = 0.18;
/** A prism of n sides, radius r and height 1 standing on y = 0, flat faced, without the face it stands on (it is against the steel, never seen). */
function seated(r, n) {
  const g = new THREE.CylinderGeometry(r, r, 1, n).toNonIndexed(), p = g.getAttribute('position'), keep = [];
  for (let i = 0; i < p.count; i += 3) if (!(p.getY(i) < 0 && p.getY(i + 1) < 0 && p.getY(i + 2) < 0)) for (let k = i; k < i + 3; k++) keep.push(p.getX(k), p.getY(k) + 0.5, p.getZ(k));
  g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  out.computeVertexNormals();
  return out;
}
/** Over this many bolts shown, heads, nuts and washers are left out (plain cylinders, as before): the extra triangles would be felt. */
export const BOLT_DETAIL_MAX = 25000;
const BOLT_NUMS = 15;
/** A bolt's numbers that place it and its nut (head, axis, diameter, length, grip, projection, leveling nut, washers over slots, true sizes), BOLT_NUMS a bolt: an update sets again only the bolts whose numbers moved (0.11 PERF.36). */
/** Where a bolt's shank stands, as the matrix of a bar of diameter 1 along +y from 0 to 1. */
const BQ = new THREE.Quaternion(), BY = new THREE.Vector3(0, 1, 0), BS = new THREE.Vector3();
const boltPlace = (b, m) => m.compose(v3(b.head), BQ.setFromUnitVectors(BY, v3(b.axis)), BS.set(b.d, b.length, b.d));
function boltNumbers(bolts) {
  const out = new Float64Array(bolts.length * BOLT_NUMS);
  bolts.forEach((b, i) => { const k = i * BOLT_NUMS; out[k] = b.head[0]; out[k + 1] = b.head[1]; out[k + 2] = b.head[2]; out[k + 3] = b.axis[0]; out[k + 4] = b.axis[1]; out[k + 5] = b.axis[2]; out[k + 6] = b.d; out[k + 7] = b.length; out[k + 8] = b.grip || 0; out[k + 9] = b.proj || 0; out[k + 10] = b.level || 0; out[k + 11] = b.pack?.head || 0; out[k + 12] = b.pack?.nut || 0; const H = hardware(b); if (H) { out[k + 13] = H.across; out[k + 14] = H.nut; } });
  return out;
}

/** A part's solid in its own frame (u, v, x) — the profile extruded along +z, copes cut by splitting the length. */
/** A copy of triangle-soup positions (x y z ...) moved by the matrix m. */
function transformed(src, m) {
  const e = m.elements, out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    const x = src[i], y = src[i + 1], z = src[i + 2];
    out[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  return out;
}

/** A rolled, conical or twisted plate (shell.js): its pieces, shaded smooth where the plate runs on. */
function formedGeometry(p) {
  const { pos, nor } = shellShaded(p), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
export function partGeometry(p) {
  if (p.shell) return formedGeometry(p);   // shell.js
  if (p.outline) return shapedGeometry(p);   // FX.852
  if (slotsOf(p).length) return slottedGeometry(p);
  const pr = p.profile, L = p.length;
  const copes = p.cuts.filter((c) => c.kind === 'cope');
  const cuts = new Set([0, L]);
  for (const c of copes) cuts.add(c.end === 'start' ? Math.min(c.length, L) : Math.max(L - c.length, 0));
  for (const c of copes) if (copeSloped(c)) for (let k = 1; k < 4; k++) cuts.add(c.end === 'start' ? c.length * k / 4 : L - c.length * k / 4);   // a cut at an angle: a few pieces, each slid to it
  if (p.bends) for (const x of foldBreaks(p.bends)) if (x > 0 && x < L) cuts.add(x);   // a bent plate: an edge every few degrees of each bend
  const xs = [...cuts].sort((a, b) => a - b);
  const geos = [];
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1], b = xs[i];
    if (b - a < 0.01) continue;
    const mid = (a + b) / 2;
    let loops = pr.loops;
    const slides = [];   // copes cut at an angle: the cut's line at the middle, slid to where the cut is at each end of the piece
    for (const c of copes) {
      const inCope = c.end === 'start' ? mid < c.length : mid > L - c.length;
      if (!inCope) continue;
      const vAt = (x) => (c.side === 'top' ? 1 : -1) * (pr.depth / 2 - copeDepthAt(c, c.end === 'start' ? x : L - x));
      if (copeSloped(c)) slides.push([vAt(mid), vAt]);
      if (c.side === 'top') loops = loops.map((l, k) => (k === 0 ? clipLoopV(l, vAt(mid), true) : null)).filter((l) => l && l.length);
      else loops = loops.map((l, k) => (k === 0 ? clipLoopV(l, vAt(mid), false) : null)).filter((l) => l && l.length);
    }
    if (!loops.length) continue;
    const shape = new THREE.Shape(loops[0].map(([u, v]) => new THREE.Vector2(u, v)));
    for (const h of loops.slice(1)) shape.holes.push(new THREE.Path(h.map(([u, v]) => new THREE.Vector2(u, v))));
    const at = p.curve ? stations(p.curve, a, b) : null;   // a rolled part: rings close enough to draw the arc
    const g = new THREE.ExtrudeGeometry(shape, { depth: b - a, bevelEnabled: false, steps: at ? at.length - 1 : 1, curveSegments: 1 });
    g.translate(0, 0, a);
    if (at) { const pos = g.attributes.position; for (let j = 0; j < pos.count; j++) pos.setZ(j, at[Math.round((pos.getZ(j) - a) / (b - a) * (at.length - 1))]); }
    if (slides.length) { const pos = g.attributes.position; for (let j = 0; j < pos.count; j++) for (const [v0, vAt] of slides) if (Math.abs(pos.getY(j) - v0) < 1e-3) pos.setY(j, vAt(pos.getZ(j))); pos.needsUpdate = true; g.computeVertexNormals(); }
    geos.push(g);
  }
  const g = geos.length === 1 ? geos[0] : mergeSimple(geos);
  if (p.endCuts) cutEnds(g, p);
  if (p.curve) bendGeometry(g, p);
  if (p.bends) foldGeometry(g, p.bends);
  return g;
}

/** A tube with slots (part-cuts.js): the faces of its surface as they are, flat shaded. */
function slottedGeometry(p) {
  const S = shellOf(p), out = [], put = (q) => out.push(q[1], q[2], q[0]);   // [x, u, v] → (u, v, x)
  for (const s of S.sides) for (const tri of sideTriangles(s)) tri.forEach(put);
  for (const c of S.caps) {
    const ring = (l) => l.map((q) => new THREE.Vector2(q[1], q[2])), all = c.loops.flat();
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring(c.loops[0]), c.loops.slice(1).map(ring))) {
      const a = all[i], b = all[j], d = all[k], up = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]) > 0;
      (up === c.dir > 0 ? [a, b, d] : [a, d, b]).forEach(put);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

/** A bent plate (bend.js): every vertex of the flat plate moved to where the bends put it. */
function foldGeometry(g, L) {
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const [v, x] = formedAt(L, pos.getY(i), pos.getZ(i)); pos.setY(i, v); pos.setZ(i, x); }
  pos.needsUpdate = true;
  g.computeVertexNormals();
}

/** A hole plug's local matrix on a bent plate: its center where the bends put it, turned with the plate. */
export function foldedLocal(L, center, local) {
  const [v, x] = formedAt(L, center[1], center[2]);
  return new THREE.Matrix4().makeTranslation(center[0], v, x).multiply(new THREE.Matrix4().makeRotationX(-foldAt(L, center[2]))).multiply(new THREE.Matrix4().makeTranslation(-center[0], -center[1], -center[2])).multiply(local);
}

/** A twisted wall is not flat: each piece of it (two triangles a b d, b c d of the extrusion) is halved the way that keeps a web as thick as it is. */
function evenHalves(pos) {
  const at = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i)], same = (i, j) => pos.getX(i) === pos.getX(j) && pos.getY(i) === pos.getY(j) && pos.getZ(i) === pos.getZ(j);
  for (let i = 0; i + 5 < pos.count;) {
    if (!same(i + 1, i + 3) || !same(i + 2, i + 5)) { i += 3; continue; }
    const [a, b, c, d] = [i, i + 1, i + 4, i + 2].map(at);
    if (sameWay(a, b, c, d)) [a, b, c, a, c, d].forEach((q, k) => pos.setXYZ(i + k, ...q));
    i += 6;
  }
}

/** A rolled part (curve.js): every vertex of the straight solid moved onto the arc. */
function bendGeometry(g, p) {
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const u = pos.getX(i), v = pos.getY(i); pos.setXYZ(i, ...bendPoint(p.curve, u, v, onCut(p, pos.getZ(i), u, v))); }   // rings past an end cut at an angle stop at it
  if (p.curve.kind === 'helix') evenHalves(pos);
  pos.needsUpdate = true;
  g.computeVertexNormals();
}

/** A hole plug's local matrix on a rolled part: its center on the arc, turned with the section. */
export function bentLocal(c, center, local) {
  const [u, v, x] = bendPoint(c, ...center);
  if (c.kind) {   // several runs, a helix: turned about more than one axis
    const { ex, eu, ev } = axesAt(c, center[2]), M = new THREE.Matrix4().set(eu[1], ev[1], ex[1], 0, eu[2], ev[2], ex[2], 0, eu[0], ev[0], ex[0], 0, 0, 0, 0, 1);
    return new THREE.Matrix4().makeTranslation(u, v, x).multiply(M).multiply(new THREE.Matrix4().makeTranslation(-center[0], -center[1], -center[2])).multiply(local);
  }
  const a = turnAt(c, center[2]);
  const turn = c.axis === 'weak' ? new THREE.Matrix4().makeRotationY(a) : new THREE.Matrix4().makeRotationX(a);
  return new THREE.Matrix4().makeTranslation(u, v, x).multiply(turn).multiply(new THREE.Matrix4().makeTranslation(-center[0], -center[1], -center[2])).multiply(local);
}

/** A shaped plate (FX.852): its outline (x along, y = u) extruded through the thickness, put into the part's (u, v, x) axes. */
function shapedGeometry(p) {
  const t = p.profile.t, vec = (l) => tessellateOutline(l, arcStep(l)).map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(vec(p.outline.pts));
  for (const h of p.outline.inner || []) shape.holes.push(new THREE.Path(vec(h)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, steps: 1, curveSegments: 1 });
  g.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, -t / 2, 1, 0, 0, 0, 0, 0, 0, 1));   // (x, y, depth) → (u = y, v = depth − t/2, x)
  return g;
}

/** Plane-cut ends (mitres, 0.7.1 71.20): the end caps' vertices moved onto the cut faces, so the solid ends on the plane. */
function cutEnds(g, p) {
  const pos = g.attributes.position, L = p.length, tol = 1e-4 + L * 1e-6;   // the geometry has 32 bit numbers: a length such as 989.647238 is not exactly there
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    if (p.endCuts.start && Math.abs(z) < tol) pos.setZ(i, endX(p, 'start', pos.getX(i), pos.getY(i)));
    else if (p.endCuts.end && Math.abs(z - L) < tol) pos.setZ(i, endX(p, 'end', pos.getX(i), pos.getY(i)));
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
}

/** Merges non-indexed/indexed position+normal geometries (avoids pulling in BufferGeometryUtils). */
function mergeSimple(geos) {
  const pos = [], nor = [];
  for (const g0 of geos) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    g0.dispose(); if (g !== g0) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
