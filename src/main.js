import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initStarmap } from './starmap.js';
import { initLab } from './dissolve.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = innerWidth < 768;
const html = document.documentElement;
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
// 全站標題逐字進場：同一組節奏
const REVEAL = { yPercent: 115, opacity: 0, stagger: .03, duration: 1.15, ease: 'expo.out' };
if (reduced) html.classList.add('reduced');

// 逐字拆分（保留 <br> 與 <em>）
function split(el, cls = 'ch') {
  const parts = el.innerHTML.split(/<br\s*\/?>/i);
  el.innerHTML = '';
  const wrapText = (txt, into) => [...txt].forEach(c => {
    if (/\s/.test(c)) return into.append(' ');
    const s = document.createElement('span'); s.className = cls; s.textContent = c; into.append(s);
  });
  parts.forEach(p => {
    const ln = document.createElement('span'); ln.className = 'ln';
    const tmp = document.createElement('div'); tmp.innerHTML = p;
    tmp.childNodes.forEach(n => {
      if (n.nodeType === 3) wrapText(n.textContent, ln);
      else { const e = n.cloneNode(false); wrapText(n.textContent, e); ln.append(e); }
    });
    el.append(ln);
  });
  return $$('.' + cls, el);
}

// 墨跡轉場：gooey 濾鏡下的墨滴從下一章節往上滲
function buildInk(div) {
  div.style.background = div.dataset.from;
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 160 100'); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  const g = document.createElementNS(ns, 'g'); g.setAttribute('filter', 'url(#goo)'); g.setAttribute('fill', div.dataset.to);
  const rect = document.createElementNS(ns, 'rect');
  Object.entries({ x: -20, y: 100, width: 200, height: 140 }).forEach(([k, v]) => rect.setAttribute(k, v));
  g.append(rect);
  const blobs = Array.from({ length: 22 }, (_, i) => {
    const c = document.createElementNS(ns, 'circle'), lead = i > 15;
    c.setAttribute('cx', (i / 22) * 170 - 5 + Math.random() * 8);
    c.setAttribute('r', lead ? 1.5 + Math.random() * 2 : 5 + Math.random() * 8);
    c.setAttribute('cy', 112); g.append(c);
    return { c, off: lead ? -10 - Math.random() * 16 : -4 + Math.random() * 7 };
  });
  svg.append(g); div.append(svg);
  const tl = gsap.timeline({ scrollTrigger: { trigger: div, start: 'top bottom', end: 'bottom 30%', scrub: .6 } });
  tl.fromTo(rect, { attr: { y: 102 } }, { attr: { y: -30 }, ease: 'none', duration: 1 }, 0);
  blobs.forEach(b => tl.fromTo(b.c, { attr: { cy: 104 + b.off * .2 } }, { attr: { cy: -30 + b.off }, ease: 'none', duration: .9 + Math.random() * .1 }, 0));
}

// 滾輪式計數器：每一位數是一條 0–9 ×3 的滾輪，桌機轉兩圈、手機轉一圈後停在目標數字
function odometer(el) {
  const txt = el.hasAttribute('data-sep') ? (+el.dataset.count).toLocaleString('en-US') : el.dataset.count;
  const reel = '0123456789'.repeat(3).split('').map(d => `<i>${d}</i>`).join('');
  el.innerHTML = `<span class="sr">${txt}</span><span class="odo" aria-hidden="true">${[...txt].map(c => /\d/.test(c) ? `<span class="odo__c"><span class="odo__s" data-d="${c}">${reel}</span></span>` : `<span class="odo__sep">${c}</span>`).join('')}</span>`;
  const strips = $$('.odo__s', el), at = (s, laps) => -(100 / 30) * (laps * 10 + +s.dataset.d);
  if (reduced) return strips.forEach(s => gsap.set(s, { yPercent: at(s, 2) }));
  ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => strips.forEach((s, i) =>
    gsap.to(s, { yPercent: at(s, mobile ? 1 : 2), duration: (mobile ? 1.2 : 1.8) + (strips.length - i) * .22, ease: 'power4.out' })) });
}

