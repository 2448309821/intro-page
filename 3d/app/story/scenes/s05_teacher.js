// Scene 5: the same classroom at dusk, this time as a volunteer teacher. The blackboard holds a chalk
// timetable grid; the camera swings from the teacher's side round to the phone on the teacher's desk,
// whose screen shows the 教室シフト app: header, three cards, then two buttons.
import { THREE, loadBaked, applyCanvas, canvas, revealBoxes, path, fitDistance, lensFor, seg, ease, B, button, luggageTag, FONT, COLORS } from '../kit.js';

const meta = {
  id: 'teacher', title: '同じ教室に、今度は講師として', screens: 2.4, flashOut: '#1b2230', xIn: .07, xOut: .07,
  text: ['担当表を作る「教室シフト」', '講師9名', '7か月分の担当表', '授業報告77件もここで共有'],
  links: [
    { label: '教室シフトの紹介', href: 'projects/wawon.html' },
    { label: 'デモを動かす', href: 'https://2448309821.github.io/classroom-rotation-scheduler/', newTab: true }
  ]
};

// Phone on the stand (Blender coords): centre, tilted back 12°, screen 0.15 x 0.29 m facing -y.
const PHONE = { x: 1.95, y: 1.77, z: .95, tilt: THREE.MathUtils.degToRad(78), w: .15, h: .29 };

function chalkGrid(base, W, H) {
  // Chalk timetable grid: header row + 6 columns x 5 rows, a few ticks. No names (decoration only).
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.drawImage(base, 0, 0, W, H);
  const layer = document.createElement('canvas'); layer.width = W; layer.height = H;
  const l = layer.getContext('2d'); l.strokeStyle = '#eef2ec'; l.lineCap = 'round';
  const x0 = 260, x1 = 1790, y0 = 110, y1 = 590, cols = 6, rows = 5;
  const jitter = () => (Math.random() - .5) * 4;
  l.lineWidth = 7;
  for (let i = 0; i <= cols; i++) { const xx = x0 + (x1 - x0) * i / cols; l.beginPath(); l.moveTo(xx + jitter(), y0 + jitter()); l.lineTo(xx + jitter(), y1 + jitter()); l.stroke(); }
  for (let j = 0; j <= rows; j++) { const yy = y0 + (y1 - y0) * j / rows; l.lineWidth = j === 1 ? 9 : 6; l.beginPath(); l.moveTo(x0 + jitter(), yy + jitter()); l.lineTo(x1 + jitter(), yy + jitter()); l.stroke(); }
  l.lineWidth = 6; let seed = 3; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < cols; i++) for (let j = 1; j < rows; j++) {
    if (rnd() < .45) continue;
    const cx = x0 + (x1 - x0) * (i + .5) / cols, cy = y0 + (y1 - y0) * (j + .5) / rows;
    l.strokeStyle = rnd() < .25 ? '#f6dc72' : '#eef2ec';
    l.beginPath(); l.arc(cx, cy, 22, 0, Math.PI * 2); l.stroke();
  }
  l.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 30000; i++) { l.fillStyle = `rgba(0,0,0,${.3 + Math.random() * .6})`; l.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1 + Math.random() * 1.5); }
  x.globalAlpha = .3; x.filter = 'blur(2px)'; x.drawImage(layer, 0, 0); x.filter = 'none'; x.globalAlpha = .85; x.drawImage(layer, 0, 0); x.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 8;
  return tex;
}

// Draw a line with its digits enlarged (the numbers are the point of each card).
function numberLine(x, text, left, baseline, size) {
  let cx = left;
  for (const part of text.split(/(\d+)/)) {
    if (!part) continue;
    const big = /^\d+$/.test(part);
    x.font = `700 ${big ? size * 1.9 : size}px ${FONT}`;
    x.fillStyle = big ? COLORS.blue : COLORS.navy;
    x.fillText(part, cx, baseline); cx += x.measureText(part).width + (big ? 6 : 0);
  }
}

