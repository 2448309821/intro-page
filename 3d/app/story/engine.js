// Scroll-driven story: one renderer, one camera, scene modules loaded lazily around the current one.
// Each scene module (story/scenes/sNN_*.js) default-exports:
//   { id, title, screens, flashIn, flashOut, fade:[in,out], text:[...], links:[{label, href, newTab}],
//     async load(api) -> { scene, update(t, api), buttons?: [...] } }
// t runs 0..1 through the scene as the reader scrolls. Transitions are full-screen colour flashes at both ends,
// unless a scene sets `xOut` and the next sets `xIn` (fractions of their t): then both scenes are drawn and
// cross-dissolved across that seam (match cut: the outgoing shot ends framed like the incoming one begins).
import * as THREE from 'three';
import { RoomEnvironment } from '../../vendor/jsm/RoomEnvironment.js';
import * as kit from './kit.js';
import SCENES from './scenes/index.js';

const $ = s => document.querySelector(s);
const canvas = $('#c'), flash = $('#flash'), hint = $('#hint'), bar = $('#bar i'), loading = $('#loading');

// ---------- text version (screen readers, no-WebGL, and the "テキストで読む" dialog) ----------
const textHtml = SCENES.map(s => `<section><h2>${s.title}</h2>${(s.text || []).map(p => `<p>${p}</p>`).join('')}
  ${(s.links || []).map(l => `<p><a href="${kit.href(l.href)}"${l.newTab ? ' target="_blank" rel="noopener"' : ''}>${l.label}</a></p>`).join('')}</section>`).join('');
$('#text-sr').innerHTML = textHtml; $('#text-dialog-body').innerHTML = textHtml;
$('#open-text').onclick = () => $('#text-dialog').showModal();
$('#close-text').onclick = () => $('#text-dialog').close();

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch { document.documentElement.classList.add('no-webgl'); throw new Error('WebGL unavailable'); }
const small = Math.min(innerWidth, innerHeight) < 700;
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
renderer.toneMapping = THREE.AgXToneMapping;
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .03, 200);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
const api = { THREE, kit, renderer, camera, env, small };

// ---------- layout: each scene gets `screens` viewport heights of scrolling ----------
const PACE = 2;   // scroll length multiplier (reader feedback: one small wheel turn moved too far)
const total = SCENES.reduce((s, m) => s + (m.screens || 2) * PACE, 0);
$('#track').style.height = `${total * 100}vh`;
const starts = []; { let acc = 0; for (const m of SCENES) { starts.push(acc / total); acc += (m.screens || 2) * PACE; } }
const locate = p => {
  let i = SCENES.length - 1; while (i > 0 && p < starts[i]) i--;
  const end = i + 1 < SCENES.length ? starts[i + 1] : 1;
  return [i, kit.clamp01((p - starts[i]) / (end - starts[i]))];
};
bar.parentElement.insertAdjacentHTML('beforeend', starts.slice(1).map(s => `<b style="left:${s * 100}%"></b>`).join(''));

// ---------- lazy loading ----------
const slots = SCENES.map(() => ({ state: 'idle', ctx: null }));
async function ensure(i) {
  const s = slots[i]; if (!s || s.state !== 'idle') return;
  s.state = 'loading';
  try {
    await fontsReady;
    const ctx = await SCENES[i].load(api);
    if (!ctx.scene.environment) ctx.scene.environment = env;
    ctx.buttons ||= [];
    // Scenes share one camera; some only set the lens when the aspect changes, so give each its own fov back.
    const upd = ctx.update; let fov = null;
    ctx.update = (t, api) => { camera.near = .03; if (fov) camera.fov = fov; camera.updateProjectionMatrix(); upd(t, api); fov = camera.fov; };
    renderer.compile(ctx.scene, camera);
    s.ctx = ctx; s.state = 'ready';
  } catch (e) { console.error('scene', SCENES[i].id, e); s.state = 'failed'; }
}
function unload(i) {
  const s = slots[i]; if (s.state !== 'ready') return;
  s.ctx.scene.traverse(o => {
    o.geometry?.dispose();
    for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
  });
  s.ctx = null; s.state = 'idle';
}
const fontsReady = Promise.race([
  Promise.all(['500 40px "IBM Plex Sans JP"', '700 40px "IBM Plex Sans JP"', '600 40px "Klee One"', '500 40px "IBM Plex Mono"']
    .map(f => document.fonts.load(f, SCENES.flatMap(s => s.text || []).join('') + 'あいうえおN1✓→'))),
  new Promise(r => setTimeout(r, 4000))
]);

// ---------- scroll ----------
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
const state = { p: 0 };
const debugAt = new URLSearchParams(location.search).get('at');      // ?at=<scene id or index>:<t>  (screenshots)
if (debugAt) {
  const [sc, tt] = debugAt.split(':'), i = isNaN(+sc) ? SCENES.findIndex(m => m.id === sc) : +sc;
  const end = i + 1 < SCENES.length ? starts[i + 1] : 1;
  state.p = starts[i] + (end - starts[i]) * (+tt || 0);
  document.documentElement.classList.add('debug-at');
} else {
  gsap.to(state, { p: 1, ease: 'none', scrollTrigger: { trigger: '#track', start: 'top top', end: 'bottom bottom', scrub: 1.4 } });
}
// Signals for headless screenshots: <html data-ready="1"> once the current scene has drawn a frame.
let readyFrames = 0;

