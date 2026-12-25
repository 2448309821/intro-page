import { FONT, seg, once, TAG, tagName } from '../util.js';
// Back-lit sign outside the research building; 2026 itself glows over the entrance in the film.
export default {
  id: 'grad', title: '大学院へ', screens: 1.8, stops: [[.74, 3.4]], text: ['2026　東京都市大学大学院 総合理工学研究科 情報専攻'], links: [], flashOut: '#e9dcc4', xIn: .08, xOut: .08,
  surfaces: { tag: TAG, totem: { w: 1580, h: 1080, mode: 'screen' } },
  draw(name, x, t, o) {
    if (name === 'tag') return tagName(x, o);
    const k = Math.round(seg(t, .10, .26) * 40) / 40; if (!once(o, k)) return false;
    const g = x.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, '#17386f'); g.addColorStop(1, '#0d2147'); x.fillStyle = g; x.fillRect(0, 0, 1580, 1080);
    x.globalAlpha = .25 + .75 * k; x.fillStyle = '#fff6e6'; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.font = '700 250px ' + FONT; x.fillText('2026', 110, 235); x.fillStyle = '#f2c230'; x.fillRect(116, 400, 190, 12); x.fillStyle = '#ffffff';
    x.font = '700 158px ' + FONT; x.fillText('東京都市大学大学院', 110, 560, 1360); x.font = '600 134px ' + FONT; x.fillText('総合理工学研究科', 110, 756, 1360); x.fillText('情報専攻', 110, 922, 1360);
    x.globalAlpha = 1; return true;
  }
};
