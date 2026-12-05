'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
(async () => {
 const browser = await chromium.launch({executablePath: process.env.CHROME_BIN || undefined,args:['--no-sandbox']});
 try {
  const page = await browser.newPage({viewport:{width:1920,height:1080}});
  const errors = [];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('https://**/*',route=>route.abort());
  await page.addInitScript(() => {
    window.PalmServiceBridge = function () {};
    window.PalmServiceBridge.prototype.call = function (uri,params) {
      const bridge = this, p = JSON.parse(params);
      setTimeout(() => {
        const s = window.TwitSnapshot, v = p.kind === 'shows' ? s.shows : p.show ? s.byShow[p.show] || s.episodes : s.episodes;
        bridge.onservicecallback(JSON.stringify({returnValue:true,items:v.items,count:v.count}));
      },30);
    };
    const proto = HTMLMediaElement.prototype;
    Object.defineProperty(proto,'duration',{configurable:true,get:function(){return 1800;}});
    Object.defineProperty(proto,'paused',{configurable:true,get:function(){return !this.testPlaying;}});
    Object.defineProperty(proto,'readyState',{configurable:true,get:function(){return this.testReady ? 4 : 0;}});
    Object.defineProperty(proto,'currentTime',{configurable:true,get:function(){return this.testTime || 0;},set:function(t){this.testTime=t; this.dispatchEvent(new Event('timeupdate'));}});
    proto.load = function () {this.testReady=!!this.querySelector('source'); this.testTime=0;if(this.testReady){this.dispatchEvent(new Event('loadedmetadata'));}};
    proto.play = function () {this.testPlaying=true; this.dispatchEvent(new Event('playing'));return Promise.resolve();};
    proto.pause = function () {this.testPlaying=false;this.dispatchEvent(new Event('pause'));};
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'../app/index.html')).href);
  await page.locator('#card-1').waitFor();
  assert.equal(await page.locator('#main h1').textContent(),'Latest episodes');
  await page.locator('#tab-Latest').focus();
  await page.keyboard.press('ArrowDown');
  assert.match(await page.locator(':focus').getAttribute('id'),/^card-/);
  await page.locator('#card-0').focus();
  await page.keyboard.press('Enter');
  await page.locator('#detail-back').waitFor();
  for(let i=0;i<6 && await page.locator('#detail-play').count()===0;i++){
    await page.keyboard.press('Escape'); await page.locator('#card-'+(i+1)).click();
  }
  await page.locator('#detail-play').click();
  assert.equal(await page.locator('#play-toggle').textContent(),'Pause');
  await page.locator('#forward').click();
  assert.match(await page.locator('#time').textContent(),/^0:30/);
  await page.evaluate(()=>{const e=new Event('keydown',{bubbles:true});Object.defineProperty(e,'keyCode',{value:461});document.dispatchEvent(e);});
  assert.equal(await page.locator('#detail-play').textContent(),'Resume');
  await page.locator('#detail-play').click();
  assert.equal(await page.locator('#video').evaluate(el=>el.currentTime),30);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('#tab-Shows').click();
  await page.locator('#card-0').waitFor();
  const show = await page.locator('#card-0').getAttribute('aria-label');
  await page.locator('#card-0').click();
  assert.equal(await page.locator('#main h1').textContent(),show);
  await page.keyboard.press('Escape');
  await page.locator('#tab-Archive').click();
  await page.locator('#card-0').waitFor();
  assert.equal(await page.locator('#main h1').textContent(),'Archive');
  assert.deepEqual(errors,[]);
  console.log('Arrow/OK/Back, Latest/Shows/Archive, player controls and resume passed (mocked TV media)');
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
