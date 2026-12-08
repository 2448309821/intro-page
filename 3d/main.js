import * as THREE from 'three';
import { mergeVertices } from './vendor/jsm/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from './vendor/jsm/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/jsm/RoomEnvironment.js';
import { stickers, loadFonts } from './stickers.js';

const W = 1.5, H = 2.1, D = .86, R = .22;
const { smoothstep, clamp, lerp } = THREE.MathUtils;

// Depth of the moulded grooves on the front and back faces. Stickers sample the same function.
function groove(x, y) {
  const pitch = .165, u = x / pitch, d = Math.abs(u - Math.round(u));
  const across = 1 - smoothstep(d, .08, .2);
  const mx = 1 - smoothstep(Math.abs(x), W / 2 - R - .02, W / 2 - R + .03);
  const my = 1 - smoothstep(Math.abs(y), H / 2 - R - .06, H / 2 - R + .02);
  return .024 * across * mx * my;
}

function shellGeometry() {
  const geo = new THREE.BoxGeometry(W, H, D, 200, 90, 30);
  const p = geo.attributes.position, v = new THREE.Vector3(), core = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    core.set(clamp(v.x, -W / 2 + R, W / 2 - R), clamp(v.y, -H / 2 + R, H / 2 - R), clamp(v.z, -D / 2 + R, D / 2 - R));
    v.sub(core).setLength(R).add(core);
    if (Math.abs(v.z) > D / 2 - .002) v.z -= Math.sign(v.z) * groove(v.x, v.y);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
  const merged = mergeVertices(geo, 1e-4);
  merged.computeVertexNormals();
  return merged;
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0);
  s.lineTo(w / 2, h / 2 - r); s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2);
  s.lineTo(-w / 2 + r, h / 2); s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-w / 2, -h / 2 + r); s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

function buildSuitcase() {
  const group = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m;
  };
  const shell = new THREE.MeshPhysicalMaterial({ color: '#1d3fae', roughness: .42, clearcoat: .35, clearcoatRoughness: .32 });
  const metal = new THREE.MeshStandardMaterial({ color: '#c4cbd6', metalness: 1, roughness: .34 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#172133', roughness: .62 });

  add(shellGeometry(), shell);
  const frame = new THREE.ExtrudeGeometry(roundedRect(W + .012, H + .012, R), { depth: .05, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 3, curveSegments: 24 });
  add(frame, metal, 0, 0, -.025);
  for (const y of [.42, -.42]) {
    add(new RoundedBoxGeometry(.045, .22, .17, 4, .018), metal, W / 2 + .016, y, 0);
    add(new RoundedBoxGeometry(.03, .09, .07, 3, .012), rubber, W / 2 + .038, y, 0);
  }
  // carry handle on top
  const arc = new THREE.CatmullRomCurve3([[-.24, 0], [-.2, .085], [0, .1], [.2, .085], [.24, 0]].map(([x, y]) => new THREE.Vector3(x, H / 2 + y, .13)));
  add(new THREE.TubeGeometry(arc, 40, .026, 12), rubber);
  // carry handle on the hinge side
  const grip = new THREE.CatmullRomCurve3([[-.24, 0], [-.2, .07], [0, .085], [.2, .07], [.24, 0]].map(([y, x]) => new THREE.Vector3(-W / 2 - x, y, .13)));
  add(new THREE.TubeGeometry(grip, 40, .026, 12), rubber);
  // telescopic handle
  for (const x of [-.25, .25]) add(new THREE.CylinderGeometry(.019, .019, .72, 16), metal, x, H / 2 + .34, -.27);
  add(new RoundedBoxGeometry(.62, .085, .085, 5, .035), rubber, 0, H / 2 + .72, -.27);
  // spinner wheels
  for (const x of [-.53, .53]) for (const z of [-.24, .24]) {
    add(new RoundedBoxGeometry(.17, .13, .17, 4, .04), rubber, x, -H / 2 - .01, z);
    for (const dx of [-.032, .032]) {
      const wheel = add(new THREE.CylinderGeometry(.078, .078, .036, 28), rubber, x + dx, -H / 2 - .115, z); wheel.rotation.z = Math.PI / 2;
      const hub = add(new THREE.CylinderGeometry(.034, .034, .042, 18), metal, x + dx, -H / 2 - .115, z); hub.rotation.z = Math.PI / 2;
    }
  }
  return group;
}

function addSticker(group, s, anisotropy, order) {
  const canvas = s.art(), h = s.w * canvas.height / canvas.width;
  const geo = new THREE.PlaneGeometry(s.w, h, 90, 12), p = geo.attributes.position;
  const c = Math.cos(s.rot), n = Math.sin(s.rot);
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i), x = s.x + px * c - py * n, y = s.y + px * n + py * c;
    p.setXYZ(i, x, y, D / 2 - groove(x, y) * .5 + .004);
  }
  geo.computeVertexNormals();
  if (s.face === 'back') geo.rotateY(Math.PI);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy;
  const mesh = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map, transparent: true, depthWrite: false, roughness: .5, clearcoat: .25, clearcoatRoughness: .4 }));
  mesh.renderOrder = order; mesh.receiveShadow = true;
  group.add(mesh);
}

