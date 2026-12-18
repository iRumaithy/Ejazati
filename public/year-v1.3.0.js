(function(root){
  "use strict";
  const JAN1 = year => String(year) + "-01-01";
  const validBalance = value => Number.isFinite(Number(value)) && Number(value) >= 0
    ? Number(value) : 0;
  // Match the server's existing rollover rule; never infer a carry from leftover days.
  function carryForYear(settings, year) {
    const carried = validBalance(settings?.carried_balance);
    return carried > 0 && (!settings?.carry_expiry || settings.carry_expiry >= JAN1(year))
      ? carried : 0;
  }
  function openingForYear(settings, year) {
    const base = validBalance(settings?.base_balance);
    const carry = carryForYear(settings,year);
    return {base,carry,total:base+carry};
  }
  function isVerified(data,settings,uid,year) {
    return Boolean(uid && data?.status === "ready" && data.uid === uid &&
      Number(data.year) === Number(year) && settings?.user_id === uid &&
      Number(settings?.balance_year) === Number(year));
  }
  const pure={carryForYear,openingForYear,isVerified};
  if(typeof module==="object"&&module.exports){module.exports=pure;return;}
  const currentYear = () => Number(EjazatiCore.dubaiToday().slice(0,4));
  const authUid = () => session?.user?.id;
  const state = () => window.EjazatiData?.status() || {status:"idle"};
  const hasCurrentOpening = () => settings?.user_id === authUid() &&
      Number(settings?.balance_year) === currentYear();
  const isCurrent = () => isVerified(state(),settings,authUid(),currentYear());
  window.EjazatiYear = Object.freeze({...pure,isCurrent,currentYear});

  function injectStyles() {
    if(document.getElementById("yearV130Styles"))return;
    const css=document.createElement("style");
    css.id="yearV130Styles";
    css.textContent=`
      .yearStatusV130{margin:12px 0;padding:13px 15px;line-height:1.65;font-size:14px;border:1px solid rgba(217,182,95,.22);border-radius:16px;background:rgba(217,182,95,.07);color:#f4e3b3;overflow-wrap:anywhere}
      .yearStatusV130 b{color:#f8df96}
      .yearStatusV130 p{margin:6px 0 0;color:var(--muted);font-size:13px;line-height:1.7}
      .yearStatusV130.error{border-color:rgba(255,127,145,.34);background:rgba(255,127,145,.07);color:#ffd9df}
      .yearStatusV130 .yearAction{margin-top:9px;min-height:40px;font-size:13px}
      .yearPolicyV130{margin:12px 0;padding:16px}
      .yearPolicyV130 h3{font-size:16px;margin:0 0 8px;color:var(--gold2,#f2d98b)}
      .yearPolicyV130 p{margin:8px 0;color:var(--muted);font-size:14px;line-height:1.7}
      .yearPolicyGridV130{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}
      .yearPolicyGridV130 div{padding:10px 6px;border:1px solid var(--line);border-radius:12px;text-align:center;background:rgba(255,255,255,.03);min-width:0}
      .yearPolicyGridV130 b{display:block;font-size:17px;color:var(--gold2,#f2d98b)}
      .yearPolicyGridV130 span{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
      @media(max-width:350px){.yearPolicyGridV130{grid-template-columns:1fr}.yearPolicyGridV130 div{display:flex;align-items:center;justify-content:space-between;text-align:start}}
    `;
    document.head.appendChild(css);
  }
  function panel() {
    injectStyles();
    const carry=document.getElementById("carryNotice");
    let notice=document.getElementById("yearStatusV130");
    if(!notice && carry) {
      notice=document.createElement("div");
      notice.id="yearStatusV130";notice.className="yearStatusV130 hidden";
      notice.setAttribute("role","status");notice.setAttribute("aria-live","polite");
      carry.after(notice);
    }
    const settingsPage=document.getElementById("settingsPage");
    let policy=document.getElementById("yearPolicyV130");
    if(!policy&&settingsPage){
      policy=document.createElement("section");policy.className="card yearPolicyV130";
      policy.id="yearPolicyV130";
      const first=settingsPage.querySelector(".card");first?.after(policy);
    }
    return {notice,policy};
  }

  function retry(){
    if(session?.user?.id&&profile?.id)window.EjazatiData?.refresh();
  }
  function retryButton(el) {
    const btn=document.createElement("button");
    btn.type="button";btn.className="ghost yearAction";btn.textContent="إعادة المزامنة";
    btn.addEventListener("click",retry);el.appendChild(btn);
  }
  function refreshStatus(){
    const {notice,policy}=panel();
    if(!notice||!policy)return;
    const data=state(),year=currentYear();
    const today=EjazatiCore.dubaiToday();
    if(!hasCurrentOpening()||data.status==="error"||(!isCurrent()&&!data.lastSyncedAt)){
      if(authUid()){
        const isLoading=data.status==="loading";
        notice.className="yearStatusV130"+(isLoading?"":" error");
        notice.textContent=isLoading?"جاري التحقق من رصيد سنة "+year+"…":
          "الرصيد غير متحقق منه لسنة "+year+". لم يتم اعتماد رصيد قديم أو افتراضي.";
        if(!isLoading)retryButton(notice);
        for(const id of ["available","used","reserved","total","ringPct"]){
          const node=document.getElementById(id);if(node)node.textContent="—";
        }
        const hint=document.getElementById("balanceHint");
        if(hint)hint.textContent="سنة "+year+" · المزامنة غير مكتملة";
        const input=document.getElementById("currentBalanceInput");
        if(input)input.value="";
      } else notice.classList.add("hidden");
      policy.replaceChildren();
      const h=document.createElement("h3");h.textContent="انتقال السنة";policy.append(h);
      const p=document.createElement("p");p.textContent="يلزم التحقق من رصيد حسابك قبل عرض خطة السنة الجديدة.";policy.append(p);
      if(data.status!=="loading")retryButton(policy);
      return;
    }
    const next=openingForYear(settings,year+1);
    const carry=validBalance(settings.carried_balance),expiry=settings.carry_expiry;
    const expired=Boolean(carry&&expiry&&expiry<today);
    const expiryBeforeNext=Boolean(carry&&expiry&&expiry<JAN1(year+1));
    const pending=data.status==="loading";
    const hint=document.getElementById("balanceHint");
    if(hint)hint.textContent="سنة "+year+" · "+(pending?"جاري التحقق من المزامنة":("من أصل "+totals().total+" يوم بعد الحجوزات"));
    policy.innerHTML=`<h3>انتقال السنة · ${year+1}</h3><p>يفتح الرصيد الجديد في 1 يناير بتوقيت الإمارات، تلقائيًا أو عند فتح التطبيق. لا يحذف أي إجازة مسجلة.</p>
      <div class="yearPolicyGridV130"><div><b>${next.base}</b><span>الرصيد السنوي</span></div><div><b>${next.carry}</b><span>المرحّل الصالح عند الافتتاح</span></div><div><b>${next.total}</b><span>افتتاح السنة المتوقع</span></div></div>
      <p>لا يُرحّل المتبقي من السنة الحالية تلقائيًا؛ المبلغ المرحّل هو ما سجلته في الإعدادات، بشرط ألا يكون منتهيًا في 1 يناير. إذا كان دون تاريخ انتهاء فسيظل مدرجًا في الأعوام اللاحقة إلى أن تعدله. التصحيح اليدوي للسنة الحالية يُصفّر في السنة الجديدة.</p>
      <p>المبلغ المتوقع قبل خصم الإجازات المعتمدة في ${year+1}؛ المسودات في التخطيط لا تؤثر عليه حتى اعتمادها يدويًا.</p>
      ${expiryBeforeNext?"<p>تاريخ انتهاء المرحّل يسبق افتتاح السنة التالية، لذا لا يتضمنه التقدير.</p>":""}
      ${carry?"<p>راجع الرصيد المرحّل مع جهة عملك قبل بداية كل سنة لتجنب تكرار مبلغ سبق استخدامه.</p>":""}
      ${expired?"<p>انتهى التاريخ المسجل للمرحّل: راجع رصيدك الفعلي مع جهة عملك وحدّث المبلغ أو الرصيد الحالي. لا يحذف التطبيق أيامًا مرحّلة من رصيد السنة الجارية دون معرفة سياسة العمل.</p>":""}`;

    notice.className="yearStatusV130";
    if (expired) {
      notice.innerHTML="<b>انتهى تاريخ الرصيد المرحّل</b><p>راجع مقدار المرحّل الصحيح من الإعدادات قبل اعتماد خطة السنة التالية. لا يغيّر التطبيق مقدار الخصم بناءً على افتراض عن سياسة العمل.</p>";
    } else if(today.slice(5,7)==="12") {
      notice.innerHTML=`<b>استعداد لسنة ${year+1}</b><p>الافتتاح المتوقع: ${next.total} يوم قبل حجوزات السنة الجديدة. راجع رصيدك المرحّل؛ التصحيح الحالي لا ينتقل تلقائيًا.</p>`;
    } else if(today.slice(5,7)==="01") {
      notice.innerHTML=`<b>بدأت سنة ${year}</b><p>الرصيد الافتتاحي المسجّل: ${validBalance(settings.year_opening_balance)} يوم. إجازات السنوات السابقة محفوظة ولا تُخصم من السنة الحالية.</p>`;
    } else if(pending) {
      notice.textContent="جاري التحقق من المزامنة…";
    } else notice.classList.add("hidden");
  }

  // Block stale year settings writes. The write itself has a server-side balance_year
  // condition, so a concurrent Jan 1 rollover cannot overwrite the new opening amount.
  function guard(action) {
    if(typeof action!=="function")return action;
    return async function(...args){
      if(!isCurrent()){
        toast("يلزم تحديث رصيد هذه السنة أولًا؛ أعد المزامنة.");
        if(state().status!=="loading")retry();
        return;
      }
      return action.apply(this,args);
    };
  }
  window.saveSettings=guard(window.saveSettings);
  window.resetCurrentYearBalance=guard(window.resetCurrentYearBalance);
  if(typeof render==="function"){
    const previous=render;
    render=function(){
      const result=previous.apply(this,arguments);
      refreshStatus();
      return result;
    };
  }
  window.addEventListener("ejazati:data-status",refreshStatus);
  // The beta core already checks Dubai midnight every minute and on app focus. This
  // additional retry covers a failed refresh without issuing mutations while offline.
  window.addEventListener("online",()=>{
    if(authUid()&&profile?.id&&state().status==="error")retry();
  });
  document.readyState==="loading"?document.addEventListener("DOMContentLoaded",refreshStatus,{once:true}):refreshStatus();
})(globalThis);
