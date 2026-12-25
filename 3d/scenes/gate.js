import { FONT, once, TAG, tagName } from '../util.js';
export default {
  id: 'gate', title: '日本の高校へ', screens: 1.7, stops: [[.70, 2.8]], text: ['2019　相模原弥栄高等学校'], links: [], flashOut: '#f3efe8', xOut: .08, xIn: .06,
  surfaces: { tag: TAG, signA: { w: 1480, h: 1080, mode: 'ink' } },
  draw(name, x, t, o) {
    if (name === 'tag') return tagName(x, o);
    if (!once(o, 0)) return false;
    x.fillStyle = '#17314f'; x.strokeStyle = '#2b4d75'; x.clearRect(0, 0, 1480, 1080); x.lineWidth = 8; x.strokeRect(35, 35, 1410, 1010);
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = '700 250px ' + FONT; x.fillText('2019', 740, 400);
    x.fillRect(250, 490, 980, 6); x.textBaseline = 'middle'; x.font = '700 136px ' + FONT; x.fillText('相模原弥栄高等学校', 740, 730, 1300);
    return true;
  }
};
