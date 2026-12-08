import * as THREE from 'three';
import { mergeVertices } from './vendor/jsm/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from './vendor/jsm/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/jsm/RoomEnvironment.js';

const { smoothstep, clamp, lerp } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FONT = '"IBM Plex Sans JP","Hiragino Sans","Yu Gothic",Meiryo,sans-serif';

// ---------- small modelling kit ----------
const mats = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: .8, ...opts }));
  return mats.get(key);
}
function put(parent, geo, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, typeof material === 'string' ? mat(material) : material);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m;
}
// Box whose bottom sits on y.
function box(parent, w, h, d, c, x, y, z, r = Math.min(w, h, d) * .14) {
  const geo = r > .006 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  return put(parent, geo, c, x, y + h / 2, z);
}
const cyl = (parent, r, h, c, x, y, z, seg = 20, r2 = r) => put(parent, new THREE.CylinderGeometry(r2, r, h, seg), c, x, y + h / 2, z);
const ball = (parent, r, c, x, y, z, detail = 2) => put(parent, new THREE.IcosahedronGeometry(r, detail), c, x, y, z);
function screen(parent, w, h, texture, x, y, z, ry = 0) {
  const m = put(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }), x, y, z, false);
  m.rotation.y = ry; return m;
}
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.redraw = (...a) => { draw(c.getContext('2d'), w, h, ...a); tex.needsUpdate = true; };
  tex.redraw(); return tex;
}
// Floating diorama base: a coloured floor on a thicker slab.
function platform(g, w, d, top, side) {
  box(g, w, .12, d, top, 0, -.12, 0, .04);
  box(g, w - .16, .42, d - .16, side, 0, -.54, 0, .06);
}
function desk(g, w, d, top, x, z, ry = 0, h = .74) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s);
  box(s, w, .05, d, top, 0, h - .05, 0, .015);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(s, .04, h - .05, .04, '#5d6673', sx * (w / 2 - .06), 0, sz * (d / 2 - .06), 0);
  return s;
}
function chair(g, c, x, z, ry = 0) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s);
  box(s, .42, .05, .42, c, 0, .42, 0, .015);
  box(s, .42, .4, .05, c, 0, .47, .2, .015);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(s, .035, .42, .035, '#5d6673', sx * .18, 0, sz * .18, 0);
  return s;
}
function laptop(g, x, y, z, ry = 0, tex) {
  const s = new THREE.Group(); s.position.set(x, y, z); s.rotation.y = ry; g.add(s);
  box(s, .5, .02, .34, '#a7afba', 0, 0, 0, .006);
  const lid = new THREE.Group(); lid.position.set(0, .02, -.16); lid.rotation.x = -.28; s.add(lid);
  box(lid, .5, .32, .015, '#8e97a3', 0, 0, 0, .005);
  if (tex) screen(lid, .46, .28, tex, 0, .16, .009);
  return s;
}
function plant(g, x, z, s = 1) {
  cyl(g, .13 * s, .26 * s, '#c96f4a', x, 0, z, 16, .16 * s);
  for (const [dx, dy, dz, r] of [[0, .42, 0, .16], [.09, .34, .05, .12], [-.08, .36, -.04, .12]]) ball(g, r * s, '#4f8f5b', x + dx * s, dy * s, z + dz * s, 1);
}
function windowFrame(g, w, h, x, y, z, glass, ry = 0) {
  const s = new THREE.Group(); s.position.set(x, y, z); s.rotation.y = ry; g.add(s);
  put(s, new THREE.PlaneGeometry(w, h), glass, 0, 0, 0, false);
  const f = '#f7f4ee';
  box(s, w + .12, .08, .1, f, 0, h / 2, 0, .02); box(s, w + .12, .1, .16, f, 0, -h / 2 - .1, .02, .02);
  box(s, .08, h, .1, f, -w / 2 - .02, -h / 2, 0, .02); box(s, .08, h, .1, f, w / 2 + .02, -h / 2, 0, .02);
  box(s, .05, h, .06, f, 0, -h / 2, 0, .01);
  return s;
}

