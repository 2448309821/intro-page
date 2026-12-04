(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  // Name types itself once; assistive tech always gets the full name.
  const h1 = document.querySelector('h1');
  if (!still) {
    const name = h1.dataset.type, shown = document.createElement('span'), caret = document.createElement('span');
    h1.setAttribute('aria-label', name); shown.ariaHidden = caret.ariaHidden = 'true'; caret.className = 'caret';
    h1.replaceChildren(shown, caret);
    let n = 0;
    const tick = () => { shown.textContent = name.slice(0, ++n); if (n < name.length) setTimeout(tick, 190); };
    setTimeout(tick, 350);
  }

  // Star map: points drift, nearby ones connect, and the pointer joins in.
  const canvas = document.querySelector('.hero canvas'), g = canvas.getContext('2d');
  let w, h, stars = [], mouse = null, visible = true, running = false;
  const size = () => {
    const r = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio, 2);
    w = r.width; h = r.height; canvas.width = w * k; canvas.height = h * k; g.setTransform(k, 0, 0, k, 0, 0);
    stars = Array.from({ length: Math.min(110, Math.round(w * h / 11000)) }, () => ({ x: Math.random() * w, y: Math.random() * h, a: (Math.random() - .5) * .28, b: (Math.random() - .5) * .28, r: Math.random() * 1.5 + .8 }));
    draw();
  };
  function draw() {
    g.clearRect(0, 0, w, h);
    const all = mouse ? [...stars, mouse] : stars;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const d = Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y), reach = all[j] === mouse ? 190 : 125;
      if (d < reach) { g.strokeStyle = `rgba(99,199,255,${(1 - d / reach) * .34})`; g.beginPath(); g.moveTo(all[i].x, all[i].y); g.lineTo(all[j].x, all[j].y); g.stroke(); }
    }
    g.fillStyle = '#9fdcff';
    for (const s of stars) { g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill(); }
  }
  function loop() {
    if (!visible || document.hidden) { running = false; return; }
    for (const s of stars) { s.x = (s.x + s.a + w) % w; s.y = (s.y + s.b + h) % h; }
    draw(); requestAnimationFrame(loop);
  }
  const wake = () => { if (!still && !running && visible && !document.hidden) { running = true; requestAnimationFrame(loop); } };
  const hero = canvas.parentElement;
  hero.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; });
  hero.addEventListener('pointerleave', () => { mouse = null; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  addEventListener('resize', size); size(); wake();

  const seen = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -18% 0px' });
  document.querySelectorAll('.path li').forEach(li => seen.observe(li));

  // Filter and search over the same list.
  const tools = document.querySelector('.tools'), search = tools.querySelector('input'), buttons = [...tools.querySelectorAll('button')];
  const works = [...document.querySelectorAll('.work')].map(el => ({ el, text: el.textContent.toLowerCase() }));
  let kind = '';
  const update = () => {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let left = 0;
    for (const { el, text } of works) { const on = (!kind || el.dataset.kind === kind) && words.every(q => text.includes(q)); el.hidden = !on; left += on; }
    document.querySelector('.none').hidden = left > 0;
  };
  buttons.forEach(b => b.addEventListener('click', () => { kind = b.dataset.filter; buttons.forEach(x => x.setAttribute('aria-pressed', String(x === b))); update(); }));
  search.addEventListener('input', update);
  tools.hidden = false;
})();
