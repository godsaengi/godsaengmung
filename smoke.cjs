const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// Use a standard Playwright installation; PLAYWRIGHT_MODULE supports this PC's existing installation.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname);
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  const context = await browser.newContext({ acceptDownloads: true });
  await context.route('https://quiz.test/**', route => {
    const name = new URL(route.request().url()).pathname.slice(1) || 'index.html';
    if (!['index.html', 'scroll.js', 'scroll.css', 'install.js', 'account.js', 'puppy.js', 'manifest.webmanifest', 'meadow.svg', 'mung-192.png', 'mung-512.png'].includes(name)) return route.abort();
    return route.fulfill({ contentType: name.endsWith('.webmanifest') ? 'application/manifest+json' : name.endsWith('.svg') ? 'image/svg+xml' : name.endsWith('.png') ? 'image/png' : name.endsWith('.css') ? 'text/css' : name.endsWith('.js') ? 'text/javascript' : 'text/html', body: fs.readFileSync(path.join(root, name)) });
  });
  const page = await context.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto('https://quiz.test/');
  assert.equal(await page.locator('#scene .face').count(), 6);
  await page.setViewportSize({width:320,height:680});
  assert.ok(await page.locator('#puppyOpen span').evaluate(el =>
    el.offsetHeight < 30 && el.getBoundingClientRect().right <= document.getElementById('intro').getBoundingClientRect().right));
  await page.locator('#puppyOpen').click();
  const model = page.locator('#puppyDialog canvas');
  await page.waitForFunction(() => document.querySelector('#puppyDialog canvas').getContext('2d').getImageData(310,310,1,1).data[3] > 0);
  const startPose = await model.evaluate(el => el.toDataURL());
  await page.locator('[data-turn="45"]').click();
  assert.equal(await page.locator('#puppyAngle').inputValue(), '29');
  await page.locator('#puppyAngle').press('End');
  assert.equal(await page.locator('#puppyAngle').inputValue(), '180');
  await page.evaluate(() => new Promise(r=>requestAnimationFrame(r)));
  assert.ok(await model.evaluate(el=>el.toDataURL()) !== startPose);
  await page.locator('[data-turn="front"]').click();
  const rect = await model.boundingBox();
  await page.mouse.move(rect.x+rect.width*.25, rect.y+rect.height*.55);
  await page.mouse.down();
  await page.mouse.move(rect.x+rect.width*.5, rect.y+rect.height*.55, {steps:4});
  await page.mouse.up();
  assert.ok(Math.abs(Number(await page.locator('#puppyAngle').inputValue())-90) < 3);
  await page.keyboard.press('1');
  assert.equal(await page.evaluate(()=>selection), null);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement.id), 'puppyOpen');
  async function checkRoute(width, height) {
    await page.setViewportSize({width, height});
    const sample = top => page.evaluate(async y => {
      scrollTo({top:y,behavior:'instant'});
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const route = document.querySelector('.scroll-route');
      return {
        progress: parseFloat(route.style.getPropertyValue('--route')),
        rotation: getComputedStyle(document.querySelector('.finale-art .trail-model')).transform,
        tilt: getComputedStyle(document.querySelector('#recent')).transform,
        overflow: document.documentElement.scrollWidth > innerWidth,
        bottom: document.querySelector('footer').getBoundingClientRect().bottom
      };
    }, top);
    const entry = await page.locator('#recent').evaluate(el => el.offsetTop - innerHeight * .82);
    const mid = await sample(entry);
    assert.notEqual(mid.tilt,'none');
    const later = await sample(entry + height * .36);
    assert.equal(later.tilt,'none');
    const bottom = await sample(99999);
    const back = await sample(await page.evaluate(() => scrollY - 100));
    assert.equal(bottom.progress,100);
    assert.ok(mid.progress < later.progress && later.progress < back.progress && back.progress < 100);
    assert.notEqual(back.rotation,bottom.rotation);
    assert.ok(Math.abs(bottom.bottom-height) <= 1);
    assert.ok([mid,later,bottom,back].every(x => !x.overflow));
    await page.locator('.finale a').press('Enter');
    await page.waitForFunction(() => scrollY === 0);
  }
  for (const width of [320,390,768,1280]) await checkRoute(width,900);
  assert.equal(await page.locator('#weekDays .day').count(), 7);
  await page.evaluate(() => scrollTo({ top: 500, behavior: 'instant' }));
  await page.waitForFunction(() => parseFloat(document.getElementById('scene').style.getPropertyValue('--turn')) > 0);
  const rotated = await page.locator('.cube').evaluate(e => getComputedStyle(e).transform);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForFunction(() => document.getElementById('scene').style.getPropertyValue('--turn') === '0deg');
  assert.notEqual(rotated, await page.locator('.cube').evaluate(e => getComputedStyle(e).transform));
  await page.locator('#motionToggle').click();
  assert.equal(await page.locator('#motionToggle').getAttribute('aria-pressed'), 'false');
  await page.locator('#free').click();
  const ids = await page.evaluate(() => queue);
  await page.locator('#historyTab').click();
  await page.locator('#free').click();
  assert.deepEqual(await page.evaluate(() => queue), ids, 'Returning from records resumes the challenge');
  await page.locator('#install').click();
  await page.locator('#installDialog').waitFor({state:'visible'});
  await page.keyboard.press('1');
  assert.equal(await page.evaluate(() => selection), null);
  await page.keyboard.press('Escape');
  assert.equal(new Set(ids).size, 10);
  for (let n = 0; n < 10; n++) {
    const answer = await page.evaluate(() => current().answer);
    const option = page.locator('.opt').nth(answer);
    if (n < 2) { await option.focus(); await option.press(n === 0 ? 'Enter' : 'Space'); }
    else await option.click();
    assert.equal(await page.locator('#next').evaluate(e => document.activeElement === e), true, 'Answer must leave focus on the next action');
    assert.equal(await page.locator('.opt:disabled').count(), await page.evaluate(() => current().options.length));
    if (n < 2) await page.keyboard.press('Enter');
    else await page.locator('#next').click();
  }
  assert.match(await page.locator('#finishScore').innerText(), /10 \/ 10/);
  assert.equal(await page.locator('#weekDays .today.done').count(), 1);
  const download = page.waitForEvent('download');
  await page.locator('#finishDownload').click();
  assert.match((await download).suggestedFilename(), /\.png$/);
  await page.waitForFunction(() => document.querySelectorAll('#attemptList button').length === 5);
  const beforeReload = await page.evaluate(() => JSON.stringify(state));
  await page.reload(); assert.equal(await page.locator('#solved').innerText(), '10');
  assert.equal(await page.evaluate(() => JSON.stringify(state)), beforeReload);
  await page.waitForFunction(() => document.querySelectorAll('#attemptList button').length === 5);
  assert.equal(await page.locator('#motionToggle').getAttribute('aria-pressed'), 'false');
  await page.goto('https://quiz.test/?q=17');
  assert.equal(await page.evaluate(() => queue[0]), 17);
  assert.equal(await page.locator('#question').evaluate(e => document.activeElement === e), true);
  const firstChoice = await page.evaluate(() => state.answers[17]?.choice);
  const wrong = await page.evaluate(() => (current().answer + 1) % 4);
  await page.locator('.opt').nth(wrong).click(); await page.locator('#wrong').click();
  await page.locator('.opt').nth(await page.evaluate(() => current().answer)).click();
  assert.equal(await page.evaluate(() => state.answers[queue[position]].wrong), false);
  assert.equal(await page.evaluate(() => state.answers[17].choice), firstChoice ?? wrong, 'Review preserves the first answer');
  await page.setViewportSize({ width: 360, height: 740 });
  await page.locator('#historyTab').click();
  await page.locator('#wrong').press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'next', 'Resume the last review even after clearing the wrong list');
  await page.keyboard.press('Enter');
  assert.match(await page.locator('#finishScore').innerText(), /1 \/ 1문제 정답 · 100점/);
  await page.locator('#wrong').click();
  assert.equal(await page.locator('#toast').innerText(), '복습할 오답이 없어요.');
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'No horizontal overflow at ' + width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#subjects summary').click();
  await page.locator('#filter').selectOption({ index: 2 }); await page.locator('#startTopic').click();
  assert.equal(await page.evaluate(() => queue.length), 6);
  await page.evaluate(() => {
    window.shared = null;
    Object.defineProperty(navigator, 'share', { configurable: true, value: async data => { window.shared = data; } });
  });
  await page.locator('#challengeShare').click();
  const shared = await page.evaluate(() => window.shared);
  assert.equal(new URL(shared.url).searchParams.get('q'), String(await page.evaluate(() => queue[position])));
  assert.deepEqual([...new URL(shared.url).searchParams.keys()], ['q']);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.copied = text; } } });
  });
  await page.locator('#challengeShare').click();
  assert.match(await page.evaluate(() => window.copied), /https:\/\/quiz.test\/\?q=\d+/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.documentElement.classList.contains('motion-off'));
  assert.equal(await page.locator('.scroll-route').isVisible(),false);
  assert.equal(await page.locator('.sidebar > section[style*="transform"]').count(),0);
  const toggle = page.locator('#motionToggle');
  await page.waitForFunction(() => document.getElementById('motionToggle').title.includes('시스템'));
  await page.setViewportSize({width:320,height:844});
  await toggle.press('Enter');
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  await page.evaluate(() => scrollTo({top:0,behavior:'instant'}));
  await page.waitForFunction(() => parseFloat(scene.style.getPropertyValue('--turn')) === 0);
  const initial = await page.locator('.cube').evaluate(e => getComputedStyle(e).transform);
  await page.evaluate(() => scrollTo({top:260,behavior:'instant'}));
  await page.waitForFunction(() => parseFloat(scene.style.getPropertyValue('--turn')) > 90);
  assert.notEqual(initial, await page.locator('.cube').evaluate(e => getComputedStyle(e).transform));
  assert.ok(await page.locator('#appNav').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.reload();
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => !document.getElementById('motionToggle').title.includes('시스템'));
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  await toggle.click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.documentElement.classList.contains('motion-off'));
  const staticCube = await page.locator('.cube').evaluate(e => getComputedStyle(e).transform);
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  assert.equal(await page.locator('.cube').evaluate(e => getComputedStyle(e).transform), staticCube);
  assert.equal(await page.locator('#subjects details').evaluate(el => el.open), false);
  await page.locator('#subjects summary').press('Enter');
  for (const selector of ['#daily', '#free', '#wrong', '#filter', '#startTopic', '#challengeShare', '#records']) {
    await page.locator(selector).scrollIntoViewIfNeeded();
    assert.equal(await page.locator(selector).isVisible(), true, selector + ' remains available with reduced motion');
  }
  const savedState = await page.evaluate(() => JSON.stringify(state));
  await page.evaluate(() => localStorage.removeItem(KEY));
  await page.reload();
  await page.waitForFunction(expected => JSON.stringify(state) === expected, savedState);
  assert.equal(await page.evaluate(() => localStorage.getItem(KEY)), savedState, 'IndexedDB recovers the existing history');
  await page.locator('#daily').click();
  const correctKey = await page.evaluate(() => String(current().answer + 1));
  await page.locator('#question').focus();
  await page.keyboard.press(correctKey);
  assert.equal(await page.locator('#next').evaluate(e => document.activeElement === e), true);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#finishHeading').evaluate(e => document.activeElement === e), true);
  assert.match(await page.locator('#finishScore').innerText(), /1 \/ 1/);
  page.on('dialog', d => d.accept()); await page.locator('#reset').click();
  assert.equal(await page.locator('#weekDays .done').count(), 0);
  assert.equal(await page.locator('#solved').innerText(), '0');
  // Keep the displayed question across midnight, but credit the answer day.
  await page.clock.setFixedTime(new Date('2026-12-25T14:59:59Z'));
  await page.goto('https://quiz.test/?q=0');
  await page.waitForFunction(() => document.getElementById('attemptList').childElementCount === 0);
  assert.equal(await page.evaluate(() => today), '2026-12-25');
  await page.clock.setFixedTime(new Date('2026-12-25T15:00:01Z'));
  await page.locator('.opt').first().click();
  assert.deepEqual(await page.evaluate(() => state.days), ['2026-12-26']);
  assert.equal(await page.evaluate(() => queue[position]), 0);
  assert.equal(await page.locator('#weekDays .today.done').count(), 1);
  await page.waitForFunction(() => document.querySelector('#attemptList small')?.textContent.startsWith('12.26'));
  await page.locator('#daily').click();
  assert.equal(await page.evaluate(() => current().date), '2026-12-26');
  await page.reload();
  assert.deepEqual(await page.evaluate(() => state.days), ['2026-12-26']);
  assert.deepEqual(errors, []);
  if (process.env.PREVIEW_PATH) await page.screenshot({ path: process.env.PREVIEW_PATH, fullPage: true });
  console.log('PASS: reversible CSS 3D scroll; motion preference; direct study navigation; daily history; quiz, challenge score, review, PNG, persistence, links, topic, mobile, reset.');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
