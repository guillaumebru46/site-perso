(()=>{const $=id=>document.getElementById(id);
// 1. En-tête qui se fige au scroll
const h=document.querySelector("header"),hero=document.querySelector(".hero"),closing=document.querySelector(".closing"),st=$("sticky");
let heroOut=false,closeIn=false,calcIn=false;
const upd=()=>{const flow=document.body.classList.contains("flow");h.classList.toggle("scrolled",!flow&&scrollY>40);st.classList.toggle("on",!flow&&heroOut&&!closeIn&&!calcIn)};
addEventListener("scroll",upd,{passive:true});
new IntersectionObserver(([e])=>{heroOut=!e.isIntersecting;upd()}).observe(document.querySelector(".lead .btn"));
const vis=new Set();const io=new IntersectionObserver(es=>{for(const e of es)e.isIntersecting?vis.add(e.target):vis.delete(e.target);closeIn=vis.size>0;upd()});document.querySelectorAll("#landing .btn").forEach(b=>io.observe(b));
new IntersectionObserver(([e])=>{calcIn=e.isIntersecting;upd()}).observe(document.querySelector(".light"));
new MutationObserver(upd).observe(document.body,{attributes:true});
// 2. Curseur + équivalence concrète
const m=$("monthly"),r=$("range"),hr=$("hourly"),eq=$("equiv");
const paint=()=>{const v=Math.min(2000,Math.max(100,+m.value.replace(",",".")||100));r.style.setProperty("--p",((v-100)/1900*100)+"%")};
const equiv=()=>{const a=parseFloat(m.value.replace(",",".")),t=parseFloat(hr.value.replace(",","."));
 if(a>0&&t>0){const s=a/t/8;eq.innerHTML=`Soit environ <b>${s<1?"1 samedi":Math.round(s)+" samedis"}</b> de 8&nbsp;h chaque mois.`;eq.hidden=false}else eq.hidden=true};
r.addEventListener("input",()=>{m.value=r.value;m.dispatchEvent(new Event("input"));});
m.addEventListener("input",()=>{const v=parseFloat(m.value.replace(",","."));if(v)r.value=v;paint();equiv()});
hr.addEventListener("input",equiv);paint();equiv();
})();

