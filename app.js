import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, updateProfile, signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  getFirestore, collection, addDoc, getDocs, doc, updateDoc,
  deleteDoc, query, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
const configReady = firebaseConfig.apiKey !== "PASTE_API_KEY_HERE" &&
  firebaseConfig.projectId !== "PASTE_PROJECT_ID_HERE";

$("year").textContent = new Date().getFullYear();
let app, auth, db, currentUser = null, medicines = [], editingId = null, mode = "login";
let language = localStorage.getItem("mediguard-language") || "en";

const translations = {
  en: { login:"Login", create:"Create account", name:"Full name", dashboard:"Medicine dashboard",
    total:"Total medicines", soon:"Expiring in 30 days", expired:"Expired", safe:"Currently safe",
    inventory:"Your medicines", add:"Add medicine", save:"Save medicine", search:"Search medicine name or batch",
    all:"All statuses", noRecords:"No medicines yet. Add your first medicine.", expiredTag:"Expired",
    soonTag:"Expiring soon", safeTag:"Safe", edit:"Edit", remove:"Delete", confirm:"Delete this medicine record?",
    saved:"Medicine saved.", updated:"Medicine updated.", deleted:"Medicine deleted.",
    loginError:"Please check your details and try again.", config:"First add your Firebase web configuration in firebase-config.js.",
    permission:"Browser notification permission: ", expToday:"Expires today", days:"days left", export:"Export CSV" },
  kn: { login:"ಲಾಗಿನ್", create:"ಖಾತೆ ರಚಿಸಿ", name:"ಪೂರ್ಣ ಹೆಸರು", dashboard:"ಔಷಧಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    total:"ಒಟ್ಟು ಔಷಧಿಗಳು", soon:"30 ದಿನಗಳಲ್ಲಿ ಅವಧಿ ಮುಗಿಯುವವು", expired:"ಅವಧಿ ಮುಗಿದವು", safe:"ಸುರಕ್ಷಿತ",
    inventory:"ನಿಮ್ಮ ಔಷಧಿಗಳು", add:"ಔಷಧಿ ಸೇರಿಸಿ", save:"ಉಳಿಸಿ", search:"ಔಷಧಿ ಹೆಸರು ಅಥವಾ ಬ್ಯಾಚ್ ಹುಡುಕಿ",
    all:"ಎಲ್ಲಾ ಸ್ಥಿತಿಗಳು", noRecords:"ಇನ್ನೂ ಔಷಧಿಗಳಿಲ್ಲ. ಮೊದಲ ಔಷಧಿಯನ್ನು ಸೇರಿಸಿ.", expiredTag:"ಅವಧಿ ಮುಗಿದಿದೆ",
    soonTag:"ಅವಧಿ ಶೀಘ್ರದಲ್ಲೇ ಮುಗಿಯುತ್ತದೆ", safeTag:"ಸುರಕ್ಷಿತ", edit:"ತಿದ್ದು", remove:"ಅಳಿಸಿ",
    confirm:"ಈ ಔಷಧಿ ದಾಖಲೆಯನ್ನು ಅಳಿಸಬೇಕೇ?", saved:"ಔಷಧಿ ಉಳಿಸಲಾಗಿದೆ.", updated:"ಔಷಧಿ ನವೀಕರಿಸಲಾಗಿದೆ.",
    deleted:"ಔಷಧಿ ಅಳಿಸಲಾಗಿದೆ.", loginError:"ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    config:"ಮೊದಲು firebase-config.js ನಲ್ಲಿ Firebase ವೆಬ್ ಕಾನ್ಫಿಗರೇಶನ್ ಸೇರಿಸಿ.",
    permission:"ಬ್ರೌಸರ್ ಅಧಿಸೂಚನೆ ಅನುಮತಿ: ", expToday:"ಇಂದು ಅವಧಿ ಮುಗಿಯುತ್ತದೆ", days:"ದಿನಗಳು ಬಾಕಿ", export:"CSV ಡೌನ್‌ಲೋಡ್" }
};

function t(key) { return translations[language][key] || translations.en[key] || key; }
function setMessage(id, msg, error=false) { const el=$(id); el.textContent=msg; el.className="message "+(error?"error":"success"); }
function dateOnly(value) { return new Date(`${value}T00:00:00`); }
function daysUntil(value) {
  const now = new Date(); now.setHours(0,0,0,0);
  return Math.ceil((dateOnly(value)-now)/86400000);
}
function statusOf(m) {
  const days=daysUntil(m.expiryDate);
  if (days < 0) return "expired";
  if (days <= 30) return "soon";
  return "safe";
}
function safeText(value="") {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}

