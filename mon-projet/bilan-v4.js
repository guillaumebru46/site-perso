'use strict';
const $=id=>document.getElementById(id);
const svg=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const number=(n,dec=2)=>n.toLocaleString('fr-FR',{maximumFractionDigits:dec});
const eur=n=>number(n)+' €';
// Saisies locales. Les espaces de regroupement français sont admis.
function readNumber(raw,decimal=false){
 const text=String(raw).trim().replace(/\s*€$/,'').trim();
 const syntax=decimal?/^(?:\d{1,6}|\d{1,3}[ \u00a0\u202f]\d{3})(?:[,.]\d{1,2})?$/:/^(?:\d{1,6}|\d{1,3}[ \u00a0\u202f]\d{3})$/;
 if(!syntax.test(text))return 0;
 const n=Number(text.replace(/[ \u00a0\u202f]/g,'').replace(',','.'));
 return n>0?n:0
}
const amountOf=x=>readNumber(x);
const rateOf=x=>readNumber(x,true);
const moveTop=()=>window.scrollTo({top:0,behavior:'instant'});
let calcMode='rate',rateChosen=false,rateTyped=false;
const euroText=n=>eur(Math.round(n));
function hText(h){
 const mins=Math.round(60*h),hours=Math.floor(mins/60),part=mins%60;
 if(!mins&&h>0)return '< 1 min';
 if(!hours&&part)return part+' min';
 return number(hours,0)+' h'+(part?' '+String(part).padStart(2,'0'):'')
}
function weekText(weeks){
 const rounded=Math.round((weeks+Number.EPSILON)*10)/10;
 if(weeks>0&&rounded===0)return 'moins de 0,1 semaine';
 return number(rounded,1)+(rounded<2?' semaine':' semaines')
}
function paintSlider(el,value,manual=true){
 const low=el===$('qSlider')?'qMinGoal':'minGoal';
 const high=low==='qMinGoal'?'qMaxGoal':'maxGoal';
 if(manual||!el.max){
  el.min=value>0&&value<100?'1':'100';
  el.max=String(Math.max(2000,Math.ceil(value/500)*500));
  el.step=el.min==='100' && value%50===0?'50':'1';
 }
 const min=Number(el.min),max=Number(el.max);
 el.value=String(value||min);
 el.style.setProperty('--fill',100*(Number(el.value)-min)/(max-min)+'%');
 el.setAttribute('aria-valuetext',eur(Number(el.value)));
 $(low).textContent=eur(min);$(high).textContent=eur(max)
}
function getRate(){
 if(calcMode==='rate'){
  const r=rateOf($('rate').value),invalid=!!$('rate').value.trim()&&!r;
  return {r,kind:rateTyped?'given':'example',error:invalid?'Indique un taux positif, par exemple 16,50, ou laisse le champ vide.':'',field:invalid?'rate':''};
 }
 const salary=readNumber($('salary').value,true),weekly=rateOf($('weekly').value);
 const hasSalary=!!$('salary').value.trim(),hasWeekly=!!$('weekly').value.trim();
 if(hasSalary&&!salary)return {r:0,field:'salary',error:'Indique un salaire mensuel positif ou laisse le champ vide.'};
 if((hasWeekly||hasSalary)&&(!weekly||weekly>168))return {r:0,field:'weekly',error:'Indique un nombre d’heures supérieur à zéro et inférieur ou égal à 168 par semaine.'};
 const monthlyHours=weekly*52/12;
 return {r:salary&&weekly?salary/monthlyHours:0,kind:'estimate',error:'',monthlyHours,weekly}
}
function displayRate(r){
 if(r<.01)return 'moins de 0,01 €/h';
 return number(r,2)+' €/h'
}
function rateExplanation(info){
 const prefix=info.kind==='estimate'?'Taux net estimé':info.kind==='example'?'Exemple à':'Taux net de';
 return prefix+(info.kind==='estimate'?' ≈ ':' ')+displayRate(info.r)
}
function showError(id,msg){
 $(id).textContent=msg||'';$(id).hidden=!msg
}
let frameId=null,lastFrame=null,spokenTimer;
function drawStats(goal,hours){
 for(const [id,value] of [['year',euroText(goal*12)],['fiveYears',euroText(goal*60)],['hours',hours?hText(hours):'—'],['annualHours',hours?hText(hours*12):'—']]){
  const el=$(id);
  el.textContent=goal?value:'—';
  el.classList.toggle('compact-number',value.length>9);
  el.classList.toggle('long-number',value.length>11)
 }
 $('weeks').textContent=hours?weekText(hours*12/35):'—';
 lastFrame={goal,hours}
}
function animateStats(goal,hours,animate){
 if(frameId!==null){window.cancelAnimationFrame(frameId);frameId=null}
 const prev=lastFrame;
 if(!animate||!goal||!prev?.goal||!window.requestAnimationFrame||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.hidden){
  drawStats(goal,hours);return
 }
 const fromHours=prev.hours&&hours?prev.hours:hours;
 let start;
 function tick(t){
  if(start===undefined)start=t;
  const f=Math.min(1,(t-start)/250),k=1-(1-f)**3;
  if(f>=1){drawStats(goal,hours);frameId=null;return}
  drawStats(prev.goal+(goal-prev.goal)*k,fromHours+(hours-fromHours)*k);
  frameId=window.requestAnimationFrame(tick)
 }
 frameId=window.requestAnimationFrame(tick)
}
const weekTiles=Array.from(document.querySelectorAll('[data-week]'));
let weekValue=0;
function paintWeeks(w){
 weekValue=w;
 $('weekVisual').hidden=w<.1;
 $('weekLegend').textContent=w>52?'Plus de 52 semaines. La grille s’arrête à un an.':'Une case par semaine sur 52. La partie dorée représente ton objectif.';
 weekTiles.forEach((v,i)=>{
  const fraction=Math.min(1,Math.max(0,w-i));
  v.style.setProperty('--value',String(fraction));
  v.style.setProperty('--lag',Math.min(i*15,260)+'ms')
 })
}

