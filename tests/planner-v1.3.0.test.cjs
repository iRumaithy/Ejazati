const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const source=readFileSync('public/planner-v1.3.0.js','utf8');
const uid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const clone=x=>JSON.parse(JSON.stringify(x));
const pause=()=>new Promise(r=>setTimeout(r,20));
const draft=(id='p1',owner=uid)=>({id,user_id:owner,plan_year:2027,start_date:'2027-02-08',end_date:'2027-02-10',title:'رحلة',leave_type:'annual',deduct_from_balance:true,status:'draft',updated_at:'2026-12-18T00:00:00Z'});

async function planner(t,{rows=[],offline=false,calendar=true}={}){
 const dom=new JSDOM('<!doctype html><div id="appView"><main><section id="homePage" class="page"></section></main></div><nav id="nav"><button id="lastNav">Settings</button></nav>',{url:'https://ejazati.example/',runScripts:'outside-only'});
 const w=dom.window,d=w.document;
 const N=w.Date;w.Date=class extends N{constructor(...a){super(...(a.length?a:['2026-12-18T00:00:00Z']));}static now(){return N.parse('2026-12-18T00:00:00Z');}};
 const state={rows:clone(rows),offline,calendar,accountReady:true,accountLoad:true,confirm:true,revisionCounter:0,calls:[],confirms:0,rpcError:false};
 w.session={user:{id:uid}};w.settings={user_id:uid,base_balance:30,balance_year:2026,weekend_days:[6,0]};
 w.holidays=[{official:true,status:'expected',holiday_date:'2027-02-09',name:'عطلة متوقعة',official_id:'x'}];w.leaves=[];
 w.MONTHS=Array.from({length:12},(_,i)=>'شهر '+(i+1));w.TYPES={annual:{name:'سنوية'},sick:{name:'مرضية'},emergency:{name:'اضطرارية'}};
 w.fmt=x=>x;w.totals=()=>({total:30,rawAvailable:20});w.render=()=>{};w.toast=()=>{};
 w.goPage=(id)=>{d.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));d.getElementById(id).classList.add('active');};
 w.confirm=()=>{state.confirms++;return state.confirm;};
 w.EjazatiData={status:()=>({status:state.accountReady?'ready':'error',uid:w.session.user.id}),officialRows:()=>state.calendar?[{holiday_year:2027,holiday_date:'2027-02-09'}]:[],refresh:async()=>state.accountLoad};
 w.loadData=async()=>state.accountLoad;
 function from(table){
  let filters=[],body,op='select',single=false;
  const q={select(){return q},eq(k,v){filters.push([k,v]);return q},order(){return q},maybeSingle(){single=true;return q},insert(b){op='insert';body=b;return q},update(b){op='update';body=b;return q},delete(){op='delete';return q},then(resolve,reject){return Promise.resolve().then(()=>{
   state.calls.push({table,op,body});
   if(state.offline)return {data:null,error:{message:'offline'}};
   let match=state.rows.filter(x=>filters.every(([k,v])=>x[k]===v));
   if(op==='insert'){
    if(state.rows.some(x=>x.id===body.id))return {data:null,error:{message:'duplicate'}};
    const r={...clone(body),status:'draft',plan_year:Number(body.start_date.slice(0,4)),updated_at:'rev'+(++state.revisionCounter)};state.rows.push(r);match=[r];
   } else if(op==='update'){for(const r of match)Object.assign(r,clone(body),{updated_at:'rev'+(++state.revisionCounter)});}
   else if(op==='delete')state.rows=state.rows.filter(x=>!match.includes(x));
   return {data:clone(single?match[0]||null:match),error:null};
  }).then(resolve,reject);}};
  return q;
 }
 w.client={from,async rpc(name,args){state.calls.push({rpc:name,args});if(state.rpcError)return {data:null,error:{message:'failed'}};const r=state.rows.find(x=>x.id===args.p_plan_id);if(r.status==='approved')return {data:r.approved_leave_id,error:null};r.status='approved';r.approved_leave_id='leave-id';w.leaves.push({...r,id:'leave-id'});return {data:'leave-id',error:null};}};
 vm.runInContext(source,dom.getInternalVMContext());
 await pause();
 w.EjazatiPlanning.open();
 await pause();
 t.after(()=>w.close());return {w,d,state};
}
test('planner calendar counts distinct eligible days and clips cross-year ranges',async t=>{
 const {w}=await planner(t);
 assert.deepEqual(Array.from(w.EjazatiPlanning.dateDays('2026-12-30','2027-01-02',2027)),['2027-01-01','2027-01-02']);
 assert.deepEqual(Array.from(w.EjazatiPlanning.dateDays('2027-02-30','2027-03-01',2027)),[]);
 const rows=[draft(),{...draft('p2'),start_date:'2027-02-07',end_date:'2027-02-10'}];
 assert.deepEqual(Array.from(w.EjazatiPlanning.workSet(rows,2027)).sort(),['2027-02-08','2027-02-10']);
});
test('adding a draft persists only in plans, no real leave or approval call',async t=>{
 const {d,w,state}=await planner(t);
 d.getElementById('plannerNew').click();
 d.getElementById('planFrom').value='2027-02-08';d.getElementById('planTo').value='2027-02-10';
 d.getElementById('planTitle').value='رحلة مستقبلية';
 d.getElementById('planForm').dispatchEvent(new w.Event('submit',{cancelable:true}));
 await pause();
 assert.equal(state.rows.length,1);
 assert.equal(w.leaves.length,0);
 assert.equal(state.calls.filter(x=>x.rpc).length,0);
 assert.equal(d.getElementById('plannerDays').textContent,'2');
 assert.equal(d.getElementById('plannerRemaining').textContent,'28');
});
test('approval does not proceed without fresh calendar, account, or manual confirmation',async t=>{
 const {d,state}=await planner(t,{rows:[draft()]});
 state.accountLoad=false;d.querySelector('[data-plan-action=approve]').click();await pause();
 assert.equal(state.calls.filter(x=>x.rpc).length,0);assert.equal(state.confirms,0);
 state.accountLoad=true;state.confirm=false;
 d.querySelector('[data-plan-action=approve]').click();await pause();
 assert.equal(state.calls.filter(x=>x.rpc).length,0);assert.equal(state.confirms,1);
 state.calendar=false;d.querySelector('[data-plan-action=approve]').click();await pause();
 assert.equal(state.calls.filter(x=>x.rpc).length,0);assert.equal(state.confirms,1);
});
test('successful approval is explicit, converts one draft and prevents repeat button',async t=>{
 const {d,w,state}=await planner(t,{rows:[draft()]});
 const button=d.querySelector('[data-plan-action=approve]');button.click();button.click();await pause();
 assert.equal(w.leaves.length,1);assert.equal(state.calls.filter(x=>x.rpc).length,1);assert.equal(state.rows[0].status,'approved');
 assert.equal(d.querySelector('[data-plan-action=approve]'),null);
});
test('local fallback stores drafts by account but cannot approve',async t=>{
 const {w,d,state}=await planner(t,{offline:true});
 assert.match(d.getElementById('plannerSync').textContent,/هذا الجهاز فقط/);
 d.getElementById('plannerNew').click();d.getElementById('planFrom').value='2027-02-08';d.getElementById('planTo').value='2027-02-10';
 d.getElementById('planForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await pause();
 assert.equal(JSON.parse(w.localStorage.getItem('ejazati:planner-local:v1:'+uid)).length,1);
 assert.equal(state.rows.length,0);
 assert.equal(d.querySelector('[data-plan-action=approve]').disabled,true);
 w.session={user:{id:other}};w.settings.user_id=other;w.render();await pause();
 assert.equal(d.querySelector('[data-plan-action=approve]'),null);
});
