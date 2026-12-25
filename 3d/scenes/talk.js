import { FONT, seg, once, TAG, tagName } from '../util.js';
import { slideHead } from './sbom.js';
export default {
  id: 'talk', title: '学会での発表', screens: 2, stops: [[.80, 3.8]], flashOut: '#101319', xIn: .06, xOut: .07,
  text: ['2026年 電子情報通信学会総合大会で発表'],
  links: [{ label: '研究の詳しい内容', href: 'projects/sbom.html' }],
  surfaces: { tag: TAG, slide: { w: 1600, h: 1035, mode: 'screen' } },
  buttons: [{ link: 0, surf: 'slide', px: [406, 800, 788, 141], on: t => seg(t, .66, .72) * (1 - seg(t, .95, .99)) }],
  draw(name, x, t, o) {
    if (name === 'tag') return tagName(x, o);
    const count = [.05, .42].filter(a => t >= a).length; if (!once(o, count)) return false;
    slideHead(x, count > 0);
    if (count > 1) { x.font = '700 108px ' + FONT; x.fillText('2026年 電子情報通信学会', 74, 430, 1450); x.fillText('総合大会で発表', 74, 580, 1450); }
    return true;
  }
};
