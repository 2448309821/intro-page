// A film the reader can watch or scroll: each scene is an Unreal-rendered clip (one per screen shape). Left alone it plays by
// itself and rests wherever there is something to read (`stops` of the scene); scrolling takes over at any moment. Text is drawn by the page on the scene's surfaces (screens, board, sign, notes, tag)
// using the camera and surface corners stored for every frame, so it stays crisp and readable by screen readers.
// Buttons are real <a> elements mapped onto the surface with a perspective transform.
import * as THREE from './three.module.min.js';
import SCENES from './scenes/index.js';
import { href, seg, easeInOut, clamp01 } from './util.js';

const $ = s => document.querySelector(s);
let canvas = $('#c'); const flash = $('#flash'), bar = $('#bar i'), loading = $('#loading'), layer = $('#links');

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
      ${mode === 'ink' ? 'gl_FragColor = vec4(mix(vec3(1.), c.rgb * gain, c.a * a), 1.);' : mode === 'glass' ? 'gl_FragColor = vec4(c.rgb * gain * a, a * .7 * dot(c.rgb, vec3(.3, .59, .11)));' : 'gl_FragColor = vec4(c.rgb * gain, c.a * a);'}
      #include <colorspace_fragment>
      }`,
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide
  });
  if (mode === 'glass') { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; }      // light of a display added to the reflections the film shows in its dark glass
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
    Object.assign(s, { state: 'ready', data, video, tex, film, filmScene, scene, surfaces, links, ctx, want: -1, shown: 0, busy: false, playing: false, n: data.t.length, fps: data.fps || 30, still: stillness(data) });
    video.onerror = () => { if ((m.retry = (m.retry || 0) + 1) < 4) unload(i); };   // the decoder died: load the clip again
    video.onseeked = () => { s.busy = false; s.shown = s.req; tex.needsUpdate = true; };
    if (video.requestVideoFrameCallback) (function next() { video.requestVideoFrameCallback((_, m) => {   // which frame is on show while the clip plays
      if (slots[i] !== s) return; s.shown = Math.min(s.n - 1, Math.round(m.mediaTime * s.fps)); s.moved = performance.now(); next(); }); })();
    if (!inTime) fonts.then(() => { if (slots[i] !== s || s.state !== 'ready') return; s.ctx = m.create ? m.create() : {}; for (const o of Object.values(s.surfaces)) o.key = null; });
    seek(s, 0);
      m.tries = 0;
  } catch (e) {                                              // a busy graphics card or a dropped connection: try again before giving up
    m.tries = (m.tries || 0) + 1; console.warn('scene', m.id, 'try', m.tries, e);
    s.state = 'waiting'; setTimeout(() => { if (slots[i] === s) s.state = m.tries < 4 ? 'idle' : 'failed'; }, 700 * m.tries);
  }
}
function unload(i) {
  const s = slots[i]; if (s.state !== 'ready') { if (s.state === 'failed') { s.state = 'idle'; SCENES[i].tries = 0; } return; }
  s.video.onerror = s.video.onseeked = null; URL.revokeObjectURL(s.video.src); s.video.removeAttribute('src'); s.video.load(); s.tex.dispose(); s.film.geometry.dispose(); s.film.material.dispose();
  for (const v of Object.values(s.surfaces)) { v.tex.dispose(); v.mesh.geometry.dispose(); v.mesh.material.dispose(); }
  s.links.forEach(l => l.a.remove()); slots[i] = { state: 'idle' };
}
// t -> frame (with fraction): the clip's frames are spaced by how much the picture changes; data.t holds each frame's t.
function frameAt(s, t) {
  const T = s.data.t; let lo = 0, hi = T.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
  return lo + clamp01((t - T[lo]) / (T[hi] - T[lo] || 1));
}
const perFrame = (s, f) => { const T = s.data.t, k = Math.round(f), a = Math.max(0, k - 3), b = Math.min(T.length - 1, k + 3); return Math.max((T[b] - T[a]) / (b - a), 1e-5); };
// How still each frame is, 0 (the camera travels) .. 1 (it rests): only there may the story slow down for the texts to appear.
function stillness(d) {
  const n = d.t.length, u = (d.fps || 30) / 30, m = d.cam.map((c, i) => {
    const b = d.cam[Math.min(n - 1, i + 1)], a = i < n - 1 ? c : d.cam[i - 1], e = i < n - 1 ? b : c, dir = q => { const v = [q[3] - q[0], q[4] - q[1], q[5] - q[2]], l = Math.hypot(...v); return [v.map(x => x / l), l]; };
    const [da, la] = dir(a), [db] = dir(e); return (Math.hypot(...da.map((x, j) => x - db[j])) + Math.hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]) / Math.min(la, 6)) / Math.tan(c[6] * Math.PI / 360) * 540 * u;   // pixels of a 1080 picture per 1/30 s
  });
  const r = Math.round(4 * u); return m.map((_, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += m[j]; k++; } return clamp01((3.5 - s / k) / 2.5); });
}
function seek(s, f) {
  s.want = f;
  if (s.busy && performance.now() - s.since < 1500 || !s.busy && f === s.shown && s.req === f) return;
  s.busy = true; s.since = performance.now(); s.req = f; s.video.currentTime = (f + .5) / s.fps;
}
function halt(s) { if (s.playing) { s.playing = false; s.video.pause(); } }
// Brings the clip to frame f, which moves at v frames per second. Forward the clip simply plays, a little faster or slower
// until it is there, because a seek for every frame looks jerky. Backward and far away it seeks; so do browsers that refuse to play.
function follow(s, f, v) {
  const V = s.video, now = performance.now(), last = s.n - 1; f = Math.min(f, last);
  if (s.busy && now - s.since < 1500) return;
  if (s.playing && V.ended) { s.playing = false; s.shown = last; }
  if (s.playing && !V.requestVideoFrameCallback) { const k = Math.min(last, Math.floor(V.currentTime * s.fps + .01)); if (k !== s.shown) { s.shown = k; s.moved = now; } }
  const gap = f - s.shown, u = s.fps / 30, speed = Math.min(4, Math.max(.1, (v + gap * 5) / s.fps));
  if (s.playing) {
    if (gap < -3 * u || gap > 45 * u) { halt(s); return seek(s, Math.round(f)); }
    if (gap < .6 && v < 2) return halt(s);
    if (gap > 2 * u && now - s.moved > 1500) { s.slow = (s.slow || 0) + 1; s.noPlay = now + 1500 * s.slow; halt(s); return seek(s, Math.round(f)); }      // did not get going (busy computer): seek for a while, then try again
    if (Math.abs(speed - V.playbackRate) > .06 * speed) V.playbackRate = speed;
    return;
  }
  if (gap >= .8 && gap <= 45 * u && !(s.noPlay > now) && s.shown < last - 1) {
    s.playing = true; s.moved = now; V.playbackRate = speed;
    V.play().catch(e => { if (e.name !== 'AbortError') { s.noPlay = Infinity; s.playing = false; } }); return;
  }
  if (gap > -3 * u && gap < 0 && v >= 0) return;               // stopped a moment late: leave it, a step back would show
  if (Math.abs(gap) >= .5) seek(s, Math.round(f));
}

// ---------- camera from the stored frame (z up, metres) ----------
const camera = new THREE.PerspectiveCamera(40, 1, .01, 5000); camera.up.set(0, 0, 1);
function cover(s) {
  const va = s.data.aspect, sa = VW / VH;
  return sa > va ? [1, sa / va] : [va / sa, 1];          // uv scale of the film quad (x, y)
}
function place(s, f) {
  const [px, py, pz, lx, ly, lz, fov, roll] = s.data.cam[f], [cx, cy] = cover(s), kx = cx * auto.zoom, ky = cy * auto.zoom;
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

// ---------- scroll and autoplay ----------
const state = { p: 0, v: 0 };                              // place in the story 0..1 and its speed per second
const debugAt = new URLSearchParams(location.search).get('at'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STOPS = SCENES.flatMap((m, i) => (m.stops || []).map(([t, sec]) => ({ i, t, sec, p: starts[i] + (len(i) - starts[i]) * t })));
const FINAL = STOPS[STOPS.length - 1], TPS = .12;          // TPS: most of a scene's t that may pass per second, so texts appear at reading pace
const auto = { on: false, rest: null, held: 0, wait: 0, ramp: 0, boost: 1, zoom: 1, y: 0 };
let room = 1; const measure = () => { room = Math.max(1, document.documentElement.scrollHeight - innerHeight); }; measure();
if (debugAt) {
  const [sc, tt] = debugAt.split(':'), i = isNaN(+sc) ? SCENES.findIndex(m => m.id === sc) : +sc;
  state.p = starts[i] + (len(i) - starts[i]) * (+tt || 0); document.documentElement.classList.add('debug-at');
}
function play() {
  if (state.p >= FINAL.p - 1e-4) { state.p = 0; }
  auto.on = true; auto.rest = null; auto.ramp = 0; auto.boost = 1; state.v = 0; controls();
}
function pause() { if (!auto.on) return; auto.on = false; auto.rest = null; state.v = 0; controls(); }
function go() { auto.passed = auto.rest; auto.rest = null; auto.ramp = 0; auto.boost = 1; controls(); }
// A tap: at a rest, go on now; on the way, hurry to the next rest.
function tap() { if (!auto.on || auto.rest?.sec === Infinity) return; if (auto.rest) go(); else auto.boost = 2.5; }
const busyReading = () => $('#text-dialog').open || layer.querySelector('.fbtn:hover, .fbtn:focus-visible');
function autoStep(dt) {
  if (auto.rest) {
    if (auto.rest.sec === Infinity || busyReading()) return;
    auto.held += dt; if (auto.held >= auto.rest.sec) go(); return;
  }
  const [i, t] = locate(state.p), s = slots[i], span = len(i) - starts[i], nx = slots[i + 1];
  if ($('#text-dialog').open) return;
  if (s.state === 'failed') { state.p += .3 * span * dt; return; }
  if (s.state !== 'ready' || t > .85 && nx && nx.state !== 'ready' && nx.state !== 'failed') { state.v = 0; return; }
  const f = frameAt(s, t), per = perFrame(s, f), stop = STOPS.find(q => q !== auto.passed && q.p > state.p - 1e-9);
  auto.ramp = Math.min(1, auto.ramp + dt / .7);
  auto.wait = f - s.shown > 8 * s.fps / 30 ? auto.wait + dt : 0; if (auto.wait > 2) { auto.wait = 0; halt(s); s.busy = false; seek(s, Math.round(f)); }   // stuck: fetch the picture directly
  const lag = clamp01(1 - (f - s.shown - 5 * s.fps / 30) / (s.fps / 3));           // a slow computer: let the clip catch up
  const soft = stop && stop.i === i ? Math.min(1, .15 + Math.max(0, frameAt(s, stop.t) - f) / (s.fps * .37)) : 1;
  const free = s.fps * per, quiet = s.still[Math.round(f)] ?? 0, base = free > TPS ? free + (TPS - free) * quiet : free;
  const rate = base * auto.boost * (.15 + .85 * easeInOut(auto.ramp)) * soft * lag;
  state.v = rate * span; const p = state.p + state.v * dt;
  if (stop && p >= stop.p) { state.p = stop.p; state.v = 0; auto.rest = stop; auto.held = 0; controls(); } else state.p = Math.min(1, p);
}
function scrollStep(dt) {                                    // follows the scroll position like a damped spring: no jerk from wheel notches
  const goal = Math.min(1, Math.max(0, scrollY / room)), w = 2 / .32, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = state.p - goal, k = (state.v + w * d) * dt;
  state.v = (state.v - w * k) * e; state.p = goal + (d + k) * e; if (Math.abs(state.p - goal) < 1e-6) { state.p = goal; state.v = 0; }
}
let clock = 0;
function advance() {
  const now = performance.now(), dt = Math.min(.1, (now - clock) / 1000); clock = now; if (debugAt) return;
  if (auto.on) {
    autoStep(dt); const y = Math.round(state.p * room); if (y !== auto.y || Math.abs(scrollY - y) > 1) { auto.y = y; scrollTo(0, y); }
  } else scrollStep(dt);
  // while it rests the picture drifts closer by a hair, so it does not look frozen
  const z = auto.on && auto.rest && !calm ? 1 + .016 * (1 - Math.exp(-auto.held / 2.5)) : 1; if (auto.rest?.sec === Infinity) auto.held += dt;
  auto.zoom += (z - auto.zoom) * (auto.on && auto.rest ? 1 : 1 - Math.exp(-dt / .5)); if (Math.abs(auto.zoom - 1) < 1e-4) auto.zoom = 1;
  const ring = auto.on && auto.rest && auto.rest.sec !== Infinity ? auto.held / auto.rest.sec : 0; $('#ring').style.strokeDashoffset = (100 * (1 - ring)).toFixed(1);
}
// controls: one round button (pause / play / again) and, at a rest, "next"
const playBtn = $('#play'), cue = $('#cue'), touch = matchMedia('(hover: none)').matches;
const ICON = { pause: 'M8 6h3v12H8zM13 6h3v12h-3z', play: 'M9 6l9 6-9 6z', again: 'M12 6a6 6 0 1 0 6 6h-2a4 4 0 1 1-4-4v3l5-4-5-4z' };
function controls() {
  const end = state.p >= FINAL.p - 1e-4, mode = auto.on && !end ? 'pause' : end ? 'again' : 'play';
  $('#icon').setAttribute('d', ICON[mode]); $('#ctl').dataset.mode = mode;
  $('#play-label').textContent = { pause: '', play: '自動再生', again: 'もう一度見る' }[mode]; playBtn.setAttribute('aria-label', { pause: '一時停止', play: '自動再生', again: 'もう一度見る' }[mode]);
  const next = auto.on && auto.rest && !end; cue.hidden = !next; if (next) cue.textContent = auto.rest.intro ? '自動で進みます' : touch ? 'タップで次へ' : 'クリックで次へ';
}
playBtn.onclick = e => { if ($('#ctl').dataset.mode === 'pause') pause(); else play(); if (e.detail) playBtn.blur(); };       // after a mouse click the space bar means "next" again
cue.onclick = tap;
addEventListener('click', e => { if (!e.target.closest('a, button, dialog')) tap(); });
addEventListener('wheel', e => { if (e.deltaY && !$('#text-dialog').open) pause(); }, { passive: true });
let ty = null; addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', e => { if (ty !== null && Math.abs(e.touches[0].clientY - ty) > 8 && !$('#text-dialog').open) pause(); }, { passive: true });
addEventListener('scroll', () => { if (auto.on && Math.abs(scrollY - auto.y) > 80) pause(); }, { passive: true });      // scroll bar, assistive tools
addEventListener('keydown', e => {
  if ($('#text-dialog').open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) pause();
  else if ((e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') && auto.on && !e.target.closest('a, button')) { e.preventDefault(); tap(); }
});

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
function resize() { fit(); measure(); }
addEventListener('resize', resize); resize();

// Draws scene j at its t with weight w; returns true once its seeked frame matches the wanted one.
function show(j, t, w, first, v = 0) {
  const s = slots[j]; s.idx = j; s.seen = drawn;
  const fw = frameAt(s, t); follow(s, fw, v / perFrame(s, fw));
  const f = s.shown, T = s.data.t, tt = Math.min(T[Math.min(s.n - 1, f + 2)], Math.max(T[Math.max(0, f - 2)], t)); place(s, f);   // texts run on the exact time, the camera on the frame shown
  s.film.material.uniforms.a.value = first ? 1 : w;
  renderer.render(s.filmScene, camera);
  drawSurfaces(s, f, tt, w);
  renderer.render(s.scene, camera);
  placeLinks(s, f, tt, w > .5);
}
let ready = 0, drawn = 0;
if (location.search) window.__film = { slots, camera, SCENES, state, auto, STOPS };
function tick() {
  if (plain) return;
  drawn++; advance();
  const p = state.p, [i, t] = locate(p), v = state.v / (len(i) - starts[i]);
  if (lostAt) {
    flash.style.background = `#fff center/cover url(media/${SCENES[i].film}_${SHAPE}.jpg)`; flash.style.opacity = 1; loading.hidden = false; loading.textContent = '読み込み中…';
    slots.forEach(s => s.links?.forEach(l => l.a.hidden = true)); return recover();
  }
  fit();
  const there = j => !slots[j] || slots[j].state === 'ready' || slots[j].state === 'failed';   // one film after the other: the one on show gets the whole line
  ensure(i); if (there(i)) { ensure(i + 1); if (there(i + 1)) { ensure(i + 2); ensure(i - 1); } }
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
    show(ia, ia === i ? t : 1, 1 - w, true, ia === i ? v : 0); show(ib, ib === i ? t : 0, w, false, ib === i ? v : 0);
    a = 0; loading.hidden = true; ready++;
  } else if (s.state === 'ready') {
    slots.forEach((q, j) => { if (q.state === 'ready' && j !== i) q.links.forEach(l => l.a.hidden = true); });
    show(i, t, 1, true, v); loading.hidden = true; ready++;
  } else {
    a = 1; col = t < .5 && s.state !== 'failed' ? `${inColor} center/cover url(media/${m.film}_${SHAPE}.jpg)` : inColor; loading.hidden = false;
    loading.textContent = s.state === 'failed' ? 'この場面を読み込めませんでした（テキスト版をご覧ください）' : needTap ? '画面をタップすると始まります' : '読み込み中…';
  }
  slots.forEach(q => { if (q.state === 'ready' && q.seen !== drawn) halt(q); });
  if (ready === 1 && !debugAt) {                             // the first picture is there: begin, unless the reader has already scrolled (the owner wants this for everybody; the wheel or the button stops it)
    if (scrollY < 5) { play(); auto.rest = { i: 0, t: 0, p: 0, sec: 2.2, intro: true }; auto.held = 0; } controls();
  }
  if (ready === 30) document.documentElement.dataset.ready = '1';
  if (shownTitle !== i) { shownTitle = i; document.title = `${m.title}｜裴 元嘉`; }
  flash.style.background = col; flash.style.opacity = a.toFixed(3);
  bar.style.width = (p * 100).toFixed(2) + '%';
}
(function loop() { requestAnimationFrame(loop); tick(); })();
if (debugAt) setInterval(() => { if (document.hidden || !document.hasFocus()) tick(); }, 200);   // screenshots of a background tab