// ---------- the suitcase (shared by every scene) ----------
const W = 1.5, H = 2.1, D = .86, R = .22;
function groove(x, y) {
  const u = x / .165, d = Math.abs(u - Math.round(u)), across = 1 - smoothstep(d, .08, .2);
  const mx = 1 - smoothstep(Math.abs(x), W / 2 - R - .02, W / 2 - R + .03);
  const my = 1 - smoothstep(Math.abs(y), H / 2 - R - .06, H / 2 - R + .02);
  return .024 * across * mx * my;
}
function shellGeometry() {
  const geo = new THREE.BoxGeometry(W, H, D, 110, 60, 16);
  const p = geo.attributes.position, v = V(), core = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    core.set(clamp(v.x, -W / 2 + R, W / 2 - R), clamp(v.y, -H / 2 + R, H / 2 - R), clamp(v.z, -D / 2 + R, D / 2 - R));
    v.sub(core).setLength(R).add(core);
    if (Math.abs(v.z) > D / 2 - .002) v.z -= Math.sign(v.z) * groove(v.x, v.y);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
  const merged = mergeVertices(geo, 1e-4); merged.computeVertexNormals();
  return merged;
}
function buildSuitcase() {
  const g = new THREE.Group(), inner = new THREE.Group(); inner.position.y = H / 2 + .193; g.add(inner);
  const shell = new THREE.MeshPhysicalMaterial({ color: '#1d3fae', roughness: .42, clearcoat: .35, clearcoatRoughness: .32 });
  const metal = new THREE.MeshStandardMaterial({ color: '#c4cbd6', metalness: 1, roughness: .34 });
  const rubber = mat('#172133', { roughness: .62 });
  put(inner, shellGeometry(), shell);
  for (const y of [.42, -.42]) put(inner, new RoundedBoxGeometry(.045, .22, .17, 3, .018), metal, W / 2 + .016, y, 0);
  const arc = new THREE.CatmullRomCurve3([[-.24, 0], [-.2, .085], [0, .1], [.2, .085], [.24, 0]].map(([x, y]) => V(x, H / 2 + y, .13)));
  put(inner, new THREE.TubeGeometry(arc, 24, .026, 10), rubber);
  for (const x of [-.25, .25]) put(inner, new THREE.CylinderGeometry(.019, .019, .72, 12), metal, x, H / 2 + .34, -.27);
  put(inner, new RoundedBoxGeometry(.62, .085, .085, 3, .035), rubber, 0, H / 2 + .72, -.27);
  for (const x of [-.53, .53]) for (const z of [-.24, .24]) {
    put(inner, new RoundedBoxGeometry(.17, .13, .17, 3, .04), rubber, x, -H / 2 - .01, z);
    const wheel = put(inner, new THREE.CylinderGeometry(.078, .078, .07, 20), rubber, x, -H / 2 - .115, z); wheel.rotation.z = Math.PI / 2;
  }
  // Luggage tag hanging from the top handle.
  const strap = new THREE.CatmullRomCurve3([V(.14, H / 2 + .09, .13), V(.3, H / 2 + .02, .4), V(.38, H / 2 - .05, D / 2 + .05)]);
  put(inner, new THREE.TubeGeometry(strap, 16, .012, 6), mat('#14233a'));
  const tag = put(inner, new RoundedBoxGeometry(.36, .5, .025, 2, .02), mat('#f5c431', { roughness: .6 }), .4, H / 2 - .32, D / 2 + .05);
  tag.rotation.z = .08;
  put(inner, new THREE.PlaneGeometry(.26, .06), mat('#14233a'), .4, H / 2 - .4, D / 2 + .064, false).rotation.z = .08;
  put(inner, new THREE.PlaneGeometry(.2, .04), mat('#14233a'), .39, H / 2 - .48, D / 2 + .064, false).rotation.z = .08;
  g.userData.tag = V(.4, H / 2 + .193 - .32, D / 2 + .05);
  return g;
}

// ---------- airplane ----------
function buildPlane() {
  const g = new THREE.Group(), white = mat('#f5f7fb', { roughness: .45 }), blue = mat('#1d3fae', { roughness: .5 }), grey = mat('#9aa6b8', { roughness: .5 });
  put(g, new THREE.CapsuleGeometry(.3, 2.5, 8, 24), white).rotation.z = Math.PI / 2;
  put(g, new THREE.BoxGeometry(2.6, .06, .612), blue, -.1, -.06, 0);
  const finShape = new THREE.Shape([[-1.0, .1], [-1.62, .1], [-1.86, .8], [-1.6, .8]].map(([x, y]) => new THREE.Vector2(x, y)));
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 });
  finGeo.translate(0, 0, -.025); put(g, finGeo, blue);
  put(g, new RoundedBoxGeometry(.32, .035, 1.05, 2, .015), white, -1.45, .06, 0);
  const wing = put(g, new RoundedBoxGeometry(.62, .045, 3.4, 2, .02), white, .05, -.12, 0);
  for (const z of [-.75, .75]) {
    const e = put(g, new THREE.CylinderGeometry(.11, .13, .46, 18), grey, .22, -.27, z); e.rotation.z = Math.PI / 2;
    put(g, new THREE.CircleGeometry(.1, 18), mat('#2a3445'), .455, -.27, z, false).rotation.y = Math.PI / 2;
  }
  const dark = mat('#22304a', { roughness: .3 });
  for (let x = -1.05; x <= 1.0; x += .19) for (const z of [-.296, .296]) {
    const w = put(g, new THREE.CircleGeometry(.045, 10), dark, x, .07, z, false); w.rotation.y = z > 0 ? 0 : Math.PI;
  }
  const cockpit = put(g, new THREE.BoxGeometry(.12, .08, .4), dark, 1.5, .1, 0, false); cockpit.rotation.z = -.5;
  return g;
}

function cloud(g, x, y, z, s = 1) {
  const m = mat('#ffffff', { roughness: 1 });
  for (const [dx, dy, dz, r] of [[0, 0, 0, .7], [.7, -.1, .1, .5], [-.7, -.15, 0, .5], [.3, .35, -.1, .5], [-.35, .25, .15, .45]]) {
    const b = put(g, new THREE.IcosahedronGeometry(r * s, 2), m, x + dx * s, y + dy * s, z + dz * s, false);
    b.scale.y = .8;
  }
}

