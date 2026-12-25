import { FONT, seg, ease, TAG, tagName } from '../util.js';
const text = ['LabSchedule　研究室のアンケート9件・回答161件', '飲食店のシフト　同じ曜日か、日数の公平さか', '個人開発　VisionAuto2・CharaTab・CharaDesk'];
export default {
  id: 'night', title: '研究室から家族の店へ', screens: 2.4, stops: [[.82, 6.5]], flashOut: '#ffd7a8', xOut: .07, text,
  links: [{ label: '店長とスタッフの画面を試す', href: 'projects/shift.html' }],
  surfaces: { tag: TAG, monitor: { w: 1600, h: 907, mode: 'screen', alpha: t => seg(t, .025, .065) } },
  buttons: [{ link: 0, surf: 'monitor', px: [478, 762, 644, 118], on: t => seg(t, .74, .79) * (1 - seg(t, .87, .94)) }],
  draw(name, x, t, o) {
    if (name === 'tag') return tagName(x, o);
    const pr = [.40, .52, .64].map(a => ease(seg(t, a, a + .065))), key = pr.map(v => v.toFixed(2)).join(); if (key === o.key) return false; o.key = key;
    const bg = x.createLinearGradient(0, 0, 1600, 907); bg.addColorStop(0, '#0b182c'); bg.addColorStop(1, '#31475e'); x.fillStyle = bg; x.fillRect(0, 0, 1600, 907);
    text.forEach((line, i) => {
      const k = pr[i]; if (!k) return;
      const [title, ...desc] = line.split('　'), y = 36 + i * 218, left = 42 + i * 54, w = 1430, h = 238;
      x.save(); x.translate(left + w / 2, y + h / 2); x.scale(k, k); x.translate(-w / 2, -h / 2);
      x.shadowColor = 'rgba(0,0,0,.47)'; x.shadowBlur = 20; x.shadowOffsetY = 12; x.fillStyle = '#fcfdff'; x.beginPath(); x.roundRect(0, 0, w, h, 16); x.fill(); x.shadowColor = 'transparent';
      x.fillStyle = ['#dce8f7', '#d7eee6', '#eae4f6'][i]; x.beginPath(); x.roundRect(0, 0, w, 78, [16, 16, 0, 0]); x.fill();
      ['#ee7b78', '#efbc5b', '#64c599'].forEach((c, j) => { x.fillStyle = c; x.beginPath(); x.arc(30 + j * 40, 39, 11, 0, Math.PI * 2); x.fill(); });
      x.fillStyle = '#182940'; x.font = '700 68px ' + FONT; x.textBaseline = 'middle'; x.fillText(title, 158, 40, w - 185);
      x.fillStyle = '#172d44'; x.font = '600 74px ' + FONT; x.fillText(desc.join('　'), 35, 146, w - 70); x.restore();
    });
    return true;
  }
};