export default {
  ...meta,
  async load(api) {
    const baked = await loadBaked('classroom', { lm: 'classroom_dusk' });
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#2a2430');
    scene.environment = api.env; scene.environmentIntensity = .18;
    scene.add(baked.root);
    let phoneMesh;
    baked.root.traverse(o => {
      if (o.isMesh && o.name.startsWith('glass')) o.material = new THREE.MeshBasicMaterial({ color: '#f3c08f', toneMapped: false });
      if (o.isMesh && o.name.startsWith('TEXT_phone')) phoneMesh = o;
    });
    applyCanvas(baked, 'TEXT_tag', luggageTag(['裴 元嘉']));
    applyCanvas(baked, 'TEXT_board', chalkGrid(baked.surfaces.TEXT_board[0].map.image, 2048, 683));

    // ---- phone screen: 750 x 1450 px app UI ----
    const SW = 750, SH = 1450, scr = canvas(SW, SH), x = scr.x;
    phoneMesh.material = new THREE.MeshBasicMaterial({ map: scr.tex, toneMapped: false });
    const cards = meta.text.slice(1);
    const CARD = { left: 48, w: SW - 96, top: 350, h: 210, gap: 28 };
    let lastKey = '';
    function drawScreen(t) {
      const on = 1, head = seg(t, .03, .08);   // screen is already lit: the scene opens inside it
      const c = cards.map((_, i) => seg(t, .14 + i * .08, .20 + i * .08));
      const key = [on, head, ...c].map(v => v.toFixed(3)).join();
      if (key === lastKey) return; lastKey = key;
      x.globalAlpha = 1; x.fillStyle = '#05070b'; x.fillRect(0, 0, SW, SH);
      if (on <= 0) { scr.commit(); return; }
      x.globalAlpha = on;
      x.fillStyle = '#f4f6fa'; x.fillRect(0, 0, SW, SH);
      // status bar + app bar
      x.fillStyle = COLORS.navy; x.font = `500 26px ${FONT}`; x.fillText('18:42', 40, 52);
      x.fillStyle = COLORS.blue; x.fillRect(0, 80, SW, 120);
      x.fillStyle = '#fff'; x.font = `700 48px ${FONT}`; x.fillText('教室シフト', 48, 158);
      // header line
      x.globalAlpha = on * head; x.fillStyle = COLORS.navy; x.font = `700 38px ${FONT}`;
      x.fillText(meta.text[0], 48, 290);
      // cards slide up and fade in
      cards.forEach((txt, i) => {
        const k = ease(c[i]); if (k <= 0) return;
        const top = CARD.top + i * (CARD.h + CARD.gap) + (1 - k) * 40;
        x.globalAlpha = on * k;
        x.fillStyle = '#fff'; x.shadowColor = 'rgba(15,27,42,.12)'; x.shadowBlur = 18; x.shadowOffsetY = 6;
        x.beginPath(); x.roundRect(CARD.left, top, CARD.w, CARD.h, 26); x.fill();
        x.shadowColor = 'transparent';
        x.fillStyle = [COLORS.blue, '#2e8b57', '#d98a1f'][i]; x.fillRect(CARD.left, top + 30, 10, CARD.h - 60);
        numberLine(x, txt, CARD.left + 48, top + CARD.h / 2 + 26, txt.length > 10 ? 40 : 48);
      });
      x.globalAlpha = 1; scr.commit();
    }

    // ---- phone geometry in three.js space: centre, right, up, normal ----
    const C = B(PHONE.x, PHONE.y, PHONE.z);
    const N = B(0, -Math.sin(PHONE.tilt), Math.cos(PHONE.tilt)).normalize();
    const U = B(0, Math.cos(PHONE.tilt), Math.sin(PHONE.tilt)).normalize();
    const R = new THREE.Vector3(1, 0, 0);
    const basis = new THREE.Matrix4().makeBasis(R, U, N), q = new THREE.Quaternion().setFromRotationMatrix(basis);
    const onScreen = (u, v, lift = .003) => C.clone().addScaledVector(R, u).addScaledVector(U, v).addScaledVector(N, lift);

    // Buttons on the lower part of the screen (screen y from the top: 1130 and 1260 px).
    const pxToV = py => (.5 - py / SH) * PHONE.h;
    const buttons = meta.links.map((l, i) => {
      const b = button({ ...l, w: .118, h: .02, color: i === 1 ? COLORS.blue : '#56627a' });
      b.mesh.position.copy(onScreen(0, pxToV(1150 + i * 120))); b.mesh.quaternion.copy(q);
      scene.add(b.mesh); return b;
    });

    // ---- camera ----
    let move, aspect = 0;
    function build(camera) {
      aspect = camera.aspect; lensFor(camera, 38, 46);
      const d = fitDistance(camera, PHONE.w / 2, PHONE.h / 2, 1.22);
      const close = k => C.clone().addScaledVector(N, d * k);
      // Opens inside the blank part of the lit phone screen (continuing the push into the laptop), backs out to
      // read the app, and finally pulls right back to reveal it is the same classroom, now at dusk.
      const T = onScreen(0, -.035, 0), tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const inside = T.clone().addScaledVector(N, Math.min(.05 / tv, .065 / (tv * camera.aspect)));
      const caseCenter=B(-3.25,2.3,.46), caseNormal=B(Math.sin(25*Math.PI/180),-Math.cos(25*Math.PI/180),0);
      lensFor(camera,62,78);
      const caseView=caseCenter.clone().addScaledVector(caseNormal,fitDistance(camera,.22,.46,1.22));
      lensFor(camera,38,46);
      move = path([
        [0,   inside, T],
        [.12, close(1.0), C],
        [.78, close(.98), C],
        [.87, B(1.25, -1.5, 1.6), B(.5, 2.8, 1.45)],
        [.92, B(-2.25, 1.2, 1.3), caseCenter],
        [.98, caseView, caseCenter],
        [1, caseView, caseCenter]
      ]);
    }
    return {
      scene, buttons,
      update(t, { camera }) {
        if (camera.aspect !== aspect) build(camera);
        const wider=ease(seg(t,.87,.98));
        camera.fov=(camera.aspect<.8?46:38)+(camera.aspect<.8?32:24)*wider;camera.updateProjectionMatrix();
        move(camera, t); drawScreen(t);
        const bt = seg(t, .40, .45);
        buttons.forEach(b => b.setActive(bt > .99, bt));
      }
    };
  }
};
