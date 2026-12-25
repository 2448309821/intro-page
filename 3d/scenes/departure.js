import { FONT, seg, once } from '../util.js';
const text = ['搭乗者　裴 元嘉', '出発　2028年4月', '行き先：未定（ご連絡をお待ちしています）'];
const W = 1800, H = 780;
export default {
  id: 'departure', title: '次の出発', screens: 2.2, stops: [[.90, Infinity]], xIn: .07, text,
  links: [{ label: '紹介ページを開く', href: 'index.html?view=page' }, { label: '連絡先', href: 'index.html?view=page#contact' }],
  surfaces: { pass: { w: W, h: H, mode: 'ink' } },
  buttons: [0, 1].map(i => ({ link: i, surf: 'pass', alt: i === 1, px: [70 + i * 638, 594, 615, 124], on: t => seg(t, .72, .78) })),
  draw(name, x, t, o) {
    const count = [.45, .56, .67].filter(a => t >= a).length; if (!once(o, count)) return false;
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#172e49'; x.fillRect(0, 0, W, 117);
    x.fillStyle = '#ffffff'; x.font = '700 76px ' + FONT; x.textBaseline = 'middle'; x.fillText('BOARDING PASS  搭乗券', 55, 58, 1250);
    x.font = '600 42px ' + FONT; x.fillText('BOARDING PASS', 1390, 58, 350);
    x.fillStyle = '#f0eadf'; x.fillRect(1350, 117, 450, 663);
    x.strokeStyle = '#a8a99d'; x.lineWidth = 5; x.setLineDash([17, 16]); x.beginPath(); x.moveTo(1350, 6); x.lineTo(1350, 774); x.stroke(); x.setLineDash([]);
    x.textBaseline = 'top';
    text.slice(0, 2).map(l => l.split('　')).forEach(([label, value], i) => {
      if (count <= i) return; const left = i === 0 ? 58 : 665;
      x.fillStyle = '#657280'; x.font = '600 46px ' + FONT; x.fillText(label, left, 146, 590);
      x.fillStyle = '#172e49'; x.font = '700 95px ' + FONT; x.fillText(value, left, 210, 620);
    });
    x.strokeStyle = '#c5c2b8'; x.lineWidth = 3; x.beginPath(); x.moveTo(55, 342); x.lineTo(1290, 342); x.stroke();
    if (count > 2) { const k = text[2].indexOf('（'); x.fillStyle = '#172e49'; x.font = '700 102px ' + FONT; x.fillText(text[2].slice(0, k), 58, 362, 1240); x.font = '600 68px ' + FONT; x.fillText(text[2].slice(k), 58, 484, 1240); }
    x.fillStyle = '#263b53'; let bx = 1390;
    for (let i = 0; i < 70 && bx < 1750; i++) { const w = 2 + (i * 17 % 8); x.fillRect(bx, 258, w, 278); bx += w + 3 + (i % 4); }
    x.strokeStyle = '#b9b6aa'; x.lineWidth = 3; x.strokeRect(1390, 173, 355, 410);
    return true;
  }
};