// ---------- canvas art (decoration only; readable text lives in HTML) ----------
const ink = '#14233a';
function drawCalendar(x, w, h) {
  x.fillStyle = '#fffdf6'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#dd4a2c'; x.fillRect(0, 0, w, h * .26);
  x.fillStyle = '#fff'; x.font = `700 ${h * .16}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('2017', w / 2, h * .135);
  x.fillStyle = ink;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) {
    x.globalAlpha = r * 7 + c < 31 ? .7 : .15;
    x.fillRect(w * (.1 + c * .116), h * (.36 + r * .12), w * .07, h * .06);
  }
  x.globalAlpha = 1;
}
function drawRows(x, w, h, bg, rows, seed = 1) {
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  let s = seed;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < rows.length; i++) {
    const y = h * (.1 + i * .8 / rows.length), lh = h * .5 / rows.length;
    let cx = w * (.06 + (rows[i].indent || 0) * .05);
    if (rows[i].bg) { x.fillStyle = rows[i].bg; x.fillRect(0, y - lh * .4, w, lh * 1.8); }
    for (const c of rows[i].c) { const len = w * (.08 + rnd() * .2); x.fillStyle = c; x.fillRect(cx, y, len, lh); cx += len + w * .025; if (cx > w * .9) break; }
  }
}
const diffRows = [
  { c: ['#7a8aa6', '#c3cee0'] }, { c: ['#7a8aa6', '#c3cee0', '#c3cee0'], indent: 1 },
  { c: ['#ff9b8f', '#ffd0ca'], indent: 1, bg: 'rgba(221,74,44,.28)' }, { c: ['#8fe0b4', '#c9f2da', '#c9f2da'], indent: 1, bg: 'rgba(28,122,88,.35)' },
  { c: ['#8fe0b4', '#c9f2da'], indent: 2, bg: 'rgba(28,122,88,.35)' }, { c: ['#7a8aa6', '#c3cee0'], indent: 1 },
  { c: ['#7a8aa6', '#c3cee0', '#c3cee0'] }, { c: ['#7a8aa6'], indent: 1 }
];
const codeRows = [
  { c: ['#c792ea', '#82aaff', '#c3cee0'] }, { c: ['#f78c6c', '#c3cee0'], indent: 1 }, { c: ['#82aaff', '#c3e88d', '#c3cee0'], indent: 1 },
  { c: ['#c3cee0', '#ffcb6b'], indent: 2 }, { c: ['#c792ea', '#c3cee0'], indent: 1 }, { c: ['#82aaff', '#c3e88d'], indent: 2 },
  { c: ['#c3cee0'], indent: 1 }, { c: ['#c792ea', '#82aaff'] }, { c: ['#c3e88d', '#c3cee0', '#f78c6c'], indent: 1 }
];
const checks = ['パッチの適用', '報告された入力', '既存のテスト', '長い入力の処理時間', '普段の動作', '本当に完了？'];
function drawChecks(x, w, h, n = 0) {
  x.fillStyle = '#0f1b2a'; x.fillRect(0, 0, w, h);
  x.font = `500 ${h * .075}px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'left';
  for (let i = 0; i < checks.length; i++) {
    const y = h * (.12 + i * .15), last = i === checks.length - 1, on = i < n;
    x.globalAlpha = on ? 1 : .22;
    x.fillStyle = last ? '#ff8a7a' : '#7fd1a3';
    x.fillText(last ? '?' : '✓', w * .07, y);
    x.fillStyle = last ? '#ff8a7a' : '#dfe7f3';
    x.fillText(checks[i], w * .16, y);
  }
  x.globalAlpha = 1;
}
function drawShift(x, w, h) {
  x.fillStyle = '#f7f9fc'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#1d3fae'; x.fillRect(0, 0, w, h * .12);
  const cols = 4, rows = 7, colors = ['#f5c431', '#7fd1a3', '#8fb0ff', '#ffb3a7'];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    x.fillStyle = colors[(r * 3 + c) % 4]; x.globalAlpha = (r + c) % 3 ? .9 : .35;
    x.fillRect(w * (.07 + c * .225), h * (.17 + r * .115), w * .2, h * .09);
  }
  x.globalAlpha = 1;
}
function drawBoard(x, w, h) {
  x.fillStyle = '#16202e'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#ffb547'; x.font = `700 ${h * .17}px "IBM Plex Mono",monospace,${FONT}`; x.textBaseline = 'middle';
  x.fillText('DEPARTURES', w * .05, h * .17);
  x.font = `500 ${h * .13}px "IBM Plex Mono",monospace`;
  for (const [i, t] of ['TOKYO > YOUR TEAM', '2028.04   ON TIME'].entries()) { x.fillStyle = i ? '#ffd88a' : '#ffb547'; x.fillText(t, w * .05, h * (.48 + i * .28)); }
}
function drawSky(x, w, h) {
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7fa6d8'); g.addColorStop(.55, '#f6c79b'); g.addColorStop(1, '#ffe7c4');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,240,210,.9)'; x.beginPath(); x.arc(w * .72, h * .72, h * .09, 0, Math.PI * 2); x.fill();
}

// ---------- scenes ----------
const ORIGINS = [V(0, 0, 0), V(40, 4, 0), V(80, 0, 0), V(120, 0, 0), V(160, 0, 0), V(200, 0, 0), V(240, 0, 0), V(280, 0, 0), V(320, 0, 0)];