const deg = THREE.MathUtils.degToRad;
const spot = (id, dx = 0, dy = 0) => {
  const s = stickers.find(k => k.id === id), f = s.face === 'back' ? -1 : 1;
  return new THREE.Vector3((s.x + dx) * f, s.y + dy, D / 2 * f);
};
// az: degrees around the case, d: distance, side: where the case sits on wide screens (1 right, -1 left).
const stops = [
  { at: new THREE.Vector3(0, .22, 0), az: 30, el: 9, d: 7, side: 1 },
  { at: spot('arrival'), az: 14, el: 5, d: 3.1, side: 1 },
  { at: spot('sbom'), az: -16, el: 4, d: 3.1, side: -1 },
  { at: spot('shift'), az: -166, el: 5, d: 3.3, side: 1 },
  { at: new THREE.Vector3(0, .22, 0), az: -328, el: 12, d: 7, side: 1 }
];

async function start() {
  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture;
  scene.environmentIntensity = .75;
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 40);

  // The key light travels with the camera so the sticker being read is always lit.
  const key = new THREE.DirectionalLight('#fff6e8', 1.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .5, far: 14 });
  const fill = new THREE.DirectionalLight('#e6eeff', .7);
  scene.add(key, key.target, fill);

  const suitcase = buildSuitcase();
  scene.add(suitcase);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ color: '#16274a', opacity: .2 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -H / 2 - .195; floor.receiveShadow = true;
  scene.add(floor);

  await loadFonts();
  stickers.forEach((s, i) => addSticker(suitcase, s, renderer.capabilities.getMaxAnisotropy(), i + 1));

  const sections = [...document.querySelectorAll('.stop')], copies = sections.map(s => s.querySelector('.copy'));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let vw = 0, vh = 0, dirty = true, t = -1, spin = 0, spinGoal = 0;

  // 0 = first stop, 1 = second… The camera rests while text is pinned and moves in between.
  function scrollStage() {
    const y = scrollY;
    for (let i = 0; i < sections.length - 1; i++) {
      const next = sections[i + 1].offsetTop, leave = next - vh;
      if (y < leave) return i;
      if (y < next) return i + (y - leave) / vh;
    }
    return sections.length - 1;
  }
  function resize() {
    vw = innerWidth; vh = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh; dirty = true;
  }
  function place() {
    const i = Math.min(Math.floor(t), stops.length - 2), f = smoothstep(t - i, .08, .92), a = stops[i], b = stops[i + 1];
    const narrow = vw <= 820;
    // Pull back on narrow screens so the sticker keeps fitting the width.
    const fit = narrow ? Math.max(1, .74 / camera.aspect) : Math.max(1, 1.45 / camera.aspect);
    // Step back further when the case has to turn a long way.
    const travel = Math.sin(f * Math.PI) * (1 + Math.abs(b.az - a.az) / 45);
    const dist = (lerp(a.d, b.d, f) + travel) * fit;
    const az = deg(lerp(a.az, b.az, f)) + spin, el = deg(lerp(a.el, b.el, f));
    const at = new THREE.Vector3().lerpVectors(a.at, b.at, f);
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(at);
    camera.lookAt(at);
    const side = lerp(a.side, b.side, f);
    camera.setViewOffset(vw, vh, narrow ? 0 : -side * vw * .2, narrow ? vh * .17 : 0, vw, vh);
    key.position.set(Math.sin(az - .5) * 3.4, 7.4, Math.cos(az - .5) * 3.4);
    fill.position.copy(camera.position);
    copies.forEach((c, n) => c.style.setProperty('--show', clamp(1.35 - Math.abs(t - n) * 3.2, 0, 1).toFixed(3)));
  }
  function frame() {
    const goal = scrollStage(), ease = calm.matches ? 1 : .11;
    if (t < 0) t = goal;
    if (dirty || t !== goal || spin !== spinGoal) {
      const near = (v, to) => Math.abs(to - v) < 5e-4 ? to : v + (to - v) * ease;
      t = near(t, goal); spin = near(spin, spinGoal); dirty = false;
      place(); renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }

  // Mouse drag turns the case; it swings back on release. Touch stays free for scrolling.
  let from = null;
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0 && !e.target.closest('a')) { from = e.clientX; document.body.style.userSelect = 'none'; } });
  addEventListener('pointermove', e => { if (from !== null) spinGoal = -(e.clientX - from) / vw * 5; });
  const release = () => { from = null; spinGoal = 0; document.body.style.userSelect = ''; };
  addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('blur', release);

  addEventListener('resize', resize);
  resize(); frame();
  document.documentElement.dataset.ready = '';
}

// Without WebGL the text still reads on its own.
start().catch(error => { console.error(error); document.getElementById('scene').remove(); });
