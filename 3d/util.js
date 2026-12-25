export const ROOT = document.documentElement.dataset.root || '';
export const href = p => /^(https?:|mailto:|#)/.test(p) ? p : ROOT + p;
export const clamp01 = v => Math.min(1, Math.max(0, v));
export const seg = (t, a, b) => clamp01((t - a) / (b - a));
export const ease = t => t * t * (3 - 2 * t);
export const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const FONT = '"IBM Plex Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif';
export const CHALK = '"Klee One", "IBM Plex Sans JP", sans-serif';
export const MONO = '"IBM Plex Mono", "IBM Plex Sans JP", "Hiragino Sans", "Yu Gothic", monospace';   // the Japanese face comes before monospace, or kana fall back to a serif
export const COLORS = { navy: '#0f1b2a', blue: '#1d3fae', yellow: '#f2c230', paper: '#f7f3ea', red: '#d83b2d', green: '#2e8b57' };
/** Redraw only when key changes. */
export const once = (o, key) => { if (o.key === key) return false; o.key = key; return true; };

export function revealBoxes(x, layer, boxes, t, alpha = 1, glow = 0) {
  if (t <= 0) return;
  const total = boxes.reduce((s, b) => s + b.w, 0); let left = t * total;
  for (const b of boxes) {
    const w = Math.min(b.w, left); left -= w; if (w <= 0) break;
    x.save(); x.beginPath(); x.rect(b.x0 - 20, b.top, w + 20, b.h); x.clip();
    if (glow) { x.globalAlpha = alpha * glow; x.filter = 'blur(2px)'; x.drawImage(layer, 0, 0); x.filter = 'none'; }
    x.globalAlpha = alpha; x.drawImage(layer, 0, 0); x.restore();
  }
  x.globalAlpha = 1;
}
export function chalkLayer(W, H, lines) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.textBaseline = 'alphabetic'; const boxes = [];
  for (const { txt, size, y, col = '#f1f3ee', rot = 0, cx = W / 2 } of lines) {
    x.font = `600 ${size}px ${CHALK}`; const w = x.measureText(txt).width;
    x.save(); x.translate(cx, y); x.rotate(rot); x.fillStyle = col; x.fillText(txt, -w / 2, 0); x.restore();
    boxes.push({ x0: cx - w / 2, w, top: y - size * 1.05, h: size * 1.35 });
  }
  x.globalCompositeOperation = 'destination-out';
  for (const b of boxes) {                                     // chalk dust, only where the letters are: over the whole board it held the page up for half a second
    const X = b.x0 - 20, Y = b.top, w = b.w + 40, n = w * b.h / 35;
    for (let i = 0; i < n; i++) { x.fillStyle = `rgba(0,0,0,${.35 + Math.random() * .65})`; x.fillRect(X + Math.random() * w, Y + Math.random() * b.h, 1 + Math.random() * 1.8, 1 + Math.random() * 1.4); }
    for (let i = 0; i < n / 33; i++) { x.fillStyle = `rgba(0,0,0,${.15 + Math.random() * .35})`; x.fillRect(X - 26 + Math.random() * (w + 26), Y + Math.random() * b.h, 6 + Math.random() * 26, 1); }
  }
  return { c, boxes };
}
/** Luggage tag card (1024 x 597): the name only, printed. */
export const TAG = { w: 1024, h: 597, mode: 'ink' };
export function tagName(x, o) {
  if (!once(o, 'name')) return false;
  x.clearRect(0, 0, 1024, 597);
  x.fillStyle = '#8a7f6a'; x.font = `500 38px ${FONT}`; x.textBaseline = 'alphabetic'; x.fillText('NAME / 名前', 64, 92);
  x.fillStyle = COLORS.navy; x.font = `700 150px ${FONT}`; x.fillText('裴 元嘉', 64, 300);
  return true;
}