function buildWorld(scene, suitcase) {
  const groups = ORIGINS.map(o => { const g = new THREE.Group(); g.position.copy(o); scene.add(g); return g; });
  const live = {};
  const glass = new THREE.MeshBasicMaterial({ color: '#cfe3f5', toneMapped: false });
  const companion = (g, x, z, ry, s = .3) => { const c = suitcase.clone(); c.scale.setScalar(s); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c); return c; };

  // 0 — home in Heilongjiang, winter
  {
    const g = groups[0];
    platform(g, 6, 5, '#c99a6b', '#8a6a4f');
    box(g, 6, 3.2, .16, '#efe6d4', 0, 0, -2.42, .02);
    box(g, .16, 3.2, 5, '#e6dcc8', -2.92, 0, 0, .02);
    windowFrame(g, 1.7, 1.25, 1.35, 1.85, -2.33, glass);
    box(g, 1.7, .05, .12, '#ffffff', 1.35, 1.24, -2.27, .02);
    live.snow = [];
    for (let i = 0; i < 26; i++) {
      const f = put(g, new THREE.CircleGeometry(.025, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 1.35 + (i * .37 % 1.6) - .8, 1.25 + (i * .53 % 1.2), -2.32, false);
      f.userData.speed = .12 + (i % 5) * .03; live.snow.push(f);
    }
    screen(g, .62, .8, canvasTexture(310, 400, drawCalendar), -1.1, 2.0, -2.33);
    put(g, new THREE.CylinderGeometry(1.25, 1.25, .015, 40), mat('#b84a3a'), .1, .008, .3, false).receiveShadow = true;
    desk(g, 1.0, .6, '#a8794f', -1.6, .9, .3, .45);
    box(g, .2, .02, .28, '#7a1f2b', -1.6, .45, .9, .005);
    cyl(g, .06, .11, '#f4f1ea', -1.35, .45, .8, 14);
    plant(g, -2.45, -1.9);
    const s = suitcase; s.scale.setScalar(.55); s.position.set(.35, 0, .3); s.rotation.y = -.35; g.add(s);
    live.home = s;
  }

  // 1 — the flight
  {
    const g = groups[1];
    const plane = buildPlane(); g.add(plane); live.plane = plane;
    const spots = [[-6, -1.4, -4, 1.4], [-2.5, -2.2, -1, 1], [2, -1.8, -3, 1.3], [5.5, -.8, -5, 1.6], [7, -2.4, 0, 1], [-7.5, .4, -6, 1.2], [0, .9, -7, 1.5], [-4, -3, 1.5, .9], [4.2, 1.6, -6.5, 1.1], [9, .2, -3, 1.3], [-9.5, -1.6, -2, 1.2]];
    for (const [x, y, z, s] of spots) cloud(g, x, y, z, s);
  }

  // 2 — the classroom (visited twice)
  {
    const g = groups[2];
    platform(g, 8, 6, '#d9b88f', '#8a6a4f');
    box(g, 8, 3.4, .16, '#f1ead9', 0, 0, -2.92, .02);
    box(g, .16, 3.4, 6, '#e8dfcb', -3.92, 0, 0, .02);
    windowFrame(g, 1.6, 1.3, -3.83, 1.9, -1.1, glass, Math.PI / 2);
    windowFrame(g, 1.6, 1.3, -3.83, 1.9, 1.2, glass, Math.PI / 2);
    box(g, 3.9, 1.7, .08, '#8a6a4f', 0, .9, -2.84, .02);
    box(g, 3.7, 1.5, .06, '#1f4a3a', 0, 1.0, -2.8, .01);
    box(g, 3.7, .05, .14, '#8a6a4f', 0, .94, -2.74, .01);
    for (const x of [-1.2, -1.05, .9]) box(g, .08, .02, .02, '#ffffff', x, .99, -2.72, 0);
    const clock = put(g, new THREE.CylinderGeometry(.22, .22, .05, 32), '#ffffff', 2.9, 2.75, -2.82); clock.rotation.x = Math.PI / 2;
    box(g, .02, .14, .02, ink, 2.9, 2.75, -2.78, 0); box(g, .1, .02, .02, ink, 2.95, 2.75, -2.78, 0);
    // Shift table drawn on the board for the second visit.
    const grid = new THREE.Group(); grid.position.set(0, 1.75, -2.765); g.add(grid); live.shiftGrid = grid;
    const chalk = new THREE.MeshBasicMaterial({ color: '#e8f0ea', toneMapped: false });
    for (let i = 0; i <= 5; i++) put(grid, new THREE.PlaneGeometry(.015, 1.1), chalk, -1.5 + i * .6, 0, 0, false);
    for (let i = 0; i <= 4; i++) put(grid, new THREE.PlaneGeometry(3.0, .015), chalk, 0, -.55 + i * .275, 0, false);
    const mags = ['#f5c431', '#ff8a7a', '#8fb0ff', '#7fd1a3'];
    for (let i = 0; i < 11; i++) put(grid, new THREE.CircleGeometry(.06, 16), new THREE.MeshBasicMaterial({ color: mags[i % 4] }), -1.2 + (i * 3 % 5) * .6, .41 - (i % 4) * .275, .004, false);
    // Teacher's desk with the phone that runs the shift app.
    box(g, 1.7, .78, .7, '#a8794f', 1.7, 0, -1.9, .03);
    const phone = new THREE.Group(); phone.position.set(1.95, .79, -1.8); phone.rotation.set(0, -.5, 0); g.add(phone);
    box(phone, .17, .015, .32, '#14233a', 0, 0, 0, .006);
    const pScreen = screen(phone, .15, .29, canvasTexture(150, 290, drawShift), 0, .017, 0); pScreen.rotation.x = -Math.PI / 2;
    live.phone = phone;
    for (const x of [-1.8, 0, 1.8]) for (const z of [.1, 1.7]) { desk(g, .9, .58, '#c49a6c', x, z); chair(g, '#5b7aa6', x, z + .55, Math.PI); }
    companion(g, -2.75, .7, .5);
    plant(g, 3.5, -2.4);
  }

  // 3 — the school gate in spring
  {
    const g = groups[3];
    platform(g, 9, 6.4, '#8fbf73', '#6d5a45');
    box(g, 1.6, .02, 6.3, '#ddd5c2', 0, 0, .05, 0);
    for (const x of [-1.25, 1.25]) { box(g, .5, 2.2, .5, '#b9b4aa', x, 0, .6, .04); box(g, .6, .12, .6, '#8f897e', x, 2.2, .6, .03); }
    box(g, .32, .95, .03, '#f4efe4', 1.25, .85, .86, .01);
    for (const s of [-1, 1]) { box(g, 2.6, .8, .26, '#cfc8ba', s * 2.85, 0, .6, .03); for (let i = 0; i < 9; i++) cyl(g, .018, .5, '#3d4656', s * (1.7 + i * .28), .8, .6, 6); }
    box(g, 7.4, 2.7, 1.6, '#efe7d6', 0, 0, -2.2, .05);
    box(g, 7.6, .14, 1.8, '#b0a28c', 0, 2.7, -2.2, .04);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 9; c++) box(g, .5, .5, .03, '#5d7fa8', -3.1 + c * .775, .55 + r * 1.05, -1.39, .01);
    const clk = put(g, new THREE.CylinderGeometry(.26, .26, .05, 28), '#ffffff', 0, 3.25, -1.6); clk.rotation.x = Math.PI / 2;
    box(g, 1.1, .7, .2, '#efe7d6', 0, 2.84, -1.7, .03);
    for (const [x, z, s] of [[-3.4, 1.2, 1], [3.5, 1.5, 1.1], [-3.6, -.9, .8], [3.7, -.6, .85]]) {
      cyl(g, .09 * s, 1.1 * s, '#6b4a36', x, 0, z, 10);
      for (const [dx, dy, dz, r] of [[0, 1.45, 0, .62], [.45, 1.25, .1, .45], [-.45, 1.3, -.05, .48], [.1, 1.8, -.1, .45]]) ball(g, r * s, (dx > 0 ? '#f7c9d4' : '#f3b3c4'), x + dx * s, dy * s, z + dz * s, 1);
    }
    const petal = new THREE.MeshBasicMaterial({ color: '#f6b8c8', side: THREE.DoubleSide });
    live.petals = [];
    for (let i = 0; i < 46; i++) {
      const p = put(g, new THREE.PlaneGeometry(.06, .045), petal, ((i * 2.17) % 8.4) - 4.2, (i * .61) % 3.2, ((i * 1.31) % 5) - 2, false);
      p.userData = { x: p.position.x, seed: i * 1.7 }; live.petals.push(p);
    }
    companion(g, .55, 2.0, -.4);
  }

  // 4 — undergraduate research: SBOM
  {
    const g = groups[4];
    platform(g, 6, 5, '#e6e2d8', '#9b9488');
    desk(g, 2.2, 1, '#d8d2c4', -.2, 0);
    laptop(g, -.25, .74, .05, -.15, canvasTexture(320, 200, (x, w, h) => drawRows(x, w, h, '#f7f9fc', [
      { c: ['#1c7a58', '#c3cee0', '#c3cee0'] }, { c: ['#1c7a58', '#c3cee0'] }, { c: ['#dd4a2c', '#c3cee0', '#c3cee0'] }, { c: ['#1c7a58', '#c3cee0'] }, { c: ['#f5c431', '#c3cee0', '#c3cee0'] }, { c: ['#1c7a58', '#c3cee0'] }
    ], 3)));
    box(g, .3, .01, .4, '#f4f1ea', .55, .74, .1, .003);
    for (let i = 0; i < 4; i++) box(g, .2, .004, .02, '#9aa6b8', .55, .752, -.02 + i * .07, 0);
    chair(g, '#3d4656', -.2, .75, Math.PI);
    const labels = ['#1c7a58', '#dd4a2c', '#f5c431', '#2f6fd6'];
    let k = 0;
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) for (let h = 0; h < 3 - ((c + r) % 3 === 2 ? 1 : 0); h++) {
      const x = 1.55 + c * .38, z = -1.3 + r * .4, y = h * .34;
      box(g, .34, .32, .34, '#c9a06b', x, y, z, .02);
      box(g, .345, .04, .06, '#e7d2a9', x, y + .29, z, .005);
      if (k++ % 2 === 0) box(g, .12, .08, .005, labels[k % 4], x, y + .1, z + .172, 0);
    }
    companion(g, -1.75, .6, .6);
    plant(g, -2.5, -1.9);
  }

  // 5 — graduate research lab
  {
    const g = groups[5];
    platform(g, 7, 5, '#cfd6df', '#7c8796');
    box(g, 7, 3, .16, '#e4e8ee', 0, 0, -2.42, .02);
    desk(g, 3.4, 1.1, '#eef0f3', 0, -1.4);
    const diff = canvasTexture(360, 220, (x, w, h) => drawRows(x, w, h, '#0f1b2a', diffRows, 7));
    const checkTex = canvasTexture(360, 220, drawChecks);
    for (const [x, tex, ry] of [[-.72, diff, .12], [.72, checkTex, -.12]]) {
      const m = new THREE.Group(); m.position.set(x, .74, -1.55); m.rotation.y = ry; g.add(m);
      box(m, .3, .02, .2, '#3d4656', 0, 0, 0, .005); box(m, .05, .3, .05, '#3d4656', 0, 0, -.02, 0);
      box(m, 1.16, .7, .05, '#1b2433', 0, .28, 0, .02);
      screen(m, 1.08, .62, tex, 0, .63, .027);
    }
    live.checkTex = checkTex; live.checks = -1;
    box(g, .9, .02, .3, '#d5dae2', 0, .74, -1.0, .005);
    chair(g, '#2f6fd6', 0, -.45, Math.PI);
    box(g, .7, 1.9, .7, '#232c3b', 2.65, 0, -1.6, .03);
    live.leds = [];
    for (let i = 0; i < 6; i++) {
      box(g, .56, .2, .02, '#2f3a4d', 2.65, .2 + i * .28, -1.24, .005);
      live.leds.push(put(g, new THREE.CircleGeometry(.025, 10), new THREE.MeshBasicMaterial({ color: i % 3 ? '#7fd1a3' : '#f5c431', toneMapped: false }), 2.85, .3 + i * .28, -1.225, false));
    }
    companion(g, -2.2, -.2, .5);
    plant(g, -2.9, -1.8, 1.2);
  }

  // 6 — team desks
  {
    const g = groups[6];
    platform(g, 7, 5.6, '#e9e2d3', '#958a78');
    const wb = new THREE.Group(); wb.position.set(0, 0, -1.95); g.add(wb);
    for (const x of [-1.25, 1.25]) box(wb, .05, 1.0, .05, '#7c8796', x, 0, 0, 0);
    box(wb, 2.6, 1.3, .06, '#fbfbf8', 0, .95, 0, .02);
    const notes = ['#f5c431', '#ffb3a7', '#8fb0ff', '#9fe0bd'];
    for (let i = 0; i < 14; i++) box(wb, .26, .26, .01, notes[i % 4], -1.0 + (i % 5) * .5 + (i > 9 ? .25 : 0), 1.12 + Math.floor(i / 5) * .36, .035, 0).rotation.z = ((i * 7) % 5 - 2) * .04;
    const shot = canvasTexture(200, 130, (x, w, h) => drawRows(x, w, h, '#f7f9fc', [{ c: ['#2f6fd6', '#c3cee0'] }, { c: ['#c3cee0', '#c3cee0'] }, { c: ['#1c7a58', '#c3cee0'] }, { c: ['#c3cee0'] }], 5));
    for (const [x, z, ry, c] of [[-1.8, .3, .55, '#5b7aa6'], [0, -.35, 0, '#dd4a2c'], [1.8, .3, -.55, '#1c7a58']]) {
      desk(g, 1.1, .65, '#d9c4a2', x, z, ry);
      laptop(g, x, .74, z, ry, shot);
      const cx = x + Math.sin(ry) * .62, cz = z + Math.cos(ry) * .62;
      chair(g, c, cx, cz, ry + Math.PI);
    }
    companion(g, 2.75, -1.4, -.5);
    plant(g, -3.0, -2.1);
  }

  // 7 — night desk: personal projects
  {
    const g = groups[7];
    platform(g, 5.4, 4.6, '#3b3f52', '#252a3a');
    box(g, 5.4, 3, .16, '#2a3350', 0, 0, -2.22, .02);
    const nightGlass = new THREE.MeshBasicMaterial({ color: '#1b2a4d' });
    windowFrame(g, 1.3, 1.1, -1.4, 1.95, -2.13, nightGlass);
    put(g, new THREE.CircleGeometry(.14, 24), new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false }), -1.1, 2.15, -2.12, false);
    for (let i = 0; i < 9; i++) put(g, new THREE.CircleGeometry(.012, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), -1.95 + (i * .41 % 1.2), 1.5 + (i * .29 % .9), -2.12, false);
    desk(g, 2.4, .9, '#7a5a43', .2, -1.3);
    const m = new THREE.Group(); m.position.set(.2, .74, -1.5); g.add(m);
    box(m, .32, .02, .2, '#1b2130', 0, 0, 0, .005); box(m, .05, .32, .05, '#1b2130', 0, 0, -.02, 0);
    box(m, 1.4, .8, .05, '#0d121d', 0, .3, 0, .02);
    screen(m, 1.32, .72, canvasTexture(400, 220, (x, w, h) => drawRows(x, w, h, '#101828', codeRows, 11)), 0, .7, .027);
    box(g, .75, .02, .24, '#1b2130', .2, .74, -1.0, .005);
    cyl(g, .05, .1, '#f5c431', .95, .74, -1.05, 14);
    const lampArm = new THREE.Group(); lampArm.position.set(-.8, .74, -1.5); g.add(lampArm);
    cyl(lampArm, .1, .03, '#d4d8de', 0, 0, 0, 16);
    box(lampArm, .03, .55, .03, '#d4d8de', 0, 0, 0, 0).rotation.z = -.2;
    const shade = put(lampArm, new THREE.ConeGeometry(.13, .16, 18, 1, true), mat('#f5c431', { side: THREE.DoubleSide }), .14, .58, 0); shade.rotation.z = .5;
    // Kept at the scene root so the light count never changes (no shader rebuild mid-scroll); their range is far shorter than the gap between scenes.
    const bulb = new THREE.PointLight('#ffcf8a', 2.4, 4, 1.6); bulb.position.set(-.6, 1.24, -1.4).add(ORIGINS[7]); scene.add(bulb);
    const glow = new THREE.PointLight('#7fb3ff', 1.1, 3, 2); glow.position.set(.2, 1.2, -.9).add(ORIGINS[7]); scene.add(glow);
    chair(g, '#5b7aa6', .2, -.55, Math.PI);
    companion(g, -1.75, .2, .7);
    plant(g, 2.1, -1.8);
  }

  // 8 — departure gate
  {
    const g = groups[8];
    platform(g, 8, 5, '#d8dde3', '#8792a0');
    screen(g, 22, 8, canvasTexture(64, 256, drawSky), 0, 3, -9.5);
    box(g, 14, .1, 6, '#7d838c', 0, -.6, -5.6, 0);
    for (let i = 0; i < 5; i++) box(g, .9, .01, .1, '#e9edf2', -4 + i * 2, -.5, -4.4, 0);
    const p = buildPlane(); p.scale.setScalar(1.1); p.position.set(-1.9, .75, -5.4); p.rotation.y = .35; g.add(p);
    const pane = new THREE.MeshBasicMaterial({ color: '#cfe3f5', transparent: true, opacity: .14, depthWrite: false });
    put(g, new THREE.PlaneGeometry(8, 3.1), pane, 0, 1.55, -2.35, false);
    for (let i = 0; i <= 6; i++) box(g, .08, 3.1, .1, '#4a5466', -3.96 + i * 1.32, 0, -2.35, 0);
    box(g, 8, .12, .14, '#4a5466', 0, 3.05, -2.35, 0);
    box(g, 8, .08, .14, '#4a5466', 0, 0, -2.35, 0);
    box(g, 2.9, .06, .5, '#8a94a3', -1.7, .38, .4, .02);
    for (let i = 0; i < 4; i++) { const x = -2.8 + i * .72; box(g, .62, .08, .5, '#1d3fae', x, .44, .4, .03); box(g, .62, .5, .08, '#1d3fae', x, .5, .66, .03); }
    for (const x of [-3, -.4]) box(g, .06, .38, .06, '#5d6673', x, 0, .4, 0);
    box(g, .06, 2.0, .06, '#4a5466', 2.6, 0, -.4, 0);
    const board = new THREE.Group(); board.position.set(2.6, 2.0, -.4); g.add(board);
    box(board, 1.7, .6, .1, '#0d121d', 0, 0, 0, .02);
    screen(board, 1.6, .5, canvasTexture(480, 150, drawBoard), 0, .3, .052);
    const s = companion(g, 1.0, .9, -.35, .42); live.last = s;
    plant(g, 3.5, 1.6, 1.1);
  }

  return { groups, live };
}

