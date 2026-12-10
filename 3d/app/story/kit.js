// Helpers shared by the scene modules: baked-scene loading, canvas text, chalk, camera paths, buttons.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/jsm/GLTFLoader.js';
import { DRACOLoader } from '../../vendor/jsm/DRACOLoader.js';

export { THREE };
/** Site-relative link -> URL from this page (story.html sets <html data-root>). */
export const ROOT = document.documentElement.dataset.root || '';
export const href = p => /^(https?:|mailto:|#)/.test(p) ? p : ROOT + p;
const ASSETS = new URL('../assets/', import.meta.url).href;
const draco = new DRACOLoader().setDecoderPath(new URL('../../vendor/draco/', import.meta.url).href);
const gltfLoader = new GLTFLoader().setDRACOLoader(draco);
const texLoader = new THREE.TextureLoader();

// Lightmap size: 4096 on big desktop screens, 2048 elsewhere (GPU memory on phones).
export const LM_RES = Math.max(screen.width, screen.height) * Math.min(devicePixelRatio, 2) >= 2400 && matchMedia('(pointer:fine)').matches ? 4096 : 2048;

// ---------- math ----------
export const clamp01 = v => Math.min(1, Math.max(0, v));
export const seg = (t, a, b) => clamp01((t - a) / (b - a));          // 0..1 while t goes a..b
export const ease = t => t * t * (3 - 2 * t);
export const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const B = (x, y, z) => new THREE.Vector3(x, z, -y);           // Blender z-up -> three
export const lerp = THREE.MathUtils.lerp;

/** Camera path through keys [[t, pos, look], ...] (t ascending, 0..1). Eases in and out of every key,
 *  so the camera settles on each key — put two keys with the same pos/look to hold a shot. */
export function path(keys) {
  const look = new THREE.Vector3();
  return (camera, t) => {
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [a, pa, la] = keys[i], [b, pb, lb] = keys[i + 1], k = ease(seg(t, a, b));
    camera.position.lerpVectors(pa, pb, k);
    camera.lookAt(look.lerpVectors(la, lb, k));
  };
}

/** Distance at which a rect of half-size (halfW, halfH) metres fills the view, with `margin` (1.1 = 10% air). */
export function fitDistance(camera, halfW, halfH, margin = 1.1) {
  const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  return Math.max(halfW * margin / (tv * camera.aspect), halfH * margin / tv);
}
/** Narrow (portrait) screens get a wider lens so close-ups still fit. */
export function lensFor(camera, wide = 38, portrait = 52) {
  camera.fov = camera.aspect < .8 ? portrait : wide; camera.updateProjectionMatrix();
}

// ---------- loading ----------
/** Load assets/<name>.glb and its lightmap assets/<lm||name>_lm_<res>.webp.
 *  Returns { root, surfaces } where surfaces['TEXT_xxx'] is the material for each text surface,
 *  and objects maps object names to meshes (for things that move). */
export async function loadBaked(name, { lm = name, envBoost = 3 } = {}) {
  const [gltf, map] = await Promise.all([
    gltfLoader.loadAsync(ASSETS + name + '.glb'),
    texLoader.loadAsync(`${ASSETS}${lm}_lm_${LM_RES}.webp`)
  ]);
  map.flipY = false; map.channel = 1; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const surfaces = {}, objects = {};
  const meshes = [];
  gltf.scene.traverse(o => { if (o.name) objects[o.name] = o; if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {                          // baked meshes have the second UV set
    if (!o.geometry.attributes.uv1) continue;
    for (const m of [].concat(o.material)) { m.lightMap = map; m.lightMapIntensity = 4 * Math.PI; }
  }
  for (const o of meshes) {
    const baked = !!o.geometry.attributes.uv1;
    if (!baked) {                                    // loose (moving) parts: no lightmap, lit by the environment
      o.material = [].concat(o.material).map(m => { const c = m.clone(); c.lightMap = null; c.envMapIntensity = envBoost; return c; });
      if (o.material.length === 1) o.material = o.material[0];
    }
    for (const m of [].concat(o.material)) if (m.name.startsWith('TEXT_')) (surfaces[m.name] ||= []).push(m);
  }
  return { root: gltf.scene, surfaces, objects, lightmap: map };
}

/** Put a canvas texture on every material of a TEXT_ surface (keeps the lightmap so it sits in the room's light).
 *  `basic: true` makes it self-lit (screens). */
export function applyCanvas(baked, surface, tex, { basic = false, owner } = {}) {
  for (const m of baked.surfaces[surface] || []) {
    m.map = tex; m.color.set('#ffffff');
    if (basic) { m.emissive?.set('#ffffff'); m.emissiveMap = tex; m.emissiveIntensity = 1; m.lightMap = null; }
    m.needsUpdate = true;
  }
  if (!baked.surfaces[surface]) console.warn('no surface', surface);
}

// ---------- canvas text ----------
/** A drawing surface backed by a texture. call commit() after drawing. */
export function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 8;
  return { c, x, tex, w, h, commit() { tex.needsUpdate = true; } };
}
export const FONT = '"IBM Plex Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif';
export const CHALK = '"Klee One", "IBM Plex Sans JP", sans-serif';
export const MONO = '"IBM Plex Mono", "Consolas", "Menlo", monospace';
export const COLORS = { navy: '#0f1b2a', blue: '#1d3fae', yellow: '#f2c230', paper: '#f7f3ea', red: '#d83b2d', green: '#2e8b57' };

/** Draw text that wraps inside maxWidth; returns the y after the last line. */
export function wrapText(x, text, left, top, maxWidth, lineHeight) {
  let line = '', y = top;
  for (const ch of text) {
    if (x.measureText(line + ch).width > maxWidth && line) { x.fillText(line, left, y); line = ch; y += lineHeight; }
    else line += ch;
  }
  if (line) x.fillText(line, left, y);
  return y + lineHeight;
}

/** Draw `layer` (a canvas) revealed left to right over its boxes [{x0, w, top, h}] — handwriting / typing. */
export function revealBoxes(x, layer, boxes, t, alpha = 1, glow = 0) {
  if (t <= 0) return;
  const total = boxes.reduce((s, b) => s + b.w, 0); let left = t * total;
  for (const b of boxes) {
    const w = Math.min(b.w, left); left -= w; if (w <= 0) break;
    x.save(); x.beginPath(); x.rect(b.x0 - 20, b.top, w + 20, b.h); x.clip();
    if (glow) { x.globalAlpha = alpha * glow; x.filter = 'blur(2px)'; x.drawImage(layer, 0, 0); x.filter = 'none'; }
    x.globalAlpha = alpha; x.drawImage(layer, 0, 0); x.restore();
  }
  x.globalAlpha = 1;
}

/** Chalk text layer: centred lines [{txt, size, y, col, rot}] on a W x H transparent canvas, broken up with grain. */
export function chalkLayer(W, H, lines) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.textBaseline = 'alphabetic';
  const boxes = [];
  for (const { txt, size, y, col = '#f1f3ee', rot = 0, cx = W / 2 } of lines) {
    x.font = `600 ${size}px ${CHALK}`;
    const w = x.measureText(txt).width;
    x.save(); x.translate(cx, y); x.rotate(rot); x.fillStyle = col; x.fillText(txt, -w / 2, 0); x.restore();
    boxes.push({ x0: cx - w / 2, w, top: y - size * 1.05, h: size * 1.35 });
  }
  x.globalCompositeOperation = 'destination-out';
  const n = W * H / 35;
  for (let i = 0; i < n; i++) { x.fillStyle = `rgba(0,0,0,${.35 + Math.random() * .65})`; x.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 1.8, 1 + Math.random() * 1.4); }
  for (let i = 0; i < n / 33; i++) { x.fillStyle = `rgba(0,0,0,${.15 + Math.random() * .35})`; x.fillRect(Math.random() * W, Math.random() * H, 6 + Math.random() * 26, 1); }
  return { c, boxes };
}

