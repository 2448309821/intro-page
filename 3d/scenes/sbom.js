import { FONT, once, seg, TAG, tagName } from '../util.js';
const T1 = '学部の研究：', T2 = 'ソフトウェアの部品表（SBOM）', L1 = 'Pythonの703プロジェクトで、', L2 = '生成ツール4種を比較';
// Header shared with the hall's slide, so the laptop page and the projected page are the same document.
export function slideHead(x, title, a = T1, b = T2) {
  x.fillStyle = '#fcfdff'; x.fillRect(0, 0, 1600, 1035);
  x.fillStyle = '#1d3fae'; x.fillRect(0, 0, 1600, 32); x.fillRect(64, 72, 14, 208);
  x.textBaseline = 'top'; x.textAlign = 'left'; x.fillStyle = '#172a42';
  if (title) { x.font = '700 100px ' + FONT; x.fillText(a, 105, 80, 1410); x.fillText(b, 105, 200, 1410); }
  x.strokeStyle = '#cad4df'; x.lineWidth = 3; x.beginPath(); x.moveTo(65, 345); x.lineTo(1535, 345); x.stroke();
}
// The slide with the first n characters typed; returns where the caret stands.
function slide(x, n, caret) {
  const cut = [T1, T2, L1, L2].map(s => { const k = Math.max(0, Math.min(s.length, n)); n -= s.length; return s.slice(0, k); }), at = [[105, 80], [105, 200], [74, 430], [74, 560]];
  slideHead(x, true, cut[0], cut[1]); x.font = '600 96px ' + FONT; x.fillText(cut[2], 74, 430, 1450); x.fillText(cut[3], 74, 560, 1450);
  if (caret) { let i = cut.findLastIndex(s => s.length); if (i < 0) i = 0; x.font = `${i < 2 ? '700 100px' : '600 96px'} ${FONT}`; x.fillStyle = '#1d3fae'; x.fillRect(at[i][0] + x.measureText(cut[i]).width + 6, at[i][1] - 4, 5, 108); }
}
const S = { x: 212, y: 78, k: .851 }, BAR = 62;        // where the slide lies in the window
function windowFrame(x) {
  const r = (a, b, w, h, q, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, q); x.fill(); };
  x.fillStyle = '#e3e6eb'; x.fillRect(0, 0, 1600, 1035);
  x.fillStyle = '#f6f7f9'; x.fillRect(0, 0, 1600, 58); x.fillStyle = '#d3d8df'; x.fillRect(0, 58, 1600, 1); x.fillRect(192, 58, 1, 915);
  r(18, 15, 28, 28, 7, '#1d3fae'); r(25, 22, 14, 10, 1, '#fff'); r(31, 34, 2, 4, 0, '#fff');
  x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = '#2a3442'; x.font = '500 24px ' + FONT; x.fillText('発表資料', 60, 30);
  x.strokeStyle = '#4b5563'; x.lineWidth = 2; x.beginPath(); x.moveTo(1424, 30); x.lineTo(1440, 30); x.rect(1484, 22, 15, 15); x.moveTo(1544, 22); x.lineTo(1560, 38); x.moveTo(1560, 22); x.lineTo(1544, 38); x.stroke();
  // task bar
  const y = 1035 - BAR; x.fillStyle = '#eef1f5'; x.fillRect(0, y, 1600, BAR); x.fillStyle = '#d3d8df'; x.fillRect(0, y, 1600, 1);
  const cx = [668, 724, 780, 836, 892], cy = y + BAR / 2;
  x.fillStyle = '#1d3fae'; for (const a of [-9, 2]) for (const b of [-9, 2]) x.fillRect(cx[0] + a, cy + b, 8, 8);
  x.strokeStyle = '#4b5563'; x.lineWidth = 3; x.beginPath(); x.arc(cx[1] - 2, cy - 2, 8, 0, 7); x.moveTo(cx[1] + 4, cy + 4); x.lineTo(cx[1] + 11, cy + 11); x.stroke();
  r(cx[2] - 13, cy - 11, 13, 6, 2, '#e0a92e'); r(cx[2] - 13, cy - 8, 27, 19, 3, '#f2c230');
  r(cx[3] - 14, cy - 12, 28, 24, 4, '#1c2430'); x.strokeStyle = '#7fe0a8'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(cx[3] - 8, cy - 5); x.lineTo(cx[3] - 3, cy); x.lineTo(cx[3] - 8, cy + 5); x.moveTo(cx[3] + 1, cy + 6); x.lineTo(cx[3] + 8, cy + 6); x.stroke();
  r(cx[4] - 22, cy - 22, 44, 44, 7, '#ffffff'); r(cx[4] - 13, cy - 13, 26, 26, 6, '#1d3fae'); r(cx[4] - 7, cy - 7, 14, 10, 1, '#fff'); r(cx[4] - 9, y + BAR - 7, 18, 3, 1.5, '#1d3fae');
  x.fillStyle = '#2a3442'; x.font = '500 21px ' + FONT; x.textAlign = 'right'; x.fillText('15:24', 1576, cy); x.textAlign = 'left';
  x.fillStyle = '#4b5563'; for (let i = 0; i < 4; i++) x.fillRect(1448 + i * 6, cy + 7 - i * 4, 4, 4 + i * 4); r(1480, cy - 7, 26, 14, 3, '#4b5563'); r(1507, cy - 3, 3, 6, 1, '#4b5563');
}
let page;
export default {
  id: 'sbom', title: '学部の研究', screens: 1.7, stops: [[.70, 3.6]], flashOut: '#fcfdff', xIn: .08, xOut: .06,
  text: ['学部の研究：ソフトウェアの部品表（SBOM）', 'Pythonの703プロジェクトで、生成ツール4種を比較'],
  links: [],
  surfaces: { tag: TAG, laptop: { w: 1600, h: 1035, mode: 'glass', gain: .90 } },
  draw(name, x, t, o) {
    if (name === 'tag') return tagName(x, o);
    // typed in while the camera comes closer: 発表資料 15:24
    const a = T1.length + T2.length, b = L1.length + L2.length, n = t > .97 ? 0 : Math.round(a * seg(t, .16, .34) + b * seg(t, .42, .60)), caret = t < .97 && (t < .62 || Math.floor(t * 60) % 2 === 0);
    if (!once(o, n + '|' + caret)) return false;
    page ||= Object.assign(document.createElement('canvas'), { width: 1600, height: 1035 }); const p = page.getContext('2d'); slide(p, n, caret);
    windowFrame(x); x.save(); x.shadowColor = 'rgba(20,30,50,.28)'; x.shadowBlur = 14; x.shadowOffsetY = 3; x.fillStyle = '#fff'; x.fillRect(S.x, S.y, 1600 * S.k, 1035 * S.k); x.restore(); x.imageSmoothingQuality = 'high'; x.drawImage(page, S.x, S.y, 1600 * S.k, 1035 * S.k);
    // pages at the left: this one is selected
    for (let i = 0; i < 5; i++) {
      const y = 82 + i * 116, w = 146, h = 94; x.fillStyle = '#fff'; x.fillRect(32, y, w, h); x.fillStyle = '#6b7685'; x.font = '500 16px ' + FONT; x.textBaseline = 'top'; x.fillText(i + 1, 12, y);
      if (i === 0) { x.drawImage(page, 32, y, w, h); x.strokeStyle = '#1d3fae'; x.lineWidth = 4; x.strokeRect(29, y - 3, w + 6, h + 6); }
      else { x.fillStyle = '#1d3fae'; x.fillRect(32, y, w, 3); x.fillStyle = '#9aa5b4'; x.fillRect(42, y + 12, 70 + i * 7 % 30, 7); x.fillStyle = '#d5dbe3'; for (let k = 0; k < 3; k++) x.fillRect(42, y + 34 + k * 15, 112 - (i * 17 + k * 23) % 46, 6); x.strokeStyle = '#cdd4dc'; x.lineWidth = 1; x.strokeRect(32.5, y + .5, w, h); }
    }
    return true;
  }
};