// Rest views. look/cam/anchor are relative to the scene origin.
const STOPS = [
  { scene: 0, look: V(.75, .85, 0), cam: V(2.6, 1.6, 4.9), bg: '#d4e0ea', key: 2.3, hemi: .9, env: .55, lift: 4 },
  { scene: 1, look: V(0, .2, 0), cam: V(-1.4, .5, 7.6), bg: '#9cc9ef', key: 2.4, hemi: 1.1, env: .6, lift: 1 },
  { scene: 2, look: V(0, 1.55, -1.9), cam: V(.5, 1.85, 4.0), bg: '#efe3c8', key: 2.1, hemi: .9, env: .55, anchor: V(0, 1.75, -2.75), lift: 2 },
  { scene: 3, look: V(0, 1.55, 0), cam: V(1.7, 2.3, 8.0), bg: '#f5dde4', key: 2.3, hemi: 1, env: .55, anchor: V(0, 2.55, .6), lift: 2 },
  { scene: 4, look: V(1.0, .95, 0), cam: V(2.6, 2.2, 4.2), bg: '#dfe6ee', key: 2.1, hemi: .9, env: .55, anchor: V(.05, 1.05, -.05), lift: 2 },
  { scene: 2, look: V(1.0, 1.15, -1.4), cam: V(-1.5, 2.4, 2.9), bg: '#f1e4cc', key: 2.1, hemi: .9, env: .55, anchor: V(1.95, .9, -1.8), lift: 2 },
  { scene: 5, look: V(1.35, 1.2, -1.3), cam: V(1.8, 1.85, 3.1), bg: '#d3deea', key: 2, hemi: .85, env: .55, anchor: V(1.25, 1.4, -1.5), anchorNarrow: V(.72, 1.8, -1.55), lift: 2 },
  { scene: 6, look: V(0, 1.0, -.4), cam: V(.6, 2.75, 5.0), bg: '#e3ede0', key: 2.1, hemi: .95, env: .55, anchor: V(0, 2.3, -1.95), lift: 2 },
  { scene: 7, look: V(.7, 1.15, -1.1), cam: V(1.5, 1.75, 3.2), bg: '#121a2e', key: .35, hemi: .22, env: .12, anchor: V(.2, 1.85, -1.5), lift: 2 },
  { scene: 8, look: V(.6, 1.25, -.5), cam: V(.8, 1.6, 5.0), bg: '#f3d0ab', key: 2.4, hemi: 1, env: .6, anchor: V(1.05, 1.05, .9), lift: 2 }
];
const REST = .45; // share of each stop spent standing still

