const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const types = {html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
const server = http.createServer((req,res) => {
  const file = new URL(req.url,'http://localhost').pathname.replace(/^\/godsaengmung\//,'') || 'index.html';
  if (!/^[\w.-]+$/.test(file) || !types[file.split('.').pop()] || !fs.existsSync(path.join(__dirname,file))) {
    res.writeHead(404).end();return;
  }
  res.setHeader('Content-Type',types[file.split('.').pop()]);
  res.end(fs.readFileSync(path.join(__dirname,file)));
});
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'mung-check-'));
  await new Promise(done => server.listen(0,'127.0.0.1',done));
  const url = 'http://127.0.0.1:'+server.address().port+'/godsaengmung/';
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
  try {
    const ctx = await browser.newContext({reducedMotion:'reduce'});
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror',e => {console.log(e);errors.push(e.message)});
    p.setDefaultTimeout(8000);
    await p.goto(url+'?v=3e60eb4&q=0');
    const click = s => p.locator('#'+s).click();
    const solved = async n => assert.equal(await p.innerText('#solved'),String(n));
    const verify = async () => {
      await p.waitForSelector('#offlineStatus[data-ready=true]',{state:'attached',timeout:16000});
    };
    const auth = async (create,password='offline-quiz-123') => {
      await click('account');
      if (create) await click('switchAuth');
      await p.fill('#profileName','quiz_user');
      await p.fill('#profilePass',password);
      if (create) await p.fill('#profileConfirm',password);
      await click('accountSubmit');
    };
    const loggedIn = () => p.waitForFunction(()=>profileActive);
    const logout = async () => {
      await click('account'); await click('logout');
      await p.waitForFunction(()=>!profileActive);
    };
    await verify();
    await p.evaluate(() => {
      const e = new Event('beforeinstallprompt', {cancelable:true});
      e.prompt = () => {window.promptCount = (window.promptCount || 0) + 1;};
      e.userChoice = Promise.resolve({outcome:'dismissed'});
      window.dispatchEvent(e);
    });
    await click('install'); await click('nativeInstall');
    assert.equal(await p.evaluate(()=>window.promptCount),1);
    assert.equal(await p.isHidden('#nativeInstall'),true);
    await p.keyboard.press('Escape');
    for (const width of [320,360,390,850,851,1060,1061,1200,1440]) {
      await p.setViewportSize({width,height:760});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
        $('account').getBoundingClientRect().right<=innerWidth && document.querySelector('.brand').clientHeight<60),'header '+width);
    }
    await p.setViewportSize({width:360,height:780});
    await click('account');
    if(process.env.CHECK_DIR) await p.screenshot({path:path.join(process.env.CHECK_DIR,'login.png')});
    await click('guest');
    await p.locator('.opt').first().click(); await solved(1);
    await p.waitForSelector('#attemptList button');
    const guest = await p.evaluate(()=>localStorage.getItem(KEY));
    await auth(true); await loggedIn(); await solved(0);
    assert.equal(await p.locator('#attemptList button').count(),0);
    await p.locator('.opt').nth(1).click();
    await logout(); await solved(1);
    assert.equal(await p.evaluate(()=>localStorage.getItem(KEY)),guest);
    await auth(false,'wrong-pass');
    await p.waitForSelector('#accountError:not(:empty)');
    await click('guest'); await solved(1);
    await auth(false); await loggedIn(); await solved(1);
    await p.locator('#attemptList button').click();
    assert.equal(await p.evaluate(()=>profileActive && current()===questions[0] && state.answers[0].choice===1),true);
    console.log('PASS guest, registration, invalid password, history isolation, re-login, responsive header');
    await click('install');
    if(process.env.CHECK_DIR) await p.screenshot({path:path.join(process.env.CHECK_DIR,'save.png')});
    await verify();
    await p.evaluate(async()=>{const cache=await caches.open('godsaengmung-shell-v4');await cache.delete('./puppy.js?v=1')});
    await p.keyboard.press('Escape'); await click('install');
    await p.waitForSelector('#repair:visible');
    await click('repair'); await verify();
    await ctx.setOffline(true);
    await p.reload(); await verify(); await solved(1);
    assert.equal(await p.evaluate(()=>profileActive),false);
    await auth(false); await loggedIn(); await solved(1);
    await click('free'); await p.locator('.opt').first().click();
    await logout();
    await p.goto(url+'?q=8'); await verify();
    assert.equal(await p.evaluate(()=>current()===questions[8]),true);
    await p.locator('.opt').first().click(); await solved(2);
    await p.reload(); await solved(2);
    console.log('PASS missing asset detection and repair, offline reload, login, challenge and history');
    await click('install');
    const download = p.waitForEvent('download');
    await click('saveQuiz');
    const target = path.join(dir,'offline.html');
    await (await download).saveAs(target);
    const html = fs.readFileSync(target,'utf8');
    assert.ok(!html.includes('quiz_user') && !html.includes('offline-quiz-123'));
    await p.goto(pathToFileURL(target).href);
    await p.locator('.opt').first().click(); await solved(1);
    await p.reload(); await solved(1);
    assert.equal(await p.evaluate(()=>document.querySelector('.brand img').naturalWidth),192);
    assert.deepEqual(errors,[]);
    console.log('PASS standalone HTML opened without network and persisted a new answer');
  } finally {
    await browser.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
