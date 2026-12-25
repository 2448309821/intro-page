import { FONT, once, TAG, tagName } from '../util.js';
// The year stands on the stone as solid numerals (part of the film); the page prints the two lines on its plate.
export default {
  id: 'campus', title: '大学へ', screens: 1.8, stops: [[.79, 3.2]], text: ['2022　東京都市大学 情報工学部 情報科学科'], links: [], flashOut: '#f0d79a', xIn: .08, xOut: .08,
  surfaces: { tag: TAG, stone: { w: 1808, h: 688, mode: 'ink' } },
  draw(name, x, t, o) {
    if (name === 'tag') return tagName(x, o);
    if (!once(o, 0)) return false;
    x.clearRect(0, 0, 1808, 688); x.fillStyle = '#1c2733'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '700 214px ' + FONT; x.fillText('東京都市大学', 904, 252, 1640); x.font = '600 132px ' + FONT; x.fillText('情報工学部 情報科学科', 904, 484, 1640);
    return true;
  }
};