async function start() {
  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const small = Math.min(innerWidth, innerHeight) < 600;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(STOPS[0].bg);
  scene.fog = new THREE.Fog(scene.background.clone(), 30, 70);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture;
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 48);

  const hemi = new THREE.HemisphereLight('#ffffff', '#b9a98f', 1);
  const key = new THREE.DirectionalLight('#fff4e3', 2);
  key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.radius = 4; key.shadow.bias = -.0005; key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: .5, far: 30 });
  scene.add(hemi, key, key.target);

  await Promise.all([
    document.fonts.load(`500 20px ${FONT}`, checks.join('') + '2017'),
    document.fonts.load('700 20px "IBM Plex Mono"', 'DEPARTURES')
  ]).catch(() => {});

  const suitcase = buildSuitcase();
  const { groups, live } = buildWorld(scene, suitcase);
  live.checkTex.redraw(0);
  live.home.updateMatrixWorld(true);

  // Dust that only shows while travelling between scenes.
  const dustGeo = new THREE.BufferGeometry(), pts = [];
  for (let i = 0; i < 900; i++) pts.push((i * 37.3) % 340 - 10, ((i * 7.7) % 12) - 3, ((i * 13.1) % 16) - 8);
  dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#ffffff', size: .07, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(dust);

  const sections = [...document.querySelectorAll('.stop')], cards = sections.map(s => s.querySelector('.copy'));
  const bar = document.querySelector('.progress i'), cue = document.querySelector('.cue');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const last = STOPS.length - 1;
  let vw = 0, vh = 0, u = -1, spin = 0, spinGoal = 0, sizes = [], dirty = true;

  const planePos = local => V(lerp(-2.4, 2.4, local), Math.sin(local * Math.PI * 2) * .12, 0);
  const tagWorld = () => live.home.localToWorld(suitcase.userData.tag.clone());
  const anchorOf = (i, local) => {
    if (i === 0) return vw <= 820 ? tagWorld().add(V(-.2, .75, 0)) : tagWorld();
    if (i === 1) return planePos(local).add(V(0, .85, 0)).add(ORIGINS[1]);
    const s = STOPS[i];
    return ((vw <= 820 && s.anchorNarrow) || s.anchor).clone().add(ORIGINS[s.scene]);
  };

  function measure() { sizes = cards.map(c => [c.offsetWidth, c.offsetHeight]); }
  function resize() {
    vw = innerWidth; vh = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    // On phones the card sits above its prop, so the scene is pushed lower on screen.
    if (vw <= 820) camera.setViewOffset(vw, vh, 0, -Math.round(vh * .1), vw, vh); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    measure(); dirty = true;
  }
  const stopHeight = () => sections[0].offsetHeight;
  const scrollGoal = () => clamp(scrollY / stopHeight(), 0, last);

  // Camera for stop i, at local progress p (0..1 while resting).
  function pose(i, p, time) {
    const s = STOPS[i], o = ORIGINS[s.scene];
    const look = s.look.clone().add(o), cam = s.cam.clone().add(o);
    if (i === 1) { const pp = planePos(p); look.x += pp.x * .55; cam.x += pp.x * .55; }
    const off = cam.sub(look);
    const narrow = vw <= 820, fit = Math.max(1, (narrow ? 1.02 : 1.45) / camera.aspect);
    off.multiplyScalar(fit);
    if (!calm.matches) off.applyAxisAngle(V(0, 1, 0), Math.sin(time * .12 + i) * .025);
    return { look, off };
  }

  const tmp = V(), lookV = V(), camV = V(), col = new THREE.Color(), col2 = new THREE.Color();
  function place(time, dt) {
    const i = Math.min(Math.floor(u), last), frac = u - i;
    const localOf = n => clamp((u - n) / REST, 0, 1);
    const moving = i < last && frac > REST;
    const f = moving ? smoothstep((frac - REST) / (1 - REST), 0, 1) : 0;
    const a = pose(i, localOf(i), time), b = moving ? pose(i + 1, 0, time) : a;
    lookV.lerpVectors(a.look, b.look, f);
    const off = a.off.clone().lerp(b.off, f);
    off.applyAxisAngle(V(0, 1, 0), spin);
    camV.copy(lookV).add(off);
    const arc = Math.sin(f * Math.PI);
    camV.y += arc * (STOPS[i].lift || 2);
    camera.position.copy(camV); camera.lookAt(lookV); camera.updateMatrixWorld();

    // Colour and light follow the scene; fog closes in mid-flight so the hop reads as one move.
    const sa = STOPS[i], sb = moving ? STOPS[i + 1] : sa;
    col.set(sa.bg).lerp(col2.set(sb.bg), f);
    scene.background.copy(col); scene.fog.color.copy(col);
    document.documentElement.style.background = '#' + col.getHexString();
    const dip = Math.pow(arc, .8);
    scene.fog.near = lerp(30, .4, dip); scene.fog.far = lerp(70, 5.5, dip);
    dust.material.opacity = .75 * dip;
    key.intensity = lerp(sa.key, sb.key, f); hemi.intensity = lerp(sa.hemi, sb.hemi, f);
    scene.environmentIntensity = lerp(sa.env, sb.env, f);
    key.target.position.copy(lookV); key.position.copy(lookV).add(V(3.5, 7, 4));

    // Only the scenes on screen are drawn.
    groups.forEach((g, n) => { g.visible = n === sa.scene || n === sb.scene; });
    live.shiftGrid.visible = u > 4.5;

    // Props that move with the scroll.
    const pp = planePos(localOf(1));
    live.plane.position.copy(pp); live.plane.position.y += Math.sin(time * 1.3) * .04;
    live.plane.rotation.set(Math.sin(time * .9) * .04, 0, .04 + Math.cos(localOf(1) * Math.PI * 2) * .05);
    const n = Math.min(checks.length, Math.floor(localOf(6) * 7.5));
    if (n !== live.checks) { live.checks = n; live.checkTex.redraw(n); }
    if (!calm.matches) {
      for (const s of live.snow) { s.position.y -= s.userData.speed * dt; if (s.position.y < 1.26) s.position.y = 2.45; }
      for (const p of live.petals) {
        const k = p.userData; p.position.y -= .36 * dt; p.position.x = k.x + Math.sin(time + k.seed) * .25;
        p.rotation.set(time * 1.4 + k.seed, time + k.seed, 0); if (p.position.y < .02) p.position.y = 3.2;
      }
      live.leds.forEach((l, k) => { l.visible = Math.sin(time * (2 + k * .7) + k) > -.3; });
    }

    // Cards ride on their props.
    const narrow = vw <= 820, topSafe = 68;
    bar.style.transform = `scaleX(${(u / last).toFixed(4)})`;
    cue.classList.toggle('gone', u > .2);
    cards.forEach((c, k) => {
      const on = u >= k - .12 && u <= k + REST + .1;
      c.classList.toggle('on', on);
      if (!on && !c.classList.contains('was')) return;
      c.classList.toggle('was', on);
      const [w, h] = sizes[k];
      tmp.copy(anchorOf(k, localOf(k))).project(camera);
      const sx = (tmp.x + 1) / 2 * vw, sy = (1 - tmp.y) / 2 * vh, gap = 18;
      const mode = (narrow && c.dataset.atNarrow) || c.dataset.at;
      let x = sx - w / 2, y = sy - h - gap;
      if (mode === 'center') y = sy - h / 2;
      if (mode === 'right') { x = sx + gap * 2; y = sy - h / 2; }
      const cx = clamp(x, 12, Math.max(12, vw - w - 12)), cy = clamp(y, topSafe, Math.max(topSafe, vh - h - 12));
      c.style.translate = `${Math.round(cx)}px ${Math.round(cy)}px`;
      c.classList.toggle('tail', mode === 'above' && Math.abs(cy - y) < 2);
      c.classList.toggle('tail-left', mode === 'right' && Math.abs(cx - x) < 2 && Math.abs(cy - y) < 2);
      c.style.setProperty('--tx', `${Math.round(clamp(sx - cx, 24, w - 24))}px`);
    });
  }

  const clock = new THREE.Clock();
  function frame() {
    // Frame-rate independent easing, tuned for 60 fps.
    const dt = Math.min(clock.getDelta(), .1), goal = scrollGoal(), ease = calm.matches ? 1 : 1 - Math.pow(1 - .085, dt * 60);
    if (u < 0) u = goal;
    const before = u;
    u = Math.abs(goal - u) < 1e-4 ? goal : u + (goal - u) * ease;
    const animate = !calm.matches;
    if (animate || dirty || before !== u || spin !== spinGoal) {
      spin += (spinGoal - spin) * (calm.matches ? 1 : 1 - Math.pow(.88, dt * 60));
      if (Math.abs(spinGoal - spin) < 1e-4) spin = spinGoal;
      dirty = false;
      place(animate ? clock.elapsedTime : 0, dt);
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }

  // Mouse drag looks around the scene; it swings back on release. Touch stays free for scrolling.
  let from = null;
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0 && !e.target.closest('a')) { from = e.clientX; document.body.style.userSelect = 'none'; } });
  addEventListener('pointermove', e => { if (from !== null) spinGoal = clamp(-(e.clientX - from) / vw * 2.2, -1.1, 1.1); });
  const release = () => { from = null; spinGoal = 0; document.body.style.userSelect = ''; };
  addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('blur', release);

  // Tabbing into a card brings its scene on screen.
  cards.forEach((c, k) => c.addEventListener('focusin', () => {
    const top = k * stopHeight() + 4;
    if (Math.abs(scrollY - top) > stopHeight() * REST * .9) scrollTo({ top, behavior: calm.matches ? 'auto' : 'smooth' });
  }));

  addEventListener('resize', resize);
  document.fonts.ready.then(() => { measure(); dirty = true; });
  resize();
  document.documentElement.dataset.ready = '';
  measure();
  frame();
}

// Without WebGL the cards still read on their own as a plain page.
start().catch(error => { console.error(error); document.getElementById('scene').remove(); });