function updateCalc(animate=false,manual=true){
 const goal=amountOf($('amount').value),info=getRate(),r=info.r;
 paintSlider($('slider'),goal,manual);
 $('amount').style.width=Math.min(4.65,Math.max(1.9,$('amount').value.length*.56+.32))+'em';
 const error=goal?'':'Indique un montant positif en euros entiers, par exemple 500 ou 1 000.';
 showError('amountError',error);showError('rateError',info.error);
 $('amount').setAttribute('aria-invalid',String(!goal));
 for(const k of ['rate','salary','weekly'])$(k).setAttribute('aria-invalid',String(info.field===k));
 $('rateHint').textContent=!$('rate').value.trim()?'Ajoute ton taux si tu veux aussi voir l’équivalent en heures.':!rateTyped?'Le taux de 16 €/h est un exemple. Modifie-le ou efface-le.':'Utilise ton taux habituel, hors majorations.';
 if(calcMode==='salary'){
  $('estimateRate').textContent=info.error?'':info.monthlyHours?number(info.weekly)+' h par semaine correspondent à '+number(info.monthlyHours)+' h par mois en moyenne, sur 52 semaines.':'Renseigne ton salaire et tes heures pour estimer ton taux horaire.';
  if(!info.error&&!r&&info.monthlyHours)$('estimateRate').textContent+=' Ajoute ton salaire pour estimer ton taux.';
 }
 const hours=goal&&r?goal/r:0;
 $('timePanel').hidden=!hours;
 $('timeLabel').textContent=r?rateExplanation(info):'';
 $('weekRow').hidden=hours*12<3.5;
 paintWeeks(hours*12/35);
 $('limitNote').textContent=hours?'Équivalence théorique à taux constant, hors majorations. Elle ne prédit ni tes revenus ni le temps à consacrer à l’activité.':'Ces montants illustrent ton objectif à rythme constant. Aucun revenu n’est garanti.';
 $('apply').disabled=!goal||!!info.error;
 animateStats(goal,hours,animate);
 const summary=goal?eur(goal*12)+' sur un an, '+eur(goal*60)+' sur cinq ans.'+(hours?' Équivalent à '+hText(hours)+' par mois et '+hText(hours*12)+' par an.':''):'';
 if(window.setTimeout){
  window.clearTimeout(spokenTimer);spokenTimer=window.setTimeout(()=>$('spoken').textContent=summary,320)
 }else $('spoken').textContent=summary
}
function changeMode(value){
 calcMode=value;
 $('byRate').setAttribute('aria-pressed',String(value==='rate'));
 $('bySalary').setAttribute('aria-pressed',String(value==='salary'));
 $('salaryFields').hidden=value!=='salary';$('directRate').hidden=value!=='rate';
 rateChosen=true;updateCalc(true)
}
$('byRate').onclick=()=>changeMode('rate');
$('bySalary').onclick=()=>changeMode('salary');
$('amount').oninput=()=>{rateChosen=true;updateCalc(true)};
$('rate').oninput=()=>{rateTyped=rateChosen=true;updateCalc(true)};
$('weekly').oninput=$('salary').oninput=()=>{rateChosen=true;updateCalc(true)};
$('slider').oninput=()=>{rateChosen=true;$('amount').value=$('slider').value;updateCalc(true,false)};
updateCalc();
function reportHours(goal,info){
 if(!info?.r||!goal)return '';
 const h=goal/info.r;
 return '<p class="months"><strong>'+esc(rateExplanation(info))+'</strong><br>Ton objectif équivaut à '+esc(hText(h))+' par mois et '+esc(hText(h*12))+' par an'+(h*12>=3.5?', soit environ '+weekText(h*12/35)+' de 35 h':'')+'. Cette comparaison au taux horaire hors majorations ne prédit pas le temps à consacrer à l’activité.</p>'
}

const projects=['Voyager davantage','Financer des travaux ou un achat immobilier','Épargner et investir','Être plus à l’aise en fin de mois','Profiter de mes proches','Préparer mon indépendance professionnelle','Un autre projet'];
const icons=['plane','house','fund','leaf','heart','case','pen'];
const pain=['Attendre mon salaire pour me faire plaisir','Reporter un projet qui me tient à cœur','Compter chaque dépense','Faire des heures supplémentaires','Dépendre d’une seule source de revenus','Renoncer à des moments avec mes proches'];
const avail=['Moins de 2 heures','Entre 2 et 5 heures','Entre 5 et 10 heures','Plus de 10 heures','Je dois encore voir comment m’organiser'];
const barriers=['Je ne sais pas par où commencer','Je n’ai pas encore trouvé le bon projet','J’ai peur de me lancer seul','Je manque de temps au quotidien','J’ai peur d’investir sans avoir de résultats','Rien ne me bloque, je suis prêt à passer à l’action'];
const timing=['Dès que possible','Dans les 30 prochains jours','Dans les trois prochains mois','Plus tard','Je suis en phase de découverte'];
const steps=[
 ['Ton projet','Qu’aimerais-tu faire avec un complément de revenu ?','Tu peux choisir plusieurs réponses.','Ce qui compte <em>pour toi.</em>','Pense à la première chose à laquelle tu aimerais pouvoir dire oui. Un billet d’avion, des travaux, un week-end en famille…'],
 ['Ton objectif','Combien aimerais-tu avoir en plus chaque mois ?','Choisis un montant ou saisis le tien en euros entiers.','Un chiffre qui <em>a du sens.</em>','Choisis le montant qui ferait une différence pour toi. C’est un objectif personnel, sans promesse de résultat.'],
 ['Ta motivation','Qu’aimerais-tu ne plus avoir à faire ?','Choisis ce qui te pèse le plus aujourd’hui.','Derrière les chiffres, <em>ton quotidien.</em>','Un projet prend souvent forme dans un moment tout simple. La dernière fois que tu as dû renoncer à quelque chose, par exemple.'],
 ['Ton temps','Combien de temps pourrais-tu consacrer à une activité chaque semaine ?','Pense à une semaine ordinaire, avec ton travail et tes proches.','Une place dans <em>ton agenda.</em>','Il faut du temps pour découvrir le service, échanger avec des voyageurs et assurer un suivi. L’idée est de partir de tes disponibilités réelles.'],
 ['Tes freins','Qu’est-ce qui t’a empêché jusqu’ici de développer une source de revenus supplémentaire ?','Choisis la réponse qui te correspond le plus.','Qu’est-ce qui <em>te freine ?</em>','Ta réponse me permet de te proposer une première étape adaptée à ta situation.'],
 ['Ton échéance','Si l’activité te correspond, quand aimerais-tu commencer ?','Ta réponse sert à adapter la suite du bilan. Elle ne t’engage à rien.','Le bon moment, <em>c’est le tien.</em>','Tu peux être prêt à te lancer, avoir encore des questions ou simplement regarder ce qui existe. Ton bilan est accessible sans laisser tes coordonnées.']
];
function blank(){return {p:[],other:'',goal:500,comparison:null,pain:null,note:'',time:null,barrier:null,when:null,sample:false}}
let a=blank(),step=0,mode='landing',complete=false,inProgress=false,originScroll=0,contact={};
const projectText=()=>a.p.map(i=>i===6?a.other.trim():projects[i]).join(' · ');
const navStyle=()=>$('nav').classList.toggle('opaque',mode==='landing'&&window.scrollY>35);
window.addEventListener('scroll',navStyle,{passive:true});
const encouragements=['Commençons par ton projet','Donnons-lui une valeur','Comprenons tes motivations','Tu as déjà fait la moitié du chemin','Encore deux questions','Dernière question avant ton bilan'];
const draftKey='gb.mon-projet.v4', ttl=30*60*1000;
let timer,exampleContext=null,remembered=false;

