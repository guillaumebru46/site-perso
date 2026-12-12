const $=id=>document.getElementById(id);
const key="gb-projet-preview-v1";
const dates=["Au plus vite, demain si je peux","Dans les trois prochains mois","Plus tard","Je ne sais pas encore"];
const questions=["Qu’est-ce que tu ne veux plus avoir à faire pour que tout rentre dans le budget ?","Combien te faudrait-il de plus chaque mois pour que ça change vraiment ?","Si tu trouvais une activité compatible avec ton travail, quand aimerais-tu commencer ?"];
// Preserve the Notion field order: project, pain, timing, monthly target.
let d;try{d=JSON.parse(localStorage.getItem(key))}catch{}
if(!d||d.version<2||!d.version)d={version:3,id:crypto.randomUUID(),rev:0,step:0,a:["","","",""],details:["","","",""],source:(new URLSearchParams(location.search).get("utm_content")||"direct").slice(0,80),consent:false,phone:"",firstName:"",lastName:"",identified:false,finished:false,opened:false,rate:""};
if(d.version===2){
 d.version=3;d.rate="";
 d.step=d.identified&&d.a[1].trim()?(readAmount({value:d.a[3]})?2:1):0;
 d.finished=Boolean(d.finished&&d.step===2&&d.a[2]);
}
if(d.a[2]&&!dates.includes(d.a[2]))dates.push(d.a[2]);
const numberFr=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
function readAmount(input){
 const raw=input.value.trim().replace(/[\s\u202f]/g,"").replace(",",".");
 if(!/^\d+(?:\.\d{1,2})?$/.test(raw))return null;
 const n=Number(raw);
 return Number.isFinite(n)&&n>0&&n<=Number.MAX_SAFE_INTEGER/375?n:null;
}
const meterFrames=new WeakMap();
function displayMeter(node,value,suffix){
 cancelAnimationFrame(meterFrames.get(node));
 if(value===null){node.textContent="—";delete node.dataset.value;return}
 const start=Number(node.dataset.value)||0;
 const t0=performance.now(),reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
 function paint(t){
  const progress=reduced?1:Math.min(1,Math.max(0,(t-t0)/360));
  const current=progress===1?value:start+(value-start)*(1-(1-progress)**3);
  node.dataset.value=String(current);
  node.textContent=numberFr.format(current)+suffix;
  if(progress<1)meterFrames.set(node,requestAnimationFrame(paint));
 }
 paint(t0);
}
const num=value=>readAmount({value});
function validID(){return Boolean(d.firstName.trim()&&d.lastName.trim()&&/^\+?\d{9,15}$/.test(d.phone.replace(/[ ().-]/g,"")))}
function valid(n){return [!!d.a[1].trim(),!!num(d.a[3])&&(!d.rate.trim()||!!num(d.rate)),dates.includes(d.a[2])][n]}
let timer,stored=false,pending;
function local(){try{localStorage.setItem(key,JSON.stringify(d));stored=true}catch{stored=false}}
async function sync(){
 clearTimeout(timer);
 const rev=d.rev;if(!rev)return;
 // Rien ne part vers Notion tant que prénom, nom et téléphone ne sont pas valides.
 if(!validID()){if(d.rev===rev){$("status").textContent=stored?"Brouillon conservé sur cet appareil.":"";$("retry").hidden=true}return}
 try{
 const res=await fetch("https://guillaume-bru-mon-projet.guillaume-bru46.chatgpt.site/draft",{credentials:"omit",method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify(d),keepalive:true});
 if(!res.ok)throw Error();
 if(d.rev===rev){$("status").textContent="Brouillon enregistré.";$("retry").hidden=true}
 }catch{
 if(d.rev===rev){$("status").textContent="Transmission impossible. "+(stored?"Brouillon conservé sur cet appareil.":"Garde cette page ouverte.");$("retry").hidden=false}
 }
}
function save(now=false){
 d.details[3]=d.rate.trim()?"Taux horaire net saisi : "+d.rate+" €/h":"";
 d.rev++;local();$("status").textContent="Enregistrement…";$("retry").hidden=true;clearTimeout(timer);
 if(now)sync();else timer=setTimeout(sync,400);
}
$("retry").onclick=sync;
document.addEventListener("visibilitychange",()=>{if(document.hidden&&d.rev)sync()});window.addEventListener("online",sync);
function show(view){
 for(const id of ["landing","identity","formArea","end","booking"])$(id).hidden=view!==id;
 document.body.classList.toggle("flow",view!=="landing");$("save").hidden=view==="landing";
 if(view==="landing"&&d.rev)document.querySelectorAll("[data-start]").forEach(b=>b.textContent=d.finished?"Revoir mon bilan":"Reprendre mon bilan");
 window.scrollTo(0,0);
}
$("home").onclick=()=>{pending=null;show("landing")};
function identity(){
 show("identity");
 for(const k of ["firstName","lastName","phone"]){
  $(k).value=d[k];$(k).oninput=()=>{d[k]=$(k).value;$(k).setCustomValidity("");d.identified=false;d.finished=false;d.step=0;save()};
 }
 $("allowContact").checked=d.consent;
 $("allowContact").onchange=()=>{d.consent=$("allowContact").checked;save(true)};
}
$("contactForm").onsubmit=e=>{
 e.preventDefault();
 for(const k of ["firstName","lastName","phone"])d[k]=$(k).value;
 if(!validID()){const f=!d.firstName.trim()?$("firstName"):!d.lastName.trim()?$("lastName"):$("phone");f.setCustomValidity("Vérifie ce champ pour continuer.");f.reportValidity();return}
 if(pending){[d.a[3],d.rate]=pending;pending=null}
 d.identified=true;d.step=0;d.finished=false;save(true);draw();
};
function draw(){
 const n=d.step;show("formArea");
 $("count").textContent="Question "+(n+1)+" sur 3";$("progress").style.width=(n+1)*100/3+"%";$("question").textContent=questions[n];$("question").focus({preventScroll:true});
 const box=$("body");box.replaceChildren();
 const add=(tag,txt,parent=box)=>{let el=document.createElement(tag);el.textContent=txt;parent.append(el);return el};
 const check=()=>{$("next").disabled=!valid(n)};
 const change=()=>{check();save()};
 if(n===0){
 add("p","Raconte-moi la dernière fois que ça t’est arrivé. Une phrase suffit.");
 const el=add("textarea","");el.setAttribute("aria-labelledby","question");el.maxLength=1200;el.value=d.a[1];el.placeholder="J’en ai assez de…";el.oninput=()=>{d.a[1]=el.value;change()};
 const h=add("details","");add("summary","Besoin d’une idée ?",h);add("p","Pense à une sortie que tu as refusée, à un départ que tu as décalé ou à un imprévu qui t’a fait revoir tes plans. Tu peux aussi utiliser la dictée de ton clavier.",h);
 }
 if(n===1){
 for(let j=0;j<2;j++){const l=add("label",j?"Ton taux horaire net en €/h (facultatif)":"Ton objectif en € par mois");
 const el=add("input","",l);el.inputMode="decimal";el.maxLength=10;el.placeholder=j?"Ex. 16":"Ex. 400";el.value=j?d.rate:d.a[3];el.oninput=()=>{if(j)d.rate=el.value;else d.a[3]=el.value;change()}}
 add("p","Indique des montants positifs, avec deux décimales au maximum. Tu peux laisser le taux horaire vide.").className="small";
 }
 if(n===2)for(let value of dates){
 let el=add("button",value);el.className="option";el.setAttribute("aria-pressed",value===d.a[2]);
 el.onclick=()=>{d.a[2]=value;for(const o of box.children)o.setAttribute("aria-pressed",o===el);change()};
 }
 $("next").textContent=n===2?"Voir mon bilan":"Continuer";check();
 if(!matchMedia("(prefers-reduced-motion: reduce)").matches)$("screen").animate([{opacity:.35,transform:"translateY(8px)"},{opacity:1,transform:"translateY(0)"}],250);
}
$("next").onclick=()=>{if(!valid(d.step))return;if(d.step===2){d.finished=true;save(true);finish()}else{d.step++;save(true);draw()}};
$("back").onclick=()=>{if(d.step){d.step--;save(true);draw()}else identity()};
function finish(){
 show("end");
 const amount=num(d.a[3]),rate=num(d.rate),euro=numberFr.format(amount)+" €";
 $("person").textContent=d.firstName.trim();$("goal").textContent=euro;
 displayMeter($("total"),amount*12," €");$("work").hidden=!rate;if(rate)displayMeter($("time"),amount/rate," h");
 $("estimate").textContent=(rate?"À "+numberFr.format(rate)+" €/h net, hors majoration. ":"")+"Ces chiffres ne prédisent ni les gains ni le temps à consacrer à une activité.";
 $("pain").textContent=d.a[1];$("when").textContent="Pour commencer, tu as choisi « "+d.a[2]+" ».";
 $("wa").href="https://wa.me/33670026814?text="+encodeURIComponent("Salut Guillaume, c’est "+d.firstName.trim()+". Je viens de faire mon bilan. Mon objectif serait de "+euro+" de plus par mois en gardant mon emploi. On en parle ?");
 $("last").textContent="Avec "+euro+" de plus par mois, qu’est-ce que tu ferais en premier que tu repousses aujourd’hui ?";
}
$("wa").onclick=()=>{d.opened=true;save(true)};
$("edit").onclick=identity;
$("book").onclick=()=>{show("booking");$("project").value=d.a[0]==="Autre chose"?d.details[0]:d.a[0];$("reserve").disabled=!$("project").value.trim()};
$("project").oninput=()=>{d.a[0]=$("project").value;d.details[0]="";$("reserve").disabled=!d.a[0].trim();save()};
$("reserve").onclick=()=>{if(!$("project").value.trim())return;d.details[2]="Lien Calendly cliqué · 45 min";save(true);window.open("https://calendly.com/guillaume-bru/cae","_blank","noopener,noreferrer")};
$("cancel").onclick=finish;
for(const b of document.querySelectorAll("[data-start]"))b.onclick=()=>{
 if(!d.identified||!validID())return identity();
 if(d.finished&&[0,1,2].every(valid)){sync();return finish()}
 d.step=Math.max(0,Math.min(2,d.step));for(let i=0;i<d.step;i++)if(!valid(i))d.step=i;
 draw();sync();
};
function calc(){
 let a=num($("monthly").value),r=num($("hourly").value);
 displayMeter($("annual"),a?a*12:null," €");displayMeter($("hours"),a&&r?a/r:null," h");
 $("use").disabled=!a||(!r&&!!$("hourly").value.trim());
 $("calc-note").textContent=$("use").disabled?"Indique un nombre positif, avec deux décimales au maximum.":r?"":"Ajoute ton taux horaire pour voir l’équivalent en heures.";
}
$("monthly").oninput=$("hourly").oninput=calc;
$("use").onclick=()=>{pending=[$("monthly").value,$("hourly").value];identity()};
show("landing");calc();
if("IntersectionObserver" in window){let o=new IntersectionObserver(es=>{for(let e of es)if(e.isIntersecting){e.target.classList.add("arrive");o.unobserve(e.target)}});document.querySelectorAll(".reveal").forEach(el=>o.observe(el))}