// ---------- clickable buttons on props ----------
/** A button drawn on a small plane: { mesh, href, label, setActive(bool) }. Place mesh yourself (or pass parent+pos).
 *  The engine raycasts `ctx.buttons`; a button only reacts while active (set it when its text has appeared). */
const href_ = p => /^(https?:|mailto:|#)/.test(p) ? p : ROOT + p;
export function button({ label, href, newTab = false, w = .5, h = .12, color = COLORS.blue, text = '#fff', px = 1024 }) {
  const ch = Math.round(px * h / w), cv = canvas(px, ch);
  const draw = (hover) => {
    const { x } = cv; x.clearRect(0, 0, px, ch);
    const r = ch * .28; x.fillStyle = hover ? shade(color, -.18) : color;
    x.beginPath(); x.roundRect(2, 2, px - 4, ch - 4, r); x.fill();
    x.fillStyle = text; x.font = `700 ${Math.round(ch * .42)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(label + '  →', px / 2, ch / 2 + 2); cv.commit();
  };
  draw(false);
  const mat = new THREE.MeshBasicMaterial({ map: cv.tex, transparent: true, toneMapped: false, opacity: 0 });
  cv.tex.flipY = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  const b = { mesh, href: href_(href), newTab, label, active: false, hover: false,
    setActive(on, fade = on ? 1 : 0) { b.active = on; mat.opacity = fade; mesh.visible = fade > .01; },
    setHover(on) { if (on !== b.hover) { b.hover = on; draw(on); } } };
  mesh.userData.button = b; mesh.visible = false;
  return b;
}
function shade(hex, k) {
  const c = new THREE.Color(hex); c.offsetHSL(0, 0, k); return '#' + c.getHexString();
}

// ---------- placeholder (until a scene is built) ----------
export function placeholder(title, lines, bg = '#efe6d6') {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  const cv = canvas(2048, 1152), { x } = cv;
  x.fillStyle = bg; x.fillRect(0, 0, 2048, 1152);
  x.fillStyle = '#9aa3ae'; x.font = `500 40px ${FONT}`; x.textAlign = 'center'; x.fillText('（この場面は制作中）', 1024, 220);
  x.fillStyle = '#0f1b2a';
  x.font = `700 110px ${FONT}`; x.fillText(title, 1024, 380);
  x.font = `500 64px ${FONT}`; lines.forEach((l, i) => x.fillText(l, 1024, 560 + i * 110));
  cv.tex.flipY = true; cv.commit();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ map: cv.tex, toneMapped: false }));
  scene.add(mesh);
  return { scene, update(t, { camera }) { camera.fov = 40; camera.updateProjectionMatrix(); const d = fitDistance(camera, 1.6, .9, 1.05); camera.position.set(0, 0, d * (1.08 - .08 * t)); camera.lookAt(0, 0, 0); } };
}

/** Text card inside the suitcase's yellow luggage tag (surface TEXT_tag, 0.108 x 0.063 m).
 *  lines[0] is drawn large (the name), the rest smaller. Returns a texture for applyCanvas. */
export function luggageTag(lines, { reveal = 1 } = {}) {
  const cv = canvas(1024, 597), { x } = cv;
  cv.draw = (lns = lines, r = reveal) => {
    x.fillStyle = '#fbf8f0'; x.fillRect(0, 0, 1024, 597);
    x.strokeStyle = '#d9cfb8'; x.lineWidth = 4; x.strokeRect(24, 24, 976, 549);
    x.fillStyle = '#8a7f6a'; x.font = `500 38px ${FONT}`; x.fillText('NAME / 名前', 64, 92);
    x.fillStyle = COLORS.navy;
    lns.forEach((l, i) => {
      if (i >= Math.ceil(r * lns.length)) return;
      x.font = i === 0 ? `700 120px ${FONT}` : `500 46px ${FONT}`;
      x.fillText(l, 64, i === 0 ? 240 : 330 + (i - 1) * 74);
    });
    cv.commit();
  };
  cv.draw();
  cv.tex.userData.canvas = cv;
  return cv.tex;
}

/** Load an unbaked Draco model. */
export async function loadModel(name) {
  return (await gltfLoader.loadAsync(ASSETS + name + '.glb')).scene;
}

/** A scroll-driven close-up, with the camera on the prop's outward normal. */
export function propCamera(camera, center, normal, halfW, halfH, margin = 1.08) {
  lensFor(camera, 42, 58);
  return center.clone().addScaledVector(normal, fitDistance(camera, halfW, halfH, margin));
}

/** Draw a line of text with a maximum width, without changing the canvas font. */
export function centeredLines(ctx, lines, x, y, width, height, font, color) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, x, y+i*height, width));
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

export function surfaceButton(scene, link, center, w, h, rotation = null, color = COLORS.blue) {
  const b = button({...link,w,h,color});
  b.mesh.position.copy(center);
  if(rotation) b.mesh.quaternion.copy(rotation);
  scene.add(b.mesh); return b;
}

/** Replace only the canvas-bearing material, retaining the geometry and its material groups. */
export function crispCanvas(baked, surface, tex) {
  baked.root.traverse(o => {
    if (!o.isMesh) return;
    const list = [].concat(o.material);
    let changed = false;
    const updated = list.map(m => {
      if (m.name !== surface) return m;
      changed = true;
      if (m.isMeshBasicMaterial) {
        m.map = tex; m.needsUpdate = true; return m;
      }
      return new THREE.MeshBasicMaterial({name:surface,map:tex,toneMapped:false,side:m.side});
    });
    if (changed) o.material = Array.isArray(o.material) ? updated : updated[0];
  });
}