function cancelNext(){if(timer!==undefined)window.clearTimeout(timer);timer=undefined}
function queueNext(){
 if(!$('auto').checked||(step===2&&$('precision').open)||!window.setTimeout)return;
 const from=step;
 timer=window.setTimeout(()=>{
  timer=undefined;
  if(mode==='quiz'&&step===from&&$('auto').checked&&!(step===2&&$('precision').open))$('next').click()
 },430)
}
$('auto').onchange=cancelNext;
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelNext()});
function forgetStored(){try{window.sessionStorage.removeItem(draftKey)}catch{}}
function remember(){
 if(a.sample||!inProgress&&!complete)return;
 $('erased').textContent='';
 // Textes libres, comparaison salariale et coordonnées exclus.
 const {p,goal,pain,time,barrier,when}=a;
 try{window.sessionStorage.setItem(draftKey,JSON.stringify({updated:Date.now(),step,complete,p,goal,pain,time,barrier,when}))}catch{}
}
function restore(){
 try{
  const v=JSON.parse(window.sessionStorage.getItem(draftKey)||'null');
  if(!v)return;
  if(v.barrier===undefined&&'ready' in v){v.barrier=null;v.complete=false;v.step=Math.min(v.step,4)}
  const valid=(n,len)=>Number.isInteger(n)&&n>=0&&n<len;
  if(!Number.isFinite(v.updated)||v.updated>Date.now()||Date.now()-v.updated>ttl||!valid(v.step,6)||!Array.isArray(v.p)||v.p.length>7||new Set(v.p).size!==v.p.length||v.p.some(n=>!valid(n,7))||!valid(v.goal,1000000)||
    ['pain','time','barrier','when'].some((k,i)=>v[k]!==null&&!valid(v[k],[6,5,6,5][i]))){forgetStored();return}
  for(const k of ['p','goal','pain','time','barrier','when'])a[k]=v[k];
  const missing=[a.p.length===0||a.p.includes(6),!a.goal,a.pain===null,a.time===null,a.barrier===null,a.when===null].indexOf(true);
  complete=v.complete===true&&missing===-1;inProgress=!complete;
  step=missing<0?v.step:Math.min(v.step,missing);remembered=true;
  $('amount').value=String(a.goal||500);updateCalc()
 }catch{}
}
const firstLabels=Array.from(document.querySelectorAll('[data-start]'),b=>[b,b.innerHTML]);
function refreshLabels(){
 for(const [b,s] of firstLabels){
  const mini=b.classList.contains('navbtn');
  b.innerHTML=inProgress||complete?(mini?'':svg('compass'))+(complete?(mini?'La suite':'Suite du bilan'):(mini?'Reprendre':'Reprendre mon bilan')):s;
 }
 $('filmStart').textContent=complete?'Suite du bilan':inProgress?'Reprendre mon bilan':'Faire mon bilan personnalisé';
}
function show(screen){
 cancelNext();mode=screen;
 for(const id of ['landing','quiz','results'])$(id).hidden=screen!==id;
 document.body.classList.toggle('flow',screen!=='landing');$('quit').hidden=screen==='landing';navStyle();moveTop();
}
function home(top=false){
 const prev=mode;
 if(mode==='results'&&!a.sample){$('report').innerHTML='';$('actions').innerHTML=''}
 if(exampleContext){
  ({a,step,inProgress,complete,contact,remembered}=exampleContext);
  exampleContext=null;
 }
 show('landing');refreshLabels();
 if(prev!=='landing'&&!top)window.scrollTo({top:originScroll,behavior:'instant'});
}
$('quit').onclick=()=>home();$('home').onclick=()=>home(true);
function start(fromCalc){
 originScroll=window.scrollY;
 if(fromCalc){rateChosen=true;emailDraft=null;submission=null}
 if(fromCalc||(!inProgress&&!complete)){
  a.goal=amountOf($('amount').value)||500;
  const info=getRate();
  a.comparison=rateChosen&&info.r?{r:info.r,kind:info.kind}:null;
  if(!fromCalc||complete||!a.p.length||a.p.includes(6)&&!a.other.trim())step=0;
  complete=false;
 }
 
 if(complete)return result();
 inProgress=true;show('quiz');draw()
}
function reset(){
 cancelNext();a=blank();step=0;contact={};complete=inProgress=remembered=false;exampleContext=null;
 submission=null;emailDraft=null;forgetStored();rateTyped=rateChosen=false;$('amount').value='500';$('rate').value='16';$('salary').value='';$('weekly').value='35';changeMode('rate');rateChosen=false;
 $('report').innerHTML=$('deep').innerHTML=$('actions').innerHTML=$('qBody').innerHTML=$('dialogBody').innerHTML=$('sideNote').innerHTML='';
 refreshLabels()
}
$('forget').onclick=()=>{reset();$('erased').textContent='Bilan effacé sur cet appareil.'};
document.querySelectorAll('[data-start]').forEach(n=>n.onclick=()=>start(false));
$('apply').onclick=()=>start(true);
$('demo').onclick=()=>{
 originScroll=window.scrollY;exampleContext={a,step,inProgress,complete,contact,remembered};
 a={...blank(),p:[0,4],goal:500,pain:1,time:1,barrier:1,when:1,sample:true};contact={};step=5;result()
};

