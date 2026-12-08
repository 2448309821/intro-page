// Sticker artwork drawn to canvas: white die-cut border, flat print colours.
const FONT = '"IBM Plex Sans JP",sans-serif';
const INK = '#14233a', CREAM = '#fbf3df', RED = '#dd4a2c', YELLOW = '#f5c431', GREEN = '#1c7a58', BLUE = '#2f6fd6';

export async function loadFonts() {
  const sample = '来日黒竜江日本部品表学会発表教室シフト日本語能力試験○△×0123456789';
  const wait = Promise.all([500, 700].map(w => document.fonts.load(`${w} 64px "IBM Plex Sans JP"`, sample)));
  await Promise.race([wait, new Promise(r => setTimeout(r, 4000))]).catch(() => {});
}

function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'round'; g.lineJoin = 'round';
  return [c, g];
}
// White paper with a soft contact shadow, then the print area inset from the cut line.
function cut(g, path, inset) {
  g.save(); g.shadowColor = 'rgba(8,16,40,.55)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
  g.fillStyle = '#fff'; g.fill(path(0)); g.restore();
  g.save(); g.clip(path(inset));
}
const text = (g, s, x, y, size, color, weight = 700, width) => {
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.fillText(s, x, y, width);
};
const rect = (w, h, pad, r) => inset => {
  const p = new Path2D(), k = pad + inset;
  p.roundRect(k, k, w - 2 * k, h - 2 * k, Math.max(r - inset, 4)); return p;
};
const disc = (s, pad) => inset => { const p = new Path2D(); p.arc(s / 2, s / 2, s / 2 - pad - inset, 0, 7); return p; };

function arrival() {
  const [c, g] = sheet(1024, 1024);
  cut(g, disc(1024, 26), 34);
  g.fillStyle = RED; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = INK; g.fillRect(0, 700, 1024, 324);
  // route from Heilongjiang to Japan
  g.strokeStyle = CREAM; g.lineWidth = 13; g.setLineDash([4, 34]);
  g.beginPath(); g.moveTo(236, 372); g.quadraticCurveTo(512, 60, 788, 372); g.stroke(); g.setLineDash([]);
  g.fillStyle = CREAM;
  for (const x of [236, 788]) { g.beginPath(); g.arc(x, 378, 22, 0, 7); g.fill(); }
  // small plane on the arc
  g.save(); g.translate(512, 216); g.rotate(Math.PI / 2); g.scale(1.5, 1.5);
  g.fill(new Path2D('M0-52c7 0 10 12 10 24v10l46 30v13L10 12v26l14 11v10L0 52l-24 7V49l14-11V12l-46 13V12l46-30v-10c0-12 3-24 10-24z')); g.restore();
  text(g, '2017', 512, 548, 258, CREAM);
  text(g, '黒竜江から日本へ', 512, 792, 66, CREAM, 500);
  g.restore();
  return c;
}

function sbom() {
  const [c, g] = sheet(1024, 832);
  cut(g, rect(1024, 832, 26, 84), 32);
  g.fillStyle = YELLOW; g.fillRect(0, 0, 1024, 832);
  text(g, 'SBOM', 330, 186, 168, INK);
  text(g, '部品表', 742, 196, 96, INK, 500);
  const rows = [[188, '#fff'], [452, INK], [1105, INK], [1487, RED]];
  rows.forEach(([n, color], i) => {
    const y = 312 + i * 104, w = n / 1487 * 610;
    g.fillStyle = color; g.fillRect(112, y, w, 70);
    g.textAlign = 'left'; text(g, n.toLocaleString('en-US'), 112 + w + 22, y + 37, 64, INK, 500); g.textAlign = 'center';
  });
  g.restore();
  return c;
}

function shift() {
  const [c, g] = sheet(1024, 900);
  cut(g, rect(1024, 900, 26, 70), 32);
  g.fillStyle = GREEN; g.fillRect(0, 0, 1024, 900);
  text(g, '教室シフト', 512, 176, 138, CREAM);
  g.fillStyle = CREAM; g.beginPath(); g.roundRect(112, 290, 800, 500, 20); g.fill();
  const marks = ['○', '○', '×', '○', '△', '○', '○', '△', '○', '×', '○', '○', '○', '△', '○'];
  g.strokeStyle = '#c9d8c6'; g.lineWidth = 5;
  for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(112 + i * 160, 290); g.lineTo(112 + i * 160, 790); g.stroke(); }
  for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(112, 290 + i * 166.7); g.lineTo(912, 290 + i * 166.7); g.stroke(); }
  g.lineWidth = 15;
  marks.forEach((m, i) => {
    const x = 192 + (i % 5) * 160, y = 373 + Math.floor(i / 5) * 166.7, r = 38;
    g.strokeStyle = m === '×' ? RED : m === '△' ? '#d79a12' : GREEN;
    g.beginPath();
    if (m === '○') g.arc(x, y, r, 0, 7);
    else if (m === '△') { g.moveTo(x, y - r); g.lineTo(x + r, y + r * .75); g.lineTo(x - r, y + r * .75); g.closePath(); }
    else { g.moveTo(x - 30, y - 30); g.lineTo(x + 30, y + 30); g.moveTo(x + 30, y - 30); g.lineTo(x - 30, y + 30); }
    g.stroke();
  });
  g.restore();
  return c;
}

function pill(label, bg, fg) {
  const [c, g] = sheet(768, 288);
  cut(g, rect(768, 288, 22, 122), 26);
  g.fillStyle = bg; g.fillRect(0, 0, 768, 288);
  text(g, label, 384, 148, 112, fg, 700, 600);
  g.restore();
  return c;
}

function n1() {
  const [c, g] = sheet(640, 640);
  cut(g, disc(640, 22), 26);
  g.fillStyle = CREAM; g.fillRect(0, 0, 640, 640);
  text(g, 'N1', 320, 290, 270, BLUE);
  text(g, '日本語能力試験', 320, 468, 50, INK, 500);
  g.restore();
  return c;
}

// x, y are on the face as seen from outside; w is the width in scene units.
export const stickers = [
  { id: 'arrival', art: arrival, face: 'front', x: -.2, y: .42, w: .74, rot: .1 },
  { id: 'sbom', art: sbom, face: 'front', x: .16, y: -.44, w: .74, rot: -.08 },
  { id: 'shift', art: shift, face: 'back', x: -.12, y: .12, w: .8, rot: .07 },
  { id: 'n1', art: n1, face: 'front', x: .4, y: .7, w: .3, rot: -.22 },
  { id: 'python', art: () => pill('Python', INK, YELLOW), face: 'front', x: -.4, y: -.12, w: .36, rot: .3 },
  { id: 'react', art: () => pill('React', BLUE, '#fff'), face: 'back', x: .34, y: -.5, w: .38, rot: -.2 },
  { id: 'lab', art: () => pill('LabSchedule', RED, '#fff'), face: 'back', x: -.3, y: -.62, w: .5, rot: .12 }
];
