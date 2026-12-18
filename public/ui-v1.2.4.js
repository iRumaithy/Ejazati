(() => {
  const VERSION = "1.2.4";
  const UAE_TZ = "Asia/Dubai";

  const LEAVE_COLORS = {
    annual:    { name: "سنوية",       color: "#52c7ff", soft: "rgba(82,199,255,.16)" },
    sick:      { name: "مرضية",       color: "#b99cff", soft: "rgba(185,156,255,.16)" },
    emergency: { name: "اضطرارية",    color: "#ff776b", soft: "rgba(255,119,107,.16)" },
    unpaid:    { name: "بدون راتب",   color: "#93a4bd", soft: "rgba(147,164,189,.16)" },
    mission:   { name: "مهمة / دورة", color: "#51d5a7", soft: "rgba(81,213,167,.16)" },
    other:     { name: "أخرى",        color: "#ff86be", soft: "rgba(255,134,190,.16)" }
  };

  const yearNow = () => Number(new Intl.DateTimeFormat("en", {
    year: "numeric",
    timeZone: UAE_TZ
  }).format(new Date()));

  function monthName(index) {
    return (typeof MONTHS !== "undefined" && MONTHS[index])
      ? MONTHS[index]
      : ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"][index];
  }

  function injectStyles() {
    if (document.getElementById("ejazatiV124")) return;
    const style = document.createElement("style");
    style.id = "ejazatiV124";
    style.textContent = `
      .calDay.leave-annual{background:linear-gradient(145deg,rgba(82,199,255,.22),rgba(82,199,255,.055))!important;outline:1px solid rgba(82,199,255,.74)!important;color:#eaf9ff!important;font-weight:900!important}
      .calDay.leave-sick{background:linear-gradient(145deg,rgba(185,156,255,.22),rgba(185,156,255,.055))!important;outline:1px solid rgba(185,156,255,.72)!important;color:#f0eaff!important;font-weight:900!important}
      .calDay.leave-emergency{background:linear-gradient(145deg,rgba(255,119,107,.22),rgba(255,119,107,.055))!important;outline:1px solid rgba(255,119,107,.72)!important;color:#ffe9e6!important;font-weight:900!important}
      .calDay.leave-unpaid{background:linear-gradient(145deg,rgba(147,164,189,.20),rgba(147,164,189,.05))!important;outline:1px solid rgba(147,164,189,.62)!important;color:#eef2f8!important;font-weight:900!important}
      .calDay.leave-mission{background:linear-gradient(145deg,rgba(81,213,167,.20),rgba(81,213,167,.05))!important;outline:1px solid rgba(81,213,167,.68)!important;color:#e8fff7!important;font-weight:900!important}
      .calDay.leave-other{background:linear-gradient(145deg,rgba(255,134,190,.20),rgba(255,134,190,.05))!important;outline:1px solid rgba(255,134,190,.68)!important;color:#fff0f7!important;font-weight:900!important}

      .calDay .leaveTypeDot{
        position:absolute;
        right:5px;
        bottom:4px;
        width:6px;
        height:6px;
        border-radius:50%;
        box-shadow:0 0 9px currentColor;
      }

      .leaveLegendWrap{
        display:flex;
        flex-direction:column;
        gap:8px;
        width:100%;
      }
      .leaveLegendGroup{
        display:flex;
        align-items:center;
        gap:7px;
        flex-wrap:wrap;
      }
      .leaveLegendLabel{
        color:#f4e2b1;
        font-size:9px;
        font-weight:800;
        margin-left:2px;
      }
      .leaveLegendChip{
        display:inline-flex;
        align-items:center;
        gap:5px;
        font-size:8.8px;
        color:var(--muted);
        white-space:nowrap;
      }
      .leaveLegendChip i{
        width:8px;
        height:8px;
        border-radius:50%;
        display:inline-block;
      }

      .carryAutoHelp{
        display:block;
        margin-top:6px;
        color:var(--muted);
        font-size:9.5px;
        line-height:1.65;
      }
      .carryLiveNote{
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:8px;
        margin-top:7px;
        padding:7px 9px;
        border:1px solid rgba(217,182,95,.14);
        background:rgba(217,182,95,.05);
        border-radius:12px;
        color:#e9d595;
        font-size:9px;
      }

      .monthEventDot.leave-annual{background:#52c7ff!important}
      .monthEventDot.leave-sick{background:#b99cff!important}
      .monthEventDot.leave-emergency{background:#ff776b!important}
      .monthEventDot.leave-unpaid{background:#93a4bd!important}
      .monthEventDot.leave-mission{background:#51d5a7!important}
      .monthEventDot.leave-other{background:#ff86be!important}
    `;
    document.head.appendChild(style);
  }

  function getConsumptionForYear() {
    return EjazatiCore.consumption(leaves,ymd(TODAY),settings?.weekend_days||[6,0],holidays);
  }

  function setupCarryUI() {
    const carry = document.getElementById("carryBalance");
    const current = document.getElementById("currentBalanceInput");
    const expiry = document.getElementById("carryExpiry");
    if (!carry || !current) return;

    const carryField = carry.closest(".field");
    const expiryField = expiry?.closest(".field");

    if (carryField) {
      const label = carryField.querySelector("label");
      if (label) label.textContent = "الرصيد المرحّل";

      if (!carryField.querySelector(".carryAutoHelp")) {
        const help = document.createElement("small");
        help.className = "carryAutoHelp";
        help.textContent = "ينعكس المرحّل في رصيد السنة إذا كان صالحًا عند افتتاحها؛ راجع مقداره وتاريخ انتهائه.";
        carryField.appendChild(help);
      }

      if (!carryField.querySelector(".carryLiveNote")) {
        const note = document.createElement("div");
        note.className = "carryLiveNote";
        note.innerHTML = '<span>↪️ ينعكس مباشرة على الرصيد الحالي</span><b id="carryDeltaPreview">+0 يوم</b>';
        carryField.appendChild(note);
      }
    }

    if (expiryField) {
      const label = expiryField.querySelector("label");
      if (label) label.textContent = "انتهاء الرصيد المرحّل (اختياري)";

      if (!expiryField.querySelector(".carryAutoHelp")) {
        const help = document.createElement("small");
        help.className = "carryAutoHelp";
        help.textContent = "اترك هذا الحقل فارغًا إذا كان الرصيد المرحّل لا يملك تاريخ انتهاء.";
        expiryField.appendChild(help);
      }
    }

    // If there was no carried balance before, do not inherit an old/stale expiry date.
    if (expiry && Number(settings?.carried_balance || 0) === 0 && carry.dataset.v124ExpiryInit !== "1") {
      carry.dataset.v124ExpiryInit = "1";
      expiry.value = "";
    }

    // The existing rollover includes carry only when valid on January 1; avoid
    // subtracting a stale, expired prior-year carry that was not in this opening.
    const currentYear=yearNow();
    const carryOnOpening=(amount,expiryValue)=>Number(amount)>0 && (!expiryValue||expiryValue>=`${currentYear}-01-01`) ? Number(amount) : 0;
    carry.dataset.v124OriginalCarry = String(carryOnOpening(settings?.carried_balance,settings?.carry_expiry));
    current.dataset.v124ManualBase = String(totals().rawAvailable);
    current.dataset.v124ManuallyEdited = "0";
    const initialPreview=document.getElementById("carryDeltaPreview");
    if(initialPreview)initialPreview.textContent="+0 يوم";
    if (carry.dataset.v124Bound === "1") return;
    carry.dataset.v124Bound = "1";

    const currentCarry = () => {
      const amount=Number(carry.value||0);
      return amount>0 && (!expiry?.value||expiry.value>=`${yearNow()}-01-01`) ? amount : 0;
    };
    const recalc = () => {
      const manualBase = Number(current.dataset.v124ManualBase || 0);
      const delta = currentCarry() - Number(carry.dataset.v124OriginalCarry || 0);
      current.value = String(Math.max(0, Math.round(manualBase + delta)));
      const preview = document.getElementById("carryDeltaPreview");
      if (preview) preview.textContent = `${delta >= 0 ? "+" : ""}${delta} يوم`;
    };
    carry.addEventListener("input", recalc);
    expiry?.addEventListener("input",recalc);
    expiry?.addEventListener("change",recalc);
    current.addEventListener("input", () => {
      const delta = currentCarry() - Number(carry.dataset.v124OriginalCarry || 0);
      current.dataset.v124ManualBase = String(Number(current.value || 0) - delta);
      current.dataset.v124ManuallyEdited = "1";
    });
  }

  function effectiveHolidayMap() {
    const map = new Map();
    (Array.isArray(holidays) ? holidays : []).forEach((h) => {
      const old = map.get(h.holiday_date);
      if (!old || (old.status !== "confirmed" && h.status === "confirmed")) {
        map.set(h.holiday_date, h);
      }
    });
    return map;
  }

  function leaveForDate(date) {
    return (leaves || []).find((item) => pd(item.start_date) <= date && pd(item.end_date) >= date);
  }

  function renderLegend() {
    let legend = document.getElementById("uaeHolidayLegend");
    if (!legend) {
      const grid = document.getElementById("calGrid");
      if (!grid) return;
      legend = document.createElement("div");
      legend.id = "uaeHolidayLegend";
      legend.className = "calendarLegend";
      grid.after(legend);
    }

    const leaveChips = Object.entries(LEAVE_COLORS).map(([key, meta]) =>
      `<span class="leaveLegendChip"><i style="background:${meta.color}"></i>${meta.name}</span>`
    ).join("");

    legend.innerHTML = `
      <div class="leaveLegendWrap">
        <div class="leaveLegendGroup">
          <span class="leaveLegendLabel">أنواع الإجازات:</span>
          ${leaveChips}
        </div>
        <div class="leaveLegendGroup">
          <span class="leaveLegendLabel">العطل:</span>
          <span class="leaveLegendChip"><i style="background:var(--gold2)"></i>رسمية مؤكدة</span>
          <span class="leaveLegendChip"><i style="background:#f3ad63"></i>رسمية متوقعة</span>
          <span class="leaveLegendChip"><i style="background:var(--purple)"></i>خاصة</span>
        </div>
      </div>`;
  }

  function renderMonthEventsColored() {
    const box = document.getElementById("monthEventsV122");
    if (!box) return;

    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    const events = [];

    (Array.isArray(holidays) ? holidays : []).forEach((h) => {
      const d = pd(h.holiday_date);
      if (d.getFullYear() !== year || d.getMonth() !== month) return;
      const color = h.official
        ? (h.status === "confirmed" ? "var(--gold2)" : "#f3ad63")
        : "var(--purple)";
      events.push({
        sort: h.holiday_date,
        color,
        title: `${d.getDate()} ${monthName(d.getMonth())} : ${h.name}`,
        note: h.official ? (h.status === "confirmed" ? "عطلة رسمية مؤكدة" : "عطلة رسمية متوقعة") : "عطلة خاصة"
      });
    });

    (leaves || []).forEach((l) => {
      let s = pd(l.start_date);
      let e = pd(l.end_date);
      if (e < monthStart || s > monthEnd) return;

      const visibleStart = s < monthStart ? monthStart : s;
      const visibleEnd = e > monthEnd ? monthEnd : e;
      const meta = LEAVE_COLORS[l.leave_type] || LEAVE_COLORS.other;
      const range = visibleStart.getTime() === visibleEnd.getTime()
        ? `${visibleStart.getDate()} ${monthName(visibleStart.getMonth())}`
        : `${visibleStart.getDate()} ${monthName(visibleStart.getMonth())} – ${visibleEnd.getDate()} ${monthName(visibleEnd.getMonth())}`;

      events.push({
        sort: ymd(visibleStart),
        color: meta.color,
        title: `${range} : ${l.title || meta.name}`,
        note: meta.name
      });
    });

    events.sort((a, b) => a.sort.localeCompare(b.sort));

    box.innerHTML = `
      <div class="monthEventsTitle">
        <b>أحداث ${monthName(month)}</b>
        <span>${events.length ? `${events.length} أحداث` : "لا توجد أحداث"}</span>
      </div>
      ${events.length
        ? events.map((e) => `
          <div class="monthEvent">
            <i class="monthEventDot" style="background:${e.color}"></i>
            <div class="monthEventText"><b>${esc(e.title)}</b><small>${esc(e.note)}</small></div>
          </div>`).join("")
        : '<div class="monthEventsEmpty">لا توجد إجازات أو عطل مسجلة في هذا الشهر.</div>'}
    `;
  }

  renderCalendar = function renderCalendarV124() {
    const title = document.getElementById("monthTitle");
    const grid = document.getElementById("calGrid");
    if (!title || !grid) return;

    title.textContent = `${monthName(calDate.getMonth())} ${calDate.getFullYear()}`;

    let out = "";
    ["ح","ن","ث","ر","خ","ج","س"].forEach((label) => {
      out += `<div class="calLabel">${label}</div>`;
    });

    const first = new Date(calDate.getFullYear(), calDate.getMonth(), 1);
    const last = new Date(calDate.getFullYear(), calDate.getMonth() + 1, 0);
    for (let i = 0; i < first.getDay(); i++) out += '<div class="calDay empty"></div>';

    const hMap = effectiveHolidayMap();

    for (let dayNum = 1; dayNum <= last.getDate(); dayNum++) {
      const date = new Date(calDate.getFullYear(), calDate.getMonth(), dayNum);
      const key = ymd(date);
      const holiday = hMap.get(key);
      const leave = leaveForDate(date);

      let classes = isWeekend(date) ? " weekend" : "";
      const titles = [];
      let holidayDot = "";
      let leaveDot = "";

      if (holiday) {
        if (holiday.official && holiday.status === "confirmed") classes += " uaeConfirmed";
        else if (holiday.official) classes += " uaeExpectedV122";
        else classes += " customHoliday";
        holidayDot = '<span class="holidayDot"></span>';
        titles.push(holiday.name);
      }

      if (leave) {
        const type = LEAVE_COLORS[leave.leave_type] ? leave.leave_type : "other";
        const meta = LEAVE_COLORS[type];

        if (!holiday) classes += ` leave-${type}`;
        leaveDot = `<span class="leaveTypeDot" style="background:${meta.color};color:${meta.color}"></span>`;
        titles.push(leave.title || meta.name);
      }

      const titleAttr = titles.length ? ` title="${esc(titles.join(" • "))}"` : "";
      out += `<div class="calDay${classes}"${titleAttr}>${dayNum}${holidayDot}${leaveDot}</div>`;
    }

    grid.innerHTML = out;
    renderLegend();

    // Let v1.2.2 create the month-event container if it has not been created yet.
    if (!document.getElementById("monthEventsV122")) {
      const legend = document.getElementById("uaeHolidayLegend");
      if (legend) {
        const box = document.createElement("div");
        box.id = "monthEventsV122";
        box.className = "monthEvents";
        legend.after(box);
      }
    }
    renderMonthEventsColored();
  };

  const previousRenderSettings = typeof renderSettings === "function" ? renderSettings : null;
  if (previousRenderSettings) {
    renderSettings = function renderSettingsV124() {
      previousRenderSettings();
      setupCarryUI();
    };
  }

  let savingSettings=false;
  window.saveSettings = async function saveSettingsV124() {
    if(savingSettings)return;
    if(!window.EjazatiYear?.isCurrent())return toast("يلزم تحديث رصيد السنة قبل حفظ الإعدادات.");
    savingSettings=true;
    const uid=session.user.id,epoch=authEpoch,expectedYear=Number(settings.balance_year),updatedAt=settings.updated_at;
    const same=()=>epoch===authEpoch&&session?.user?.id===uid&&window.EjazatiYear?.isCurrent()&&yearNow()===expectedYear;
    try {
      const username=String(document.getElementById("accountUsername")?.value||profile?.username||"").trim().toLowerCase();
      const displayName=document.getElementById("displayName")?.value?.trim()||null;
      if(!/^[a-z0-9._-]{3,30}$/.test(username))return toast("تحقق من اسم المستخدم");
      const baseInput=document.getElementById("baseBalance"),carryInput=document.getElementById("carryBalance"),currentInput=document.getElementById("currentBalanceInput");
      const base=Number(baseInput?.value),newCarry=Number(carryInput?.value);
      const isManual=currentInput?.dataset.v124ManuallyEdited==="1";
      const targetCurrent=Number(currentInput?.value);
      if(!baseInput?.value||carryInput?.value===""||[base,newCarry].some(v=>!Number.isSafeInteger(v)||v<0||v>100000)||
          (isManual&&(currentInput.value===""||!Number.isSafeInteger(targetCurrent)||targetCurrent<0||targetCurrent>100000)))
        return toast("الرصيد يجب أن يكون عددًا صحيحًا من 0 إلى 100000");
      const expiryValue=document.getElementById("carryExpiry")?.value||null;
      if(expiryValue&&!EjazatiCore.validDate(expiryValue))return toast("تحقق من تاريخ انتهاء المرحّل");
      const weekendDays=(document.getElementById("weekendDays")?.value||"6,0").split(",").map(Number);
      EjazatiCore.weekdays(weekendDays);
      const oldCarry=window.EjazatiYear.carryForYear(settings,expectedYear);
      const eligibleCarry=window.EjazatiYear.carryForYear({carried_balance:newCarry,carry_expiry:expiryValue},expectedYear);
      const carryDelta=eligibleCarry-oldCarry;
      const oldOpening=Number(settings.year_opening_balance);
      const newOpening=oldOpening+carryDelta;
      if(!Number.isSafeInteger(newOpening)||newOpening<0||newOpening>200000)
        return toast("الرصيد الافتتاحي الناتج غير صالح؛ راجع الرصيد المرحّل");
      const consumption=EjazatiCore.consumption(leaves,ymd(TODAY),weekendDays,holidays);
      const naturalCurrent=newOpening-consumption.used-consumption.reserved;
      // A displayed zero may be clamped from a negative balance, not a manual edit.
      // Preserve the existing adjustment unless the user actually edits this field.
      const newAdjustment=isManual?targetCurrent-naturalCurrent:Number(settings.balance_adjustment||0);
      const profileRes=await client.from("ejazati_profiles").update({display_name:displayName,username,updated_at:new Date().toISOString()}).eq("id",uid);
      if(!same())return toast("تغير الحساب أو السنة أثناء الحفظ؛ أعد المحاولة.");
      if(profileRes.error)return toast(profileRes.error.code==="23505"?"اسم المستخدم مستخدم بالفعل":"تعذر حفظ الحساب");
      // Compare the exact year and previous update timestamp to prevent stale
      // settings from overwriting a rollover or another device's newer change.
      let query=client.from("ejazati_leave_settings").update({
        base_balance:base,carried_balance:newCarry,carry_expiry:expiryValue,weekend_days:weekendDays,
        year_opening_balance:newOpening,balance_adjustment:newAdjustment,updated_at:new Date().toISOString()
      }).eq("user_id",uid).eq("balance_year",expectedYear);
      if(updatedAt)query=query.eq("updated_at",updatedAt);
      const settingRes=await query.select("balance_year").maybeSingle();
      if(settingRes.error)return toast("تعذر حفظ إعدادات الإجازة");
      if(!settingRes.data){
        if(same())await loadData();
        return toast("تغيّر الرصيد على جهاز آخر أو بدأت سنة جديدة؛ أعد المحاولة بعد المزامنة.");
      }
      if(!same())return;
      profile.display_name=displayName;profile.username=username;
      const refreshed=await loadData();
      toast(refreshed===false?"تم حفظ الإعدادات؛ أعد المزامنة للتحقق من العرض.":"تم حفظ الإعدادات");
    }catch(_){toast("تعذر الحفظ؛ تحقق من الاتصال");}finally{savingSettings=false;}
  };

  function updateVersionUI() {
    document.querySelectorAll(".version").forEach((el) => {
      el.innerHTML = `إجازاتي · <strong>v${VERSION}</strong> · Cloud Sync`;
    });

    const changelog = document.getElementById("changelogList");
    if (changelog && !document.getElementById("changelogV124Local")) {
      const item = document.createElement("div");
      item.className = "changelogItem";
      item.id = "changelogV124Local";
      item.innerHTML = `
        <h4><span>v${VERSION}</span><span class="sourceBadge confirmed">الحالي</span></h4>
        <p>إضافة لون مستقل لكل نوع من أنواع الإجازات في التقويم.
الرصيد المرحّل يُضاف تلقائيًا إلى الرصيد الحالي عند حفظه.
تاريخ انتهاء الرصيد المرحّل أصبح اختياريًا بالكامل.</p>`;
      changelog.prepend(item);
    }
  }

  if (typeof render === "function") {
    const previousRender = render;
    render = function renderV124() {
      previousRender();
      setupCarryUI();
      renderCalendar();
      updateVersionUI();
    };
  }

  injectStyles();
})();