function ok(){
 return [a.p.length>0&&(!a.p.includes(6)||!!a.other.trim()),a.goal>0,a.pain!==null,a.time!==null,a.barrier!==null,a.when!==null][step];
}
function validate(){$('next').disabled=!ok();remember()}
function option(label,i,multi,marked,icon){
 const tick='<i>'+svg('check')+'</i>';
 return '<button class="option'+(multi?' multi':'')+'" type="button" aria-pressed="'+marked+'" data-option="'+i+'">'+(icon?svg(icon):tick)+'<span>'+esc(label)+'</span>'+(icon?tick:'')+'</button>';
}
function list(values,key){
 const multi=key==='p';
 $('qBody').innerHTML='<div class="'+(multi?'optgrid':'choices')+'">'+values.map((t,i)=>option(t,i,multi,multi?a.p.includes(i):a[key]===i,multi?icons[i]:'')).join('')+'</div>'+
 (multi?'<label id="otherArea" class="field" '+(a.p.includes(6)?'':'hidden')+'>Ton autre projet<input id="other" maxlength="160" placeholder="Par exemple, reprendre mes études"></label>':'')+
 (key==='pain'?'<details id="precision"'+(a.note?' open':'')+'><summary>Ajouter une précision (facultatif)</summary><label class="field">Ta précision<textarea rows="2" id="note" maxlength="350" placeholder="Ce qui me tient à cœur…"></textarea></label></details>':'');
 if(multi){$('other').value=a.other;$('other').oninput=()=>{a.other=$('other').value;validate()}}
 if(key==='pain'){$('qBody').prepend($('precision'));$('precision').ontoggle=cancelNext;$('note').onfocus=cancelNext;$('note').value=a.note;$('note').oninput=()=>{a.note=$('note').value}}
 const opts=$('qBody').querySelectorAll('[data-option]');
 opts.forEach(btn=>btn.onclick=()=>{
  if(mode!=='quiz'||btn.isConnected===false)return;
  cancelNext();
  const i=+btn.dataset.option;
  if(multi){
    a.p=a.p.includes(i)?a.p.filter(j=>j!==i):[...a.p,i];
    $('otherArea').hidden=!a.p.includes(6);
    if(i===6&&a.p.includes(6))$('other').focus();
  }else a[key]=i;
  opts.forEach((v,j)=>v.setAttribute('aria-pressed',multi?a.p.includes(j):j===i));validate();
  if(!multi) queueNext();
 });
}
function askGoal(){
 $('qBody').innerHTML='<div class="quizAmount"><div class="goalrow"><label for="qAmount">Par mois</label><div class="inline-number"><input id="qAmount" value="'+(a.goal||'')+'" aria-label="Objectif en euros par mois" inputmode="numeric" maxlength="12"> €</div></div><input id="qSlider" type="range" min="100" max="2000" step="50" aria-label="Montant en euros"><div class="limits"><span id="qMinGoal">100 €</span><span id="qMaxGoal">2 000 €</span></div><div class="suggestions">'+[200,500,1000,1500,2000].map(n=>'<button class="choice" data-val="'+n+'">'+eur(n)+'</button>').join('')+'</div><div class="compare">'+svg('calc')+'<span id="qCompare"></span></div><small>Ce montant exprime ton objectif. Aucun revenu n’est garanti.</small></div>';
 const opts=$('qBody').querySelectorAll('[data-val]');
 const refresh=(manual=true)=>{
   a.goal=amountOf($('qAmount').value);paintSlider($('qSlider'),a.goal,manual);opts.forEach(b=>b.setAttribute('aria-pressed',a.goal===+b.dataset.val));
   $('qCompare').innerHTML=a.goal?'<b>'+eur(a.goal*12)+'</b> sur un an et <b>'+eur(a.goal*60)+'</b> sur cinq ans.':'Indique un nombre entier supérieur à zéro.';validate()
 };
 $('qAmount').oninput=()=>refresh();$('qSlider').oninput=()=>{$('qAmount').value=$('qSlider').value;refresh(false)};
 opts.forEach(b=>b.onclick=()=>{$('qAmount').value=b.dataset.val;refresh()});refresh()
}
function draw(){
 const [topic,title,tip,big,side]=steps[step];
 cancelNext();
 $('topic').textContent=encouragements[step];$('autoWrap').hidden=step<2;
 $('currentQ').classList.remove('entering');void $('currentQ').offsetWidth;$('currentQ').classList.add('entering');
 $('qTitle').textContent=title;$('qNote').textContent=tip;
 $('step').textContent='Question '+(step+1)+' sur 6';$('bar').style.width=(step+1)/6*100+'%';
 $('sideTitle').innerHTML=big;$('sideText').textContent=side;
 $('sideNote').innerHTML=step>0?svg('compass')+'<span>'+esc(projectText())+(step>1?'<br><strong>'+eur(a.goal)+' par mois</strong>':'')+'</span>':svg('clock')+'<span>6 questions · Bilan par e-mail<br>Ton prénom et ton e-mail à la fin.</span>';
 $('back').textContent=step?'Retour':'Accueil';
 $('next').textContent=step===5?'Passer à l’envoi':'Continuer';
 if(step===1)askGoal();else list([projects,[],pain,avail,barriers,timing][step],['p','','pain','time','barrier','when'][step]);
 validate();moveTop();$('qTitle').focus({preventScroll:true});
}
$('next').onclick=()=>{cancelNext();if(mode!=='quiz'||!ok())return;if(step===1&&!a.sample){$('amount').value=String(a.goal);updateCalc()}if(step===5)return result();step++;draw()};
$('back').onclick=()=>{cancelNext();if(!step)return home();step--;draw()};
function outcome(){
 const direct=a.barrier===5&&a.when<2&&a.time>=1&&a.time<=3;
 const timeNote=[
 'Commence par repérer un créneau régulier dans ta semaine. Avec moins de deux heures, vérifie d’abord si tu peux tenir ce rythme, suivi des contacts compris.',
 'Avec 2 à 5 heures par semaine, tu peux tester une organisation en deux temps. Garde un créneau pour apprendre à présenter le service et un autre pour les échanges et le suivi.',
 'Avec 5 à 10 heures par semaine, essaie de répartir ton temps entre la découverte du service, les présentations et le suivi de tes contacts.',
 'Avec plus de 10 heures disponibles, commence par une semaine test. Note le temps consacré à ta formation, aux échanges et au suivi pour fixer un rythme durable.',
 'Prends ton agenda des sept prochains jours. Quels créneaux pourrais-tu réellement garder pour une activité, une fois tes obligations et tes temps de repos pris en compte ?'
 ][a.time];
 const heading=['Choisis une première étape','Définis tes critères','Identifie le soutien dont tu as besoin','Teste ton organisation','Évalue le risque avant de décider','Prépare ta première semaine'][a.barrier];
 const action=[
 'Note la première question que tu te poses sur cette activité. Par exemple, comment trouver un premier client et que lui présenter ? On pourra partir de là, étape par étape.',
 'Choisis deux critères qui comptent pour toi, comme la souplesse des horaires ou le contact avec les clients. Compare-les à une semaine concrète dans cette activité.',
 'Repère le moment où tu aimerais être accompagné. Je te forme dès le démarrage et je reste à tes côtés jusqu’à ce que tu te sentes autonome.',
 'Regarde ta dernière semaine. Quel créneau aurais-tu pu consacrer à ton projet sans empiéter sur ton repos ou tes proches ? Si tu n’en vois aucun, tu peux attendre avant de te lancer.',
 'Demande le détail des frais de départ et des dépenses récurrentes. Calcule le coût sur un an si tu ne réalises aucune vente. Tes commissions peuvent être nulles.',
 'Choisis une date pour faire le point sur le fonctionnement de l’activité et ses coûts. Si elle te convient, on pourra préparer ta première semaine ensemble.'
 ][a.barrier];
 return {direct,heading,timeNote,action};
}
function result(){
 complete=true;inProgress=false;show('results');remember();
 $('more').hidden=$('printReport').hidden=!a.sample;
 $('more').open=false;
 $('deep').innerHTML='';
 $('backHome').onclick=()=>home(true);
 $('restart').textContent=a.sample?'Quitter l’exemple':'Refaire le bilan';
 $('restart').onclick=()=>{if(a.sample)return home();reset();start(false)};
 if(!a.sample)return emailDraft?confirmation():offerReport();
 const o=outcome(),row=(t,v)=>'<div class="row"><strong>'+t+'</strong><span>'+esc(v)+'</span></div>';
 const weekly=['Moins de 2 h','2 à 5 h','5 à 10 h','Plus de 10 h','À préciser'][a.time];

 const summary=a.p[0]===6?a.other.trim():projects[a.p[0]];
 $('report').innerHTML='<div class="rheading"><div class="kicker">Ton bilan personnel</div><button class="link" id="edit">Modifier</button></div>'+
 (a.sample?'<span class="example">Exemple de bilan</span>':'')+
 '<h2 tabindex="-1" id="resultTitle">Ton objectif <em>'+eur(a.goal)+' par mois</em></h2>'+
 '<div class="duostats"><div><strong>'+eur(a.goal*12)+'</strong><span>sur un an</span></div><div><strong>'+eur(a.goal*60)+'</strong><span>sur cinq ans</span></div></div>'+
 row('Ton projet',summary+(a.p.length>1?' + '+(a.p.length-1)+' autre'+(a.p.length>2?'s':''):''))+
 row('Par semaine',weekly)+row('Pour démarrer',timing[a.when])+
 '<p class="fine">Ces montants illustrent ton objectif. Aucun revenu n’est garanti.</p>';
 $('deep').innerHTML=row(a.p.length>1?'Tes projets':'Ton projet',projectText())+row('Ce que tu veux éviter',pain[a.pain]+(a.note.trim()?' · '+a.note.trim():''))+
 row('Ton temps',avail[a.time]+[' par semaine',' par semaine, soit environ 9 à 22 h par mois',' par semaine, soit environ 22 à 43 h par mois',' par semaine, soit plus de 43 h par mois',''][a.time])+
 row('Ton frein',barriers[a.barrier])+reportHours(a.goal,a.comparison)+
 '<div class="advice"><h3>'+o.heading+'</h3><p>'+o.timeNote+'</p><p>'+o.action+'</p></div>'+
 (remembered&&!a.sample?'<p class="fine">Bilan restauré. Les précisions écrites et les données de salaire ne sont pas conservées lors du rechargement.</p>':'');
 $('more').open=false;
 if(a.sample){
  $('edit').hidden=true;
  $('actions').innerHTML='<div class="who"><div class="avatar"><img id="answerPhoto" alt=""></div><div><strong>Guillaume Bru</strong></div></div><h2>Et pour <em>ton projet&nbsp;?</em></h2><p>Voici un exemple. Réponds aux six questions pour obtenir ton bilan et choisir la suite.</p><button id="doMine" class="cta">'+(exampleContext.complete?'Suite du bilan':exampleContext.inProgress?'Reprendre mon bilan':'Faire mon bilan personnalisé')+'</button>';
  $('doMine').onclick=()=>{home();start(false)}
 }
 $('answerPhoto').src=$('portrait').src;
 $('printReport').onclick=()=>window.print();
 $('resultTitle').focus({preventScroll:true});moveTop()
}
let closedBeforePrint;
window.addEventListener('beforeprint',()=>{closedBeforePrint=!$('more').open;$('more').open=true});
window.addEventListener('afterprint',()=>{if(closedBeforePrint)$('more').open=false});


