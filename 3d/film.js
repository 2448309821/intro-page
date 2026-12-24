// Scroll-scrubbed film: each scene is an Unreal-rendered clip (one per screen shape); the page seeks it frame by
// frame as the reader scrolls. Text is drawn by the page on the scene's surfaces (screens, board, sign, notes, tag)
// using the camera and surface corners stored for every frame, so it stays crisp and readable by screen readers.
// Buttons are real <a> elements mapped onto the surface with a perspective transform.
import * as THREE from './three.module.min.js';
import SCENES from './scenes/index.js';
import { href, seg, easeInOut, clamp01 } from './util.js';

const $ = s => document.querySelector(s);
let canvas = $('#c'); const flash = $('#flash'), hint = $('#hint'), bar = $('#bar i'), loading = $('#loading'), layer = $('#links');
const FPS = 30;

// ---------- text version ----------
const textHtml = SCENES.map(s => `<section><h2>${s.title}</h2>${(s.text || []).map(p => `<p>${p}</p>`).join('')}
  ${(s.links || []).map(l => `<p><a href="${href(l.href)}"${l.newTab ? ' target="_blank" rel="noopener"' : ''}>${l.label}</a></p>`).join('')}</section>`).join('');
const credit = '<p class="credit">映像：Unreal Engine 5 で制作。素材の一部は Poly Haven（CC0）。<a href="CREDITS.html">素材一覧</a></p>';
$('#text-sr').innerHTML = textHtml; $('#text-dialog-body').innerHTML = textHtml + credit;
$('#open-text').onclick = () => $('#text-dialog').showModal();
$('#close-text').onclick = () => $('#text-dialog').close();

// The graphics context can vanish at any moment (driver reset, memory shortage). The browser may give it back; if not,
// a new canvas takes over, and if that fails too the same story is shown as a plain page.
let renderer, lostAt = 0, tries = 0, plain = false;
function makeRenderer() {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.outputColorSpace = THREE.SRGBColorSpace; r.autoClear = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lostAt = performance.now(); document.documentElement.dataset.gl = 'lost'; });
  canvas.addEventListener('webglcontextrestored', regained);
  return r;
}
function regained() {
  lostAt = tries = 0; VP = 0; document.documentElement.dataset.gl = 'restored';
  slots.forEach((_, j) => unload(j));            // decoded frames died with the context: load the clips near the reader again
}
function recover() {
  if (performance.now() - lostAt < 1500) return;
  if (++tries > 5) return plainPage();
  const old = canvas; canvas = old.cloneNode(); old.replaceWith(canvas);
  try { renderer.dispose(); } catch { /* its context is gone already */ }
  try { renderer = makeRenderer(); regained(); } catch { lostAt = performance.now(); }
}
function plainPage() {
  plain = true; $('.fallback').innerHTML = `<img src="media/home_d.jpg" alt=""><div class="body">${textHtml}${credit}</div>`;
  document.documentElement.classList.add('no-webgl'); flash.style.opacity = 0; loading.hidden = true; layer.replaceChildren();
  if (shownTitle > 0) document.querySelectorAll('.fallback section')[shownTitle].scrollIntoView();
}

// ---------- layout ----------
const PACE = 2;
const total = SCENES.reduce((s, m) => s + (m.screens || 2) * PACE, 0);
$('#track').style.height = `${total * 100}vh`;
const starts = []; { let acc = 0; for (const m of SCENES) { starts.push(acc / total); acc += (m.screens || 2) * PACE; } }
const len = i => starts[i + 1] ?? 1;
const locate = p => { let i = SCENES.length - 1; while (i > 0 && p < starts[i]) i--; return [i, clamp01((p - starts[i]) / (len(i) - starts[i]))]; };
bar.parentElement.insertAdjacentHTML('beforeend', starts.slice(1).map(s => `<b style="left:${s * 100}%"></b>`).join(''));
const shape = () => (canvas.clientWidth || innerWidth) / (canvas.clientHeight || innerHeight) < .8 ? 'm' : 'd';
let SHAPE = shape();

