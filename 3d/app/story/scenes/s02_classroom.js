// Scene 2: the local Japanese class. Camera drifts from the back row to the blackboard; chalk writes
// あいうえお, erases it, then writes the N1 lines; the camera turns to the bright window (spring outside).
// This is the reference implementation for the other scenes.
import { THREE, loadBaked, applyCanvas, canvas, chalkLayer, revealBoxes, path, fitDistance, lensFor, seg, B, luggageTag } from '../kit.js';
import { daySkyArt, viewLayer, petalCurtain } from './transition-art.js';

const meta = {
  id: 'classroom', title: '地域の日本語教室', screens: 2.6, flashOut: '#fff4f6', xIn: .08, xOut: .06,
  text: ['地域の日本語教室で、あいうえおから', 'N1', '2024年、日本語能力試験に合格'], links: []
};

export default {
  ...meta,
  async load(api) {
    const baked = await loadBaked('classroom');
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#f4efe6');
    scene.environment = api.env; scene.environmentIntensity = .25;
    scene.add(baked.root);
    const skyTex=await daySkyArt(), skyMatch=viewLayer(scene,skyTex), petals=petalCurtain(scene);
    const windowTex=skyTex.clone();windowTex.flipY=false;windowTex.needsUpdate=true;
    baked.root.traverse(o => {
      if (o.isMesh && o.name.startsWith('glass')) o.material = new THREE.MeshBasicMaterial({ map: windowTex, side: THREE.DoubleSide, toneMapped: false });
      if (o.isMesh && o.name.startsWith('TEXT_phone')) o.material = new THREE.MeshBasicMaterial({ color: '#10161f' });
    });
    applyCanvas(baked, 'TEXT_tag', luggageTag(['裴 元嘉']));

    // Blackboard: the baked board texture + chalk layers, redrawn only when the scroll changes what is shown.
    const W = 2048, H = 683, board = canvas(W, H), x = board.x;
    const base = baked.surfaces.TEXT_board[0].map.image;
    applyCanvas(baked, 'TEXT_board', board.tex);
    const kana = chalkLayer(W, H, [{ txt: 'あいうえお', size: 230, y: 430, rot: -.01 }]);
    const story = [
      chalkLayer(W, H, [{ txt: '地域の日本語教室で、あいうえおから', size: 64, y: 170, rot: -.006 }]),
      chalkLayer(W, H, [{ txt: 'N1', size: 280, y: 460, col: '#f6dc72', rot: .004 }]),
      chalkLayer(W, H, [{ txt: '2024年、日本語能力試験に合格', size: 82, y: 600, rot: -.004 }])
    ];
    let lastKey = '';
    function drawBoard(t) {
      const wKana = seg(t, .30, .40), erase = seg(t, .43, .51);
      const w = [seg(t, .53, .59), seg(t, .60, .67), seg(t, .69, .77)];
      const key = [wKana, erase, ...w].map(v => v.toFixed(3)).join();
      if (key === lastKey) return; lastKey = key;
      x.globalAlpha = 1; x.drawImage(base, 0, 0, W, H);
      if (wKana > 0) {
        const b = kana.boxes[0], ex = b.x0 - 40 + (b.w + 80) * erase;       // eraser sweeps left -> right
        x.save(); x.beginPath(); x.rect(ex, 0, W, H); x.clip(); revealBoxes(x, kana.c, kana.boxes, wKana, .92, .35); x.restore();
        if (erase > 0) {                                                       // faint ghost + soft smear behind the eraser
          x.save(); x.beginPath(); x.rect(0, 0, ex, H); x.clip();
          x.globalAlpha = .06; x.filter = 'blur(8px)'; x.drawImage(kana.c, 0, 0);
          x.globalAlpha = .05; x.filter = 'blur(18px)'; x.fillStyle = '#e6ebe4';
          for (let i = 0; i < 4; i++) { x.beginPath(); x.ellipse(b.x0 + b.w * (i + .5) / 4, b.top + b.h * .55, b.w / 7, b.h * .42, .2, 0, 7); x.fill(); }
          x.restore(); x.filter = 'none'; x.globalAlpha = 1;
        }
      }
      story.forEach((l, i) => revealBoxes(x, l.c, l.boxes, w[i], .92, .35));
      board.commit();
    }

    // Camera: back row -> in front of the board (hold while the chalk writes) -> turn to the window.
    const BOARD = { y: 2.83, z: 1.62, halfW: 1.25, halfH: .5 };
    let move, aspect = 0;
    function build(camera) {
      aspect = camera.aspect; lensFor(camera, 38, 62);
      const d = Math.min(5.6, fitDistance(camera, BOARD.halfW, BOARD.halfH, 1.12));
      const front = k => B(0, BOARD.y - d * k, BOARD.z + .04), look = B(0, BOARD.y, BOARD.z);
      move = path([
        [0,   B(-3.65, .70, 1.9), B(-3.92, .70, 1.9)],
        [.10, B(-2.4, .70, 1.9), B(-3.92, .70, 1.9)],
        [.16, B(1.4, -1.6, 2.0),  B(0, 2.8, 1.45)],
        [.28, front(1.04), look],
        [.80, front(.97),  look],
        [.90, B(.2, .3, 1.75),   B(-3.9, .6, 1.85)],
        [1,   B(-2.4, 1.0, 1.9), B(-3.9, 1.1, 1.9)]
      ]);
    }
    return {
      scene,
      update(t, { camera }) {
        if (camera.aspect !== aspect) build(camera);
        move(camera, t); drawBoard(t);
        skyMatch(camera,1-seg(t,0,.065));
        petals(camera,.5*seg(t,.88,1));
      }
    };
  }
};