const modal=$('modal'),box=$('dialogBody');
$('close').onclick=()=>modal.close();
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
function panel(title,body){
 box.innerHTML='<h2 id="modalTitle" tabindex="-1">'+title+'</h2>'+body;
 if(!modal.open)modal.showModal();modal.scrollTop=0;$('modalTitle').focus({preventScroll:true});
 if($('exit'))$('exit').onclick=()=>modal.close();
}
function preparedMessage(name){
 const q=[
 'Par quoi tu me conseillerais de commencer ?',
 'Tu peux me montrer à quoi ressemble une semaine dans cette activité ?',
 'Comment tu m’accompagnes au démarrage et par la suite ?',
 'Comment tu t’organises pour concilier ton emploi et cette activité ?',
 'Tu peux me détailler les frais sur un an, même si je ne fais aucune vente ?',
 'Quelle serait la première étape pour démarrer ?'
 ][a.barrier];
 const duration=['moins de 2 h','2 à 5 h','5 à 10 h','plus de 10 h',''][a.time];
 const project=['voyager davantage','financer des travaux ou un achat immobilier','épargner et investir','être plus à l’aise en fin de mois','profiter davantage de mes proches','préparer mon indépendance professionnelle','faire avancer mon projet'][a.p[0]];
 return 'Salut Guillaume'+(name?', c’est '+name:'')+' ! Je vise '+eur(a.goal)+' de plus par mois pour '+project+'. '+(duration?'J’ai '+duration+' par semaine.':'Je cherche encore mon rythme.')+'\n'+q;

}
// Conserver le format du formulaire existant. Ne pas transmettre de données salariales.
const bookingURL='https://calendly.com/guillaume-bru/cae';
const draftURL='https://guillaume-bru-mon-projet.guillaume-bru46.chatgpt.site/draft';
const whatsappURL='https://wa.me/33670026814?text=';
let emailDraft=null;
const reportURL=draftURL.replace('/draft','/report');
function confirmation(){
 const o=outcome();
 const book='<button data-channel="book" class="cta '+(o.direct?'':'outline')+'">'+svg('calendar')+'Choisir mon rendez-vous</button><p class="descr">45 min sur Zoom · Gratuit et sans engagement</p>';
 const wa='<button data-channel="wa" class="cta '+(o.direct?'outline':'')+'">'+svg('chat')+'En parler sur WhatsApp'+'</button><p class="descr">Je te réponds personnellement.</p>';

 $('report').innerHTML='<div class="kicker">Envoi confirmé</div><h2 tabindex="-1" id="resultTitle">Ton bilan est <em>en route.</em></h2>'+
 '<p>Regarde ta boîte mail. Si tu ne vois rien d’ici quelques minutes, vérifie tes courriers indésirables.</p>'+
 '<button class="link" id="correctEmail">Je me suis trompé d’adresse</button>';
 $('correctEmail').onclick=()=>{emailDraft=null;submission=null;offerReport()};
 $('actions').innerHTML='<div class="who"><div class="avatar"><img id="answerPhoto" alt=""></div><div><strong>Guillaume Bru</strong></div></div>'+
 '<h2>On en parle <em>ensemble&nbsp;?</em></h2><p>Tu peux prendre le temps de lire ton bilan ou me poser tes questions dès maintenant.</p>'+(o.direct?book+wa:wa+book);
 $('answerPhoto').src=$('portrait').src;
 $('actions').querySelectorAll('[data-channel]').forEach(n=>n.onclick=()=>beginContact(n.dataset.channel));
 $('resultTitle').focus({preventScroll:true});moveTop();
}
function offerReport(){
 const current=a;
 $('actions').innerHTML='<h2>Dans ton <em>bilan</em></h2><p>Ton objectif sur un mois, un an et cinq ans, le temps dont tu disposes et une première piste adaptée à tes réponses.</p><p>Gratuit et sans obligation de rendez-vous.</p>';
 $('report').innerHTML='<div class="rheading"><div class="kicker">6 réponses sur 6</div><button class="link" id="edit">Modifier</button></div>'+
 '<h2 tabindex="-1" id="resultTitle">Où veux-tu recevoir <em>ton bilan&nbsp;?</em></h2>'+
 '<form id="mailForm"><label class="field">Ton prénom<input id="mailFirst" required maxlength="45" autocomplete="given-name"></label>'+
 '<label class="field">Ton adresse e-mail<input id="mailAddress" type="email" required autocomplete="email" maxlength="254"></label>'+
 '<p id="mailStatus" role="status" class="helper"></p><button id="mailSend" type="submit" class="cta dark" style="width:100%">Recevoir mon bilan par e-mail</button>'+
 '<p class="fine">Guillaume enregistre ton prénom, ton e-mail et tes choix dans la liste « Bilan personnalisé » de Brevo pour gérer et envoyer ton bilan. Ton salaire et tes notes libres restent privés. Aucune inscription à une newsletter.</p></form>';
 $('resultTitle').focus({preventScroll:true});moveTop();
 $('edit').onclick=()=>{complete=false;inProgress=true;step=0;show('quiz');draw()};
 const send=$('mailSend'),status=$('mailStatus');
 $('mailForm').onsubmit=async e=>{
  e.preventDefault();if(send.disabled)return;
  const first=$('mailFirst').value.trim(),email=$('mailAddress').value.trim();
  if(!first||!email){status.textContent='Vérifie ton prénom et ton adresse.';return}
  send.disabled=true;$('edit').disabled=true;
  $('mailFirst').readOnly=$('mailAddress').readOnly=true;status.textContent='Envoi en cours…';
  const {p,goal,pain,time,barrier,when}=current;
  try{
   const res=await fetch(reportURL,{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain'},referrerPolicy:'strict-origin',body:JSON.stringify({first,email,p,goal,pain,time,barrier,when}),signal:AbortSignal.timeout(14000)});
   if(res.status===201){
    const data=await res.json();
    if(current===a&&$('mailSend')===send&&complete){
     emailDraft={id:data.id||null,first};
     if(!a.sample && data.id)bilanValidated();
     if(mode==='results')confirmation();
    }
    return
   }
   status.textContent=res.status===400?'Vérifie ton prénom et ton adresse e-mail.':res.status===429?'Limite d’envoi atteinte. Vérifie ta boîte mail avant de réessayer plus tard.':'Envoi indisponible pour le moment. Tes réponses sont conservées dans cet onglet. Réessaie dans quelques minutes.';
  }catch{status.textContent='Envoi non confirmé. Vérifie ta boîte mail avant de réessayer.'}
  if($('mailSend')===send){
   send.disabled=false;$('edit').disabled=false;
   $('mailFirst').readOnly=$('mailAddress').readOnly=false;
  }
 };
}
let submission=null;
function payloadForContact(c,wa){
 const identity=[c.first,c.last,c.tel.replace(/[ ().-]/g,'')].join('\n');
 if(!submission||submission.identity!==identity){
  const same=emailDraft?.id&&emailDraft.first===c.first;
  submission={identity,id:same?emailDraft.id:crypto.randomUUID(),rev:same?1:0,opened:false,calendar:false};
  if(emailDraft)emailDraft.id=null;
 }
 if(wa)submission.opened=true;
 else submission.calendar=true;
 const sources=new URLSearchParams(location.search);
 const source=(sources.get('utm_content')||sources.get('utm_source')||'direct').trim().slice(0,80);
 return {
  id:submission.id,rev:++submission.rev,version:3,step:2,identified:true,finished:true,
  firstName:c.first,lastName:c.last,phone:c.tel,consent:c.opt,source,
  opened:submission.opened,rate:'',
  a:[projectText(),pain[a.pain],timing[a.when],String(a.goal)],
  details:[
   'Disponibilité hebdomadaire · '+avail[a.time],
   [a.note.trim(),'Frein · '+barriers[a.barrier]].filter(Boolean).join('\n'),
   [submission.opened?'WhatsApp demandé':'',submission.calendar?'Calendly demandé · 45 min':''].filter(Boolean).join(' · '),
   outcome().direct?'Orientation proposée · Rendez-vous':'Orientation proposée · Discussion'
  ]
 }
}
function forwardContact(wa){
 const c=contact;
 const message=wa?$('message').value.trim():'';
 const dest=wa?whatsappURL+encodeURIComponent(message):bookingURL;
 const body=JSON.stringify(payloadForContact(c,wa));
 const status='<div class="syncLine"><span id="syncState" role="status"></span> <button class="link" id="retrySave" hidden>Réessayer</button></div>';
 if(wa){
  window.open(dest,'_blank','noopener,noreferrer');
  panel('À toi <em>d’envoyer ton message.</em>',
    '<p>Confirme l’envoi dans WhatsApp pour que je reçoive ton message.</p>'+
    '<a class="cta dark" target="_blank" rel="noopener noreferrer" id="openWa">'+svg('chat')+'Ouvrir WhatsApp</a>'+status+'<button class="link" id="exit">Retour</button>');
  $('openWa').href=dest
 }else if(window.matchMedia?.('(max-width: 899px)').matches){
  window.open(dest,'_blank','noopener,noreferrer');
  panel('Choisis <em>ton créneau.</em>',
    '<p>Choisis ton créneau de 45 minutes sur Zoom et confirme ta réservation dans Calendly.</p>'+
    '<a class="cta dark" target="_blank" rel="noopener noreferrer" id="openBooking">'+svg('calendar')+'Ouvrir Calendly</a>'+status+'<button class="link" id="exit">Retour</button>');
  $('openBooking').href=dest
 }else{
  modal.classList.add('calendarBox');
  panel('Choisis <em>ton créneau.</em>',
   '<p>45 min sur Zoom avec Guillaume. Termine la réservation dans Calendly pour recevoir ta confirmation.</p>'+
   '<div class="externalBooking"><a class="link" href="'+bookingURL+'" target="_blank" rel="noopener noreferrer">Ouvrir Calendly dans un autre onglet</a></div>'+
   '<iframe id="bookingFrame" title="Choisir le jour et l’heure sur Calendly" referrerpolicy="strict-origin-when-cross-origin"></iframe>'+status+
   '<button class="link" id="exit">Retour</button>');
  const booking=new URL(dest);
  booking.searchParams.set('embed_domain',location.hostname);
  booking.searchParams.set('embed_type','Inline');
  booking.searchParams.set('hide_event_type_details','1');
  $('bookingFrame').src=booking.href
 }
 const info=$('syncState'),retry=$('retrySave');
 async function transmit(){
  retry.hidden=true;
  info.textContent='Enregistrement du bilan…';
  try{
   const response=await fetch(draftURL,{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain'},body,keepalive:true,referrerPolicy:'strict-origin'});
   if(!response.ok)throw Error('Échec de transmission');
   info.textContent='Ton bilan a été transmis à Guillaume.'
  }catch{
   info.textContent='Transmission du bilan non confirmée. Tu peux poursuivre sur '+(wa?'WhatsApp.':'Calendly.');
   retry.hidden=false
  }
 }
 retry.onclick=transmit;transmit()
}
function beginContact(c){
 if(mode!=='results'||a.sample||!complete||!emailDraft||!['wa','book'].includes(c))return;
 const wa=c==='wa';
 contact={};
 modal.classList.remove('calendarBox');
 panel(wa?'Parlons de <em>ton projet.</em>':'Préparons <em>notre échange.</em>',
 '<p class="helper">En continuant, tu transmets tes coordonnées et tes réponses à Guillaume pour préparer votre échange. Ton salaire et ton taux horaire restent privés.</p>'+
 '<form id="form"><div class="pair"><label class="field">Prénom<input id="first" autocomplete="given-name" required maxlength="45" placeholder="Ton prénom"></label><label class="field">Nom<input id="last" required maxlength="55" placeholder="Ton nom" autocomplete="family-name"></label></div>'+
 '<label class="field">Téléphone WhatsApp<input id="tel" type="tel" required maxlength="23" placeholder="Ton numéro avec indicatif si besoin" autocomplete="tel"></label>'+
 (wa?'<label class="field">Ton message WhatsApp <small>(modifiable)</small><textarea class="text msg" id="message" rows="5" required maxlength="1600"></textarea></label>':'')+
 '<label class="allow"><input type="checkbox" id="opt"><span>J’autorise Guillaume à me recontacter sur WhatsApp à propos de ce projet. <small>Facultatif.</small></span></label>'+
 '<button class="cta dark" id="send" type="submit">'+(wa?svg('chat')+'Continuer sur WhatsApp':'Voir les créneaux sur Calendly')+'</button><button type="button" class="link" id="exit">Fermer</button></form>');
 if(emailDraft)$('first').value=emailDraft.first;
 let edited=false;
 const fitMessage=()=>{const el=$('message');el.style.height='auto';el.style.height=Math.min(250,el.scrollHeight+3)+'px'};
 const sync=()=>{if(wa&&!edited){$('message').value=preparedMessage($('first').value.trim());fitMessage()}};
 for(const k of ['first','last','tel']){
  $(k).oninput=()=>{$(k).setCustomValidity('');if(k==='first')sync()}
 }
 if(wa)$('message').oninput=()=>{edited=true;fitMessage();$('send').disabled=!$('message').value.trim()};
 sync();
 $('form').onsubmit=e=>{
  e.preventDefault();
  if(wa&&!$('message').value.trim())return;
  for(const k of ['first','last','tel']){
   const v=$(k).value.trim();
   if(!v||k==='tel'&&!/^\+?\d{9,15}$/.test(v.replace(/[ .()-]/g,''))){$(k).setCustomValidity('Vérifie ce champ avant de continuer.');$(k).reportValidity();return}
   contact[k]=v
  }
  contact.opt=$('opt').checked;
  forwardContact(wa)
 }
}
modal.addEventListener('close',()=>{if(!modal.open){contact={};box.innerHTML='';modal.classList.remove('calendarBox')}});


const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function gallery(){
 const rail=$('reel'),cards=Array.from(document.querySelectorAll('[data-shot]'));
 let index=0,stops=[0];
 const num=n=>String(n).padStart(2,'0');
 function sync(){
  const max=rail.scrollWidth-rail.clientWidth;
  if(!rail.clientWidth)return;
  stops=[0];
  for(const el of cards.slice(1)){
   const x=Math.min(max,el.offsetLeft-cards[0].offsetLeft);
   if(x>stops[stops.length-1]+2)stops.push(x)
  }
  index=stops.reduce((best,n,i)=>Math.abs(n-rail.scrollLeft)<Math.abs(stops[best]-rail.scrollLeft)?i:best,0);
  $('galleryBack').disabled=index===0;$('galleryNext').disabled=index===stops.length-1;
  const label=num(index+1)+' / '+num(stops.length);
  if($('albumPosition').textContent!==label)$('albumPosition').textContent=label;
  $('photoLine').style.transform='scaleX('+((index+1)/stops.length)+')'
 }
 function jump(n){rail.scrollTo({left:stops[Math.min(stops.length-1,Math.max(0,index+n))],behavior:reduced()?'instant':'smooth'})}
 $('galleryBack').onclick=()=>jump(-1);$('galleryNext').onclick=()=>jump(1);
 rail.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();jump(e.key==='ArrowRight'?1:-1)}};
 rail.addEventListener('scroll',sync,{passive:true});window.addEventListener('resize',sync);sync();
 if(window.ResizeObserver)new window.ResizeObserver(sync).observe(rail)
}
const framesOfStory=[
 ['office','50% 12%','Mon quotidien','Je m’appelle Guillaume. Je travaille en banque depuis 2011.'],
 ['walk','48% 42%','En 2021','J’ai lancé mon activité dans le voyage en parallèle de mon emploi.'],
 ['friends','75% 42%','Mon déclic','Pouvoir dire à mes proches « On part à cette date-là », ça compte pour moi.'],
 ['training','70% 22%','Mon rôle','Je te forme dès le démarrage et je t’accompagne jusqu’à ce que tu sois autonome.'],
 ['malaga','46% 38%','À ton rythme','On choisit ensemble comment trouver tes premiers clients, particuliers ou professionnels.'],
 ['dusk','48% 42%','À toi','Et toi, quel projet aimerais-tu enfin pouvoir réaliser ?']
];
const player=$('storyPlayer'),duration=5000,totalTime=duration*framesOfStory.length;
let elapsed=0,playing=false,previousTime=0,clip=-1,filmTimer;
function displayFilm(){
 const n=Math.min(framesOfStory.length-1,Math.floor(elapsed/duration));
 if(n!==clip){
  clip=n;
  const [id,pos,title,caption]=framesOfStory[n];
  $('shot').src=$(id).src;$('shot').style.objectPosition=pos;
  $('sceneName').textContent=title;$('subtitle').textContent=caption;
  $('clipNo').textContent=(n+1)+' / '+framesOfStory.length;
  $('prior').disabled=n===0;$('after').disabled=n===framesOfStory.length-1;
  $('stillCopy').classList.remove('entering');void $('stillCopy').offsetWidth;$('stillCopy').classList.add('entering');
 }
 $('filmProgress').style.transform='scaleX('+elapsed/totalTime+')';
 $('pauseFilm').textContent=playing?'Pause':elapsed>=totalTime?'Revoir':'Lecture'
}
function stopFilm(){
 if(filmTimer!==undefined)window.clearInterval(filmTimer);
 filmTimer=undefined;playing=false;displayFilm()
}
function runFilm(){
 if(playing)return;
 if(elapsed>=totalTime)elapsed=0;
 playing=true;previousTime=Date.now();displayFilm();
 filmTimer=window.setInterval(()=>{
  if(!player.open||document.hidden)return stopFilm();
  const t=Date.now();elapsed=Math.min(totalTime,elapsed+Math.max(0,t-previousTime));previousTime=t;
  if(elapsed===totalTime)return stopFilm();
  displayFilm()
 },80)
}
$('readStory').onclick=()=>{elapsed=0;displayFilm();player.showModal();if(!reduced())runFilm()};
$('pauseFilm').onclick=()=>playing?stopFilm():runFilm();
function seekFilm(d){elapsed=Math.min(totalTime-duration,Math.max(0,(clip+d)*duration));previousTime=Date.now();displayFilm()}
$('prior').onclick=()=>seekFilm(-1);$('after').onclick=()=>seekFilm(1);
player.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seekFilm(e.key==='ArrowRight'?1:-1)}};
player.addEventListener('close',stopFilm);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)stopFilm()});
$('endFilm').onclick=()=>player.close();
$('filmStart').onclick=()=>{stopFilm();player.close();start(false)};
function initPage(){
 document.body.style.setProperty('--day','url("'+$('desktopCover').src+'")');
 document.body.style.setProperty('--bay','url("'+$('mobileCover').srcset+'")');
 restore();refreshLabels();gallery();
 if(window.IntersectionObserver&&!reduced()){
  const io=new window.IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting){
    e.target.classList.add('entered');io.unobserve(e.target)
   }
  },{threshold:.04});
  for(const el of document.querySelectorAll('.welcome,.calc-intro,.estimate,.calc-next,.story .split,.activity .wrap,.albumHead,.reel,#faq .split,.finale .wrap'))io.observe(el);
  const photo=$('training');
  let ticking=false;
  function drift(){
   ticking=false;if(mode!=='landing'||reduced())return;
   const box=$('office').getBoundingClientRect();
   if(box.bottom<0||box.top>window.innerHeight)return;
   const dy=Math.max(-17,Math.min(17,(box.top+box.height*.5-window.innerHeight*.5)*-.05));
   photo.style.setProperty('--shift',dy+'px')
  }
  window.addEventListener('scroll',()=>{if(!ticking){ticking=true;window.requestAnimationFrame(drift)}},{passive:true})
 }
}