// ---------- materials for surfaces ----------
// screen: emits its own light (opaque); ink: printed matter, multiplied into the lit paper of the film;
// chalk: light strokes laid over the board.
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
function surfMaterial(tex, mode, gain = 1) {
  const m = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, a: { value: 1 }, gain: { value: gain } }, vertexShader: VS,
    fragmentShader: `uniform sampler2D map; uniform float a, gain; varying vec2 vUv;
      void main(){ vec4 c = texture2D(map, vUv);
      ${mode === 'ink' ? 'gl_FragColor = vec4(mix(vec3(1.), c.rgb * gain, c.a * a), 1.);' : 'gl_FragColor = vec4(c.rgb * gain, c.a * a);'}
      #include <colorspace_fragment>
      }`,
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide
  });
  if (mode === 'ink') { m.blending = THREE.CustomBlending; m.blendSrc = THREE.DstColorFactor; m.blendDst = THREE.ZeroFactor; }
  return m;
}
// The film quad: cover-fits the clip to the window; w is its opacity (cross-dissolves).
const filmMat = () => new THREE.ShaderMaterial({
  uniforms: { map: { value: null }, a: { value: 1 }, scale: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'uniform vec2 scale; varying vec2 vUv; void main(){ vUv = (uv - .5) / scale + .5; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'uniform sampler2D map; uniform float a; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(map, vUv).rgb, a); }',
  transparent: true, depthTest: false, depthWrite: false
});

// ---------- per-scene slot: clip + frame data + surfaces ----------
const slots = SCENES.map(() => ({ state: 'idle' }));
// Web fonts arrive in small pieces, one per group of characters. Each scene asks for the pieces its own texts need (read from
// its drawing code) before it is shown; on a slow line it starts after 4 s anyway and is drawn again when they come.
function fontsFor(m) {
  const src = [m.create, m.draw, ...(m.text || []), 'NAME / 名前裴 元嘉'].join(' '), chalk = /CHALK|chalkLayer/.test(src);
  const faces = ['500 40px "IBM Plex Sans JP"', '700 40px "IBM Plex Sans JP"', ...(/\b600 /.test(src) ? ['600 40px "IBM Plex Sans JP"'] : []), ...(chalk ? ['600 40px "Klee One"'] : []), ...(/MONO/.test(src) ? ['500 40px "IBM Plex Mono"'] : [])];
  return Promise.all(faces.map(f => document.fonts.load(f, [...new Set(src)].join('')))).catch(() => {});
}
// iPhones read no picture from a clip until it has been played, so every clip is started (muted) and stopped at once.
// In low power mode even that needs a tap: then the page asks for one.
let needTap = false;
async function firstFrame(video, url) {
  const loaded = new Promise((ok, no) => { video.onloadeddata = ok; video.onerror = no; });
  const start = () => video.play().then(() => { needTap = false; }, e => { if (e.name === 'NotAllowedError' && video.readyState < 2) needTap = true; });
  const tapped = () => { if (video.readyState < 2) start(); };
  addEventListener('touchend', tapped); addEventListener('click', tapped);
  video.src = url; video.load(); const started = start();
  try { await loaded; await Promise.race([started, new Promise(r => setTimeout(r, 400))]); }
  finally { removeEventListener('touchend', tapped); removeEventListener('click', tapped); video.pause(); }
}
async function ensure(i) {
  const s = slots[i]; if (!s || s.state !== 'idle') return;
  s.state = 'loading'; const m = SCENES[i], key = `media/${m.film}_${SHAPE}`, shapeAt = SHAPE;
  try {
    const [data, blob] = await Promise.all([fetch(key + '.json').then(r => r.json()), fetch(key + '.mp4').then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })]);
    const fonts = fontsFor(m), inTime = await Promise.race([fonts.then(() => true), new Promise(r => setTimeout(r, 4000))]);
    if (shapeAt !== SHAPE) { s.state = 'idle'; return; }
    const video = document.createElement('video'); video.muted = video.defaultMuted = true; video.playsInline = true; video.preload = 'auto';
    await firstFrame(video, URL.createObjectURL(blob));
    if (shapeAt !== SHAPE) { URL.revokeObjectURL(video.src); s.state = 'idle'; return; }
    const tex = new THREE.VideoTexture(video); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter;
    const film = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), filmMat()); film.material.uniforms.map.value = tex; film.frustumCulled = false; const filmScene = new THREE.Scene(); filmScene.add(film);
    const scene = new THREE.Scene(), surfaces = {};
    const ctx = m.create ? m.create() : {};
    for (const [name, def] of Object.entries(m.surfaces || {})) {
      if (!data.surf[name]) continue;
      const c = document.createElement('canvas'); c.width = def.w; c.height = def.h;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.flipY = true;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2)); g.setIndex([0, 3, 2, 0, 2, 1]);
      const mesh = new THREE.Mesh(g, surfMaterial(t, def.mode || 'screen', def.gain ?? 1)); mesh.frustumCulled = false; scene.add(mesh);
      surfaces[name] = { def, c, x: c.getContext('2d'), tex: t, mesh, key: null };
    }
    const links = (m.buttons || []).map(b => {
      const a = document.createElement('a'), l = m.links[b.link];
      a.className = 'fbtn' + (b.alt ? ' alt' : ''); a.href = href(l.href); a.textContent = l.label + '  →';
      if (l.newTab) { a.target = '_blank'; a.rel = 'noopener'; }
      const ew = 640, eh = Math.round(640 * b.px[3] / b.px[2]); b.el = [ew, eh];
      a.style.width = ew + 'px'; a.style.height = eh + 'px'; a.style.fontSize = Math.round(Math.min(eh * .42, ew / a.textContent.length * 1.1)) + 'px'; a.docked = false;
      a.hidden = true; layer.append(a); return { b, a };
    });
    Object.assign(s, { state: 'ready', data, video, tex, film, filmScene, scene, surfaces, links, ctx, want: -1, shown: 0, busy: false, n: data.t.length });
    video.onerror = () => { if ((m.retry = (m.retry || 0) + 1) < 4) unload(i); };   // the decoder died: load the clip again
    video.onseeked = () => { s.busy = false; s.shown = s.req; tex.needsUpdate = true; };
    if (!inTime) fonts.then(() => { if (slots[i] !== s || s.state !== 'ready') return; s.ctx = m.create ? m.create() : {}; for (const o of Object.values(s.surfaces)) o.key = null; });
    seek(s, 0);
  } catch (e) { console.error('scene', m.id, e); s.state = 'failed'; }
}
function unload(i) {
  const s = slots[i]; if (s.state !== 'ready') { if (s.state !== 'loading') s.state = 'idle'; return; }
  s.video.onerror = s.video.onseeked = null; URL.revokeObjectURL(s.video.src); s.video.removeAttribute('src'); s.video.load(); s.tex.dispose(); s.film.geometry.dispose(); s.film.material.dispose();
  for (const v of Object.values(s.surfaces)) { v.tex.dispose(); v.mesh.geometry.dispose(); v.mesh.material.dispose(); }
  s.links.forEach(l => l.a.remove()); slots[i] = { state: 'idle' };
}
// t -> frame: the clip's frames are spaced by how much the picture changes; data.t holds each frame's t.
function frameOf(s, t) {
  const T = s.data.t; let lo = 0, hi = T.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
  return t - T[lo] < T[hi] - t ? lo : hi;
}
function seek(s, f) {
  s.want = f;
  if (s.busy && performance.now() - s.since < 1500 || !s.busy && f === s.shown && s.req === f) return;
  s.busy = true; s.since = performance.now(); s.req = f; s.video.currentTime = (f + .5) / FPS;
}

