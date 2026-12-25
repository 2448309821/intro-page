import { FONT, COLORS, seg, ease, TAG, tagName, once } from '../util.js';
const text = ['担当表を作る「教室シフト」', '講師9名', '7か月分の担当表', '授業報告77件もここで共有'];
const SW = 750, SH = 1623, CARD = { left: 48, w: SW - 96, top: 350, h: 210, gap: 28 };
function grid(W, H) {
  const layer = document.createElement('canvas'); layer.width = W; layer.height = H;
  const l = layer.getContext('2d'); l.strokeStyle = '#eef2ec'; l.lineCap = 'round';
  const x0 = 260, x1 = 1790, y0 = 110, y1 = 590, cols = 6, rows = 5, j_ = () => (Math.random() - .5) * 4;
  l.lineWidth = 7;
  for (let i = 0; i <= cols; i++) { const xx = x0 + (x1 - x0) * i / cols; l.beginPath(); l.moveTo(xx + j_(), y0 + j_()); l.lineTo(xx + j_(), y1 + j_()); l.stroke(); }
  for (let j = 0; j <= rows; j++) { const yy = y0 + (y1 - y0) * j / rows; l.lineWidth = j === 1 ? 9 : 6; l.beginPath(); l.moveTo(x0 + j_(), yy + j_()); l.lineTo(x1 + j_(), yy + j_()); l.stroke(); }
  l.lineWidth = 6; let seed = 3; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < cols; i++) for (let j = 1; j < rows; j++) {
    if (rnd() < .45) continue;
    const cx = x0 + (x1 - x0) * (i + .5) / cols, cy = y0 + (y1 - y0) * (j + .5) / rows;
    l.strokeStyle = rnd() < .25 ? '#f6dc72' : '#eef2ec'; l.beginPath(); l.arc(cx, cy, 22, 0, Math.PI * 2); l.stroke();
  }
  l.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 30000; i++) { l.fillStyle = `rgba(0,0,0,${.3 + Math.random() * .6})`; l.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1 + Math.random() * 1.5); }
  return layer;
}
function numberLine(x, s, left, baseline, size) {
  let cx = left;
  for (const part of s.split(/(\d+)/)) {
    if (!part) continue; const big = /^\d+$/.test(part);
    x.font = `700 ${big ? size * 1.9 : size}px ${FONT}`; x.fillStyle = big ? COLORS.blue : COLORS.navy;
    x.fillText(part, cx, baseline); cx += x.measureText(part).width + (big ? 6 : 0);
  }
}
export default {
  id: 'teacher', title: '同じ教室に、今度は講師として', screens: 2.4, stops: [[.62, 6]], flashOut: '#1b2230', xIn: .07, xOut: .07, text,
  links: [{ label: '教室シフトの紹介', href: 'projects/wawon.html' }, { label: 'デモを動かす', href: 'https://2448309821.github.io/classroom-rotation-scheduler/', newTab: true }],
  surfaces: { tag: TAG, board: { w: 2048, h: 683, mode: 'chalk', gain: .8 }, phone: { w: SW, h: SH, mode: 'screen', gain: .97 } },
  buttons: [0, 1].map(i => ({ link: i, surf: 'phone', alt: i === 0, px: [80, 1100 + i * 120, 590, 100], on: t => seg(t, .40, .45) })),
  create: () => ({ grid: grid(2048, 683) }),
  draw(name, x, t, o, c) {
    if (name === 'tag') return tagName(x, o);
    if (name === 'board') {
      if (!once(o, 1)) return false;
      x.clearRect(0, 0, 2048, 683); x.globalAlpha = .3; x.filter = 'blur(2px)'; x.drawImage(c.grid, 0, 0); x.filter = 'none'; x.globalAlpha = .85; x.drawImage(c.grid, 0, 0); x.globalAlpha = 1; return true;
    }
    const head = seg(t, .03, .08), cs = text.slice(1).map((_, i) => seg(t, .14 + i * .08, .20 + i * .08));
    if (!once(o, [head, ...cs].map(v => v.toFixed(3)).join())) return false;
    x.globalAlpha = 1; x.clearRect(0, 0, SW, SH); x.save(); x.beginPath(); x.roundRect(0, 0, SW, SH, 106); x.clip(); x.fillStyle = '#f4f6fa'; x.fillRect(0, 0, SW, SH); x.textBaseline = 'alphabetic';
    x.fillStyle = COLORS.navy; x.font = `500 26px ${FONT}`; x.fillText('18:42', 40, 52);
    x.fillStyle = COLORS.blue; x.fillRect(0, 80, SW, 120);
    x.fillStyle = '#fff'; x.font = `700 48px ${FONT}`; x.fillText('教室シフト', 48, 158);
    x.globalAlpha = head; x.fillStyle = COLORS.navy; x.font = `700 38px ${FONT}`; x.fillText(text[0], 48, 290);
    text.slice(1).forEach((s, i) => {
      const k = ease(cs[i]); if (k <= 0) return;
      const top = CARD.top + i * (CARD.h + CARD.gap) + (1 - k) * 40; x.globalAlpha = k;
      x.fillStyle = '#fff'; x.shadowColor = 'rgba(15,27,42,.12)'; x.shadowBlur = 18; x.shadowOffsetY = 6;
      x.beginPath(); x.roundRect(CARD.left, top, CARD.w, CARD.h, 26); x.fill(); x.shadowColor = 'transparent';
      x.fillStyle = [COLORS.blue, '#2e8b57', '#d98a1f'][i]; x.fillRect(CARD.left, top + 30, 10, CARD.h - 60);
      numberLine(x, s, CARD.left + 48, top + CARD.h / 2 + 26, s.length > 10 ? 40 : 48);
    });
    x.restore(); x.globalAlpha = 1; return true;
  }
};
