import { FONT, MONO, seg, once, TAG, tagName } from '../util.js';
const text = ['✓ パッチの適用', '✓ 報告された入力', '✓ 既存のテスト', '✓ 長い入力の処理時間', '✓ 普段の動作', '本当に完了？', '生成AIが作ったパッチを、仕組みが確かめる研究'];
export default {
  id: 'lab', title: '大学院の研究', screens: 2.8, stops: [[.90, 6.5]], flashOut: '#f4f6f8', xIn: .07, xOut: .07, text,
  links: [{ label: '体験してみる（約5分）', href: 'projects/vex-play.html' }, { label: '研究の詳しい内容', href: 'projects/vex.html' }],
  surfaces: { tag: TAG, monitor: { w: 1600, h: 1029, mode: 'screen' } },
  buttons: [0, 1].map(i => ({ link: i, surf: 'monitor', alt: i === 1, px: [78 + i * 736, 880, 708, 117], on: t => seg(t, .84, .88) * (1 - seg(t, .93, .99)) })),
  draw(name, x, t, o) {
    if (name === 'tag') return tagName(x, o);
    const count = [.42, .49, .55, .61, .68, .74, .80].filter(a => t >= a).length; if (!once(o, count)) return false;
    x.fillStyle = '#0d1117'; x.fillRect(0, 0, 1600, 1029); x.fillStyle = '#1e2933'; x.fillRect(0, 0, 1600, 56);
    ['#ff7777', '#e8c46f', '#67d7a4'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(30 + i * 40, 28, 10, 0, Math.PI * 2); x.fill(); });
    x.textBaseline = 'top'; x.font = '500 55px ' + MONO;
    text.slice(0, 5).forEach((l, i) => { if (count > i) { x.fillStyle = '#54e69b'; x.fillText('✓', 75, 85 + i * 66); x.fillStyle = '#d4e9df'; x.fillText(l.slice(2), 146, 85 + i * 66, 1370); } });
    if (count > 5) { x.font = '700 77px ' + FONT; x.fillStyle = '#ff737a'; x.fillText(text[5], 76, 430); }
    if (count > 6) { x.font = '700 119px ' + FONT; x.fillStyle = '#ffffff'; x.fillText('生成AIが作ったパッチを、', 76, 545, 1450); x.fillText('仕組みが確かめる研究', 76, 689, 1450); }
    return true;
  }
};