// ---------- buttons on props ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let pointerIn = false, current = null;
function pick() {
  if (!current || !pointerIn) return null;
  ray.setFromCamera(ptr, camera);
  const live = current.buttons.filter(b => b.active && b.mesh.visible).map(b => b.mesh);
  const hit = live.length ? ray.intersectObjects(live, false)[0] : null;
  return hit?.object.userData.button || null;
}
addEventListener('pointermove', e => { ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); pointerIn = true; });
addEventListener('click', e => {
  if (e.target.closest('nav, dialog, a, button')) return;   // the scroll track sits above the canvas
  ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); pointerIn = true;
  const b = pick(); if (!b) return;
  if (b.newTab) open(b.href, '_blank', 'noopener'); else location.href = b.href;
});

// ---------- cross-dissolve seams ----------
// Both shots render into half-float targets flagged like XR targets, so tone mapping is applied exactly as on
// screen (output stays linear); the composite pass mixes them and does the sRGB encode.
const mkRT = () => { const r = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }); r.texture.colorSpace = THREE.LinearSRGBColorSpace; r.isXRRenderTarget = true; return r; };
const rtA = mkRT(), rtB = mkRT();
const mix = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { a: { value: rtA.texture }, b: { value: rtB.texture }, w: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `uniform sampler2D a, b; uniform float w; varying vec2 vUv;
    void main(){ gl_FragColor = mix(texture2D(a, vUv), texture2D(b, vUv), w);
    #include <colorspace_fragment>
    }`,
  depthTest: false, depthWrite: false
}));
const mixScene = new THREE.Scene(); mixScene.add(mix); mix.frustumCulled = false;
const len = i => starts[i + 1] ?? 1;
/** If p lies in a dissolve seam, return [a, b, w]: outgoing index a, incoming b = a + 1, weight of b. */
function seam(p, i, t) {
  const m = SCENES[i], segLen = j => len(j) - starts[j];
  let a = -1;
  if (m.xOut && SCENES[i + 1]?.xIn && t > 1 - m.xOut) a = i;
  else if (m.xIn && SCENES[i - 1]?.xOut && t < m.xIn) a = i - 1;
  if (a < 0) return null;
  const b = a + 1, w0 = starts[b] - SCENES[a].xOut * segLen(a), w1 = starts[b] + SCENES[b].xIn * segLen(b);
  return [a, b, kit.easeInOut(kit.clamp01((p - w0) / (w1 - w0)))];
}

// ---------- frame loop ----------
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  const v = renderer.getDrawingBufferSize(new THREE.Vector2());
  rtA.setSize(v.x, v.y); rtB.setSize(v.x, v.y);
}
addEventListener('resize', resize); resize();

let shown = -1;
renderer.setAnimationLoop(() => {
  const p = state.p, [i, t] = locate(p);
  for (let j = i - 1; j <= i + 2; j++) if (j >= 0 && j < SCENES.length) ensure(j);
  slots.forEach((s, j) => { if (Math.abs(j - i) > 2) unload(j); });

  const m = SCENES[i], s = slots[i];
  const [fi, fo] = m.fade || [.06, .06];
  const inColor = i > 0 ? SCENES[i - 1].flashOut || '#fff' : m.flashIn || '#fff';
  let a = 0, col = inColor;
  const dIn = m.xIn && SCENES[i - 1]?.xOut, dOut = m.xOut && SCENES[i + 1]?.xIn;   // dissolve seams have no flash
  if ((i > 0 || m.flashIn) && !dIn) { const k = 1 - kit.seg(t, 0, fi); if (k > a) { a = k; col = inColor; } }
  if ((i < SCENES.length - 1 || m.flashOut) && !dOut) { const k = kit.seg(t, 1 - fo, 1); if (k > a) { a = k; col = m.flashOut || '#fff'; } }

  const sm = seam(p, i, t);
  if (sm && slots[sm[0]].state === 'ready' && slots[sm[1]].state === 'ready') {
    const [ia, ib, w] = sm, A = slots[ia].ctx, Bc = slots[ib].ctx;
    A.update(ia === i ? t : 1, api); renderer.setRenderTarget(rtA); renderer.render(A.scene, camera);
    Bc.update(ib === i ? t : 0, api); renderer.setRenderTarget(rtB); renderer.render(Bc.scene, camera);
    renderer.setRenderTarget(null); mix.material.uniforms.w.value = w; renderer.render(mixScene, camera);
    current = w < .5 ? A : Bc; if (current === A) A.update(ia === i ? t : 1, api);   // leave the camera on the dominant shot for picking
    const hov = pick(); current.buttons.forEach(b => b.setHover(b === hov));
    document.body.style.cursor = hov ? 'pointer' : '';
    a = 0; loading.hidden = true;
    if (++readyFrames === 30) document.documentElement.dataset.ready = '1';
  } else if (s.state === 'ready') {
    current = s.ctx;
    current.update(t, api);
    const hov = pick(); current.buttons.forEach(b => b.setHover(b === hov));
    document.body.style.cursor = hov ? 'pointer' : '';
    renderer.render(current.scene, camera);
    loading.hidden = true;
    if (++readyFrames === 30) document.documentElement.dataset.ready = '1';
  } else {
    current = null; a = 1; col = inColor; loading.hidden = false;
    loading.textContent = s.state === 'failed' ? 'この場面を読み込めませんでした（テキスト版をご覧ください）' : '読み込み中…';
  }
  if (shown !== i) { shown = i; document.title = `${m.title}｜裴 元嘉`; }
  flash.style.background = col; flash.style.opacity = a.toFixed(3);
  hint.style.opacity = p < .01 ? 1 : 0;
  bar.style.width = (p * 100).toFixed(2) + '%';
});
