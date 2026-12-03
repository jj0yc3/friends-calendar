(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const API = (window.APP_CONFIG?.API_URL || "").trim();
  const state = { name:"", pin:"", year:new Date().getFullYear(), month:new Date().getMonth(), data:{availability:[],events:[],members:[]} };
  const pad = n => String(n).padStart(2,"0");
  const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const monthKey = () => `${state.year}-${pad(state.month+1)}`;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const typeLabel = t => ({birthday:"生日",anniversary:"紀念日",meetup:"聚會",other:"其他"}[t] || "其他");

  function setStatus(msg, type="") { $("status").textContent=msg; $("status").className=`status ${type}`; }
  function api(action, payload={}) {
    return new Promise((resolve,reject) => {
      if (!API || API.includes("PASTE_YOUR")) return reject(new Error("尚未設定 Apps Script API 網址，請先完成 README 部署步驟。"));
      const callback = "fc_cb_" + Math.random().toString(36).slice(2);
      const params = new URLSearchParams({action, name:state.name, pin:state.pin, callback});
      if (Object.keys(payload).length) params.set("payload", JSON.stringify(payload));
      const script = document.createElement("script");
      const timer = setTimeout(() => finish(new Error("連線逾時，請稍後重試。")), 20000);
      function finish(err, value) {
        clearTimeout(timer); delete window[callback]; script.remove();
        err ? reject(err) : resolve(value);
      }
      window[callback] = result => {
        if (!result || !result.ok) return finish(new Error(result?.error || "資料讀取失敗。"));
        finish(null, result.data);
      };
      script.onerror = () => finish(new Error("無法連線到 Google Sheets，請檢查部署網址及網路。"));
      script.src = API + (API.includes("?") ? "&" : "?") + params.toString();
      document.body.appendChild(script);
    });
  }

  function currentUserDates() {
    return new Set(state.data.availability.filter(x=>x.name===state.name && x.date.startsWith(monthKey())).map(x=>x.date));
  }
  function render() {
    $("monthLabel").textContent = `${state.year} 年 ${state.month+1} 月`;
    const first = new Date(state.year,state.month,1).getDay();
    const total = new Date(state.year,state.month+1,0).getDate();
    const mine = currentUserDates();
    const availByDate = {};
    state.data.availability.forEach(x => { (availByDate[x.date] ||= new Set()).add(x.name); });
    const eventsByDate = {};
    state.data.events.forEach(x => { (eventsByDate[x.date] ||= []).push(x); });
    const cells = [];
    for(let i=0;i<first;i++) cells.push('<div class="day empty"></div>');
    for(let day=1;day<=total;day++){
      const date = `${monthKey()}-${pad(day)}`;
      const people = availByDate[date] || new Set();
      const ev = eventsByDate[date] || [];
      const isMine=mine.has(date), count=people.size;
      const popular=count>0 && count>=Math.max(2,Math.ceil((state.data.members.length||2)*.6));
      const today=date===dateKey(new Date());
      cells.push(`<button class="day ${isMine?"mine":""} ${popular?"popular":""} ${today?"today":""}" data-date="${date}" title="${esc([...people].join("、"))}">
        <span class="num">${day}</span>${count?`<span class="count">${count} 人有空</span>`:""}
        ${ev.slice(0,1).map(e=>`<span class="event-mark">${esc(typeLabel(e.type))} · ${esc(e.title)}</span>`).join("")}
      </button>`);
    }
    $("calendar").innerHTML=cells.join("");
    $("calendar").querySelectorAll("[data-date]").forEach(btn=>btn.addEventListener("click",()=>{
      const d=btn.dataset.date; const s=currentUserDates();
      s.has(d)?s.delete(d):s.add(d);
      state.data.availability=state.data.availability.filter(x=>!(x.name===state.name&&x.date.startsWith(monthKey())));
      s.forEach(date=>state.data.availability.push({name:state.name,date}));
      render();
    }));
    renderRecommendations(availByDate);
    renderEvents();
    renderPeople(availByDate);
  }

  function renderRecommendations(availByDate) {
    const allNames=state.data.members.map(m=>m.name);
    const total=allNames.length;
    const dates=Object.keys(availByDate).filter(d=>d.startsWith(monthKey()));
    const scored=dates.map(date=>({date,names:[...availByDate[date]],count:availByDate[date].size}))
      .sort((a,b)=>b.count-a.count || a.date.localeCompare(b.date));
    const full=scored.filter(x=>total>0&&x.count>=total);
    const chosen=(full.length?full:scored).slice(0,3);
    $("recommendations").innerHTML=chosen.length?chosen.map((x,i)=>{
      const d=new Date(x.date+"T00:00:00");
      const label=`${d.getMonth()+1}/${d.getDate()}（${"日一二三四五六"[d.getDay()]}）`;
      return `<div class="recommendation ${i===0?"best":""}"><div><strong>${i===0?"✦ ":""}${label}</strong><small>${esc(x.names.join("、"))}</small></div><span class="score">${x.count}/${total||"?"} 人</span></div>`;
    }).join(""):`<p class="muted small">目前還沒有人填寫這個月的空閒時間，邀請朋友一起勾選吧！</p>`;
  }
  function renderEvents() {
    const items=state.data.events.filter(e=>e.date.startsWith(monthKey())).sort((a,b)=>a.date.localeCompare(b.date));
    $("eventList").innerHTML=items.length?items.map(e=>`<div class="event-item"><div><strong>${esc(e.title)}</strong><small>${e.date} · ${typeLabel(e.type)} · ${esc(e.createdBy||"")}</small></div>${e.createdBy===state.name?`<button data-delete="${esc(e.id)}" title="刪除">×</button>`:""}</div>`).join(""):`<p class="muted small">這個月還沒有重要日期。</p>`;
    $("eventList").querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("確定刪除這筆日期嗎？"))return;try{await api("deleteEvent",{id:b.dataset.delete});await refresh();}catch(e){alert(e.message);}}));
  }
  function renderPeople(availByDate) {
    const monthRows=state.data.availability.filter(x=>x.date.startsWith(monthKey()));
    const counts={}; monthRows.forEach(x=>counts[x.name]=(counts[x.name]||0)+1);
    $("peopleSummary").innerHTML=state.data.members.map(m=>`<div class="person-card"><strong>${esc(m.name)}</strong><span>已標記 ${counts[m.name]||0} 天有空</span></div>`).join("") || '<p class="muted small">尚無成員資料。</p>';
  }
  async function refresh() { state.data=await api("getData",{month:monthKey()}); render(); }

  $("joinBtn").addEventListener("click",async()=>{
    state.name=$("nameInput").value.trim(); state.pin=$("pinInput").value.trim();
    if(!state.name||!state.pin){setStatus("請填寫暱稱及群組通關碼。","error");return;}
    $("joinBtn").disabled=true; setStatus("正在連線…");
    try{await api("join");localStorage.setItem("fc_name",state.name);localStorage.setItem("fc_pin",state.pin);await refresh();$("workspace").classList.remove("hidden");setStatus(`歡迎加入，${state.name}！`,"success");$("workspace").scrollIntoView({behavior:"smooth"});}
    catch(e){setStatus(e.message,"error");}
    finally{$("joinBtn").disabled=false;}
  });
  $("saveAvailability").addEventListener("click",async()=>{
    const dates=[...currentUserDates()];
    try{await api("saveAvailability",{month:monthKey(),dates});await refresh();setStatus("你的空閒時間已更新！","success");}
    catch(e){alert(e.message);}
  });
  $("prevMonth").addEventListener("click",async()=>{state.month--;if(state.month<0){state.month=11;state.year--;}try{await refresh();}catch(e){alert(e.message);}});
  $("nextMonth").addEventListener("click",async()=>{state.month++;if(state.month>11){state.month=0;state.year++;}try{await refresh();}catch(e){alert(e.message);}});
  $("refreshBtn").addEventListener("click",async()=>{try{await refresh();}catch(e){alert(e.message);}});
  $("eventForm").addEventListener("submit",async e=>{
    e.preventDefault();const title=$("eventTitle").value.trim(),date=$("eventDate").value,type=$("eventType").value;
    if(!title||!date)return;
    try{await api("addEvent",{title,date,type});$("eventTitle").value="";await refresh();}
    catch(err){alert(err.message);}
  });
  $("leaveBtn").addEventListener("click",()=>{localStorage.removeItem("fc_name");localStorage.removeItem("fc_pin");$("workspace").classList.add("hidden");window.scrollTo({top:0,behavior:"smooth"});});
  const savedName=localStorage.getItem("fc_name"),savedPin=localStorage.getItem("fc_pin");
  if(savedName)$("nameInput").value=savedName;if(savedPin)$("pinInput").value=savedPin;
})();