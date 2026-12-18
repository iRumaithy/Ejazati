/* 1.3.0: adaptive app shell, a single authoritative changelog and release summary.
 * No leave data, settings, authentication or storage are changed here. */
(() => {
  "use strict";
  const VERSION = "1.3.0";
  window.EJAZATI_APP_VERSION = VERSION;
  const $id = (id) => document.getElementById(id);
  const notes = Object.freeze({
    "1.3.0": "دعم الشاشات الضيقة والواسعة والمقسّمة مع شريط تنقل ثابت أسفل الشاشة.\nإصلاح ترتيب سجل التحديثات وتوحيد رقم النسخة الفعلية.\nمراجعة احتساب رصيد السنة الجديدة وإضافة مساحة مستقلة للتخطيط للإجازات دون خصمها قبل الاعتماد.\nتحسين الاستقرار والتوافق مع أجهزة iPhone.",
    "1.2.13": "فصل عضوية مستخدمي إجازاتي عن مستخدمي التطبيقات الأخرى مع حماية بيانات الحسابات القائمة.",
    "1.2.12": "إصلاح تعليق الدخول والاستعادة والنسخ الاحتياطي، ومنع الخصم المكرر، وتحسين المزامنة والتعارضات والتحديثات.",
    "1.2.11": "فصل الإجازات عن المهام والدورات في قسمين مستقلين مع فلاتر الكل والقادمة والسابقة.",
    "1.2.10": "إصلاح إشعار التحديث العالق وربط فاحص التحديثات برقم النسخة.",
    "1.2.9": "تمييز تاريخ اليوم بإطار أبيض أو فضي دون تغيير لون الإجازة أو العطلة.",
    "1.2.8": "تحسين استقرار التطبيق واستعادة الساعة والمزامنة وإضافة زر التحديث والإشعارات.",
    "1.2.7": "تحسين تمييز الإصدار الحالي في سجل التحديثات.",
    "1.2.6": "الإبقاء على مؤشر المهمة أو الدورة أخضر ليمونيًا دون تلوين النص.",
    "1.2.5": "تغيير لون مؤشر المهمة أو الدورة إلى الأخضر الليموني.",
    "1.2.4": "إضافة لون مستقل لأنواع الإجازات، وإضافة المرحّل للرصيد عند حفظه وجعل تاريخ انتهائه اختياريًا.",
    "1.2.3": "منع التمرير الزائد على iPhone وSafari والحفاظ على الخلفية الكحلية.",
    "1.2.2": "ضبط التاريخ بالتنسيق يوم/شهر/سنة، وإضافة أحداث الشهر وإظهار أسماء الشهور كاملة وتحسين تواريخ الإجازات.",
    "1.2.1": "تحسين حقول التاريخ على iPhone وإظهار العطلات الرسمية وفصل الرصيد الأساسي عن الرصيد الحالي.",
    "1.2.0": "تسجيل الدخول باسم المستخدم، ساعة الإمارات، أرصدة مستقلة للسنوات، تقويم العطلات الرسمية وسجل التحديثات.",
    "1.0.0": "الإصدار الأول من إجازاتي."
  });
  const releaseCards = [
    ["شاشات تتكيّف معك", "واجهة كاملة العرض على الشاشات الكبيرة والمقسّمة، مع الحفاظ على مقاسات iPhone العادية."],
    ["تخطيط مستقل", "خطط للإجازات القادمة وراجعها قبل اعتمادها. المسودات لا تُخصم من الرصيد الحقيقي."],
    ["العطلات الرسمية", "استعرض عطلات الإمارات المتوقعة والرسمية وراجع المواعيد عند صدور التحديثات."],
    ["بداية السنة الجديدة", "راجع رصيدك وإجازاتك مع الانتقال إلى السنة الجديدة دون فقدان السجلات السابقة."],
    ["سجل واضح", "الإصدار الفعلي في أعلى السجل، ثم الإصدارات السابقة مرتبة ترتيبًا صحيحًا."]
  ];
  const parse = (value) => {
    const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(value ?? "").trim());
    return match ? match.slice(1).map(Number) : null;
  };
  const normalized = (value) => parse(value)?.join(".") || null;
  function compare(a, b) {
    const aa = parse(a) || [0,0,0], bb = parse(b) || [0,0,0];
    for (let i=0; i<3; i++) if (aa[i] !== bb[i]) return aa[i] > bb[i] ? 1 : -1;
    return 0;
  }
  function historyRows(remote) {
    const map = new Map(Object.entries(notes).map(([version, release_notes]) => [version,{version,release_notes, beta: version==="1.2.12" || version==="1.2.13"}]));
    for (const entry of remote || []) {
      const version = normalized(entry?.version);
      if (!version || compare(version, VERSION) >= 0 || entry.status !== "published" || entry.channel !== "production") continue;
      const old = map.get(version);
      const release_notes = String(entry.release_notes || "").trim() || old?.release_notes || "بدون ملاحظات";
      map.set(version, {version, release_notes, beta:false});
    }
    return [...map.values()].sort((a,b) => compare(b.version,a.version));
  }
  window.EjazatiVersion = Object.freeze({current: VERSION, compare, historyRows});

  function style() {
    if ($id("ejazatiV130ShellStyles")) return;
    const s = document.createElement("style");
    s.id = "ejazatiV130ShellStyles";
    s.textContent = `
      :root{--ej-safe-top:env(safe-area-inset-top,0px);--ej-safe-bottom:env(safe-area-inset-bottom,0px);--ej-safe-left:env(safe-area-inset-left,0px);--ej-safe-right:env(safe-area-inset-right,0px);--ej-vh:100vh;--ej-vv-top:0px;--ej-nav-height:76px;--ej-main-pad:clamp(12px,2.7vw,32px)}
      @supports(height:100dvh){:root{--ej-vh:100dvh}}
      html,body{width:100%;height:100%;min-height:0!important;overflow:hidden!important;overscroll-behavior:none!important;scroll-behavior:auto!important;background-color:#050b16!important;-webkit-text-size-adjust:100%;text-size-adjust:100%}
      body{touch-action:auto!important;-webkit-tap-highlight-color:transparent}
      *,*:before,*:after{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
      #appView:not(.hidden){position:fixed!important;inset-inline:0;top:var(--ej-vv-top);bottom:auto;width:100%!important;max-width:none!important;height:var(--ej-vh)!important;min-height:0!important;margin:0!important;padding:0!important;overflow:hidden!important;display:grid!important;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto auto;isolation:isolate}
      #appView>.top{grid-row:1;position:relative!important;top:auto!important;inset:auto;width:auto!important;min-width:0!important;max-width:none!important;margin:calc(8px + var(--ej-safe-top)) max(var(--ej-main-pad),var(--ej-safe-right)) 10px max(var(--ej-main-pad),var(--ej-safe-left))!important;padding:8px 10px!important;display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,150px) auto auto!important;grid-template-areas:"brand clock refresh settings";gap:8px!important;align-items:center;}
      .top .topBrand{grid-area:brand!important;min-width:0;overflow:hidden}
      .top .topBrand img{flex:0 0 auto}
      .top .liveClock{grid-area:clock!important;min-width:0!important;width:auto!important;margin:0!important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:5px 7px!important}
      .top .liveClock .date{margin:0!important}
      .top #manualRefreshBtn{grid-area:refresh!important;width:40px;min-width:40px;height:40px}
      .top .avatar{grid-area:settings!important;width:40px;height:40px}
      #appView>main{grid-row:2;width:100%;min-width:0;min-height:0;overflow:auto!important;overscroll-behavior:none!important;scroll-behavior:auto;scroll-padding-block:12px 28px;-webkit-overflow-scrolling:touch;padding:0 max(var(--ej-main-pad),var(--ej-safe-right)) 18px max(var(--ej-main-pad),var(--ej-safe-left));}
      #appView>main>.page{min-width:0;max-width:100%;margin:0 auto}
      #ejazatiBuildFooter{grid-row:3;padding:3px max(12px,var(--ej-safe-right)) 4px max(12px,var(--ej-safe-left));color:#a7b5ca;text-align:center;font-size:11px;line-height:1.2;white-space:nowrap;letter-spacing:.05px;pointer-events:none}
      #ejazatiBuildFooter b{color:var(--gold2,#f2d98b);font-weight:700}
      #settingsPage .version{display:none!important}
      #nav:not(.hidden){grid-row:4;position:relative!important;inset:auto!important;transform:none!important;width:100%!important;max-width:none!important;margin:0!important;padding:6px max(8px,var(--ej-safe-right)) calc(6px + var(--ej-safe-bottom)) max(8px,var(--ej-safe-left))!important;min-width:0;display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:2px;align-items:center;box-shadow:0 -5px 20px rgba(0,0,0,.1)}
      #nav[data-tabs="6"]:not(.hidden),#nav:has(button[data-page="plannerPage"]):not(.hidden){grid-template-columns:repeat(6,minmax(0,1fr))!important}
      #nav button{min-width:0;min-height:48px;padding:4px 1px!important;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:clamp(9px,2.55vw,13px)!important;line-height:1.2;touch-action:manipulation!important}
      #nav .ni{font-size:21px!important;margin:0 0 4px!important;line-height:1.05}
      #nav .plus{display:grid!important;place-items:center;width:42px!important;max-width:100%;height:42px!important;margin:0 auto!important;border-radius:14px!important;line-height:1!important;font-size:27px!important}
      #authView:not(.hidden){position:fixed;inset-inline:0;top:var(--ej-vv-top);height:var(--ej-vh)!important;min-height:0!important;overflow-y:auto;overscroll-behavior:none!important;padding:calc(16px + var(--ej-safe-top)) max(16px,var(--ej-safe-right)) calc(16px + var(--ej-safe-bottom)) max(16px,var(--ej-safe-left));align-items:safe center}
      .modal.open{top:var(--ej-vv-top)!important;bottom:auto!important;height:var(--ej-vh)!important;min-height:0;overflow:hidden}
      .modal .sheet{width:min(100%,680px)!important;max-height:calc(var(--ej-vh) - var(--ej-safe-top) - 10px)!important;overflow:auto!important;overscroll-behavior:none!important;padding-inline:max(15px,var(--ej-safe-right),var(--ej-safe-left))!important;scroll-padding-block:16px 24px;}
      .sheet .actions{position:sticky;bottom:0;z-index:2;background:#0b1930;padding:8px 0 4px;margin-top:10px}
      .field input:not([type=checkbox]):not([type=radio]),.field select,.field textarea,input:not([type=checkbox]):not([type=radio]),select,textarea{font-size:16px!important;min-width:0;max-width:100%;scroll-margin-block:14px 24px}
      .field input[type=date]{min-height:44px!important;padding-inline:10px!important}
      .field label{font-size:13px}
      .toolbar{overscroll-behavior-x:contain;touch-action:pan-x pan-y;max-width:100%}
      .toolbar>*{flex-shrink:0}
      .row2,.grid2,.heroStats,.calGrid{min-width:0}
      .card,.kpi,.stat,.section,.page,.field,.goldPanel,.hero,.heroTop>*{min-width:0;overflow-wrap:anywhere}
      .ring{flex-shrink:0}
      .sectionHead{gap:8px;flex-wrap:wrap}
      .sectionHead span{text-align:start}
      .leaveItem>div:nth-child(2),.leaveItem p,.leaveItem h4{overflow-wrap:anywhere}
      .toast{pointer-events:none;max-width:calc(100vw - 24px)}
      .updateBar,.liveUpdateNoticeV1210{bottom:calc(var(--ej-nav-height) + 10px)!important;max-width:calc(100vw - 24px)}
      .updateBar,.liveUpdateNoticeV1210{z-index:90}
      html.ej-keyboard #appView:not(.hidden){grid-template-rows:auto minmax(0,1fr) 0 0}
      html.ej-keyboard #nav,html.ej-keyboard #ejazatiBuildFooter{display:none!important}
      html.ej-keyboard #appView>.top{margin-top:5px!important;margin-bottom:5px!important}
      html.ej-keyboard .modal .sheet{max-height:calc(var(--ej-vh) - 8px)!important;padding-bottom:10px!important}
      html.ej-keyboard #authView{padding-top:10px!important;padding-bottom:10px!important}
      html.ej-keyboard .updateBar,html.ej-keyboard .liveUpdateNoticeV1210{visibility:hidden}
      #changelogList{display:none!important}
      #ejazatiCanonicalHistory .currentVersionHero{margin:0 0 16px;padding:16px;border-color:rgba(242,217,139,.33);display:grid;gap:6px}
      #ejazatiCanonicalHistory .currentVersionHero>b{font-size:22px;direction:ltr;justify-self:start}
      #ejazatiCanonicalHistory .currentVersionHero small{font-size:13px;line-height:1.55}
      #ejazatiCanonicalHistory .currentVersionHero .sourceBadge{font-size:12px;justify-self:start}
      #ejazatiCanonicalHistory .changelogItem h4{font-size:15px;margin-bottom:8px}
      #ejazatiCanonicalHistory .changelogItem p{font-size:13px;line-height:1.8}
      #ejazatiCanonicalHistory .changelogItem{padding:15px 0}
      #ejazatiCanonicalHistory .releaseSummaryOpen{font-size:13px;min-height:44px;width:max-content;max-width:100%}
      #ejazatiUpdateSummary{z-index:86}
      #ejazatiUpdateSummary .sheet{padding-bottom:calc(14px + var(--ej-safe-bottom))}
      #ejazatiUpdateSummary .releaseTrack{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;touch-action:pan-x pan-y;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding:4px 1px 12px}
      #ejazatiUpdateSummary .releaseTrack::-webkit-scrollbar{display:none}
      #ejazatiUpdateSummary .releaseSlide{flex:0 0 100%;min-width:0;scroll-snap-align:start;padding:20px;min-height:142px}
      #ejazatiUpdateSummary .releaseSlide h4{margin:0 0 8px;color:var(--gold2);font-size:18px}
      #ejazatiUpdateSummary .releaseSlide p{margin:0;font-size:15px;line-height:1.7;color:var(--muted)}
      #ejazatiUpdateSummary .releaseDots{display:flex;justify-content:center;gap:7px;margin:4px 0 14px}
      #ejazatiUpdateSummary .releaseDots button{width:32px;height:32px;color:var(--muted);background:transparent;border:1px solid var(--line);border-radius:12px}
      #ejazatiUpdateSummary .releaseDots button[aria-current=true]{color:var(--gold2);border-color:var(--gold2)}
      @media(max-width:500px){
        #appView>.top{grid-template-columns:minmax(0,1fr) auto auto!important;grid-template-areas:"brand refresh settings" "clock clock clock";gap:5px!important}
        .top .liveClock{display:flex!important;flex-direction:row!important;justify-content:space-between!important;padding:4px 10px!important}
        .row2{gap:12px!important}
        .leaveItem .badge{font-size:10px}
      }
      @media(max-width:360px){
        #appView>.top{padding:6px 8px!important}
        #appView .topBrand img{width:35px!important;height:35px!important}
        #appView .topBrand{gap:6px!important}
        #appView .topBrand h1{font-size:17px!important}
        #appView .topBrand p{max-width:125px!important}
        .hero{padding:15px!important}
        .balance{font-size:37px!important}
        .ring{width:82px!important;height:82px!important}
        .leaveItem{grid-template-columns:57px minmax(0,1fr)!important;gap:6px!important}
        .leaveItem .dateBox{grid-row:1/3;min-width:57px!important;width:57px!important;white-space:normal!important}
        .leaveItem .dateBox span{white-space:normal!important}
        .leaveItem .badge{grid-column:2;justify-self:start}
        .holidayTop,.holidayActions{flex-wrap:wrap}
        #nav button{font-size:9px!important}
        #nav .plus{height:38px!important;width:38px!important;font-size:25px!important}
      }
      @media(min-width:650px){
        #appView>.top{margin-bottom:14px!important}
        #homePage.active{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
        #homePage>.hero,#homePage>#carryNotice{grid-column:1/-1}
        #homePage>.section{margin:0}
        #allLeaves.classifiedListsV1211{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
        #calendarPage .calDay{min-height:clamp(40px,7vw,74px)!important;display:grid;place-items:center;font-size:15px}
        #calendarPage .calLabel{font-size:13px}
        #calendarPage .monthEventText{font-size:13px}
        #calendarPage .monthEventsTitle b{font-size:15px}
        #settingsPage .row2{grid-template-columns:repeat(2,minmax(0,1fr))!important}
      }
      @media(min-width:650px) and (max-width:940px){
        #allLeaves.classifiedListsV1211 .leaveItem{grid-template-columns:56px minmax(0,1fr)!important;gap:7px!important}
        #allLeaves.classifiedListsV1211 .dateBox{width:56px!important;min-width:56px!important;grid-row:1/3}
        #allLeaves.classifiedListsV1211 .dateBox span{white-space:normal!important}
        #allLeaves.classifiedListsV1211 .leaveItem .badge{grid-column:2;justify-self:start}
      }
      @media(min-width:1000px){
        #appView>.top{grid-template-columns:minmax(0,1fr) minmax(0,180px) auto auto!important}
        #appView>main>.page{max-width:1360px}
        #homePage.active{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr)}
        #homePage>.hero{grid-column:1/-1}
        #calendarPage>.card{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(0,1fr);gap:10px 24px;align-items:start}
        #calendarPage>.card>.calendarHead,#calendarPage #calGrid,#calendarPage #uaeHolidayLegend{grid-column:1}
        #calendarPage #monthEventsV122{grid-column:2;grid-row:1/4;margin:0;padding:8px 14px;border-top:0;border-inline-start:1px solid var(--line);align-self:stretch}
      }
      @media(max-height:440px) and (orientation:landscape){
        #appView>.top{margin-top:calc(4px + var(--ej-safe-top))!important;margin-bottom:5px!important;padding:4px 9px!important;grid-template-columns:minmax(0,1fr) minmax(0,140px) auto auto!important;grid-template-areas:"brand clock refresh settings"}
        #appView .topBrand img{width:34px!important;height:34px!important}
        #appView .topBrand h1{font-size:17px!important}
        #appView .top .liveClock{flex-direction:column!important;gap:0}
        #appView .top .avatar,#appView #manualRefreshBtn{height:34px;width:34px;min-width:34px}
        #nav:not(.hidden){padding-top:2px!important;padding-bottom:calc(2px + var(--ej-safe-bottom))!important}
        #nav button{min-height:41px!important}
        #nav .ni{font-size:17px!important;margin-bottom:2px!important}
        #nav .plus{height:34px!important;width:34px!important;font-size:23px!important}
        #ejazatiBuildFooter{padding-block:2px;font-size:10px}
      }
    `;
    document.head.appendChild(s);
  }

  function shell() {
    const app = $id("appView"), main = app?.querySelector(":scope > main"), nav = $id("nav");
    if (!app || !main || !nav) return;
    if (nav.parentElement !== app) app.appendChild(nav);
    nav.dataset.tabs = String(nav.querySelectorAll(":scope > button").length);
    if (!$id("ejazatiBuildFooter")) {
      const footer = document.createElement("footer");
      footer.id = "ejazatiBuildFooter";
      footer.innerHTML = 'إجازاتي · <b>v'+VERSION+'</b>';
      nav.before(footer);
    }
    const viewport = document.querySelector('meta[name="viewport"]');
    if (viewport) viewport.content = "width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover";
  }

  function viewportBehavior() {
    const root = document.documentElement;
    const vv = window.visualViewport;
    let baseHeight = 0, priorWidth = 0, frame = 0, wasKeyboard = false;
    const isEditable = el => el instanceof Element && (el.matches("textarea, [contenteditable=true]") || el.matches("input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=date]):not([type=file])"));
    function revealInput() {
      const el = document.activeElement;
      if (!isEditable(el)) return;
      const scroller = el.closest(".sheet,main,#authView");
      if (!scroller) return;
      const input = el.getBoundingClientRect(), r = scroller.getBoundingClientRect();
      if (input.bottom > r.bottom - 14) scroller.scrollTop += input.bottom - r.bottom + 26;
      else if (input.top < r.top + 12) scroller.scrollTop -= r.top + 12 - input.top;
    }
    function measure() {
      frame = 0;
      const height = vv?.height || window.innerHeight;
      const width = vv?.width || window.innerWidth;
      if (Math.abs(width - priorWidth) > 30) {baseHeight = height; priorWidth = width;}
      const editable = isEditable(document.activeElement);
      if (!editable) baseHeight = height;
      else baseHeight = Math.max(baseHeight,height,window.innerHeight);
      const keyboard = editable && baseHeight-height > 95;
      root.classList.toggle("ej-keyboard",keyboard);
      root.style.setProperty("--ej-vh",Math.round(height)+"px");
      root.style.setProperty("--ej-vv-top",(keyboard ? Math.round(vv?.offsetTop || 0) : 0)+"px");
      const nav = $id("nav");
      if(nav && !keyboard && nav.getBoundingClientRect().height) root.style.setProperty("--ej-nav-height",Math.round(nav.getBoundingClientRect().height)+"px");
      if(keyboard) revealInput();
      else if(wasKeyboard) window.scrollTo(0,0);
      wasKeyboard=keyboard;
    }
    function queue() { if (!frame) frame = requestAnimationFrame(measure); }
    vv?.addEventListener("resize",queue,{passive:true});
    vv?.addEventListener("scroll",queue,{passive:true});
    window.addEventListener("resize",queue,{passive:true});
    window.addEventListener("orientationchange",()=>{priorWidth=0;queue()},{passive:true});
    document.addEventListener("focusin",queue);
    document.addEventListener("focusout",()=>setTimeout(queue,150));
    if(window.ResizeObserver && $id("nav")) new ResizeObserver(queue).observe($id("nav"));
    measure();
  }

  function addText(parent, tag, value, className) {
    const node = document.createElement(tag);
    if(className) node.className=className;
    node.textContent=value;
    parent.appendChild(node);
    return node;
  }

  let previousHistory = "";
  function renderCanonicalHistory() {
    const settings = $id("settingsPage");
    let section = $id("changelogSection");
    if (!settings) return;
    if (!section) {
      section = document.createElement("div"); section.id="changelogSection"; section.className="section";
      section.innerHTML='<div class="sectionHead"><h3>سجل التحديثات</h3></div>';
      settings.appendChild(section);
    }
    const obsolete = $id("changelogList");
    if (obsolete) obsolete.setAttribute("aria-hidden","true");
    let box = $id("ejazatiCanonicalHistory");
    if (!box) {box=document.createElement("div");box.id="ejazatiCanonicalHistory";box.className="card";section.appendChild(box);}
    const records=historyRows(typeof releases!=="undefined" ? releases : []);
    const sig=JSON.stringify(records);
    if (sig===previousHistory && box.childElementCount) return;
    previousHistory=sig;
    box.replaceChildren();
    for (const item of records) {
      if (item.version===VERSION) {
        const hero=document.createElement("div");hero.className="currentVersionHero";
        addText(hero,"span","الإصدار الحالي","sourceBadge confirmed");
        addText(hero,"b","v"+VERSION);
        addText(hero,"small",item.release_notes);
        const btn=addText(hero,"button","ملخص التحديث","primary mini releaseSummaryOpen");btn.type="button";btn.addEventListener("click",openSummary);
        box.appendChild(hero);continue;
      }
      const itemNode=document.createElement("article");itemNode.className="changelogItem";
      const heading=document.createElement("h4"), ver=addText(heading,"span","v"+item.version);ver.dir="ltr";if(item.beta)addText(heading,"span","نسخة اختبار سابقة","sourceBadge");itemNode.appendChild(heading);
      addText(itemNode,"p",item.release_notes);
      box.appendChild(itemNode);
    }
  }

  let summaryOpener = null;
  const seenKey = () => "ejazati:update-summary:"+VERSION+":"+(typeof session!=="undefined" ? session?.user?.id || "guest" : "guest");
  function openSummary() {
    let modal=$id("ejazatiUpdateSummary");
    if (!modal) {
      modal=document.createElement("div");modal.id="ejazatiUpdateSummary";modal.className="modal";
      const sheet=document.createElement("section");sheet.className="sheet";sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-labelledby","ejSummaryTitle");
      const head=document.createElement("div");head.className="sheetHead";const title=addText(head,"h3","ما الجديد في v"+VERSION);title.id="ejSummaryTitle";
      const close=addText(head,"button","✕","ghost mini");close.type="button";close.setAttribute("aria-label","إغلاق");close.addEventListener("click",closeSummary);
      sheet.appendChild(head);
      const track=document.createElement("div");track.id="ejazatiReleaseTrack";track.className="releaseTrack";
      releaseCards.forEach(([t,p])=>{const card=document.createElement("article");card.className="card releaseSlide";addText(card,"h4",t);addText(card,"p",p);track.appendChild(card);});sheet.appendChild(track);
      const dots=document.createElement("div");dots.className="releaseDots";
      const links=releaseCards.map((_,i)=>{const btn=addText(dots,"button",String(i+1));btn.type="button";btn.setAttribute("aria-label","عرض البطاقة "+(i+1));btn.addEventListener("click",()=>track.children[i].scrollIntoView({behavior:"smooth",block:"nearest",inline:"start"}));return btn;});
      let frame=0;
      const updateDots=()=>{frame=0;const rect=track.getBoundingClientRect();let closest=0,best=Infinity;[...track.children].forEach((el,i)=>{const dist=Math.abs(el.getBoundingClientRect().right-rect.right);if(dist<best){best=dist;closest=i;}});links.forEach((b,i)=>b.setAttribute("aria-current",String(i===closest)));};
      track.addEventListener("scroll",()=>{if(!frame)frame=requestAnimationFrame(updateDots);},{passive:true});
      sheet.appendChild(dots);links[0].setAttribute("aria-current","true");
      const done=addText(sheet,"button","تم","primary full");done.type="button";done.addEventListener("click",closeSummary);
      modal.addEventListener("click",event=>{if(event.target===modal)closeSummary();});modal.appendChild(sheet);document.body.appendChild(modal);
    }
    summaryOpener=document.activeElement;
    modal.classList.add("open");
    // Focus the close button without moving the app's scroll position.
    modal.querySelector(".sheetHead button")?.focus({preventScroll:true});
  }
  function closeSummary() {
    $id("ejazatiUpdateSummary")?.classList.remove("open");
    try {localStorage.setItem(seenKey(),"1");} catch(_){}
    summaryOpener?.focus?.({preventScroll:true});
  }
  const summaryAttempted=new Set();
  function maybeSummary() {
    if(typeof session==="undefined" || !session?.user?.id || !profile?.id || $id("appView")?.classList.contains("hidden") || summaryAttempted.has(seenKey()))return;
    try { if(localStorage.getItem(seenKey())==="1"){summaryAttempted.add(seenKey());return;} }catch(_){}
    if(document.querySelector(".modal.open"))return;
    summaryAttempted.add(seenKey());
    openSummary();
  }

  function markInstalledVersions() {
    // Older updaters compare their own hard-coded versions; protect the actual installed build.
    try { for(const version of Object.keys(notes)) localStorage.setItem("ejazati:update-dismissed:"+version,String(Date.UTC(2999,0,1))); } catch(_){}
    const notice=$id("liveUpdateNoticeV1210");
    const version=notice?.textContent?.match(/v(\d+\.\d+\.\d+)/)?.[1];
    if(version && compare(version,VERSION)<=0)notice.remove();
  }

  function refresh() {
    shell();
    renderCanonicalHistory();
    markInstalledVersions();
    setTimeout(maybeSummary,260);
  }
  function boot() {
    style();shell();viewportBehavior();refresh();
    document.addEventListener("keydown",e=>{if(e.key==="Escape" && $id("ejazatiUpdateSummary")?.classList.contains("open"))closeSummary();});
  }
  if(typeof goPage==="function") {
    const oldGoPage=goPage;
    goPage=function goPageV130(id,btn){
      if(!$id(id))return;
      const result=oldGoPage(id,btn);
      const main=$id("appView")?.querySelector(":scope > main");
      if(main)main.scrollTop=0;
      return result;
    };
  }
  if(typeof render==="function") {
    const oldRender=render;
    render=function renderV130(){const result=oldRender();refresh();return result;};
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});
  else boot();
})();