// ---------- camera from the stored frame (z up, metres) ----------
const camera = new THREE.PerspectiveCamera(40, 1, .01, 5000); camera.up.set(0, 0, 1);
function cover(s) {
  const va = s.data.aspect, sa = VW / VH;
  return sa > va ? [1, sa / va] : [va / sa, 1];          // uv scale of the film quad (x, y)
}
function place(s, f) {
  const [px, py, pz, lx, ly, lz, fov, roll] = s.data.cam[f], [kx, ky] = cover(s);
  camera.position.set(px, py, pz); camera.up.set(0, 0, 1); camera.lookAt(lx, ly, lz);
  if (roll) camera.rotateZ(THREE.MathUtils.degToRad(-roll));
  camera.aspect = VW / VH;
  camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) / ky));
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  s.film.material.uniforms.scale.value.set(kx, ky);
}
const P = new THREE.Vector3(), Q = new THREE.Vector3(), N = new THREE.Vector3();
function cornersAt(s, name, f) {
  const v = s.data.surf[name]; return Array.isArray(v[0]) || v[0] === null ? v[f] : v;
}
function drawSurfaces(s, f, t, alpha) {
  for (const [name, o] of Object.entries(s.surfaces)) {
    const c = cornersAt(s, name, f);
    if (!c) { o.mesh.visible = false; continue; }
    o.mesh.geometry.attributes.position.array.set(c); o.mesh.geometry.attributes.position.needsUpdate = true;
    // hide faces turned away from the camera (the gate sign has two)
    P.set(c[3] - c[0], c[4] - c[1], c[5] - c[2]); Q.set(c[9] - c[0], c[10] - c[1], c[11] - c[2]); N.crossVectors(Q, P);
    Q.set(c[0], c[1], c[2]).sub(camera.position);
    o.mesh.visible = N.dot(Q) < 0;
    if (!o.mesh.visible) continue;
    const k = s.ctx && SCENES[s.idx].draw(name, o.x, t, o, s.ctx);
    if (k) o.tex.needsUpdate = true;
    o.mesh.material.uniforms.a.value = alpha * (o.def.alpha ? o.def.alpha(t) : 1);
  }
}

