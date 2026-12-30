const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try{
  for(const mobile of [false,true]){
   const ctx=await browser.newContext({viewport:mobile?{width:360,height:740}:{width:1140,height:835},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
   const p=await ctx.newPage();
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(7000);
   const html=path.join(__dirname,'build','assets','index.html');
   let url=pathToFileURL(html).href;
   if(mobile){
     url='https://appassets.androidplatform.net/index.html';
     await p.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html',body:fs.readFileSync(html)}):r.abort());
     await p.addInitScript(()=>{window.MungApp={share(i){window.shared=i},saveCard(data){window.card=data},instagram(){window.insta=true}}});
   }else await ctx.setOffline(true);
   await p.goto(url);
   assert.equal(await p.evaluate(()=>questions.length),19);
   const click=s=>p.locator('#'+s).click();
   const doAuth=async create=>{
     await click('account');
     if(create)await click('switchAuth');
     await p.fill('#profileName','테스트');
     await p.fill('#profilePass','test-only-123');
     if(create)await p.fill('#profileConfirm','test-only-123');
     await click('accountSubmit');
     await p.waitForFunction(()=>profileActive);
   };
   await click('account'); await click('guest');
   await p.locator('.opt').first().click();
   assert.equal(await p.innerText('#solved'),'1');
   await doAuth(true);
   assert.equal(await p.innerText('#solved'),'0');
   await click('free');
   await p.locator('.opt').nth(1).click();
   assert.equal(await p.innerText('#solved'),'1');
   if(mobile){
     await click('share');
     assert.equal(await p.evaluate(()=>window.shared===queue[position]),true);
     await click('download');
     await p.waitForFunction(()=>window.card?.startsWith('iVBORw0KGgo'));
     await click('account');
     assert.equal(await p.evaluate(()=>mungBack() && !$('accountDialog').open),true);
   }else{
     const dl=p.waitForEvent('download');
     await click('download');
     assert.ok((await dl).suggestedFilename().endsWith('.png'));
   }
   const snapshot=await p.evaluate(()=>JSON.stringify(state));
   await click('account');await click('logout');
   await p.waitForFunction(()=>!profileActive);
   await p.reload();await doAuth(false);
   assert.equal(await p.evaluate(()=>JSON.stringify(state)),snapshot);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);
   console.log('PASS',mobile?'Android page with simulated native actions':'offline desktop page','registration, quiz, PNG, logout, history, login');
   await ctx.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
