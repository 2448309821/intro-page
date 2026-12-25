import { CHALK, seg, once, TAG, tagName } from '../util.js';
const text = ['AVILEN インターン（3人）', '約20件で読み取り95%以上一致', '作業時間は手作業の約半分（小規模な自己評価）', 'SDPBL：意見と優先課題をまとめる役'];
const breaks = [['AVILEN', 'インターン（3人）'], ['約20件で', '読み取り95%以上', '一致'], ['作業時間は', '手作業の約半分', '（小規模な自己評価）'], ['SDPBL：', '意見と優先課題を', 'まとめる役']];
const note = i => ({ w: 750, h: 750, mode: 'ink' });
export default {
  id: 'team', title: 'チームで', screens: 2.4, stops: [[.82, 6.5]], flashOut: '#000', xIn: .07, text,
  links: [{ label: 'チームでの経験を読む', href: 'index.html?view=page#teamwork' }],
  surfaces: { tag: TAG, note1: note(0), note2: note(1), note3: note(2), note4: note(3), wb: { w: 2200, h: 1200, mode: 'ink' } },
  buttons: [{ link: 0, surf: 'wb', px: [910, 846, 380, 55], on: t => seg(t, .74, .77) * (1 - seg(t, .90, 1)) }],
  draw(name, x, t, o) {
    if (name === 'tag') return tagName(x, o);
    if (name === 'wb') return false;
    const i = +name.slice(4) - 1, on = [.40, .49, .59, .69][i] <= t; if (!once(o, on)) return false;
    x.clearRect(0, 0, 750, 750); if (!on) return true;
    x.fillStyle = '#1f2a3a'; x.strokeStyle = '#1f2a3a'; x.lineWidth = 2.4; x.textBaseline = 'middle'; x.textAlign = 'center';
    breaks[i].forEach((row, j) => {
      let size = i === 2 && j === 2 ? 77 : (j === 0 ? 146 : 125); x.font = '600 ' + size + 'px ' + CHALK;
      const w = x.measureText(row).width; if (w > 674) { size *= 674 / w; x.font = '600 ' + size + 'px ' + CHALK; }
      const y = 375 + (j - (breaks[i].length - 1) / 2) * 167; x.strokeText(row, 375, y); x.fillText(row, 375, y);
    });
    return true;
  }
};