// ---------- buttons: CSS perspective map of a surface rectangle ----------
function homography(w, h, p) {   // unit rect (0,0)-(w,h) -> four screen points p[0..3] (tl, tr, br, bl)
  const [x0, y0] = p[0], [x1, y1] = p[1], [x2, y2] = p[2], [x3, y3] = p[3];
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
  return [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, x0, y0, 0, 1];
}
function project(x, y, z) { P.set(x, y, z).project(camera); return [(P.x + 1) / 2 * VW, (1 - P.y) / 2 * VH, P.z]; }
function placeLinks(s, f, t, show) {
  for (const { b, a } of s.links) {
    const c = cornersAt(s, b.surf, f), def = s.surfaces[b.surf]?.def; let op = show ? b.on(t) : 0;
    if (!c || !def || op < .02) { a.hidden = true; continue; }
    if (SHAPE === 'm') {       // once the object is far away its buttons leave with it
      const l = project(c[0], c[1], c[2]), r = project(c[3], c[4], c[5]); op *= clamp01((Math.hypot(r[0] - l[0], r[1] - l[1]) / VW - .42) / .14);
      if (op < .02) { a.hidden = true; continue; }
    }
    const pt = (u, v) => [0, 1, 2].map(j => c[j] + (c[3 + j] - c[j]) * u + (c[9 + j] - c[j]) * v);   // u across, v down
    const [x, y, w, h] = b.px, u0 = x / def.w, u1 = (x + w) / def.w, v0 = y / def.h, v1 = (y + h) / def.h;
    const q = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => project(...pt(u, v)));
    if (q.some(p => p[2] > 1)) { a.hidden = true; continue; }
    a.hidden = false; a.style.opacity = op; a.style.pointerEvents = op > .8 ? 'auto' : 'none';
    // On phones a button printed on a small object would be too small to tap: dock it under the object at full size.
    const dock = SHAPE === 'm' && Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) < 38;
    if (dock !== a.docked) {
      a.docked = dock; const [ew, eh] = b.el, dw = Math.min(330, VW * .84);
      a.style.width = (dock ? dw : ew) + 'px'; a.style.height = (dock ? 50 : eh) + 'px';
      a.style.fontSize = (dock ? Math.min(17, dw / (a.textContent.length + 1)) : Math.round(Math.min(eh * .42, ew / (a.textContent.length) * 1.1))) + 'px';
    }
    if (dock) {
      const low = Math.max(project(c[6], c[7], c[8])[1], project(c[9], c[10], c[11])[1]), n = s.links.findIndex(l => l.a === a), w = Math.min(330, VW * .84);
      const top = Math.min(low + 18, VH - 96 - s.links.length * 60) + n * 60;
      a.style.transform = `translate(${((VW - w) / 2).toFixed(1)}px, ${top.toFixed(1)}px)`; continue;
    }
    a.style.transform = `matrix3d(${homography(b.el[0], b.el[1], q).map(v => v.toFixed(6)).join(',')})`;
  }
}

// ---------- scroll ----------
gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true });
const state = { p: 0 };
const debugAt = new URLSearchParams(location.search).get('at');
if (debugAt) {
  const [sc, tt] = debugAt.split(':'), i = isNaN(+sc) ? SCENES.findIndex(m => m.id === sc) : +sc;
  state.p = starts[i] + (len(i) - starts[i]) * (+tt || 0); document.documentElement.classList.add('debug-at');
} else gsap.to(state, { p: 1, ease: 'none', scrollTrigger: { trigger: '#track', start: 'top top', end: 'bottom bottom', scrub: 1.4 } });

