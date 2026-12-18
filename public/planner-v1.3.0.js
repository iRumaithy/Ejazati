(() => {
  "use strict";
  const NOW_YEAR = () => Number(new Intl.DateTimeFormat("en",{year:"numeric",timeZone:"Asia/Dubai"}).format(new Date()));
  const NOW_DATE = () => {
    const parts=Object.fromEntries(new Intl.DateTimeFormat("en",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Asia/Dubai"}).formatToParts(new Date()).map(x=>[x.type,x.value]));
    return parts.year+"-"+parts.month+"-"+parts.day;
  };
  const localKey = id => "ejazati:planner-local:v1:" + id;
  const table = "ejazati_leave_plans";
  const state = {uid:null,year:NOW_YEAR()+1,month:0,rows:[],localRows:[],status:"loading",busy:false,editing:null,refreshing:null,last:0,accountEpoch:0};
  const $p = id => document.getElementById(id);
  const h = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const d2 = n => String(n).padStart(2,"0");
  const valid = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v+"T00:00:00Z")) && new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
  const startOf = year => year+"-01-01";
  const endOf = year => year+"-12-31";
  const yearOf = row => Number(row.plan_year || String(row.start_date).slice(0,4));
  const overlap = (a,b) => a.start_date <= b.end_date && b.start_date <= a.end_date;
  const holidayList = year => (accountReady()&&Array.isArray(holidays)?holidays:[]).filter(x => String(x.holiday_date).startsWith(year+"-")).sort((a,b)=>a.holiday_date.localeCompare(b.holiday_date));
  const currentUid = () => session?.user?.id || null;
  const accountReady = () => {
    const status=window.EjazatiData?.status?.();
    return status?.status==="ready"&&status.uid===currentUid()&&settings?.user_id===currentUid();
  };
  const calendarReady = year => accountReady()&&(window.EjazatiData?.officialRows?.()||[]).some(h=>Number(h.holiday_year||String(h.holiday_date).slice(0,4))===year);
  function dateDays(a,b,year) {
    if (!valid(a)||!valid(b)||a>b) return [];
    if(year) { a=a<startOf(year)?startOf(year):a; b=b>endOf(year)?endOf(year):b; }
    if(a>b) return [];
    const start = Date.parse(a+"T00:00:00Z"), end=Date.parse(b+"T00:00:00Z"), out=[];
    for(let t=start;t<=end && out.length<367;t+=86400000) out.push(new Date(t).toISOString().slice(0,10));
    return out;
  }
  function workSet(rows,year,exclude=new Set()) {
    const blocked = new Set(holidayList(year).map(x=>x.holiday_date));
    const weekends = new Set((settings?.weekend_days || [6,0]).map(Number));
    const days=new Set();
    for(const row of rows) {
      if(!row.deduct_from_balance) continue;
      for(const day of dateDays(row.start_date,row.end_date,year)) {
        if(!blocked.has(day) && !exclude.has(day) && !weekends.has(new Date(day+"T00:00:00Z").getUTCDay())) days.add(day);
      }
    }
    return days;
  }
  function activeRows(){return state.status==="ready"?state.rows:state.localRows;}
  function drafts(year=state.year){return activeRows().filter(x=>yearOf(x)===year&&x.status!=="approved");}
  function setMessage(text,kind="info"){const el=$p("plannerMessage");if(el){el.textContent=text;el.dataset.kind=kind;el.hidden=!text;}}
  function localRead(uid){
    try {const data=JSON.parse(localStorage.getItem(localKey(uid))||"[]");return Array.isArray(data)?data.filter(x=>x.user_id===uid && valid(x.start_date)&&valid(x.end_date)):[];}
    catch(_){return [];}
  }
  function localWrite(rows){
    try{localStorage.setItem(localKey(state.uid),JSON.stringify(rows));state.localRows=rows;return true;}
    catch(_){setMessage("تعذر الحفظ على هذا الجهاز. لم تُحفظ المسودة.","error");return false;}
  }
  function resetAccount(){
    const uid=currentUid();
    if(uid===state.uid)return false;
    state.uid=uid;state.accountEpoch++;state.rows=[];state.localRows=uid?localRead(uid):[];
    state.status="loading";state.refreshing=null;state.last=0;state.year=NOW_YEAR()+1;state.month=0;state.busy=false;
    if(state.localRows.some(x=>yearOf(x)===NOW_YEAR()))state.year=NOW_YEAR();
    closeEditor(true);
    return true;
  }
  async function refresh(force=false){
    resetAccount();
    const uid=state.uid, epoch=state.accountEpoch;
    if(!uid)return false;
    if(state.refreshing)return state.refreshing;
    if(!force&&Date.now()-state.last<20000)return state.status==="ready";
    const task=(async()=>{
      try{
        const {data,error}=await client.from(table).select("*").eq("user_id",uid).order("start_date",{ascending:true});
        if(epoch!==state.accountEpoch||uid!==currentUid())return false;
        if(error)throw error;
        const initial=state.last===0;
        state.rows=(data||[]).filter(x=>x.user_id===uid);
        state.status="ready";
        if(initial && state.rows.some(x=>yearOf(x)===NOW_YEAR()&&x.status==="draft"))state.year=NOW_YEAR();
        setMessage("");
      }catch(_){
        if(epoch!==state.accountEpoch||uid!==currentUid())return false;
        state.status="local";
        setMessage("تعذر الاتصال بمسودات الحساب. يمكنك حفظ مسودات محلية على هذا الجهاز؛ الاعتماد والمزامنة متوقفان حتى استعادة الاتصال.","warning");
      }finally{
        if(epoch===state.accountEpoch&&uid===currentUid()){
          state.last=Date.now();state.refreshing=null;renderPage();
        }
      }
      return state.status==="ready";
    })();
    state.refreshing=task;
    return task;
  }
  function yearSelection(){
    const node=$p("plannerYear");
    const years=new Set([NOW_YEAR(),NOW_YEAR()+1,state.year]);
    [...state.rows,...state.localRows].forEach(r=>years.add(yearOf(r)));
    node.innerHTML=[...years].filter(Number.isInteger).sort((a,b)=>b-a).map(y=>'<option value="'+y+'"'+(y===state.year?' selected':'')+'>'+y+(y===NOW_YEAR()?' · السنة الحالية':y===NOW_YEAR()+1?' · السنة القادمة':'')+'</option>').join("");
  }
  function renderSummary(){
    const year=state.year, actual=(Array.isArray(leaves)?leaves:[]), actualSet=workSet(actual,year), draftDays=workSet(drafts(),year,actualSet), projected=draftDays.size;
    const current=year===NOW_YEAR() && Number(settings?.balance_year || NOW_YEAR())===year;
    let entitlement=null, remaining=null;
    if(calendarReady(year)&&settings&&year>=NOW_YEAR()){
      if(current){
        const t=totals();
        remaining=Number(t.rawAvailable??t.available??0)-projected;
        entitlement=Number(t.total??0);
      }else{
        entitlement=Number(settings.base_balance??0);
        remaining=entitlement-actualSet.size-projected;
      }
    }
    $p("plannerDays").textContent=calendarReady(year)?String(projected):"—";
    $p("plannerTarget").textContent=entitlement===null?"—":String(entitlement);
    $p("plannerRemaining").textContent=remaining===null?"—":String(remaining);
    $p("plannerRemaining").classList.toggle("negative",remaining!==null&&remaining<0);
    $p("plannerBudgetNote").textContent=year<NOW_YEAR()?"عرض المسودات المحفوظة من سنة سابقة؛ لا يُقدّر الرصيد التاريخي هنا.":current?"التقدير من رصيد السنة الحالية بعد الإجازات المسجلة.":"التقدير من الرصيد السنوي الأساسي دون افتراض أي ترحيل أو تعديل للسنة القادمة.";
    $p("plannerBudgetNote").textContent=calendarReady(year)?$p("plannerBudgetNote").textContent+" أيام العطل المتوقعة قد تغيّر النتيجة.":"التقدير غير متاح حتى يتم تحديث رصيد الحساب وتقويم العطلات لهذه السنة.";
  }
  function renderCalendar(){
    const year=state.year, month=state.month, prefix=year+"-"+d2(month+1)+"-";
    const planned=drafts(), real=(accountReady()&&Array.isArray(leaves)?leaves:[]), holidaysThis=holidayList(year);
    const byDate=new Map();
    for(const holiday of holidaysThis)if(!byDate.has(holiday.holiday_date)||holiday.status==="confirmed")byDate.set(holiday.holiday_date,holiday);
    $p("plannerMonth").textContent=MONTHS[month]+" "+year;
    let out=["ح","ن","ث","ر","خ","ج","س"].map(day=>'<div class="planCalLabel">'+day+'</div>').join("");
    const first=new Date(Date.UTC(year,month,1)).getUTCDay(), last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    out+='<div aria-hidden="true"></div>'.repeat(first);
    const weekends=new Set((settings?.weekend_days||[6,0]).map(Number));
    for(let n=1;n<=last;n++){
      const date=prefix+d2(n), hol=byDate.get(date), plan=planned.some(x=>x.start_date<=date&&x.end_date>=date), approved=real.some(x=>x.start_date<=date&&x.end_date>=date);
      const classes=["planDay"];
      if(weekends.has(new Date(date+"T00:00:00Z").getUTCDay()))classes.push("weekend");
      if(hol)classes.push(hol.status==="confirmed"?"confirmed":hol.official?"expected":"custom");
      if(approved)classes.push("registered");
      if(plan)classes.push("planned");
      const label=[fmt(date),hol?.name,hol?.official&&hol.status!=="confirmed"?"متوقعة":null,approved?"إجازة مسجلة":null,plan?"مسودة":null].filter(Boolean).join("، ");
      out+='<div class="'+classes.join(" ")+'" title="'+h(label)+'" aria-label="'+h(label)+'"><span>'+n+'</span>'+(hol?'<i class="holidayDot"></i>':"")+(approved?'<i class="registeredDot"></i>':"")+(plan?'<i class="plannedDot"></i>':"")+'</div>';
    }
    $p("plannerCalendar").innerHTML=out;
    $p("plannerMonthPrev").disabled=month===0;$p("plannerMonthNext").disabled=month===11;
  }
  function badgeFor(holiday){
    if(holiday.overridden)return "معدل لحسابك";
    if(!holiday.official)return "عطلة خاصة";
    return holiday.status==="confirmed"?"مؤكدة رسميًا":"متوقعة · قابلة للتغيير";
  }
  function renderHolidays(){
    const rows=holidayList(state.year);
    const known=rows.filter(x=>x.official);
    $p("plannerHolidayCount").textContent=known.length+" يومًا رسميًا";
    $p("plannerHolidayRows").innerHTML=rows.map(x=>{
      const link=typeof x.source_url==="string" && /^https:\/\//i.test(x.source_url)?'<a target="_blank" rel="noopener noreferrer" href="'+h(x.source_url)+'">المصدر</a>':"";
      return '<div class="planHoliday"><div><b>'+h(x.name)+'</b><small>'+h(fmt(x.holiday_date))+'</small><span class="planStatus '+(x.official&&x.status==="confirmed"&&!x.overridden?"confirmed":"")+'">'+h(badgeFor(x))+'</span></div><div class="planHolidayActions">'+link+(x.official_id?'<button type="button" class="mini ghost" data-plan-action="holiday" data-plan-id="'+h(x.official_id)+'">تحرير</button>':"")+'</div></div>';
    }).join("")||'<p class="planEmpty">لا توجد تواريخ محملة لهذه السنة. حاول التحديث قبل اعتماد أي إجازة.</p>';
  }
  function renderDrafts(){
    const year=state.year, rows=activeRows().filter(x=>yearOf(x)===year).sort((a,b)=>a.start_date.localeCompare(b.start_date));
    const count=rows.filter(x=>x.status!=="approved").length;
    $p("plannerDraftCount").textContent=count+" مسودة";
    $p("plannerDraftRows").innerHTML=rows.map(x=>{
      const approved=x.status==="approved", days=workSet([x],year).size;
      const conflicting=(accountReady()&&Array.isArray(leaves)?leaves:[]).some(l=>overlap(l,x)&&l.id!==x.approved_leave_id);
      return '<article class="planEntry"><div class="planEntryHead"><div><b>'+h(x.title||TYPES[x.leave_type]?.name||"إجازة")+'</b><small>'+h(fmt(x.start_date))+' – '+h(fmt(x.end_date))+'</small><small>'+dateDays(x.start_date,x.end_date,year).length+' أيام تقويمية · '+(calendarReady(year)?'خصم '+days+' يوم عمل':'الخصم غير متاح')+(state.status==="local"?" · محلية":"")+'</small></div><span class="planStatus '+(approved?'confirmed':'')+'">'+(approved?'معتمدة':'مسودة')+'</span></div>'+
      (!approved&&conflicting?'<p class="planConflict">تتداخل مع إجازة مسجلة؛ عدّل التواريخ قبل الاعتماد.</p>':'')+
      (!approved?'<div class="planEntryActions"><button type="button" class="ghost" data-plan-action="edit" data-plan-id="'+h(x.id)+'">تعديل</button><button type="button" class="danger" data-plan-action="delete" data-plan-id="'+h(x.id)+'">حذف</button><button type="button" class="primary" data-plan-action="approve" data-plan-id="'+h(x.id)+'" '+(state.status!=="ready"||!calendarReady(year)||conflicting?"disabled":"")+'>اعتماد يدوي</button></div>':'<small>تم تحويل المسودة إلى إجازة. تعديلها أو حذفها من تبويب الإجازات.</small>')+'</article>';
    }).join("")||'<p class="planEmpty">لا توجد مسودات لهذه السنة. أضف إجازة محتملة للبدء.</p>';
  }
  function renderPage(){
    if(!$p("plannerPage"))return;
    if(!state.uid){$p("plannerNew").disabled=true;return;}
    yearSelection();
    const local=state.status==="local";
    $p("plannerSync").textContent=state.status==="ready"?"مسودات متزامنة سحابيًا":local?"مسودات على هذا الجهاز فقط":"جاري المزامنة…";
    $p("plannerSync").dataset.status=state.status;
    $p("plannerLocalSync").hidden=state.status!=="ready"||state.localRows.length===0;
    $p("plannerNew").disabled=state.busy||state.status==="loading";
    $p("plannerReload").disabled=state.busy;
    renderSummary();renderCalendar();renderHolidays();renderDrafts();
    if(state.busy)$p("plannerDraftRows").querySelectorAll("button").forEach(b=>b.disabled=true);
    if($p("planEditor").classList.contains("open"))renderCalc();
  }
  function renderCalc(){
    const start=$p("planFrom").value,end=$p("planTo").value;
    if(!valid(start)||!valid(end)||start>end){$p("planCalc").textContent="تحقق من التواريخ.";return;}
    const row={start_date:start,end_date:end,deduct_from_balance:$p("planDeduct").checked};
    $p("planCalc").textContent=dateDays(start,end,state.year).length+" أيام تقويمية · "+(calendarReady(state.year)?workSet([row],state.year).size+" يوم عمل للخصم المتوقع":"الخصم غير متاح حتى تحديث العطلات");
  }
  function newId(){
    if(typeof crypto.randomUUID==="function")return crypto.randomUUID();
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
    const a=Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("");
    return [a.slice(0,8),a.slice(8,12),a.slice(12,16),a.slice(16,20),a.slice(20)].join("-");
  }
  function openEditor(id){
    if(state.busy||state.status==="loading"||!state.uid)return;
    const row=id?activeRows().find(x=>x.id===id&&x.status!=="approved"):null;
    if(id&&!row)return;
    state.editing={id:row?.id||newId(),existing:!!row,updated_at:row?.updated_at||null,mode:state.status,year:state.year,uid:state.uid};
    const defaultDate=state.year===NOW_YEAR()?NOW_DATE():state.year+"-"+d2(state.month+1)+"-01";
    $p("planEditorTitle").textContent=row?"تعديل المسودة":"إجازة مخططة جديدة";
    $p("planTitle").value=row?.title||"";$p("planType").value=row?.leave_type||"annual";
    $p("planFrom").min=$p("planTo").min=startOf(state.year);
    $p("planFrom").max=$p("planTo").max=endOf(state.year);
    $p("planFrom").value=row?.start_date||defaultDate;$p("planTo").value=row?.end_date||defaultDate;
    $p("planDeduct").checked=row?!!row.deduct_from_balance:true;
    $p("planEditorStatus").textContent=state.status==="ready"?"مسودة متزامنة، لا تؤثر في الرصيد":"مسودة محلية، لا تؤثر في الرصيد";
    $p("planEditorError").textContent="";
    renderCalc();$p("planEditor").classList.add("open");
  }
  function closeEditor(force=false){if(state.busy&&!force)return;state.editing=null;$p("planEditor")?.classList.remove("open");}
  function setBusy(on){state.busy=on;$p("planSave").disabled=on;renderPage();}
  const samePayload=(a,b)=>["title","leave_type","start_date","end_date","deduct_from_balance"].every(k=>(a[k]??null)===(b[k]??null));
  async function storeRemote(row,editing){
    const query=editing.existing?client.from(table).update({title:row.title,leave_type:row.leave_type,start_date:row.start_date,end_date:row.end_date,deduct_from_balance:row.deduct_from_balance}).eq("id",row.id).eq("user_id",row.user_id).eq("status","draft").eq("updated_at",editing.updated_at):client.from(table).insert(row);
    const {data,error}=await query.select("*").maybeSingle();
    if(!error&&data)return data;
    // If a response was lost after committing, recognize the same UUID+payload without resending.
    const retry=await client.from(table).select("*").eq("id",row.id).eq("user_id",row.user_id).maybeSingle();
    if(!retry.error&&retry.data?.status==="draft"&&samePayload(retry.data,row))return retry.data;
    throw new Error("EJAZATI_PLAN_SAVE_FAILED");
  }
  async function saveDraft(event){
    event.preventDefault();
    const edit=state.editing;
    if(!edit||!state.uid||state.uid!==currentUid()||edit.uid!==state.uid||state.busy)return;
    if(edit.mode!==state.status){$p("planEditorError").textContent="تغير وضع الاتصال. أغلق النموذج وافتحه مرة أخرى لحفظ المسودة بشكل صحيح.";return;}
    const start=$p("planFrom").value,end=$p("planTo").value;
    if(!valid(start)||!valid(end)||start>end||!start.startsWith(edit.year+"-")||!end.startsWith(edit.year+"-")){$p("planEditorError").textContent="اختر تاريخين صحيحين ضمن السنة المحددة.";return;}
    const row={id:edit.id,user_id:edit.uid,title:$p("planTitle").value.trim()||null,leave_type:$p("planType").value,start_date:start,end_date:end,deduct_from_balance:$p("planDeduct").checked};
    if(!Object.prototype.hasOwnProperty.call(TYPES,row.leave_type))return;
    setBusy(true);
    try{
      if(edit.mode==="ready"){
        const saved=await storeRemote(row,edit);
        if(edit.uid!==currentUid())return;
        state.rows=[...state.rows.filter(x=>x.id!==saved.id),saved];
      }else{
        if(!localWrite([...state.localRows.filter(x=>x.id!==row.id),{...row,plan_year:edit.year,status:"draft",updated_at:new Date().toISOString()}]))return;
      }
      closeEditor(true);
      setMessage(edit.mode==="ready"?"حُفظت المسودة في حسابك دون تسجيل إجازة فعلية.":"حُفظت مسودة على هذا الجهاز فقط.","success");
      if(edit.mode==="ready")void refresh(true);
      toast("تم حفظ المسودة");
    }catch(_){if(edit.uid===currentUid())$p("planEditorError").textContent="تعذر حفظ المسودة أو تغيّرت من جهاز آخر. أعد تحميل الخطط ثم حاول مجددًا.";}
    finally{if(edit.uid===currentUid())setBusy(false);}
  }
  async function deleteDraft(id){
    const row=activeRows().find(r=>r.id===id&&r.status==="draft");
    if(state.busy||!row||!confirm("حذف هذه المسودة؟ لن يتغير أي رصيد أو إجازة مسجلة."))return;
    const uid=state.uid,mode=state.status;setBusy(true);
    try{
      if(mode==="ready"){
        const {data,error}=await client.from(table).delete().eq("user_id",uid).eq("id",id).eq("status","draft").eq("updated_at",row.updated_at).select("id").maybeSingle();
        if(error||!data)throw new Error("conflict");
        if(uid!==currentUid())return;
        state.rows=state.rows.filter(x=>x.id!==id);
      }else if(!localWrite(state.localRows.filter(x=>x.id!==id)))return;
      toast("تم حذف المسودة");
    }catch(_){if(uid===currentUid())setMessage("تعذر الحذف؛ قد تكون المسودة تغيرت على جهاز آخر. حدّث القائمة.","error");}
    finally{if(uid===currentUid())setBusy(false);}
  }
  async function approveDraft(id){
    if(state.busy||state.status!=="ready")return;
    const uid=state.uid, original=state.rows.find(x=>x.id===id&&x.status==="draft");
    if(!original)return;
    setBusy(true);
    try{
      // Reload the account, holidays and current draft before showing the final decision.
      if(!await refresh(true)||uid!==currentUid())return;
      const loaded=await (window.EjazatiData?.refresh?.()||loadData());
      if(uid!==currentUid())return;
      if(!loaded||!calendarReady(yearOf(original))){setMessage("تعذر التحقق من أحدث الرصيد والعطلات لهذه السنة. بقيت المسودة دون اعتماد؛ حاول التحديث مرة أخرى.","warning");return;}
      const row=state.rows.find(x=>x.id===id);
      if(!row||row.status!=="draft"){setMessage("المسودة لم تعد متاحة للاعتماد. حدّث القائمة.","warning");return;}
      if(row.updated_at!==original.updated_at){setMessage("تم تعديل المسودة من جهاز آخر. راجع التواريخ قبل اعتمادها مجددًا.","warning");return;}
      if((leaves||[]).some(l=>overlap(l,row))){setMessage("تتداخل المسودة مع إجازة مسجلة. عدّلها أولًا.","error");return;}
      const count=workSet([row],yearOf(row)).size;
      if(!confirm("اعتماد هذه المسودة كإجازة فعلية؟\n"+(row.title||TYPES[row.leave_type]?.name)+"\n"+fmt(row.start_date)+" – "+fmt(row.end_date)+"\nالخصم المتوقع: "+count+" يوم عمل.\nالتواريخ الرسمية المتوقعة قد تتغير. يجب مراجعتها قبل الاعتماد."))return;
      const {data,error}=await client.rpc("ejazati_approve_leave_plan",{p_plan_id:id,p_expected_updated_at:row.updated_at});
      if(error||!data)throw error||new Error("EJAZATI_APPROVAL_UNKNOWN");
      if(uid!==currentUid())return;
      // The committed RPC response is definitive even if the subsequent refresh fails.
      state.rows=state.rows.map(x=>x.id===id?{...x,status:"approved",approved_leave_id:data}:x);
      let plansSynced=false,accountSynced=false;
      try{plansSynced=await refresh(true);accountSynced=await (window.EjazatiData?.refresh?.()||loadData());}catch(_){}
      if(uid!==currentUid())return;
      toast("تم اعتماد الإجازة");
      setMessage(plansSynced&&accountSynced?"تم اعتماد المسودة ونقلها إلى الإجازات المسجلة.":"تم اعتماد المسودة؛ تحديث العرض والمزامنة بانتظار الاتصال. لا تعتمدها مرة أخرى.","success");
    }catch(error){
      if(uid!==currentUid())return;
      await refresh(true);
      const already=state.rows.find(x=>x.id===id&&x.status==="approved");
      if(already){try{await (window.EjazatiData?.refresh?.()||loadData());}catch(_){}setMessage("تم تأكيد أن المسودة معتمدة؛ لم تُكرر الإجازة.","success");}
      else setMessage(String(error?.message||"").includes("OVERLAP")?"توجد إجازة متداخلة؛ عدّل المسودة.":"تعذر التحقق من الاعتماد. حدّث القائمة وراجع المسودة قبل إعادة المحاولة.","error");
    }finally{if(uid===currentUid())setBusy(false);}
  }
  async function syncLocal(){
    if(state.busy||state.status!=="ready"||!state.localRows.length||!confirm("مزامنة المسودات المحلية إلى حسابك؟ لا تُعتمد أي إجازة تلقائيًا."))return;
    const uid=state.uid;setBusy(true);
    let pending=[...state.localRows],count=0;
    try{
      for(const item of [...pending]){
        if(uid!==currentUid())break;
        const row={id:item.id,user_id:uid,title:item.title,leave_type:item.leave_type,start_date:item.start_date,end_date:item.end_date,deduct_from_balance:item.deduct_from_balance};
        try{await storeRemote(row,{existing:false});if(uid!==currentUid())break;pending=pending.filter(x=>x.id!==row.id);if(!localWrite(pending))break;count++;}
        catch(_){/* preserve local copy if not provably synchronized */}
      }
      if(uid===currentUid()){
        await refresh(true);
        setMessage("تمت مزامنة "+count+" مسودة دون اعتمادها"+(pending.length?"؛ بقيت "+pending.length+" مسودة محلية للمراجعة.":"."));
      }
    }finally{if(uid===currentUid())setBusy(false);}
  }
  function inject(){
    if($p("plannerPage"))return;
    const main=$p("appView")?.querySelector("main");if(!main)return;
    const style=document.createElement("style");
    style.id="plannerStylesV13";
    style.textContent=`
      #plannerPage{font-size:14px;min-width:0}
      #plannerPage .sectionHead h3{font-size:17px}
      #plannerPage .plannerTop{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
      #plannerPage .plannerTop h2{font-size:23px;margin:0 0 3px;font-weight:900}
      #plannerPage .plannerSync{font-size:13px;color:var(--muted)}
      #plannerPage .plannerSync[data-status="ready"]{color:var(--mint)}
      #plannerPage .plannerSync[data-status="local"]{color:var(--yellow)}
      #plannerPage .planYear{color:var(--text);font-size:16px;background:var(--card2);border:1px solid var(--line);border-radius:13px;padding:10px;max-width:100%;min-height:44px}
      #plannerPage .planIntro,#plannerPage .planSmall{font-size:13px;line-height:1.7;color:var(--muted);margin:10px 0}
      #plannerPage .planControls{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
      #plannerPage .planControls button{min-height:44px;flex:1}
      #plannerPage button:disabled,#planEditor button:disabled{opacity:.4;cursor:not-allowed}
      #plannerPage .planNotice{font-size:13px;line-height:1.7;padding:12px;border-radius:14px;border:1px solid var(--line);margin:12px 0;background:rgba(255,255,255,.04)}
      #plannerPage .planNotice[data-kind="error"]{color:#ffb7c0;background:rgba(255,127,145,.08)}
      #plannerPage .planNotice[data-kind="warning"]{color:#ffe1a1;background:rgba(255,215,120,.06)}
      #plannerPage .planNotice[data-kind="success"]{color:var(--mint)}
      #plannerPage .planStats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
      #plannerPage .planStat{padding:10px;border-radius:13px;background:rgba(255,255,255,.06);border:1px solid var(--line);min-width:0}
      #plannerPage .planStat b{display:block;font-size:25px;color:var(--gold2,#ffd66b);font-variant-numeric:tabular-nums}
      #plannerPage .planStat b.negative{color:#ff9eaa}
      #plannerPage .planStat span{display:block;font-size:12px;line-height:1.5;color:var(--muted)}
      #plannerPage .planCal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center}
      #plannerPage .planCalLabel{color:var(--muted);font-size:12px;padding:5px 0}
      #plannerPage .planDay{min-width:0;min-height:39px;border:1px solid transparent;background:rgba(255,255,255,.035);border-radius:9px;position:relative;font-size:14px;padding:8px 0 10px;display:flex;justify-content:center;align-items:center;flex-wrap:wrap}
      #plannerPage .planDay.weekend{background:rgba(255,255,255,.075)}
      #plannerPage .planDay.confirmed{background:rgba(111,225,194,.10);border-color:rgba(111,225,194,.55)}
      #plannerPage .planDay.expected{background:rgba(255,214,107,.08);border-color:rgba(255,214,107,.48)}
      #plannerPage .planDay.custom{border-color:var(--purple)}
      #plannerPage .planDay.planned{outline:2px solid var(--cyan);outline-offset:-2px}
      #plannerPage .planDay.registered{box-shadow:inset 0 -3px #b99cff}
      #plannerPage .planDay i{position:absolute;bottom:4px;width:4px;height:4px;border-radius:50%}
      #plannerPage .holidayDot{background:var(--yellow);left:25%}
      #plannerPage .confirmed .holidayDot{background:var(--mint)}
      #plannerPage .registeredDot{background:var(--purple);left:45%}
      #plannerPage .plannedDot{background:var(--cyan);left:65%}
      #plannerPage .planLegend{display:flex;flex-wrap:wrap;gap:9px 13px;font-size:12px;color:var(--muted);margin-top:11px}
      #plannerPage .planLegend b{display:inline-block;width:9px;height:9px;border-radius:3px;margin-left:5px}
      #plannerPage .planEntry,#plannerPage .planHoliday{border-bottom:1px solid var(--line);padding:12px 0;min-width:0}
      #plannerPage .planEntry:last-child,#plannerPage .planHoliday:last-child{border-bottom:0}
      #plannerPage .planEntryHead,#plannerPage .planHoliday{display:flex;align-items:flex-start;justify-content:space-between;gap:9px}
      #plannerPage .planEntryHead>div,#plannerPage .planHoliday>div{min-width:0}
      #plannerPage .planEntry b,#plannerPage .planHoliday b{display:block;font-size:14px;overflow-wrap:anywhere}
      #plannerPage .planEntry small,#plannerPage .planHoliday small{display:block;color:var(--muted);font-size:12px;line-height:1.65;margin-top:4px}
      #plannerPage .planStatus{font-size:11px;display:inline-block;border:1px solid rgba(255,214,107,.25);border-radius:999px;padding:5px 8px;background:rgba(255,214,107,.07);color:#ffe1a1;margin-top:3px;white-space:normal;flex:none}
      #plannerPage .planStatus.confirmed{background:rgba(111,225,194,.07);color:var(--mint);border-color:rgba(111,225,194,.25)}
      #plannerPage .planEntryActions{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
      #plannerPage .planEntryActions button{flex:1;font-size:13px;min-height:44px;padding:10px 7px;white-space:nowrap}
      #plannerPage .planEntryActions .primary{flex:1.55}
      #plannerPage .planConflict{color:#ffe1a1;font-size:12px}
      #plannerPage .planEmpty{font-size:13px;color:var(--muted);text-align:center;padding:14px 2px;margin:0;line-height:1.7}
      #plannerPage .planHolidayActions{display:flex;flex-direction:column;align-items:flex-end;gap:5px}
      #plannerPage .planHolidayActions a{font-size:12px;color:var(--gold2,#ffd66b)}
      #plannerPage .planHolidayActions button{min-height:36px}
      #plannerPage .planMonthHead{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:6px}
      #plannerPage .planMonthHead button{min-height:40px;font-size:19px;min-width:40px}
      #planEditor .sheet{max-height:calc(100dvh - env(safe-area-inset-top,0px));overflow-y:auto}
      #planEditor .planError{font-size:13px;color:#ffb7c0;line-height:1.6}
      #planEditor .planError:empty{display:none}
      #planEditor input,#planEditor select{font-size:16px}
      #planEditor input[type=date]{min-inline-size:0;max-inline-size:100%;width:100%}
      #planEditor .planEditorDates{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      #planEditor .planEditorDates .field{min-width:0}
      #planEditor .planEditorNote{font-size:13px;color:var(--muted);margin:0 0 14px}
      #planEditor .planDeductLabel{display:flex;align-items:center;gap:8px;min-height:44px;font-size:14px}
      #planEditor .actions button{min-height:44px}
      @media(max-width:350px){#planEditor .planEditorDates{grid-template-columns:1fr}#plannerPage .planStat{padding:7px}#plannerPage .planStat b{font-size:21px}}
    `;
    document.head.appendChild(style);
    const page=document.createElement("section");
    page.id="plannerPage";page.className="page";
    page.innerHTML=`
      <div class="plannerTop"><div><h2>التخطيط السنوي</h2><div class="plannerSync" id="plannerSync">جاري المزامنة…</div></div><label><select class="planYear" id="plannerYear" aria-label="سنة التخطيط"></select></label></div>
      <p class="planIntro">خطّط لإجازاتك مسبقًا دون خصم أي يوم أو إضافتها إلى إجازاتك المسجلة. لا يتم اعتماد أي مسودة تلقائيًا حتى عند بداية سنة جديدة.</p>
      <div class="planControls"><button class="primary" type="button" id="plannerNew">+ مسودة جديدة</button><button class="ghost" type="button" id="plannerReload">تحديث العطل والخطط</button></div>
      <button class="ghost full" type="button" id="plannerLocalSync" hidden>مزامنة المسودات المحلية</button>
      <div id="plannerMessage" class="planNotice" role="status" hidden></div>
      <div class="card"><div class="planStats"><div class="planStat"><b id="plannerTarget">—</b><span>رصيد تقديري</span></div><div class="planStat"><b id="plannerDays">—</b><span>خصم المسودات</span></div><div class="planStat"><b id="plannerRemaining">—</b><span>المتبقي المتوقع</span></div></div><p class="planSmall" id="plannerBudgetNote"></p></div>
      <div class="section"><div class="sectionHead"><h3>تقويم التخطيط</h3></div><div class="card"><div class="planMonthHead"><button type="button" class="ghost mini" id="plannerMonthNext" aria-label="الشهر التالي">‹</button><b id="plannerMonth"></b><button type="button" class="ghost mini" id="plannerMonthPrev" aria-label="الشهر السابق">›</button></div><div class="planCal" id="plannerCalendar"></div><div class="planLegend"><span><b style="background:var(--cyan)"></b>مسودة</span><span><b style="background:var(--mint)"></b>عطلة مؤكدة</span><span><b style="background:var(--yellow)"></b>عطلة متوقعة</span><span><b style="background:var(--purple)"></b>إجازة مسجلة / عطلة خاصة</span></div></div></div>
      <div class="section"><div class="sectionHead"><h3>خططي</h3><span id="plannerDraftCount"></span></div><div class="card" id="plannerDraftRows"></div></div>
      <div class="section"><div class="sectionHead"><h3>عطلات الإمارات</h3><span id="plannerHolidayCount"></span></div><div class="card"><p class="planSmall" style="margin-top:0">تُعرض أحدث التواريخ المتاحة في التطبيق. العطلات الهجرية متوقعة حتى صدور القرار الرسمي، وقد يتغيّر موعدها ومدتها (مثل اكتمال رمضان 30 يومًا). راجع التواريخ وعدّل المسودات قبل اعتمادها.</p><div id="plannerHolidayRows"></div></div></div>
    `;
    main.appendChild(page);
    const nav=$p("nav"), button=document.createElement("button");
    button.type="button";button.dataset.page="plannerPage";button.innerHTML='<span class="ni" aria-hidden="true">◷</span>التخطيط';
    button.addEventListener("click",()=>{goPage("plannerPage",button);resetAccount();renderPage();void refresh(true);
      if(window.EjazatiData?.status?.()?.status!=="loading")void window.EjazatiData?.refresh?.();});
    nav.insertBefore(button,$p("lastNav")||null);
    const modal=document.createElement("div");modal.className="modal";modal.id="planEditor";modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-labelledby","planEditorTitle");
    modal.innerHTML=`
      <div class="sheet"><div class="sheetHead"><h3 id="planEditorTitle">مسودة جديدة</h3><button type="button" id="planClose" class="ghost mini" aria-label="إغلاق">✕</button></div>
      <p class="planEditorNote" id="planEditorStatus"></p>
      <form id="planForm"><div class="field"><label for="planType">نوع الإجازة</label><select id="planType">${Object.entries(TYPES).map(([key,value])=>'<option value="'+h(key)+'">'+h(value.name)+'</option>').join("")}</select></div>
      <div class="field"><label for="planTitle">العنوان أو الملاحظة</label><input id="planTitle" maxlength="200" placeholder="اختياري"></div>
      <div class="planEditorDates"><div class="field"><label for="planFrom">من</label><input type="date" id="planFrom" required></div><div class="field"><label for="planTo">إلى</label><input type="date" id="planTo" required></div></div>
      <label class="planDeductLabel"><input type="checkbox" id="planDeduct" checked> خصم أيام العمل عند الاعتماد</label>
      <div class="calc" id="planCalc"></div><p class="planError" id="planEditorError" role="alert"></p><div class="actions"><button type="submit" class="primary" id="planSave">حفظ المسودة</button><button type="button" class="ghost" id="planCancel">إلغاء</button></div></form></div>`;
    document.body.appendChild(modal);
    $p("plannerNew").addEventListener("click",()=>openEditor());
    $p("plannerReload").addEventListener("click",async()=>{
      if(state.busy)return;setBusy(true);
      try{await (window.EjazatiData?.refresh?.()||loadData());await refresh(true);}
      catch(_){setMessage("تعذر تحديث البيانات؛ حاول مرة أخرى.","error");}
      finally{setBusy(false);}
    });
    $p("plannerLocalSync").addEventListener("click",()=>void syncLocal());
    $p("plannerYear").addEventListener("change",e=>{state.year=Number(e.target.value);state.month=0;renderPage();});
    $p("plannerMonthPrev").addEventListener("click",()=>{state.month=Math.max(0,state.month-1);renderCalendar();});
    $p("plannerMonthNext").addEventListener("click",()=>{state.month=Math.min(11,state.month+1);renderCalendar();});
    page.addEventListener("click",e=>{
      const button=e.target.closest("button[data-plan-action]");if(!button||button.disabled)return;
      const {planAction,planId}=button.dataset;
      if(planAction==="edit")openEditor(planId);
      else if(planAction==="delete")void deleteDraft(planId);
      else if(planAction==="approve")void approveDraft(planId);
      else if(planAction==="holiday")window.openHolidayOverride?.(planId);
    });
    $p("planClose").addEventListener("click",()=>closeEditor());$p("planCancel").addEventListener("click",()=>closeEditor());
    modal.addEventListener("click",e=>{if(e.target===modal)closeEditor();});
    $p("planForm").addEventListener("submit",saveDraft);
    $p("planFrom").addEventListener("change",()=>{if($p("planTo").value<$p("planFrom").value)$p("planTo").value=$p("planFrom").value;renderCalc();});
    $p("planTo").addEventListener("change",renderCalc);$p("planDeduct").addEventListener("change",renderCalc);
    $p("planType").addEventListener("change",()=>{$p("planDeduct").checked=["annual","emergency"].includes($p("planType").value);renderCalc();});
    resetAccount();renderPage();
  }
  const previousRender=render;
  render=function renderWithPlanner(){previousRender();inject();const changed=resetAccount();if(changed||$p("plannerPage")?.classList.contains("active")){renderPage();void refresh(changed);}};
  // Keep account data and holiday calculations up to date on every foreground visit.
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&$p("plannerPage")?.classList.contains("active")){
    void refresh(true);if(window.EjazatiData?.status?.()?.status!=="loading")void window.EjazatiData?.refresh?.();
  }});
  window.addEventListener("ejazati:data-status",()=>{if($p("plannerPage")?.classList.contains("active"))renderPage();});
  // Close the body-level modal immediately when the account screen is shown.
  if(typeof showAuth==="function"){
    const previousShowAuth=showAuth;
    showAuth=function showAuthWithPlanner(){closeEditor(true);resetAccount();previousShowAuth();};
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",inject,{once:true});else inject();
  window.EjazatiPlanning={refresh:()=>refresh(true),render:renderPage,open:()=>{$p("nav")?.querySelector('[data-page=plannerPage]')?.click();},dateDays,workSet};
})();
