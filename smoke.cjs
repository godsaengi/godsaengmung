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
    if (!['index.html', 'scroll.js', 'scroll.css'].includes(name)) return route.abort();
    return route.fulfill({ contentType: name.endsWith('.css') ? 'text/css' : name.endsWith('.js') ? 'text/javascript' : 'text/html', body: fs.readFileSync(path.join(root, name)) });
  });
  const page = await context.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('https://quiz.test/');
  assert.equal(await page.locator('.face').count(), 6);
  assert.equal(await page.locator('#weekDays .day').count(), 7);
  await page.evaluate(() => scrollTo({ top: 500, behavior: 'instant' }));
  await page.waitForFunction(() => parseFloat(document.getElementById('scene').style.getPropertyValue('--turn')) > 0);
  const rotated = await page.locator('.cube').evaluate(e => getComputedStyle(e).transform);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForFunction(() => document.getElementById('scene').style.getPropertyValue('--turn') === '0deg');
  assert.notEqual(rotated, await page.locator('.cube').evaluate(e => getComputedStyle(e).transform));
  await page.locator('#motionToggle').click();
  assert.equal(await page.locator('#motionToggle').getAttribute('aria-pressed'), 'true');
  await page.locator('#free').click();
  const ids = await page.evaluate(() => queue);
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
  assert.equal(await page.locator('#motionToggle').getAttribute('aria-pressed'), 'true');
  await page.goto('https://quiz.test/?q=17');
  assert.equal(await page.evaluate(() => queue[0]), 17);
  assert.equal(await page.locator('#question').evaluate(e => document.activeElement === e), true);
  const firstChoice = await page.evaluate(() => state.answers[17]?.choice);
  const wrong = await page.evaluate(() => (current().answer + 1) % 4);
  await page.locator('.opt').nth(wrong).click(); await page.locator('#wrong').click();
  await page.locator('.opt').nth(await page.evaluate(() => current().answer)).click();
  assert.equal(await page.evaluate(() => state.answers[queue[position]].wrong), false);
  assert.equal(await page.evaluate(() => state.answers[17].choice), firstChoice ?? wrong, 'Review preserves the first answer');
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'No horizontal overflow at ' + width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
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
  await page.waitForFunction(() => document.getElementById('motionToggle').disabled);
  assert.equal(await page.locator('#motionToggle').isDisabled(), true, 'System reduced motion must not offer an enabled motion switch');
  assert.match(await page.locator('#motionToggle').innerText(), /시스템/);
  await page.setViewportSize({ width: 320, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'System motion label fits mobile');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => !document.getElementById('motionToggle').disabled);
  assert.equal(await page.locator('#motionToggle').getAttribute('aria-pressed'), 'true', 'Keep the user motion preference when system settings change');
  await page.waitForFunction(() => !document.getElementById('motionToggle').disabled);
  assert.equal(await page.locator('#motionToggle').isDisabled(), false);
  await page.locator('#motionToggle').click();
  assert.equal(await page.locator('#motionToggle').getAttribute('aria-pressed'), 'false');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.documentElement.classList.contains('motion-off'));
  assert.equal(await page.locator('#motionToggle').getAttribute('aria-pressed'), 'true');
  await page.reload(); assert.equal(await page.locator('#motionToggle').getAttribute('aria-pressed'), 'true');
  const staticCube = await page.locator('.cube').evaluate(e => getComputedStyle(e).transform);
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  assert.equal(await page.locator('.cube').evaluate(e => getComputedStyle(e).transform), staticCube);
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
  assert.deepEqual(errors, []);
  if (process.env.PREVIEW_PATH) await page.screenshot({ path: process.env.PREVIEW_PATH, fullPage: true });
  console.log('PASS: reversible CSS 3D scroll; motion preference; direct study navigation; daily history; quiz, challenge score, review, PNG, persistence, links, topic, mobile, reset.');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