function applyLanguage() {
  $("languageSelect").value=language;
  $("loginTab").textContent=t("login"); $("registerTab").textContent=t("create");
  $("welcomeTitle").textContent=t("dashboard"); $("inventoryTitle").textContent=t("inventory");
  $("addTitle").textContent=t("add"); $("saveMedicineBtn").textContent=t("save");
  $("searchInput").placeholder=t("search"); $("exportBtn").textContent=t("export");
  $("statusFilter").options[0].text=t("all");
  renderMedicines();
}
$("languageSelect").addEventListener("change", e => {
  language=e.target.value; localStorage.setItem("mediguard-language",language); applyLanguage();
});
$("loginTab").addEventListener("click",()=>setMode("login"));
$("registerTab").addEventListener("click",()=>setMode("register"));
function setMode(next) {
  mode=next; $("loginTab").classList.toggle("active",mode==="login");
  $("registerTab").classList.toggle("active",mode==="register");
  $("nameLabel").classList.toggle("hidden",mode==="login");
  $("fullName").required=mode==="register";
  $("authSubmit").textContent=t(mode==="login"?"login":"create");
  $("password").autocomplete=mode==="login"?"current-password":"new-password";
}

if (!configReady) {
  setMessage("authMessage", t("config"), true);
} else {
  app=initializeApp(firebaseConfig); auth=getAuth(app); db=getFirestore(app);
  onAuthStateChanged(auth, async user => {
    currentUser=user;
    $("authSection").classList.toggle("hidden",!!user);
    $("appSection").classList.toggle("hidden",!user);
    $("logoutBtn").classList.toggle("hidden",!user);
    if(user) {
      $("userEmail").textContent=user.email || "";
      await loadMedicines();
    } else {
      medicines=[]; renderMedicines();
    }
  });
}

