/* Run with node tests/viewport.playwright.cjs (requires Playwright and Chromium).
 * All requests are intercepted: no requests to production or real user data. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../public');
const ORIGIN = 'https://ejazati-qa.test';
const MIME = { '.html':'text/html; charset=utf-8', '.js':'application/javascript; charset=utf-8', '.webmanifest':'application/manifest+json', '.png':'image/png', '.svg':'image/svg+xml' };
function fixture() {
  const uid='11111111-1111-4111-8111-111111111111';
  const now=new Date();
  const year=+new Intl.DateTimeFormat('en',{timeZone:'Asia/Dubai',year:'numeric'}).format(now);
  const db={
    ejazati_profiles:[{id:uid,role:'owner',status:'active',display_name:'مستخدم اختبار الشاشات العريضة والمقسمة',username:'layouttest',email:'layout@example.invalid'}],
    ejazati_leave_settings:[{user_id:uid,base_balance:30,carried_balance:5,carry_expiry:null,weekend_days:[6,0],balance_year:year,year_opening_balance:35,balance_adjustment:0}],
    ejazati_leaves:[{id:'22222222-2222-4222-8222-222222222222',user_id:uid,title:'إجازة اختبار',start_date:year+'-12-20',end_date:year+'-12-25',leave_type:'annual',status:'approved',deduct_from_balance:true}],
    ejazati_holidays:[],
    ejazati_holiday_overrides:[],
    ejazati_official_holidays:[
      {id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',holiday_year:year,holiday_date:year+'-12-02',name_ar:'عيد الاتحاد',status:'confirmed',source_name:'مصدر الاختبار'},
      {id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',holiday_year:year+1,holiday_date:(year+1)+'-01-01',name_ar:'رأس السنة الميلادية',name_en:'New Year\'s Day',status:'confirmed',source_name:'مصدر الاختبار'},
      {id:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',holiday_year:year+1,holiday_date:(year+1)+'-03-09',name_ar:'عيد الفطر',status:'expected',source_name:'مصدر الاختبار'}
    ],
    ejazati_app_versions:['1.2.10','1.2.9','1.2.11','1.2.1'].map((version,i)=>({id:'release-'+i,version,status:'published',channel:'production',published_at:'2026-12-01',release_notes:'ملاحظات إصدار سابق'})),
    ejazati_leave_plans:[],ejazati_backup_history:[]
  };
  const state={session:{user:{id:uid}}};
  function from(table){
    let rows=db[table]||[], filter=[], single=false;
    const q={select(){return q},order(){return q},limit(){return q},gte(k,v){filter.push(r=>r[k]>=v);return q},lte(k,v){filter.push(r=>r[k]<=v);return q},eq(k,v){filter.push(r=>r[k]===v);return q},neq(k,v){filter.push(r=>r[k]!==v);return q},single(){single=true;return q},maybeSingle(){single=true;return q},insert(){throw Error('writes prohibited in viewport mock')},update(){throw Error('writes prohibited in viewport mock')},upsert(){throw Error('writes prohibited in viewport mock')},delete(){throw Error('writes prohibited in viewport mock')},then(resolve,reject){const data=rows.filter(r=>filter.every(f=>f(r)));return Promise.resolve({data:single?(data[0]||null):data,error:null}).then(resolve,reject)}};
    return q;
  }
  const client={from,async rpc(name){if(name==='ejazati_join_app')return {data:true,error:null};if(name==='ejazati_claim_owner')return {data:false,error:null};if(name==='ejazati_ensure_current_year')return {data:{balance_year:year},error:null};return {data:null,error:null}},auth:{onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},async getSession(){return {data:{session:state.session},error:null}},async signOut(){return{}},async updateUser(){return {error:null}}}};
  window.supabase={createClient(){return client}};
}
const sizes=[{name:'split',width:320,height:680},{name:'outer',width:390,height:844},{name:'pro-max',width:430,height:932},{name:'inner portrait',width:680,height:850},{name:'inner landscape',width:900,height:550}];
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking']});
 const all=[];
 try{
  for(const size of sizes){
    const context=await browser.newContext({viewport:{width:size.width,height:size.height},isMobile:true,deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block'});
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',d=>d.dismiss());
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.hostname==='cdn.jsdelivr.net')return route.fulfill({contentType:'application/javascript',body:'('+fixture.toString()+')()'});
      if(url.origin!==ORIGIN)return route.abort();
      const name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname).replace(/^\//,'');
      const file=path.resolve(ROOT,name);if(!file.startsWith(ROOT+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'not found'});
      await route.fulfill({status:200,contentType:MIME[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
    });
    await page.goto(ORIGIN,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!document.getElementById('appView').classList.contains('hidden'),{},{timeout:10000});
    await page.waitForTimeout(450);
    const automaticSummary=page.locator('#ejazatiUpdateSummary.open');
    if(await automaticSummary.count())await automaticSummary.locator('button.primary.full').click();
    await page.waitForTimeout(100);
    const tabs=[];
    for(const tab of ['homePage','calendarPage','leavesPage','plannerPage','settingsPage']){
      await page.evaluate(id=>goPage(id,document.querySelector('#nav [data-page="'+id+'"]')),tab);
      await page.waitForTimeout(130);
      const res=await page.evaluate(id=>{
        const r=x=>{if(!x)return null;const b=x.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom};};
        const section=document.getElementById(id);const nav=document.getElementById('nav');const footer=document.getElementById('ejazatiBuildFooter');
        const doc=document.documentElement;
        const overflow=[];
        for(const el of section.querySelectorAll('input,select,button,.card,.calGrid,.plannerGrid')){
          const b=el.getBoundingClientRect();if(b.width>0&&(b.left < -1||b.right>innerWidth+1))overflow.push({id:el.id,cls:el.className.toString(),x:b.x,right:b.right});
        }
        return {visible:section.classList.contains('active'),innerWidth,innerHeight,docWidth:doc.scrollWidth,bodyWidth:document.body.scrollWidth,nav:r(nav),footer:r(footer),navButtons:nav.querySelectorAll('button').length,navOverflow:nav.scrollWidth>nav.clientWidth+1,overflow};
      },tab);
      assert.ok(res.visible,size.name+' '+tab+' not active');assert.ok(res.docWidth<=res.innerWidth+1,size.name+' document overflow '+JSON.stringify(res));
      assert.ok(res.bodyWidth<=res.innerWidth+1,size.name+' body overflow '+JSON.stringify(res));
      assert.ok(Math.abs(res.nav.bottom-res.innerHeight)<=2,size.name+' nav bottom mismatch '+JSON.stringify(res));
      assert.ok(res.navButtons===6,size.name+' nav not six');
      assert.equal(res.navOverflow,false,size.name+' nav overflow');
      assert.deepEqual(res.overflow,[],size.name+' '+tab+' controls overflow');
      tabs.push(tab);
      if(process.env.QA_SCREENSHOTS && ['split','inner landscape'].includes(size.name))await page.screenshot({path:'/tmp/ejazati-'+size.name.replace(/ /g,'-')+'-'+tab+'.png'});
    }
    const history=await page.evaluate(()=>({items:[...document.querySelectorAll('#ejazatiCanonicalHistory .changelogItem h4')].map(x=>x.textContent.trim()),footer:document.querySelector('#ejazatiBuildFooter')?.textContent,legacy:getComputedStyle(document.getElementById('changelogList')).display}));
    assert.match(history.footer,/1\.3\.0/);assert.equal(history.legacy,'none');
    assert.equal(await page.locator('#ejazatiCanonicalHistory .currentVersionHero').count(),1);
    assert.match(await page.locator('#ejazatiCanonicalHistory .currentVersionHero b').textContent(),/1\.3\.0/);
    await page.locator('#ejazatiCanonicalHistory .releaseSummaryOpen').click();
    await page.waitForTimeout(160);
    const releaseTrack=page.locator('#ejazatiReleaseTrack');
    assert.ok(await releaseTrack.evaluate(el=>el.scrollWidth>el.clientWidth));
    await page.locator('.releaseDots button').last().click();
    await page.waitForTimeout(700);
    assert.equal(await page.locator('.releaseDots button').last().getAttribute('aria-current'),'true');
    await page.locator('#ejazatiUpdateSummary button.primary.full').click();
    const order=history.items.map(s=>s.match(/\d+\.\d+\.\d+/)?.[0]).filter(Boolean);
    for(let i=1;i<order.length;i++){const a=order[i-1].split('.').map(Number),b=order[i].split('.').map(Number);assert.ok((a[0]-b[0]||a[1]-b[1]||a[2]-b[2])>=0,'changelog out of order '+order);}
    await page.locator('#nav [data-page="plannerPage"]').click();
    await page.locator('#plannerNew').click();
    await page.locator('#planEditor.open').waitFor({timeout:4000});
    const planModal=await page.locator('#planEditor .sheet').evaluate(el=>{const a=el.getBoundingClientRect();return {left:a.left,right:a.right,top:a.top,bottom:a.bottom,width:innerWidth,height:innerHeight};});
    assert.ok(planModal.left>=-1&&planModal.right<=planModal.width+1&&planModal.top>=-1&&planModal.bottom<=planModal.height+2,'planner modal overflow '+JSON.stringify(planModal));
    await page.locator('#planTitle').fill('مسودة اختبار العرض');
    await page.locator('#planSave').scrollIntoViewIfNeeded();
    assert.ok(await page.locator('#planSave').isVisible());
    await page.locator('#planCancel').click();
    await page.evaluate(()=>{goPage('homePage');openLeave()});
    await page.waitForTimeout(100);
    const modal=await page.evaluate(()=>{const sheet=document.querySelector('#leaveModal .sheet');const r=sheet.getBoundingClientRect();return {width:r.width,right:r.right,left:r.left,top:r.top,bottom:r.bottom,innerWidth,innerHeight,scroll:sheet.scrollHeight,client:sheet.clientHeight};});
    assert.ok(modal.left>=-1&&modal.right<=modal.innerWidth+1&&modal.top>=-1&&modal.bottom<=modal.innerHeight+2,'sheet out of viewport '+JSON.stringify(modal)); 
    await page.locator('#leaveTitle').focus();
    await page.locator('#leaveTitle').fill('اختبار مرونة الحقول');
    await page.locator('#leaveModal button[onclick="saveLeave()"]').scrollIntoViewIfNeeded();
    assert.ok(await page.locator('#leaveModal button[onclick="saveLeave()"]').isVisible());
    assert.deepEqual(errors,[],size.name+' runtime errors');
    all.push({size,tabs,history:order,modal:{height:modal.client,scrollHeight:modal.scroll}});
    await context.close();
  }
  console.log(JSON.stringify(all,null,2));
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
