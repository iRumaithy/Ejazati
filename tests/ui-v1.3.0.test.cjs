const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {JSDOM}=require('jsdom');
const file=readFileSync('public/ui-v1.3.0.js','utf8');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function fixture(t){
 const d=new JSDOM('<!doctype html><html lang="ar" dir="rtl"><head><meta name="viewport"></head><body><div id="appView"><header class="top"></header><main><section class="page active" id="homePage"></section><section class="page" id="settingsPage"><input id="example"><div id="changelogSection"><div id="changelogList"><div class="changelogItem"><h4>v1.2.9 <span class="sourceBadge">الحالي</span></h4></div></div></div><div class="version">v1.2.9</div></section></main></div><nav id="nav"><button data-page="homePage">الرئيسية</button><button data-page="calendarPage">التقويم</button><button>+</button><button data-page="leavesPage">الإجازات</button><button data-page="plannerPage">التخطيط</button><button data-page="settingsPage">الإعدادات</button></nav></body></html>',{url:'https://ejazati.test',runScripts:'outside-only',pretendToBeVisual:true});
 const w=d.window;
 t.after(()=>w.close());
 w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 const vv=new w.EventTarget();Object.assign(vv,{height:900,width:430,offsetTop:0});
 Object.defineProperty(w,'visualViewport',{value:vv,configurable:true});Object.defineProperty(w,'innerHeight',{value:900,configurable:true});
 w.session={user:{id:'first'}};w.profile={id:'first'};w.releases=[];
 w.render=()=>{};w.goPage=()=>{};
 w.eval(file);await pause(10);
 return {w,vv,d:w.document};
}
test('canonical version history orders semantic versions, does not duplicate, and ignores uninstalled or nonpublished rows',async t=>{
 const {w,d}=await fixture(t);
 const rows=w.EjazatiVersion.historyRows([
  {version:'1.2.9',status:'published',channel:'production',release_notes:'first'},
  {version:'1.2.11',status:'published',channel:'production',release_notes:'eleven'},
  {version:'v1.2.9',status:'published',channel:'production',release_notes:'second'},
  {version:'1.4.0',status:'published',channel:'production',release_notes:'unknown future'},
  {version:'1.2.14',status:'testing',channel:'beta',release_notes:'private test'}
 ]);
 const versions=Array.from(rows,r=>r.version);
 assert.equal(versions[0],'1.3.0');
 assert.equal(versions.filter(v=>v==='1.2.9').length,1);
 assert.ok(versions.indexOf('1.2.11')<versions.indexOf('1.2.10'));
 assert.ok(versions.indexOf('1.2.10')<versions.indexOf('1.2.9'));
 assert.equal(versions.includes('1.4.0'),false);
 assert.equal(versions.includes('1.2.14'),false);
 assert.equal(d.querySelectorAll('#ejazatiCanonicalHistory .currentVersionHero').length,1);
 assert.equal(d.querySelector('#ejazatiCanonicalHistory .sourceBadge.confirmed').textContent,'الإصدار الحالي');
 assert.equal(d.querySelector('#changelogList').getAttribute('aria-hidden'),'true');
 assert.equal(d.querySelector('#nav').parentElement.id,'appView');
 assert.equal(d.querySelector('#nav').dataset.tabs,'6');
 assert.match(d.querySelector('#ejazatiBuildFooter').textContent,/1\.3\.0/);
 assert.match(d.querySelector('meta[name=viewport]').content,/user-scalable=no/);
 // The old footer and list are retained for compatibility but visually hidden.
 assert.equal(w.getComputedStyle(d.querySelector('#changelogList')).display,'none');
 assert.equal(w.getComputedStyle(d.querySelector('#settingsPage .version')).display,'none');
});
test('keyboard viewport size follows visual viewport and restores the bottom shell after blur',async t=>{
 const {w,vv,d}=await fixture(t);
 const input=d.getElementById('example');input.focus();
 vv.height=540;vv.offsetTop=12;vv.dispatchEvent(new w.Event('resize'));await pause(35);
 assert.equal(d.documentElement.classList.contains('ej-keyboard'),true);
 assert.equal(d.documentElement.style.getPropertyValue('--ej-vh'),'540px');
 assert.equal(d.documentElement.style.getPropertyValue('--ej-vv-top'),'12px');
 input.blur();vv.height=900;vv.offsetTop=0;vv.dispatchEvent(new w.Event('resize'));await pause(35);
 assert.equal(d.documentElement.classList.contains('ej-keyboard'),false);
 assert.equal(d.documentElement.style.getPropertyValue('--ej-vh'),'900px');
});
test('release summary opens once for each account and can be reopened from the changelog',async t=>{
 const {w,d}=await fixture(t);
 await pause(285);
 const modal=d.querySelector('#ejazatiUpdateSummary');
 assert.ok(modal.classList.contains('open'));
 assert.equal(modal.querySelectorAll('.releaseSlide').length,5);
 modal.querySelector('button.full').click();
 assert.equal(w.localStorage.getItem('ejazati:update-summary:1.3.0:first'),'1');
 w.render();await pause(285);
 assert.equal(modal.classList.contains('open'),false);
 d.querySelector('#ejazatiCanonicalHistory .releaseSummaryOpen').click();
 assert.equal(modal.classList.contains('open'),true);
 modal.querySelector('button.full').click();
 w.session={user:{id:'second'}};w.profile={id:'second'};w.render();await pause(285);
 assert.equal(modal.classList.contains('open'),true);
 modal.querySelector('button.full').click();
 assert.equal(w.localStorage.getItem('ejazati:update-summary:1.3.0:second'),'1');
});