// Chargement au clic. Aucune donnée du bilan n’est incluse dans l’URL.
const vlog=$('vlogPlayer'),surface=$('vlogFrame');
function stopVlog(){surface.replaceChildren()}
function dismissVlog(){
 stopVlog();vlog.close();$('watchVlog').focus({preventScroll:true})
}
$('watchVlog').onclick=()=>{
 $('vlogStart').textContent=$('filmStart').textContent;

 vlog.showModal();vlog.scrollTop=0;
 const frame=document.createElement('iframe');
 frame.title='Vlog de Guillaume Bru en Turquie et à Londres';
 frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
 frame.allowFullscreen=true;
 frame.referrerPolicy='strict-origin-when-cross-origin';
 frame.src=surface.dataset.video;
 surface.replaceChildren(frame)
};
$('vlogClose').onclick=$('vlogReturn').onclick=dismissVlog;
vlog.addEventListener('cancel',e=>{e.preventDefault();dismissVlog()});
vlog.addEventListener('close',()=>{if(!vlog.open)stopVlog()});
vlog.addEventListener('click',e=>{
 if(e.target!==vlog)return;
 const r=vlog.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismissVlog()
});
$('vlogStart').onclick=()=>{dismissVlog();start(false)};
initPage();

// Publicité facultative. Aucun appel Meta avant accord.
function setupBilanAds(){
 const panel=$('gbPrivacy'), open=$('gbChoices'), id='1515897514015093', key='gb.ads.v1';
 if(!panel||!open)return ()=>{};
 let allowed=false, sent=false, expires=0;
 function enable(){
  if(allowed)return;
  allowed=true;
  if(!window.fbq){
   const q=window.fbq=function(){q.callMethod?q.callMethod.apply(q,arguments):q.queue.push(arguments)};
   if(!window._fbq)window._fbq=q;
   q.push=q;q.loaded=true;q.version='2.0';q.queue=[];
   const s=document.createElement('script');
   s.async=true;s.src='https://connect.facebook.net/en_US/fbevents.js';
   document.head.appendChild(s);
  }
  window.fbq('consent','grant');
  window.fbq('set','autoConfig',false,id);
  window.fbq('init',id);
  window.fbq('trackSingle',id,'PageView');
 }
 function choose(ok){
  expires=Date.now()+15552000000;
  try{localStorage.setItem(key,JSON.stringify({ok,expires}))}catch{}
  panel.hidden=true;
  if(ok){enable();return}
  if(allowed&&window.fbq)window.fbq('consent','revoke');
  allowed=false;
  for(const k of ['_fbp','_fbc'])for(const domain of ['','; Domain=guillaumebru.com']){
   document.cookie=k+'=; Max-Age=0; Path=/; Secure'+domain;
  }
 }
 open.onclick=()=>{panel.hidden=false;$('gbNo').focus()};
 $('gbNo').onclick=()=>choose(false);
 $('gbYes').onclick=()=>choose(true);
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key))}catch{}
 if(saved&&saved.expires>Date.now()&&typeof saved.ok==='boolean'){
  expires=saved.expires;
  if(saved.ok)enable();
 }else panel.hidden=false;
 window.addEventListener('storage',e=>{
  if((e.key===key||e.key===null)&&allowed){
   allowed=false;
   if(window.fbq)window.fbq('consent','revoke');
  }
 });
 return ()=>{
  if(allowed&&!sent&&Date.now()<expires&&window.fbq){
   sent=true;
   try{window.fbq('trackSingle',id,'Lead')}catch{}
  }
 };
}
let bilanValidated=()=>{};
try{bilanValidated=setupBilanAds()}catch{}
