import { FONT, once, TAG } from '../util.js';
const text = ['裴 元嘉', '東京都市大学大学院 情報専攻 修士1年', '2028年3月修了見込み'];
export default {
  id: 'home', title: '2017年冬、黒竜江省の家', screens: 2.2, stops: [[.70, 4]], text, links: [], flashOut: '#ffffff', xOut: .08,
  surfaces: { tag: TAG, calendar: { w: 680, h: 970, mode: 'ink' } },
  draw(name, x, t, o) {
    if (name === 'calendar') {
      if (!once(o, 1)) return false;
      x.clearRect(0, 0, 680, 970); x.textAlign = 'center';
      x.fillStyle = '#a33132'; x.font = '700 180px ' + FONT; x.fillText('2017', 340, 215);
      x.font = '600 88px ' + FONT; x.fillText('12', 340, 337);
      x.font = '500 55px ' + FONT; x.fillStyle = '#303a43';
      for (let i = 0; i < 31; i++) x.fillText(String(i + 1), 75 + 88 * ((i + 4) % 7), 445 + 90 * Math.floor((i + 4) / 7));
      return true;
    }
    const count = [.40, .51, .64].filter(a => t >= a).length;
    if (!once(o, count)) return false;
    x.clearRect(0, 0, 1024, 597); x.fillStyle = '#1d293b'; x.textBaseline = 'top';
    if (count > 0) { x.font = '700 140px ' + FONT; x.fillText(text[0], 47, 36); }
    if (count > 1) { x.font = '600 78px ' + FONT; const k = text[1].indexOf(' '); [text[1].slice(0, k), text[1].slice(k + 1)].forEach((p, n) => x.fillText(p, 48, 225 + n * 90)); }
    if (count > 2) { x.font = '600 77px ' + FONT; x.fillText(text[2], 48, 475); }
    return true;
  }
};
