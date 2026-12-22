import { demoMcpAdapter } from "./integrations/demoMcpAdapter.js";

const STORAGE_KEY = "campus-meal-pass-demo-v1";
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const today = new Date();
const toISO = (date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const dateLabel = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-IN", { weekday:"short", day:"numeric", month:"short" });
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const freshState = () => ({ verified:false, studentName:"Student demo", email:"", idSuffix:"", pass:null, credits:0, meals:[], feedback:[], paused:false });
let state = loadState();
let selectedMealId = "meal-1";
let selectedSlot = "lunch";
let selectedStars = 5;
let pendingPlan = null;
let toastTimer;
let menuOptions = [];

function loadState(){
  try { return { ...freshState(), ...(JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")) }; }
  catch { return freshState(); }
}
function saveState(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function toast(message){ const el=$("#toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),2600); }
function navigate(tab){
  $$(".view").forEach(v=>v.classList.remove("active"));
  const target=$("#view-"+tab); if(target) target.classList.add("active");
  $$(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
  const labels={overview:"Overview",plans:"My meal pass",menu:"Pick a meal",deliveries:"Deliveries",feedback:"Feedback",ops:"Pilot operations"};
  $("#pageLabel").textContent=labels[tab]||"Overview";
  if(tab==="menu") renderMenu(); if(tab==="deliveries") renderDeliveries(); if(tab==="ops") renderOps(); if(tab==="plans") renderPass(); if(tab==="feedback") renderFeedback();
  window.scrollTo({top:0,behavior:"smooth"});
}
function openModal(id){ $("#"+id).hidden=false; }
function closeModals(){ $$(".modal-backdrop").forEach(m=>m.hidden=true); }
function updateProfile(){
  const label=state.verified?state.studentName:"Student demo";
  $("#profileName").textContent=label; $("#profileStatus").textContent=state.verified?"Campus verified · demo":"Not verified yet";
  $("#topProfile").textContent=(label.trim()[0]||"S").toUpperCase();
  $("#creditCount").textContent=state.credits; $("#menuCredits").textContent=state.credits;
  $("#nextStepMetric").textContent=state.credits>0?"Pick a meal":"Get started";
  $("#nextStepFoot").textContent=state.credits>0?"Use a credit for your next slot":"Activate a meal pass to book";
}
function renderUpcoming(){
  const host=$("#upcomingMeals");
  const upcoming=state.meals.filter(m=>m.status!=="Cancelled").sort((a,b)=>(a.date+a.slot).localeCompare(b.date+b.slot)).slice(0,2);
  if(!upcoming.length){host.className="empty-state compact";host.innerHTML='<div class="empty-illustration">🥣</div><strong>Your meal calendar is clear.</strong><p>Activate a pass and choose your first meal.</p><button class="btn btn-outline btn-small" data-go="plans">View meal passes</button>';return;}
  host.className="upcoming-list";
  host.innerHTML=upcoming.map(m=>`<div class="upcoming-item"><div class="upcoming-date"><strong>${escapeHTML(dateLabel(m.date).split(" ")[1]||"")}</strong><span>${escapeHTML(dateLabel(m.date).split(" ")[0]||"")}</span></div><div class="upcoming-copy"><strong>${escapeHTML(m.mealName)}</strong><span>${escapeHTML(m.slot.toUpperCase())} · ${m.slot==="lunch"?"12:45 PM":"7:45 PM"} · ${escapeHTML(m.dropPoint)}</span></div><span class="status-chip ${statusClass(m.status)}">${escapeHTML(m.status)}</span></div>`).join("");
}
function statusClass(status){return status==="Delivered"?"delivered":status==="Ready for collection"?"ready":"";}
function renderPass(){
  const host=$("#currentPassPanel");
  if(!state.pass){host.className="current-pass panel empty";host.innerHTML='<div><strong>No active meal pass yet</strong><p>Start with five meals. Your unused demo credits stay visible here.</p></div><button class="btn btn-outline btn-small" data-buy="starter">Try 5 meals · ₹400</button>';return;}
  host.className="current-pass panel";
  host.innerHTML=`<div><div class="eyebrow">ACTIVE PASS</div><strong>${escapeHTML(state.pass.name)} · ${state.credits} credits remaining</strong><p>Activated ${escapeHTML(state.pass.activatedLabel)} · ${state.paused?"Paused":"Ready to use"}</p></div><div style="display:flex;gap:8px;align-items:center"><span class="pass-status">${state.paused?"PAUSED":"ACTIVE"}</span><button class="btn btn-outline btn-small" id="pausePass">${state.paused?"Resume":"Pause"}</button></div>`;
  const pause=$("#pausePass"); if(pause) pause.addEventListener("click",()=>{state.paused=!state.paused;saveState();renderPass();toast(state.paused?"Meal pass paused.":"Meal pass resumed.");});
}
async function loadMenu(){ menuOptions=await demoMcpAdapter.searchMenu(); }
function renderMenu(){
  updateProfile();
  const host=$("#menuList");
  host.innerHTML=menuOptions.map(m=>`<article class="menu-card"><div class="menu-photo ${m.style}">${m.emoji}</div><div><h3>${escapeHTML(m.name)}</h3><p>${escapeHTML(m.description)}</p><div class="menu-meta"><span><i class="veg-dot"></i> Pure veg</span><span>${escapeHTML(m.calories)}</span><span>${escapeHTML(m.kitchen)}</span></div></div><div><div class="menu-price">₹${m.price}</div><button class="select-meal ${selectedMealId===m.id?"selected":""}" data-select-meal="${m.id}">${selectedMealId===m.id?"Selected":"Select meal"}</button></div></article>`).join("");
  const date=$("#mealDate"); if(!date.value) date.value=toISO(new Date(Date.now()+86400000));
  updateBookingSummary();
}
function updateBookingSummary(){ $("#collectionSummary").textContent=`Gate 1 · ${selectedSlot==="lunch"?"12:45 PM":"7:45 PM"}`; $("#menuCredits").textContent=state.credits; }
function buyPlan(type){
  if(!state.verified){pendingPlan=type;openModal("verifyModal");return;}
  pendingPlan=type;
  const isStarter=type==="starter";
  $("#confirmPlanName").textContent=isStarter?"Starter pass · 5 meals":"Monthly pass · 20 meals";
  $("#confirmPrice").textContent=isStarter?"₹400":"₹1,600";
  $("#confirmTitle").textContent=isStarter?"Start with five meals?":"Make everyday meals simpler?";
  $("#confirmCopy").textContent="This is a simulated checkout. No payment will be taken and no real food order will be placed.";
  $("#completePurchase").textContent=isStarter?"Activate 5 demo credits":"Activate 20 demo credits";
  openModal("confirmModal");
}
function completePurchase(){
  const isStarter=pendingPlan==="starter"; const credits=isStarter?5:20;
  const now=new Date();
  state.pass={name:isStarter?"Starter pass":"Monthly pass",activatedLabel:now.toLocaleDateString("en-IN",{day:"numeric",month:"short"}),validDays:isStarter?7:30};
  state.credits+=credits; state.paused=false; saveState(); closeModals(); updateProfile(); renderPass(); toast(`${credits} meal credits added in demo mode.`); pendingPlan=null;
}
async function bookMeal(){
  if(!state.verified){openModal("verifyModal");return;}
  if(state.paused){toast("Your pass is paused. Resume it to book a meal.");return;}
  if(state.credits<1){toast("You need meal credits. Choose a pass first.");navigate("plans");return;}
  const date=$("#mealDate").value||toISO(new Date(Date.now()+86400000));
  const duplicate=state.meals.find(m=>m.date===date&&m.slot===selectedSlot&&m.status!=="Cancelled");
  if(duplicate){toast("You already have a meal booked for this slot.");return;}
  const meal=menuOptions.find(m=>m.id===selectedMealId)||menuOptions[0];
  const response=await demoMcpAdapter.placeFoodOrder({mealId:meal.id,date,slot:selectedSlot});
  state.credits-=1;
  state.meals.push({id:response.orderId,mealId:meal.id,mealName:meal.name,kitchen:meal.kitchen,date,slot:selectedSlot,dropPoint:"Gate 1",status:"Booked",progress:0,createdAt:Date.now()});
  saveState();updateProfile();renderUpcoming();updateBookingSummary();toast("Meal booked. Your credit has been used.");navigate("deliveries");
}
function renderDeliveries(){
  const host=$("#deliveryList");
  const meals=[...state.meals].filter(m=>m.status!=="Cancelled").sort((a,b)=>b.createdAt-a.createdAt);
  if(!meals.length){host.innerHTML='<div class="panel empty-state"><div class="empty-illustration">🛵</div><strong>No meals booked yet.</strong><p>Choose a meal to see its campus hand-off journey here.</p><button class="btn btn-primary btn-small" data-go="menu">Pick a meal</button></div>';return;}
  host.innerHTML=meals.map(m=>`<article class="delivery-card"><div><div class="delivery-top"><div><div class="delivery-title">${escapeHTML(m.mealName)}</div><div class="delivery-meta">${escapeHTML(dateLabel(m.date))} · ${m.slot.toUpperCase()} · ${escapeHTML(m.kitchen)}</div></div><span class="status-chip ${statusClass(m.status)}">${escapeHTML(m.status)}</span></div><div class="delivery-progress">${[0,1,2,3].map(n=>`<span class="${m.progress>=n?"done":""}"></span>`).join("")}</div><div class="delivery-steps"><span>Booked</span><span>Kitchen prep</span><span>Ready at gate</span><span>Collected</span></div></div><div class="delivery-right"><span>COLLECTION POINT</span><strong>${escapeHTML(m.dropPoint)} · ${m.slot==="lunch"?"12:45 PM":"7:45 PM"}</strong><button class="btn btn-outline btn-small" data-advance="${m.id}">${m.progress>=3?"Completed":"Simulate next update →"}</button>${m.progress<2?`<button class="text-button" data-skip="${m.id}">Skip this meal</button>`:""}</div></article>`).join("");
}
function advanceMeal(id){
  const meal=state.meals.find(m=>m.id===id); if(!meal)return;
  meal.progress=Math.min(3,meal.progress+1);
  meal.status=["Booked","Kitchen preparing","Ready for collection","Delivered"][meal.progress];
  saveState();renderDeliveries();renderUpcoming();toast(meal.status==="Delivered"?"Marked as collected in demo mode.":`Status updated: ${meal.status}.`);
}
function skipMeal(id){
  const meal=state.meals.find(m=>m.id===id); if(!meal||meal.progress>=2){toast("This meal is past the demo skip cut-off.");return;}
  meal.status="Cancelled";state.credits+=1;saveState();updateProfile();renderDeliveries();renderUpcoming();toast("Meal skipped. One credit restored.");
}
function renderFeedback(){
  $("#feedbackCount").textContent=`${state.feedback.length} entries`;
  const host=$("#feedbackHistory");
  if(!state.feedback.length){host.className="empty-copy";host.textContent="No feedback yet. Your first rating will appear here.";return;}
  host.className="";host.innerHTML=state.feedback.map(f=>`<div class="feedback-entry"><div class="stars">${"★".repeat(f.stars)}${"☆".repeat(5-f.stars)}</div><div><strong style="font-size:10px">${escapeHTML(f.date)}</strong><p>${escapeHTML(f.text||"No written comment.")}</p></div></div>`).join("");
}
function submitFeedback(){
  const text=$("#feedbackText").value.trim();
  state.feedback.unshift({stars:selectedStars,text,date:new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})});
  saveState();$("#feedbackText").value="";selectedStars=5;$$('#starPicker button').forEach(b=>b.classList.toggle("selected",Number(b.dataset.star)<=5));renderFeedback();toast("Thanks. Your feedback was saved in the demo.");
}
function renderOps(){
  const meals=state.meals.filter(m=>m.status!=="Cancelled");
  const booked=meals.length; const lunch=meals.filter(m=>m.slot==="lunch").length; const dinner=meals.filter(m=>m.slot==="dinner").length;
  const delivered=meals.filter(m=>m.status==="Delivered").length;
  const avg=delivered?Math.round((delivered/50)*100):0;
  $("#opsMetrics").innerHTML=[{label:"DEMO BOOKINGS",value:booked,foot:"All active bookings"},{label:"LUNCH BATCH",value:lunch,foot:"Gate 1 · 12:45 PM"},{label:"DINNER BATCH",value:dinner,foot:"Gate 1 · 7:45 PM"},{label:"DELIVERED",value:delivered,foot:`${avg}% of 50-meal demo capacity`}].map(m=>`<div class="ops-metric"><span>${m.label}</span><strong>${m.value}</strong><small>${m.foot}</small></div>`).join("");
  const rows=[{slot:"Lunch · 12:45 PM",n:lunch,kitchen:"Campus Kitchen Co."},{slot:"Dinner · 7:45 PM",n:dinner,kitchen:"Aahar Tiffin Studio"}];
  $("#opsTable").innerHTML=`<table class="ops-table"><thead><tr><th>SLOT</th><th>BOOKINGS</th><th>DEMO CAPACITY</th><th>KITCHEN ALLOCATION</th><th>UTILISATION</th></tr></thead><tbody>${rows.map(r=>`<tr><td><strong>${r.slot}</strong></td><td>${r.n}</td><td>50</td><td>${r.kitchen}</td><td>${Math.round(r.n/50*100)}%</td></tr>`).join("")}</tbody></table>`;
}
function verifyStudent(event){
  event.preventDefault();
  state.verified=true;state.studentName=$("#studentName").value.trim();state.email=$("#studentEmail").value.trim();state.idSuffix=$("#studentIdLast4").value.trim().slice(-4);saveState();updateProfile();closeModals();toast("Campus status verified for this demo.");
  if(pendingPlan){const type=pendingPlan;pendingPlan=null;buyPlan(type);}
}
function resetDemo(){if(!confirm("Reset all Campus Meal Pass demo data on this browser?"))return;localStorage.removeItem(STORAGE_KEY);state=freshState();updateProfile();renderUpcoming();renderPass();renderMenu();renderDeliveries();renderFeedback();toast("Demo data reset.");navigate("overview");}

// Event delegation keeps navigation and dynamic cards simple.
document.addEventListener("click",(event)=>{
  const nav=event.target.closest("[data-tab]");if(nav){navigate(nav.dataset.tab);return;}
  const go=event.target.closest("[data-go]");if(go){navigate(go.dataset.go);return;}
  const buy=event.target.closest("[data-buy]");if(buy){buyPlan(buy.dataset.buy);return;}
  const close=event.target.closest("[data-close-modal]");if(close){closeModals();return;}
  const select=event.target.closest("[data-select-meal]");if(select){selectedMealId=select.dataset.selectMeal;renderMenu();return;}
  const advance=event.target.closest("[data-advance]");if(advance){advanceMeal(advance.dataset.advance);return;}
  const skip=event.target.closest("[data-skip]");if(skip){skipMeal(skip.dataset.skip);return;}
  const star=event.target.closest("[data-star]");if(star){selectedStars=Number(star.dataset.star);$$('#starPicker button').forEach(b=>b.classList.toggle("selected",Number(b.dataset.star)<=selectedStars));return;}
});
$$('[data-slot]').forEach(button=>button.addEventListener("click",()=>{selectedSlot=button.dataset.slot;$$('[data-slot]').forEach(b=>b.classList.toggle("active",b===button));updateBookingSummary();}));
$("#confirmBooking").addEventListener("click",bookMeal);
$("#completePurchase").addEventListener("click",completePurchase);
$("#verifyForm").addEventListener("submit",verifyStudent);
$("#submitFeedback").addEventListener("click",submitFeedback);
$("#opsToggle").addEventListener("click",()=>navigate("ops"));
$("#resetDemo").addEventListener("click",resetDemo);
$("#profileButton").addEventListener("click",()=>state.verified?toast("Student access is verified in demo mode."):openModal("verifyModal"));
$("#topProfile").addEventListener("click",()=>state.verified?toast("Student access is verified in demo mode."):openModal("verifyModal"));
$("#notifyButton").addEventListener("click",()=>toast("You're all caught up. Notifications are simulated."));

await loadMenu();
updateProfile();renderUpcoming();renderPass();renderMenu();renderDeliveries();renderFeedback();