function seam(p, i, t) {
  const m = SCENES[i], segLen = j => len(j) - starts[j]; let a = -1;
  if (m.xOut && SCENES[i + 1]?.xIn && t > 1 - m.xOut) a = i; else if (m.xIn && SCENES[i - 1]?.xOut && t < m.xIn) a = i - 1;
  if (a < 0) return null;
  const b = a + 1, w0 = starts[b] - SCENES[a].xOut * segLen(a), w1 = starts[b] + SCENES[b].xIn * segLen(b);
  return [a, b, easeInOut(clamp01((p - w0) / (w1 - w0)))];
}
let VW = 0, VH = 0, VP = 0, shownTitle = -1;
try { renderer = makeRenderer(); } catch { plainPage(); throw new Error('WebGL unavailable'); }
const vw = () => canvas.clientWidth || innerWidth, vh = () => canvas.clientHeight || innerHeight;
function fit() {
  const w = vw(), h = vh(), pr = Math.min(devicePixelRatio, 2);
  if (w === VW && h === VH && pr === VP) return; VW = w; VH = h; VP = pr;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  const sh = shape(); if (sh !== SHAPE) { SHAPE = sh; slots.forEach((_, j) => unload(j)); }
}
function resize() { fit(); }
addEventListener('resize', resize); resize();

// Draws scene j at its t with weight w; returns true once its seeked frame matches the wanted one.
function show(j, t, w, first) {
  const s = slots[j]; s.idx = j;
  seek(s, frameOf(s, t));
  const f = s.shown; place(s, f);
  s.film.material.uniforms.a.value = first ? 1 : w;
  renderer.render(s.filmScene, camera);
  drawSurfaces(s, f, s.data.t[f], w);
  renderer.render(s.scene, camera);
  placeLinks(s, f, s.data.t[f], w > .5);
}
let ready = 0;
if (debugAt) window.__film = { slots, camera, SCENES };
function tick() {
  if (plain) return;
  const p = state.p, [i, t] = locate(p);
  if (lostAt) {
    flash.style.background = `#fff center/cover url(media/${SCENES[i].film}_${SHAPE}.jpg)`; flash.style.opacity = 1; loading.hidden = false; loading.textContent = '読み込み中…';
    slots.forEach(s => s.links?.forEach(l => l.a.hidden = true)); return recover();
  }
  fit();
  for (let j = i - 1; j <= i + 2; j++) if (j >= 0 && j < SCENES.length) ensure(j);
  slots.forEach((s, j) => { if (Math.abs(j - i) > 2) unload(j); });
  slots.forEach((s, j) => { if (s.state === 'ready' && Math.abs(j - i) > 1) s.links.forEach(l => l.a.hidden = true); });
  const m = SCENES[i], s = slots[i], [fi, fo] = m.fade || [.06, .06];
  const inColor = i > 0 ? SCENES[i - 1].flashOut || '#fff' : m.flashIn || '#fff';
  let a = 0, col = inColor;
  const dIn = m.xIn && SCENES[i - 1]?.xOut, dOut = m.xOut && SCENES[i + 1]?.xIn;
  if ((i > 0 || m.flashIn) && !dIn) { const k = 1 - seg(t, 0, fi); if (k > a) { a = k; col = inColor; } }
  if ((i < SCENES.length - 1 || m.flashOut) && !dOut) { const k = seg(t, 1 - fo, 1); if (k > a) { a = k; col = m.flashOut || '#fff'; } }
  renderer.clear();
  const sm = seam(p, i, t);
  if (sm && slots[sm[0]].state === 'ready' && slots[sm[1]].state === 'ready') {
    const [ia, ib, w] = sm;
    slots.forEach((q, j) => { if (q.state === 'ready' && j !== ia && j !== ib) q.links.forEach(l => l.a.hidden = true); });
    show(ia, ia === i ? t : 1, 1 - w, true); show(ib, ib === i ? t : 0, w, false);
    a = 0; loading.hidden = true; ready++;
  } else if (s.state === 'ready') {
    slots.forEach((q, j) => { if (q.state === 'ready' && j !== i) q.links.forEach(l => l.a.hidden = true); });
    show(i, t, 1, true); loading.hidden = true; ready++;
  } else {
    a = 1; col = t < .5 && s.state !== 'failed' ? `${inColor} center/cover url(media/${m.film}_${SHAPE}.jpg)` : inColor; loading.hidden = false;
    loading.textContent = s.state === 'failed' ? 'この場面を読み込めませんでした（テキスト版をご覧ください）' : needTap ? '画面をタップすると始まります' : '読み込み中…';
  }
  if (ready === 30) document.documentElement.dataset.ready = '1';
  if (shownTitle !== i) { shownTitle = i; document.title = `${m.title}｜裴 元嘉`; }
  flash.style.background = col; flash.style.opacity = a.toFixed(3);
  hint.style.opacity = p < .01 ? 1 : 0; bar.style.width = (p * 100).toFixed(2) + '%';
}
(function loop() { requestAnimationFrame(loop); tick(); })();
if (debugAt) setInterval(() => { if (document.hidden || !document.hasFocus()) tick(); }, 200);   // screenshots of a background tab
