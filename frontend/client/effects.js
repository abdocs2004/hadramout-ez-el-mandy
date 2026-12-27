// مؤثرات الهيرو: بخار + جمرات + ميلان ثلاثي الأبعاد مع حركة الماوس/الجيروسكوب
export function heroFx(stage) {
  const card = stage.querySelector('.stage-card'), cv = stage.querySelector('canvas');
  if (!card || !cv) return () => {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, raf = 0, visible = true, last = 0;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const resize = () => { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  resize(); const ro = new ResizeObserver(resize); ro.observe(cv);

  const steam = [], embers = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const mkSteam = (init) => ({ x: rnd(.30, .72) * W, y: (init ? rnd(.25, .62) : rnd(.5, .6)) * H, r: rnd(18, 42), vy: rnd(.12, .32), vx: rnd(-.08, .08), life: init ? Math.random() : 0, max: rnd(5, 9) });
  const mkEmber = (init) => ({ x: rnd(.08, .92) * W, y: init ? rnd(.5, 1) * H : H * rnd(.92, 1.02), vy: rnd(.25, .8), vx: rnd(-.25, .25), s: rnd(1, 2.6), life: init ? Math.random() : 0, max: rnd(3, 6), ph: rnd(0, 6.28) });
  for (let i = 0; i < 9; i++) steam.push(mkSteam(true));
  for (let i = 0; i < 26; i++) embers.push(mkEmber(true));

  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    ctx.clearRect(0, 0, W, H);
    for (const p of steam) {
      p.life += dt / p.max; p.y -= p.vy * 60 * dt; p.x += p.vx * 60 * dt + Math.sin(p.life * 9 + p.r) * .25;
      if (p.life >= 1) Object.assign(p, mkSteam(false));
      const a = Math.sin(Math.PI * p.life) * .22, r = p.r * (1 + p.life * 1.8);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.3); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const e of embers) {
      e.life += dt / e.max; e.y -= e.vy * 60 * dt; e.x += e.vx * 40 * dt + Math.sin(e.life * 12 + e.ph) * .35;
      if (e.life >= 1 || e.y < H * .2) Object.assign(e, mkEmber(false));
      const a = Math.sin(Math.PI * e.life) * .9;
      ctx.fillStyle = `rgba(255,${120 + (e.s * 30) | 0},40,${a})`; ctx.shadowColor = 'rgba(255,120,30,.9)'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.s, 0, 6.3); ctx.fill();
    }
    ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over';
  }
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }); io.observe(stage);
  if (!reduce) raf = requestAnimationFrame(frame);

  // ميلان ثلاثي الأبعاد
  let tx = 0, ty = 0, cx = 0, cy = 0, tilt = 0;
  const apply = () => { cx += (tx - cx) * .1; cy += (ty - cy) * .1; card.style.transform = `rotateY(${cx}deg) rotateX(${cy}deg)`; tilt = requestAnimationFrame(apply); };
  const move = (e) => { const r = stage.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5; tx = px * 14; ty = -py * 10; };
  const leave = () => { tx = ty = 0; };
  const orient = (e) => { if (e.gamma == null) return; tx = Math.max(-12, Math.min(12, e.gamma / 3)); ty = Math.max(-8, Math.min(8, -(e.beta - 45) / 5)); };
  if (!reduce) { stage.addEventListener('pointermove', move); stage.addEventListener('pointerleave', leave); window.addEventListener('deviceorientation', orient); tilt = requestAnimationFrame(apply); }
  return () => { cancelAnimationFrame(raf); cancelAnimationFrame(tilt); ro.disconnect(); io.disconnect(); window.removeEventListener('deviceorientation', orient); };
}

// عدّاد متحرك
export function countUp(el, to, ms = 1400) {
  const t0 = performance.now();
  const f = (t) => { const p = Math.min(1, (t - t0) / ms); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString('en-US'); if (p < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