async function boot() {
  // 裝飾性 DOM
  const wave = $('.wave'); if (wave) wave.innerHTML = Array.from({ length: 56 }, () => `<i style="--h:${20 + Math.random() * 80}%;animation-delay:${-Math.random() * 1.2}s"></i>`).join('');
  const tc = $('[data-tc]'); let sec = 0; if (tc && !reduced) setInterval(() => (tc.textContent = String(++sec % 60).padStart(2, '0')), 1000);

  const heroTitle = split($('.hero h1'));
  const titles = $$('.split').filter(e => !e.closest('.hero')).map(e => [e, split(e)]);
  const words = split($('.manifesto__text'), 'w');
  initStarmap($('.starmap'), { reduced });
  initLab($$('.tile'), { reduced, fine });

  let lenis = null;
  if (!reduced) {
    lenis = new Lenis({ lerp: .1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  // 桌機從清單點領域時，把星圖捲回畫面中央，才看得到鏡頭拉近
  $('.starmap').addEventListener('focusdomain', () => {
    const st = $('.starmap__stage'), r = st.getBoundingClientRect();
    if (innerWidth > 1024 && (r.top < -80 || r.bottom > innerHeight + 80)) lenis ? lenis.scrollTo(st, { offset: -40, duration: 1.2 }) : st.scrollIntoView();
  });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const t = $(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); lenis ? lenis.scrollTo(t, { duration: 1.6 }) : t.scrollIntoView(); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
  }));

  // 03 Agent 橫向釘選（最先建立，後面的觸發點才會算到正確位置）
  const track = $('.flow__track'), steps = $$('.step');
  if (!reduced && !mobile) {
    const dist = () => track.scrollWidth - innerWidth;
    const tl = gsap.timeline({ scrollTrigger: {
      trigger: '.flow', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true,
      onUpdate: self => gsap.set('.flow__bar i', { scaleX: self.progress }),
    } });
    tl.to(track, { x: () => -dist(), ease: 'none', duration: 1 }, 0).to('.flow__intro', { opacity: 0, x: -60, ease: 'none', duration: .22 }, .05);
    // 訊號光束：從第一張卡左緣跑到最後一張卡右緣，光頭經過哪張卡就點亮哪張（用 scrub 後的平滑進度）
    const beam = $('.beam'), fill = $('.beam i'), head = $('.beam b');
    const lay = () => { const a = steps[0].offsetLeft, b = steps.at(-1).offsetLeft + steps.at(-1).offsetWidth; gsap.set(beam, { left: a, width: b - a }); return [a, b - a]; };
    let [bx, bw] = lay(); ScrollTrigger.addEventListener('refreshInit', () => ([bx, bw] = lay()));
    tl.eventCallback('onUpdate', () => {
      const p = tl.progress(), hx = p * bw;
      gsap.set(fill, { scaleX: p }); gsap.set(head, { x: hx, opacity: p > .002 && p < .998 ? 1 : 0 });
      steps.forEach(s => s.classList.toggle('on', hx >= s.offsetLeft - bx + 24 || p > .995));
    });
  } else if (!reduced) steps.forEach(s => ScrollTrigger.create({ trigger: s, start: 'top 75%', once: true, onEnter: () => s.classList.add('on') }));
  else { steps.forEach(s => s.classList.add('on')); gsap.set('.beam i', { scaleX: 1 }); }

  $$('.ink').forEach(d => reduced ? (d.style.background = d.dataset.to, d.style.height = '0') : buildInk(d));

  // 章節主題、側邊索引、進度條
  const idx = $$('.index li');
  $$('.sec').forEach(s => ScrollTrigger.create({ trigger: s, start: 'top 64px', end: 'bottom 64px', onToggle: self => {
    if (!self.isActive) return;
    document.body.classList.toggle('on-light', s.classList.contains('light'));
    idx.forEach(li => li.classList.toggle('on', li.dataset.i === s.dataset.i));
  } }));
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: self => gsap.set('.progress i', { scaleX: self.progress }) });
  let lastY = 0; const nav = $('.nav');
  addEventListener('scroll', () => { const y = scrollY; nav.classList.toggle('hide', y > lastY && y > 400); lastY = y; }, { passive: true });

  $$('[data-count]').forEach(odometer);

  if (reduced) {
    words.forEach(w => (w.style.opacity = 1));
    $('.tl').style.setProperty('--p', 1); $$('.tl li').forEach(l => l.classList.add('on'));
  } else {
    titles.forEach(([el, chars]) => gsap.from(chars, { ...REVEAL, scrollTrigger: { trigger: el, start: 'top 82%' } }));
    gsap.to(words, { opacity: 1, stagger: .05, ease: 'none', scrollTrigger: { trigger: '.manifesto__text', start: 'top 78%', end: 'bottom 50%', scrub: true } });
    gsap.from('.tenet', { y: 50, opacity: 0, stagger: .12, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.tenets', start: 'top 85%' } });
    $$('.tile').forEach((t, i) => {
      gsap.from($('.tile__media', t), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: t, start: 'top 85%' } });
      if (!mobile) gsap.to(t, { y: i % 2 ? -60 : 30, ease: 'none', scrollTrigger: { trigger: t, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    gsap.from('.num', { y: 40, opacity: 0, stagger: .08, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.nums__grid', start: 'top 85%' } });
    ScrollTrigger.create({ trigger: '.tl', start: 'top 70%', end: 'bottom 60%', scrub: true, onUpdate: s => $('.tl').style.setProperty('--p', s.progress) });
    $$('.tl li').forEach(li => ScrollTrigger.create({ trigger: li, start: 'top 68%', onEnter: () => li.classList.add('on') }));
    gsap.from('.vl li', { x: 40, opacity: 0, stagger: .1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.vision', start: 'top 80%' } });
    gsap.from('.card', { y: 60, opacity: 0, stagger: .12, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.cards', start: 'top 85%' } });
    gsap.fromTo('.cta__bg', { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    gsap.to('.marquee__row', { xPercent: -50, repeat: -1, duration: 36, ease: 'none' });

    // 游標與磁吸按鈕
    if (fine) {
      // 自訂游標：pointer-events:none，不擋任何操作；移到可互動區塊時放大並顯示提示字
      const cur = $('.cursor'), tag = $('.cursor span'), qx = gsap.quickTo(cur, 'x', { duration: .35, ease: 'power3' }), qy = gsap.quickTo(cur, 'y', { duration: .35, ease: 'power3' });
      addEventListener('pointermove', e => { qx(e.clientX); qy(e.clientY); });
      document.addEventListener('pointerleave', () => gsap.to(cur, { opacity: 0, duration: .3 }));
      document.addEventListener('pointerenter', () => gsap.to(cur, { opacity: 1, duration: .3 }));
      $$('a,button,[data-cursor]').forEach(el => {
        el.addEventListener('pointerenter', () => { cur.classList.add('big'); if (el.dataset.cursor) { tag.textContent = el.dataset.cursor; cur.classList.add('label'); } });
        el.addEventListener('pointerleave', () => cur.classList.remove('big', 'label'));
      });
      $$('.magnet').forEach(b => {
        b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .3, y: (e.clientY - r.top - r.height / 2) * .3, duration: .4 }); });
        b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: .8, ease: 'elastic.out(1,.4)' }));
      });
    }
  }

  // Hero 粒子
  // 手機：首屏先顯示靜態 Logo（LCP），等頁面載完、瀏覽器閒置、Hero 在畫面內，才載入 Three.js 粒子
  const idle = () => new Promise(r => {
    const go = () => ('requestIdleCallback' in window ? requestIdleCallback(r, { timeout: 4000 }) : setTimeout(r, 1500));
    document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true });
  });
  const inView = el => new Promise(r => { const io = new IntersectionObserver(([e]) => e.isIntersecting && (io.disconnect(), r())); io.observe(el); });
  const heroP = reduced ? Promise.resolve(null) : (mobile ? idle().then(() => inView($('.hero'))) : Promise.resolve())
    .then(() => import('./hero.js')).then(m => m.initHero($('.hero__gl'), { mobile })).then(u => (u && html.classList.add('gl-on'), u)).catch(() => (html.classList.add('no-webgl'), null));
  let doneLoad; const loadP = new Promise(r => (doneLoad = r));
  Promise.all([heroP, loadP]).then(([u]) => {
    if (!u) return;
    // 00→01：粒子先微微炸開，再像墨點一樣往下滲進象牙白的墨跡轉場
    gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
      .to(u.uScatter, { value: .3, ease: 'power1.out', duration: .35 }, 0)
      .to(u.uDrip, { value: 1.6, ease: 'power1.in', duration: 1 }, 0);
    gsap.to(u.uProgress, { value: 1, duration: 3, ease: 'power2.inOut' });
  });

  await document.fonts.ready;
  ScrollTrigger.refresh();

  // 開場：計數 → 幕升 → 粒子聚合 → 標題
  const loader = $('.loader');
  if (reduced) { loader.remove(); return; }
  const n = { v: 0 }, num = $('[data-load]');
  gsap.timeline()
    .to(n, { v: 100, duration: mobile ? .3 : .8, ease: 'power2.inOut', onUpdate: () => (num.textContent = String(Math.round(n.v)).padStart(3, '0')) })
    .to('.loader__bar i', { width: '100%', duration: mobile ? .3 : .8, ease: 'power2.inOut' }, 0)
    .to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut' }, '+=.1')
    .add(() => { loader.remove(); lenis && lenis.start(); }, '-=.2')
    .add(() => doneLoad(), '-=.9')
    .from(heroTitle, REVEAL, '-=.6')
    .from('.hero .eyebrow, .hero__lead, .hero__cta, .hero__steps, .hero__status, .hero__scroll', { y: 24, opacity: 0, stagger: .08, duration: 1, ease: 'expo.out' }, '-=.9');
}
boot();
