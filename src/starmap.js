// 02 能力星圖：capability-map.json 的領域與技能，投影成可旋轉的 3D 星座（Canvas 2D）
import map from './capability-map.json';

const SUM = {
  ai: 'Agent 工作流、提示詞工藝、AI 人格與評測——讓 AI 自己分工、自己檢查。',
  media: 'AI 影像、影片、配樂與動態設計，從腳本到成片同一條產線。',
  '3d': 'Blender 參數化建模、室內空間、分鏡與動畫算繪。',
  dev: '前端、後端、App 與部署，從規劃一路做到上線。',
  bid: '補助計畫、標案投標、評選簡報與預算表的全流程。',
  esg: 'ESG 標準與永續報告的規範判讀。',
  brand: '品牌故事、視覺、社群、新聞稿與電子報。',
  film: '影視製作、編劇、舞台演出與系統示範影片。',
  research: '研究方法、數據視覺化、商業計畫與產品管理。',
};

export function initStarmap(root, { reduced }) {
  const canvas = root.querySelector('.starmap__gl'), ctx = canvas.getContext('2d');
  const tip = root.querySelector('.starmap__tip'), list = root.querySelector('.starmap__list');
  const $k = root.querySelector('.starmap__k'), $name = root.querySelector('.starmap__name');
  const $sum = root.querySelector('.starmap__sum'), $skills = root.querySelector('.starmap__skills');
  const doms = map.domains;
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

  // 節點：核心、領域、技能、背景星
  const nodes = [{ x: 0, y: 0, z: 0, type: 'core', label: 'PeakQi Agent Core' }];
  doms.forEach((d, i) => {
    const a = (i / doms.length) * Math.PI * 2;
    const hub = { x: Math.cos(a), y: Math.sin(i * 2.1) * .32, z: Math.sin(a), type: 'hub', d: i, label: d.name };
    nodes.push(hub);
    d.skills.forEach(sk => {
      const th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1), r = .2 + rnd() * .14;
      nodes.push({ x: hub.x + r * Math.sin(ph) * Math.cos(th), y: hub.y + r * Math.cos(ph), z: hub.z + r * Math.sin(ph) * Math.sin(th), type: 'skill', d: i, hub, label: sk.label });
    });
  });
  const stars = Array.from({ length: 260 }, () => { const th = rnd() * 6.283, ph = Math.acos(2 * rnd() - 1); return { x: 2.6 * Math.sin(ph) * Math.cos(th), y: 2.6 * Math.cos(ph), z: 2.6 * Math.sin(ph) * Math.sin(th) }; });

  let active = -1, locked = -1, hover = null, last = 0, cycle = 0;
  let rotY = 0, rotX = .18, tRotX = .18, drag = null, w = 0, h = 0, R = 1, cx = 0, cy = 0;

  function select(i, lock) {
    active = i;
    if (lock !== undefined) locked = lock ? i : -1;
    list.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === locked)));
    if (i < 0) return;
    const d = doms[i];
    $k.textContent = `DOMAIN ${String(i + 1).padStart(2, '0')} — ${d.count} SKILLS`;
    $name.textContent = d.name;
    $sum.textContent = SUM[d.id] || d.summary;
    $skills.innerHTML = d.skills.map(k => `<li>${k.label}</li>`).join('');
  }
  list.innerHTML = doms.map((d, i) => `<li><button type="button" aria-pressed="false" data-i="${i}">${d.name}<b>${d.count}</b></button></li>`).join('');
  list.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; select(i, locked !== i); last = performance.now(); });

  function resize() {
    const pr = Math.min(devicePixelRatio, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * pr; canvas.height = h * pr; ctx.setTransform(pr, 0, 0, pr, 0, 0);
    const wide = w > 1024;
    R = Math.min(wide ? w * .3 : w * .4, h * .4); cx = wide ? w * .4 : w * .5; cy = h * .5;
  }
  resize(); addEventListener('resize', resize);

  const proj = p => {
    const cY = Math.cos(rotY), sY = Math.sin(rotY), cX = Math.cos(rotX), sX = Math.sin(rotX);
    const x = p.x * cY - p.z * sY, z1 = p.x * sY + p.z * cY;
    const y = p.y * cX - z1 * sX, z = p.y * sX + z1 * cX;
    const k = 3 / (3 + z);
    p.sx = cx + x * R * k; p.sy = cy + y * R * k; p.k = k; p.z2 = z;
    return p;
  };

  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    if (drag) { rotY += (mx - drag.x) * .006; tRotX = Math.max(-.6, Math.min(.8, tRotX + (my - drag.y) * .004)); drag = { x: mx, y: my }; }
    let best = null, bd = 20;
    for (const n of nodes) { const dd = Math.hypot(n.sx - mx, n.sy - my); if (dd < bd) { bd = dd; best = n; } }
    hover = best; last = performance.now();
    if (best) {
      tip.textContent = best.label; tip.style.left = best.sx + 'px'; tip.style.top = best.sy + 'px'; tip.style.opacity = 1;
      if (best.d !== undefined && locked < 0 && active !== best.d) select(best.d);
    } else tip.style.opacity = 0;
  });
  canvas.addEventListener('pointerleave', () => { hover = null; tip.style.opacity = 0; drag = null; });
  canvas.addEventListener('pointerdown', e => { const r = canvas.getBoundingClientRect(); drag = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; });
  canvas.addEventListener('pointerup', () => {
    if (drag && performance.now() - drag.t < 250 && hover && hover.d !== undefined) select(hover.d, locked !== hover.d);
    drag = null;
  });

  const line = (a, b, c, lw = 1) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); };
  let visible = false, raf = 0;
  function frame(t) {
    raf = visible ? requestAnimationFrame(frame) : 0;
    if (!reduced && !drag) rotY += .0016;
    rotX += (tRotX - rotX) * .06;
    if (locked < 0 && !hover && t - last > 3500 && t - cycle > 2600) { cycle = t; select((active + 1) % doms.length); }
    ctx.clearRect(0, 0, w, h);
    for (const st of stars) { proj(st); ctx.fillStyle = `rgba(242,239,232,${.12 + .2 * (st.k - .6)})`; ctx.fillRect(st.sx, st.sy, 1.2, 1.2); }
    nodes.forEach(proj);
    const core = nodes[0];
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i], on = n.d === active;
      if (n.type === 'hub') {
        line(core, n, on ? 'rgba(255,107,44,.75)' : 'rgba(242,239,232,.12)', on ? 1.4 : 1);
        const nx = nodes.find(m => m.type === 'hub' && m.d === (n.d + 1) % doms.length);
        line(n, nx, 'rgba(242,239,232,.07)');
        const f = (t * .00025 + n.d * .11) % 1; // 訊號脈衝
        ctx.fillStyle = on ? '#FF6B2C' : 'rgba(255,107,44,.5)';
        ctx.beginPath(); ctx.arc(core.sx + (n.sx - core.sx) * f, core.sy + (n.sy - core.sy) * f, on ? 2.6 : 1.6, 0, 7); ctx.fill();
      } else line(n.hub, n, on ? 'rgba(255,107,44,.55)' : 'rgba(242,239,232,.1)');
    }
    const order = nodes.slice().sort((a, b) => b.z2 - a.z2);
    ctx.textBaseline = 'middle';
    for (const n of order) {
      const on = n.d === active, k = n.k;
      if (n.type === 'core') {
        const g = ctx.createRadialGradient(n.sx, n.sy, 0, n.sx, n.sy, 46 * k);
        g.addColorStop(0, 'rgba(255,107,44,.9)'); g.addColorStop(.25, 'rgba(255,107,44,.25)'); g.addColorStop(1, 'rgba(255,107,44,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.sx, n.sy, 46 * k, 0, 7); ctx.fill();
        ctx.fillStyle = '#F2EFE8'; ctx.beginPath(); ctx.arc(n.sx, n.sy, 4.5 * k, 0, 7); ctx.fill();
      } else if (n.type === 'hub') {
        if (on) { ctx.fillStyle = 'rgba(255,107,44,.18)'; ctx.beginPath(); ctx.arc(n.sx, n.sy, 22 * k, 0, 7); ctx.fill(); }
        ctx.fillStyle = on ? '#FF6B2C' : '#F2EFE8'; ctx.beginPath(); ctx.arc(n.sx, n.sy, (on ? 7 : 5) * k, 0, 7); ctx.fill();
        ctx.font = `${on ? 700 : 400} ${Math.round(14 * k)}px "Microsoft JhengHei","PingFang TC",sans-serif`;
        ctx.fillStyle = on ? '#FF6B2C' : `rgba(242,239,232,${.35 + .5 * (k - .7)})`;
        ctx.fillText(n.label, n.sx + 14 * k, n.sy);
      } else {
        ctx.fillStyle = on ? '#FFB48F' : `rgba(242,239,232,${.3 + .4 * (k - .7)})`;
        ctx.beginPath(); ctx.arc(n.sx, n.sy, (on ? 3 : 2) * k, 0, 7); ctx.fill();
        if (on && w > 1024) { ctx.font = `${Math.round(11 * k)}px "Microsoft JhengHei",sans-serif`; ctx.fillStyle = 'rgba(242,239,232,.75)'; ctx.fillText(n.label, n.sx + 7, n.sy); }
      }
    }
    if (hover) { ctx.strokeStyle = '#FF6B2C'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(hover.sx, hover.sy, 11, 0, 7); ctx.stroke(); }
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting && canvas.offsetParent !== null; if (visible && !raf) raf = requestAnimationFrame(frame); }).observe(canvas);
  select(0);
}