$("authForm").addEventListener("submit", async e => {
  e.preventDefault();
  if(!configReady) return setMessage("authMessage",t("config"),true);
  const email=$("email").value.trim(), password=$("password").value;
  try {
    if(mode==="register") {
      const credential=await createUserWithEmailAndPassword(auth,email,password);
      await updateProfile(credential.user,{displayName:$("fullName").value.trim()});
    } else await signInWithEmailAndPassword(auth,email,password);
    $("authForm").reset(); setMessage("authMessage","");
  } catch(err) { setMessage("authMessage",friendlyError(err),true); }
});
$("logoutBtn").addEventListener("click",()=>signOut(auth));
function friendlyError(err) {
  const map={"auth/email-already-in-use":"This email is already registered.",
    "auth/invalid-email":"Enter a valid email address.","auth/weak-password":"Use a password with at least 6 characters.",
    "auth/invalid-credential":"Email or password is incorrect.","auth/network-request-failed":"Check your internet connection."};
  return map[err.code] || err.message || t("loginError");
}
function medicinesRef() { return collection(db,"users",currentUser.uid,"medicines"); }
async function loadMedicines() {
  try {
    const snapshot=await getDocs(query(medicinesRef(),orderBy("expiryDate","asc")));
    medicines=snapshot.docs.map(d=>({id:d.id,...d.data()})); renderMedicines(); checkExpiryAlerts();
  } catch(err) { setMessage("medicineMessage","Could not load records: "+err.message,true); }
}
$("medicineForm").addEventListener("submit",async e=>{
  e.preventDefault(); if(!currentUser) return;
  const record={name:$("medicineName").value.trim(),batch:$("batchNumber").value.trim(),
    quantity:Number($("quantity").value),expiryDate:$("expiryDate").value,
    notes:$("notes").value.trim(),updatedAt:serverTimestamp()};
  if(!record.name || !record.expiryDate || !Number.isFinite(record.quantity) || record.quantity<0) return;
  try {
    if(editingId) await updateDoc(doc(db,"users",currentUser.uid,"medicines",editingId),record);
    else await addDoc(medicinesRef(),{...record,createdAt:serverTimestamp()});
    resetMedicineForm(); await loadMedicines(); setMessage("medicineMessage",t(editingId?"updated":"saved"));
  } catch(err) { setMessage("medicineMessage","Save failed: "+err.message,true); }
});
function resetMedicineForm() {
  editingId=null; $("medicineForm").reset(); $("quantity").value=1;
  $("saveMedicineBtn").textContent=t("save"); $("cancelEditBtn").classList.add("hidden");
}
$("cancelEditBtn").addEventListener("click",resetMedicineForm);
$("medicineList").addEventListener("click",async e=>{
  const button=e.target.closest("button[data-action]"); if(!button) return;
  const item=medicines.find(m=>m.id===button.dataset.id); if(!item) return;
  if(button.dataset.action==="edit") {
    editingId=item.id; $("medicineName").value=item.name; $("batchNumber").value=item.batch||"";
    $("quantity").value=item.quantity; $("expiryDate").value=item.expiryDate; $("notes").value=item.notes||"";
    $("saveMedicineBtn").textContent="Update medicine"; $("cancelEditBtn").classList.remove("hidden");
    window.scrollTo({top:0,behavior:"smooth"});
  } else if(button.dataset.action==="delete" && confirm(t("confirm"))) {
    try { await deleteDoc(doc(db,"users",currentUser.uid,"medicines",item.id)); await loadMedicines(); setMessage("medicineMessage",t("deleted")); }
    catch(err) { setMessage("medicineMessage",err.message,true); }
  }
});
$("searchInput").addEventListener("input",renderMedicines);
$("statusFilter").addEventListener("change",renderMedicines);
function renderMedicines() {
  const queryText=($("searchInput")?.value||"").toLowerCase();
  const filter=$("statusFilter")?.value||"all";
  const filtered=medicines.filter(m=>(m.name+" "+(m.batch||"")).toLowerCase().includes(queryText) &&
    (filter==="all"||statusOf(m)===filter));
  const counts={expired:0,soon:0,safe:0};
  medicines.forEach(m=>counts[statusOf(m)]++);
  $("totalCount").textContent=medicines.length; $("expiredCount").textContent=counts.expired;
  $("soonCount").textContent=counts.soon; $("safeCount").textContent=counts.safe;
  if(!filtered.length) { $("medicineList").innerHTML=`<div class="empty-state">${medicines.length?t("noRecords"):"No medicines yet. Add your first medicine."}</div>`; return; }
  $("medicineList").innerHTML=filtered.map(m=>{
    const status=statusOf(m), days=daysUntil(m.expiryDate);
    const detail=days<0?`${Math.abs(days)} days past expiry`:days===0?t("expToday"):`${days} ${t("days")}`;
    const label=status==="expired"?t("expiredTag"):status==="soon"?t("soonTag"):t("safeTag");
    return `<article class="medicine-item"><div class="medicine-info"><div class="medicine-title">${safeText(m.name)}</div>
      <div class="medicine-meta">Batch: ${safeText(m.batch||"—")} · Qty: ${safeText(m.quantity)} · Expires: ${safeText(m.expiryDate)}</div>
      ${m.notes?`<div class="medicine-meta">${safeText(m.notes)}</div>`:""}
      <div class="medicine-meta">${safeText(detail)}</div></div>
      <div class="medicine-actions"><span class="status ${status}">${label}</span>
      <button class="small-button" data-action="edit" data-id="${m.id}">${t("edit")}</button>
      <button class="small-button danger-text" data-action="delete" data-id="${m.id}">${t("remove")}</button></div></article>`;
  }).join("");
}
function checkExpiryAlerts() {
  if(!("Notification" in window) || Notification.permission!=="granted") return;
  medicines.filter(m=>daysUntil(m.expiryDate)>=0 && daysUntil(m.expiryDate)<=7)
    .forEach(m=>new Notification("MediGuard expiry reminder",{body:`${m.name} expires in ${daysUntil(m.expiryDate)} day(s).`}));
}
$("notifyBtn").addEventListener("click",async()=>{
  if(!("Notification" in window)) return alert("Notifications are not supported in this browser.");
  const permission=await Notification.requestPermission();
  alert(t("permission")+permission);
  if(permission==="granted") checkExpiryAlerts();
});
$("exportBtn").addEventListener("click",()=>{
  const rows=[["Name","Batch","Quantity","Expiry date","Notes","Status"],...medicines.map(m=>[m.name,m.batch||"",m.quantity,m.expiryDate,m.notes||"",statusOf(m)])];
  const csv=rows.map(row=>row.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a"); a.href=url; a.download="mediguard-medicines.csv"; a.click(); URL.revokeObjectURL(url);
});
applyLanguage();
