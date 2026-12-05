// 第二版設計審查截圖：每章一張（桌機 1440／手機 390），另拍互動狀態；node r3.mjs <url> <outdir> [reduce]
import { chromium } from 'playwright';
const [,, url, out, reduce] = process.argv;
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'] });
const errs = [];
for (const [W, H, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
  const p = await b.newPage({ viewport: { width: W, height: H }, reducedMotion: reduce ? 'reduce' : 'no-preference', hasTouch: tag === 'm', isMobile: tag === 'm' });
  p.on('pageerror', e => errs.push(tag + ' ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push(tag + ' ' + m.text()));
  await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(4500);
  const shot = async n => p.screenshot({ path: `${out}/${tag}-${n}.png` });
  const go = async (sel, off = 0, wait = 1600) => { await p.evaluate(([s, o]) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY + o), [sel, off]); await p.waitForTimeout(wait); };
  await shot('00');
  await go('#s00', H * .45); await shot('00b');           // 粒子下滲 + 墨跡
  await go('#s01'); await shot('01');
  await go('#s02', 80); await shot('02');
  if (tag === 'd') { const c = await p.$('.starmap__gl'); const bb = await c.boundingBox();
    await p.click('.starmap__list button[data-i="2"]'); await p.waitForTimeout(1800); await shot('02b'); }
  await go('#s03', 0); await shot('03');
  if (tag === 'd') { await go('#s03', H * 1.2); await shot('03b'); } else { await go('#s03', H); await shot('03b'); }
  await go('#s04', 200); await shot('04');
  if (tag === 'd') { const tb = await (await p.$('.tile--img .tile__media')).boundingBox(); await p.mouse.move(tb.x + 60, tb.y + 60); await p.mouse.move(tb.x + tb.width * .4, tb.y + tb.height * .4, { steps: 5 }); await p.waitForTimeout(650); await shot('04b'); await p.waitForTimeout(1200); await shot('04c'); await p.mouse.move(5, 5); }
  await go('#s05', 100, 4200); await shot('05');
  await go('#s06'); await shot('06');
  await go('#s07'); await shot('07');
  await go('#s08'); await shot('08');
  await p.close();
}
console.log('errors', JSON.stringify(errs.slice(0, 8)));
await b.close();
