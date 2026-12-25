import { chalkLayer, revealBoxes, seg, TAG, tagName } from '../util.js';
const W = 2048, H = 683;
export default {
  id: 'classroom', title: '地域の日本語教室', screens: 2.6, stops: [[.775, 3.2]], flashOut: '#fff4f6', xIn: .08, xOut: .06,
  text: ['地域の日本語教室で、あいうえおから', 'N1', '2024年、日本語能力試験に合格'], links: [],
  surfaces: { tag: TAG, board: { w: W, h: H, mode: 'chalk', gain: .92 } },
  create() {
    return {
      kana: chalkLayer(W, H, [{ txt: 'あいうえお', size: 230, y: 430, rot: -.01 }]),
      story: [chalkLayer(W, H, [{ txt: '地域の日本語教室で、あいうえおから', size: 64, y: 170, rot: -.006 }]),
        chalkLayer(W, H, [{ txt: 'N1', size: 280, y: 460, col: '#f6dc72', rot: .004 }]),
        chalkLayer(W, H, [{ txt: '2024年、日本語能力試験に合格', size: 82, y: 600, rot: -.004 }])]
    };
  },
  draw(name, x, t, o, { kana, story }) {
    if (name === 'tag') return tagName(x, o);
    const wKana = seg(t, .30, .40), erase = seg(t, .43, .51), w = [seg(t, .53, .59), seg(t, .60, .67), seg(t, .69, .77)];
    const key = [wKana, erase, ...w].map(v => v.toFixed(3)).join(); if (key === o.key) return false; o.key = key;
    x.clearRect(0, 0, W, H);
    if (wKana > 0) {
      const b = kana.boxes[0], ex = b.x0 - 40 + (b.w + 80) * erase;
      x.save(); x.beginPath(); x.rect(ex, 0, W, H); x.clip(); revealBoxes(x, kana.c, kana.boxes, wKana, .92, .35); x.restore();
      if (erase > 0) {
        x.save(); x.beginPath(); x.rect(0, 0, ex, H); x.clip();
        x.globalAlpha = .06; x.filter = 'blur(8px)'; x.drawImage(kana.c, 0, 0);
        x.globalAlpha = .05; x.filter = 'blur(18px)'; x.fillStyle = '#e6ebe4';
        for (let i = 0; i < 4; i++) { x.beginPath(); x.ellipse(b.x0 + b.w * (i + .5) / 4, b.top + b.h * .55, b.w / 7, b.h * .42, .2, 0, 7); x.fill(); }
        x.restore(); x.filter = 'none'; x.globalAlpha = 1;
      }
    }
    story.forEach((l, i) => revealBoxes(x, l.c, l.boxes, w[i], .92, .35));
    return true;
  }
};
