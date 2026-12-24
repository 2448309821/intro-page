import { FONT, once, TAG, tagName } from '../util.js';
// Header shared with the hall's slide, so the laptop page and the projected page are the same document.
export function slideHead(x, title) {
  x.fillStyle = '#fcfdff'; x.fillRect(0, 0, 1600, 1035);
  x.fillStyle = '#1d3fae'; x.fillRect(0, 0, 1600, 32); x.fillRect(64, 72, 14, 208);
  x.textBaseline = 'top'; x.textAlign = 'left'; x.fillStyle = '#172a42';
  if (title) { x.font = '700 100px ' + FONT; x.fillText('学部の研究：', 105, 80, 1410); x.fillText('ソフトウェアの部品表（SBOM）', 105, 200, 1410); }
  x.strokeStyle = '#cad4df'; x.lineWidth = 3; x.beginPath(); x.moveTo(65, 345); x.lineTo(1535, 345); x.stroke();
}
export default {
  id: 'sbom', title: '学部の研究', screens: 1.7, flashOut: '#fcfdff', xIn: .08, xOut: .06,
  text: ['学部の研究：ソフトウェアの部品表（SBOM）', 'Pythonの703プロジェクトで、生成ツール4種を比較'],
  links: [],
  surfaces: { tag: TAG, laptop: { w: 1600, h: 1035, mode: 'screen' } },
  draw(name, x, t, o) {
    if (name === 'tag') return tagName(x, o);
    const count = t > .97 ? 0 : [.33, .50].filter(a => t >= a).length; if (!once(o, count)) return false;
    slideHead(x, count > 0);
    if (count > 1) { x.font = '600 96px ' + FONT; x.fillText('Pythonの703プロジェクトで、', 74, 430, 1450); x.fillText('生成ツール4種を比較', 74, 560, 1450); }
    return true;
  }
};
