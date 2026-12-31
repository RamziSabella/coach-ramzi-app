'use strict';
/* Coach Ramzi on the client's phone. The plan arrives inside the link from the coach and stays on this phone.
   What the client logs goes back in a message they send themselves. library.js holds the words, exercises, foods and the
   rules shared with the coach's app (tools/phone/build.py). */

// ── what is saved on this phone, per person ──
const DAY=864e5,ls=window.localStorage;
const read=(k,d)=>{try{const v=JSON.parse(ls.getItem('cr.'+k));return v??d}catch{return d}};
const write=(k,v)=>{try{ls.setItem('cr.'+k,JSON.stringify(v));return true}catch{toast(L('This phone is out of space. The last change was not saved.','ذاكرة الهاتف ممتلئة. لم يُحفظ آخر تغيير.'));return false}};
let who=read('who',null),lang=read('lang','en'),tab='today',plan=null,foodDay=null,rest=null,wake=null,tick=null;
const mine=(k,d)=>read(who+'.'+k,d),save=(k,v)=>write(who+'.'+k,v);
const people=()=>read('people',{});
/* "3–4" keeps its order inside an Arabic sentence */
const L=(en,ar)=>lang!=='ar'?en:typeof ar==='string'?screenCount(ar).replace(/(^|[^\d\u2066])(\d[\d.,]*[–-]\d[\d.,]*)(?!-)/g,'$1\u2066$2\u2069'):ar;
const $=s=>document.querySelector(s);
const icon=n=>`<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
const btn=(a,label,{v='',cls='',ic='',attr=''}={})=>`<button type="button" class="btn ${cls}" data-a="${a}" data-v="${esc(v)}" ${attr}>${ic?icon(ic):''}<span>${label}</span></button>`;

// ── Arabic for words that come with the plan ──
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function say(t){
  t=String(t??'').trim();if(lang!=='ar'||!/[a-z]/i.test(t))return t;
  const key=wordKey(t);
  if(own(LIB.w,key)){const nums=(key.includes(' one rep')||key.includes(' two rep')?t.replace(/(^|[^\d–-])[12] (?=reps? (?:left|short|at|\())/g,'$1'):t).match(AR_NUM)||[];return screenNumbers(screenCount(putNums(LIB.w[key],nums)))}
  const beat=t.match(/^(?:Same ([\d.]+) kg( of help)? — )?beat last time \(([\d., ]+) reps\): add a rep to any set\.$/i);
  if(beat)return(beat[1]?(beat[2]?'نفس المساعدة ':'نفس الوزن ')+beat[1]+' كغ. ':'')+'أضف تكراراً إلى إحدى المجموعات. المرة الماضية ('+beat[3].replace(/, /g,'، ')+').';
  if(t.includes(' • '))return t.split(' • ').map(say).join(' • ');
  return t
}

/* How many or how long, in full words: "30s/side" is "30 seconds each side" */
function dose(t){t=say(t);return lang==='ar'?screenNumbers(screenCount(t.replace(/[\u2066\u2069]/g,'').replace(/\s?\/\s?(جهة|رجل|ساق|ذراع)/g,' لكل $1').replace(/(^|[\s\d])ث(?=$|\s)/g,'$1 ثانية').replace(/ {2,}/g,' ')))
  :t.replace(/(\d)\s?s(?=$|[\s/),.])/g,'$1 sec').replace(/(\d)\s?min\b/g,'$1 minutes').replace(/\s?\/\s?(side|leg|arm)\b/g,' each $1')}
const goal=(name,reps)=>dose(repsShow(name,reps));

// ── names the shared rules ask for ──
const BY_NAME=new Map(Object.entries(LIB.x).map(([id,x])=>[x[0],{id,name:x[0],ar:x[1],desc:x[2],descAr:x[3],muscle:x[4],muscleAr:x[5],equipment:x[6],type:x[8]?'Compound':'Isolation',sup:x.length>9?x.slice(9):null}]));
let custom=new Map();
function exMeta(name){return BY_NAME.get(name)||custom.get(name)||BY_NAME.get(exNow(name))}
const FOOD_BY_NAME=Object.fromEntries(Object.values(LIB.f).map(f=>[f[0],{name:f[0],ar:f[1],cat:f[2],cal:f[3],prot:f[4],carb:f[5],fat:f[6],how:f[7]}]));
const trainingClient=()=>null,gentleStart=()=>!!plan?.p?.f[1],activeProgram=()=>null,ui=L;
const helped=()=>!!plan?.p?.f[2];
/* The bars, dumbbell steps and plates of the coach's gym come with the plan */
function gear(){const [bar,ez,trap,smith,collar,db,...plates]=plan?.e?.length>6?plan.e:[20,10,25,15,0,2,25,20,15,10,5,2.5,1.25];return{bar,ez,trap,smith,collar,db,plates}}
function movementLabel(name){return helped()&&own(SUPPORTED_NAMES,name)?SUPPORTED_NAMES[name]:name}
function exName(name){const m=exMeta(name);if(!m)return name;if(helped()&&m.sup)return L(m.sup[0],m.sup[1]);return L(m.name,m.ar||m.name)}
function exHow(name){const m=exMeta(name);if(!m)return'';return helped()&&m.sup?L(m.sup[2],m.sup[3]):L(m.desc,m.descAr||m.desc)}
function exPic(name){const m=exMeta(name);return m?.id?`demos/${m.id}${helped()&&m.sup?'s':''}.webp`:''}

// ── the plan ──
const okPlan=x=>x&&x.v===1&&/^[a-z0-9]{10}$/.test(x.k)&&validISO(x.t)&&Number.isFinite(x.at)&&(!x.p||Array.isArray(x.p.d)&&Array.isArray(x.p.x)&&Array.isArray(x.p.w)&&x.p.w.length>0&&validISO(x.p.c)&&Array.isArray(x.p.g)&&Array.isArray(x.p.f)&&Array.isArray(x.p.wd))&&(!x.f||Array.isArray(x.f.f)&&Array.isArray(x.f.d)&&x.f.d.length>0&&Array.isArray(x.f.k));
/* Numbers in a plan are made numbers again before they reach the screen, so a changed link cannot put anything else there */
function tidy(x){const n=v=>Number.isFinite(+v)?+v:0,p=x?.p,f=x?.f;if(x?.e){x.e=Array.isArray(x.e)?x.e.map(n):[];if(!(x.e[5]>0)||x.e.slice(6).some(v=>!(v>0)))x.e=[]}
  if(p){p.t=n(p.t);p.d.forEach(d=>{d[1]=n(d[1]);d[3].forEach(m=>{m[1]=Array.isArray(m[1])?m[1].map(n):n(m[1]);m[3]=n(m[3]);m[4]=n(m[4])})});p.w.forEach(w=>{w[0]=n(w[0]);w[2]=String(w[2]).replace(/[^\d–.-]/g,'')||'2–3'})}
  if(f){f.w=n(f.w);f.b=n(f.b);f.d.forEach(d=>Array.isArray(d)&&d.forEach(m=>{m[1]=m[1].map(n)}))}return x}
function usePerson(k){who=k;plan=k?tidy(mine('plan',null)):null;custom=new Map();(plan?.p?.x||[]).forEach(x=>{if(Array.isArray(x))custom.set(x[0],{name:x[0],desc:x[1]||'',muscle:x[2]||'',equipment:x[3]||'',type:''})});if(k){write('who',k);newNames()}}
/* Exercises that got a new name: the workouts on this phone take it too, so the last weights stay with them */
function newNames(){for(const key of['log','draft']){const now=mine(key,null),was=JSON.stringify(now);(Array.isArray(now)?now:[now]).forEach(w=>Array.isArray(w?.ex)&&w.ex.forEach(e=>{for(const f of['n','o','name','was'])if(e?.[f])e[f]=exNow(e[f])}));if(was!==JSON.stringify(now))save(key,now)}}
const refName=i=>{const x=plan.p.x[i];return Array.isArray(x)?String(x[0]):LIB.x[x]?.[0]||String(x||'?')};
const days=()=>plan.p.d.map((d,i)=>({i,name:String(d[0]),min:d[1],warm:d[2],main:d[3],cool:d[4]}));
/* Which week it is, by the same rule as blockWeek in the coach's app: a whole week without a workout holds the program where it was.
   After the last week in the plan: keep the last normal week and ask for a new plan. */
function week(date=todayISO()){
  const w=plan.p.w,wk=d=>Math.floor(daysBetween(plan.p.c,d)/7)+1,now=wk(date);let n=now;
  if(!plan.p.pr){const done=new Set([...plan.p.g,...programLog().map(x=>wk(x.date))]);if(done.size)for(let k=Math.max(1,Math.min(...done))+1;k<now;k++)if(!done.has(k))n--}
  let i=clamp(n-w[0][0],0,w.length-1);const over=n>w.at(-1)[0]||!!w[i][4];if(over)while(i>0&&w[i][1])i--;
  const [num,easy,left,kind]=w[i];return{i,num,easy:!!easy&&!over,left,kind,over}}
function log(){return mine('log',[])}
const programLog=()=>log().filter(w=>w.progId===plan.p.i&&w.date>=plan.p.c);
function lastDone(){const names=plan.p.d.map(d=>d[0]),a=programLog().filter(w=>names.includes(w.day)).at(-1),c=plan.p.l;
  if(a&&(!c||a.date>=c[1]))return{i:names.indexOf(a.day),date:a.date};return c?{i:c[0],date:c[1]}:null}
/* The last 7 days before a competition: the coach's day-by-day plan takes the place of the workouts */
function lastDays(){const t=todayISO(),d=Array.isArray(plan.p?.dd)?plan.p.dd.filter(x=>Array.isArray(x)&&validISO(x[0])):[];return d.some(x=>x[0]===t)?d.filter(x=>x[0]>=t):null}
const dayPlan=d=>`<section class="box go"><h2>${L('Day by day','يوماً بيوم')}</h2><ul class="rows dbd">${d.map(([at,t],i)=>`<li><div><span>${i?niceDate(at,{weekday:'long'}):L('Today','اليوم')}</span><b>${esc(say(t))}</b></div></li>`).join('')}</ul></section>`;
/* Today's training day, or the next one: after a workout comes the next day of the program, whatever the weekday says */
function nextUp(){
  const today=todayISO(),ws=plan.p.ws===0?0:1,wd=[...plan.p.wd].sort((a,b)=>(a-ws+7)%7-(b-ws+7)%7),n=plan.p.d.length,last=lastDone(); /* ws: the week starts on Sunday or Monday, as in the coach's app */
  if(last?.date===today)return{done:last.i,...ahead(1)};
  function ahead(from){for(let k=from;k<from+7;k++){const date=shiftDate(today,k),at=wd.indexOf(parseISO(date).getDay());if(at>=0)return{day:last?(last.i+1)%n:(weekTurn(plan.p.c,wd.length,n,ws,date)+at)%n,in:k}}return{day:last?(last.i+1)%n:0,in:0}}
  return ahead(0)
}
const minOf=(x,w)=>{const sum=i=>x.main.reduce((t,m)=>t+(+(Array.isArray(m[1])?m[1][i]??m[1].at(-1):m[1])||1),0),most=Math.max(...plan.p.w.map((_,i)=>sum(i)));return Math.round(10+(x.min-10)*sum(w.i)/most)}; /* a week with fewer sets is shorter */
const setsOf=(m,w)=>{const n=Array.isArray(m[1])?m[1][w.i]??m[1].at(-1):m[1];return clamp(+n||1,1,10)};
/* Earlier workouts of one exercise: those the coach sent along and those logged here (the same day counts once) */
function pastOf(name,past=[],reps=''){
  const label=movementLabel(name),here=log(),dates=new Set(here.filter(w=>w.ex.some(e=>e.n===label)).map(w=>w.date));
  const sent=past.map(([ago,deload,s,reset,was])=>({id:reset?'reset':'c'+ago,date:shiftDate(plan.t,-ago),deload:!!deload,ex:[{name:label,reps:was||reps,sets:Array.from({length:s.length/2},(_,i)=>({w:s[2*i],r:s[2*i+1],done:true}))}]})).filter(w=>!dates.has(w.date));
  const all=[...sent,...here.map(w=>({id:w.id,date:w.date,deload:w.deload,ex:w.ex.map(e=>({name:e.n,reps:e.r,sets:e.s.map(([a,b])=>({w:a,r:b,done:true}))}))}))].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  return exHist(label,all)
}
function advice(row,name,reps,w){
  const sets=setsOf(row,w),own1=name===refName(row[0]),past=own1?row[5]:[];
  const pe={name,reps,sets,notes:row[7]?'Prehab:':'',weight:own1?row[4]:0,...(past.some(h=>h[3])?{reset:{wid:'reset'}}:{})};
  const b={week:w.num,deload:w.easy,rpe:`(${w.left} reps left)`,...(w.kind?{stage:{kind:w.kind}}:{})};
  return{sets,...plannedSuggestion(pe,pastOf(name,past,reps),{deload:w.easy,sets,capEffort:!!plan.p.f[0]},b)}
}
const stopText=w=>w.easy?L('Easy week: about half the sets. Stop 3–4 reps before you can’t do more.','أسبوع خفيف: نحو نصف المجموعات. توقف قبل العجز بـ 3–4 تكرارات.'):L(`Stop each set when you could still do ${w.left} more.`,`أوقف كل مجموعة وأنت قادر على ${w.left} تكرارات بعدها.`);

// ── food ──
const foodAt=i=>{const f=LIB.f[plan.f.f[i]];return f?f[0]:null};
const word=i=>String(plan.f.s[i]??'');
const foodToday=()=>plan.f.d.length<7?0:(new Date().getDay()-(plan.f.b||0)+7)%7;
function mealsOn(d){let m=plan.f.d[d]??plan.f.d[0];if(typeof m==='number')m=plan.f.d[m];
  return m.map((x,i)=>{const items=[];for(let k=0;k<x[1].length;k+=2){const name=foodAt(x[1][k]);items.push(name?foodItem(name,x[1][k+1]):{name:null,g:x[1][k+1],cal:0,prot:0,carb:0,fat:0})}
    return{i,name:word(x[0]),items,supps:Array.from({length:(x[2]?.length||0)/2},(_,k)=>[word(x[2][2*k]),word(x[2][2*k+1])])}})}
const foodName=n=>n?L(...(n==='Whey Protein'&&milkFree(n)?.slice(1)||[foodLabel(n),FOOD_BY_NAME[n].ar])):L('A food from your coach','طعام من مدربك');
const g=x=>`${x} ${L('g','غ')}`;
function amount(it){
  if(!it.name)return g(it.g);const d=LIB.d[it.name];
  if(d){const p=d.p.find(([f])=>Math.abs(Math.round(d.g*f)-it.g)<=1);return p?L(p[1],p[2]):g(it.g)}
  if(it.name==='Eggs (Whole)'||it.name==='Egg Whites'){const n=Math.max(1,Math.round(it.g/(it.name==='Egg Whites'?33:50)));return L(`${n} ${n===1?'egg':'eggs'}`,screenCount(n+' بيضات'))+` <small>(${it.name==='Egg Whites'?L('whites, ','البياض فقط، '):''}${g(it.g)})</small>`}
  const p=weighPair(it.name,it.g);if(p)return`${g(p.fg)} <small>${L('uncooked','قبل الطهي')} (${L('cooked','بعد الطهي')} ${g(p.sg)})</small>`;
  if(['Whey Protein','Casein Protein','Pea Protein Isolate'].includes(it.name)){const n=Math.round(it.g/30*2)/2;return`${g(it.g)} <small>(${L(`about ${n} scoop${n===1?'':'s'}`,`نحو ${n} سكوب`)})</small>`}
  return g(it.g)+(foodState(it.name)==='dry'?` <small>${L('dry','جاف')}</small>`:'')
}

// ── screen ──
const niceDate=(d,o={weekday:'long',day:'numeric',month:'long'})=>parseISO(d).toLocaleDateString(lang==='ar'?'ar-EG-u-nu-latn':'en-GB',o);
const inDays=(n,d)=>n===0?L('today','اليوم'):n===1?L('tomorrow','غداً'):L('on ','يوم ')+niceDate(shiftDate(todayISO(),n),{weekday:'long'});
function draw(keep=false){
  document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  $('#lang').textContent=L('العربية','English');$('#lang').lang=L('ar','en');
  const nav=$('#tabs');nav.hidden=!plan;nav.setAttribute('aria-label',L('Pages','الصفحات'));
  nav.innerHTML=[['today','calendar',L('Today','اليوم')],['train','barbell',L('Training','التمرين')],['food','bowl',L('Food','الطعام')],['me','user',L('Me','أنا')]].map(([id,ic,t])=>`<button type="button" data-a="tab" data-v="${id}" ${tab===id?'aria-current="page"':''}>${icon(ic)}<span>${t}</span></button>`).join('');
  const y=window.scrollY;$('#main').innerHTML=plan?({today:pageToday,train:pageTrain,food:pageFood,me:pageMe})[tab]():pageStart();
  window.scrollTo(0,keep?y:0)
}
function pageStart(){return`<section class="hello"><h1>${L('Your training and meals','تمارينك ووجباتك')}</h1>
  <p>${L('Your coach sends you a message with a link. Open the link on this phone and your plan appears here.','يرسل لك مدربك رسالة فيها رابط. افتح الرابط على هذا الهاتف وستظهر خطتك هنا.')}</p>
  <p>${L('Link not working? Copy the whole message, then press the button.','الرابط لا يعمل؟ انسخ الرسالة كاملة ثم اضغط الزر.')}</p>
  ${btn('paste',L('Paste the message','لصق الرسالة'),{cls:'main'})}</section>`}
function listEx(main,w,cls=''){return`<ol class="exs ${cls}">${main.map(m=>{const n=refName(m[0]);return`<li><button type="button" data-a="ex" data-v="${esc(n)}"><b>${esc(exName(n))}</b><span><bdi>${setsOf(m,w)} × ${esc(goal(n,m[2]))}</bdi></span></button></li>`}).join('')}</ol>`}
function weekLine(w){return w.over?`<p class="note">${icon('refresh')}<span>${plan.p.pr?L('Ask your coach for this week’s plan. Until then, keep going with this one.','اطلب من مدربك خطة هذا الأسبوع. حتى ذلك الحين، استمر على هذه الخطة.'):L('You finished this program. Ask your coach for the next one. Until then, keep going with this one.','أنهيت هذا البرنامج. اطلب من مدربك البرنامج التالي. حتى ذلك الحين، استمر عليه.')}</span></p>`:`<p class="sub">${L(`Week ${w.num} of ${plan.p.t}`,`الأسبوع ${w.num} من ${plan.p.t}`)}${w.easy?` · ${L('easy week','أسبوع خفيف')}`:''}</p>`}
function pageToday(){
  const today=todayISO(),d=mine('draft',null);let train='',food='';
  if(plan.p){const w=week(),nx=nextUp(),all=days(),day=all[nx.day];
    train=d?`<section class="box go"><h2>${L('Workout in progress','تمرين لم ينتهِ')}</h2><p class="sub">${esc(say(d.day))} · ${doneSets(d)[0]} ${L('of','من')} ${doneSets(d)[1]} ${L('sets done','مجموعة منتهية')}</p>${btn('resume',L('Continue','متابعة'),{cls:'main',ic:'play'})}</section>`
    :lastDays()?dayPlan(lastDays())
    :nx.done!=null?`<section class="box"><h2>${icon('check')}${L('Workout done','انتهى تمرين اليوم')}</h2><p class="sub">${L('Next','التالي')}: ${esc(say(day.name))}${L(', ','، ')}${inDays(nx.in)}</p>${sendCard()}</section>`
    :nx.in===0?`<section class="box go"><div class="head"><h2>${esc(say(day.name))}</h2><span>${L(`about ${minOf(day,w)} min`,`نحو ${minOf(day,w)} دقيقة`)}</span></div>${weekLine(w)}${listEx(day.main,w)}${btn('start',L('Start workout','ابدأ التمرين'),{v:day.i,cls:'main',ic:'play'})}</section>`
    :`<section class="box"><h2>${L('Rest day','يوم راحة')}</h2><p class="sub">${L('Next','التالي')}: ${esc(say(day.name))}${L(', ','، ')}${inDays(nx.in)}</p><p>${L('A walk of 20–30 minutes is a good idea today.','المشي 20–30 دقيقة فكرة جيدة اليوم.')}</p>${btn('start',L('Train today anyway','التدرب اليوم على أي حال'),{v:day.i})}</section>`}
  if(plan.f){const ms=mealsOn(foodToday()),t=dayTotals(ms),ate=eaten(today);
    food=`<section class="box"><div class="head"><h2>${L('Eat today','طعام اليوم')}</h2><span><bdi>${fmtN(t.cal)}</bdi> ${L('kcal','سعرة')} · <bdi>${t.prot}</bdi> ${L('g protein','غ بروتين')}</span></div>
      <ul class="meals">${ms.map(m=>`<li class="${ate.includes(m.i)?'ate':''}"><button type="button" class="tickbox" data-a="ate" data-v="${m.i}" aria-pressed="${ate.includes(m.i)}" aria-label="${esc(L('Eaten: ','أُكلت: ')+say(m.name))}">${icon('check')}</button><button type="button" class="meal" data-a="meal" data-v="${foodToday()}.${m.i}"><b>${esc(say(m.name))}</b><span>${m.items.map(i=>esc(foodName(i.name))).join(L(', ','، '))}</span></button></li>`).join('')}</ul>${waterLine()}</section>`}
  const wt=mine('body',[]).find(x=>x[0]===today);
  return`<h1>${esc(L(`Hi ${plan.n}`,`أهلاً ${plan.n}`))}</h1><p class="date">${niceDate(today)}</p>
    ${plan.m?`<section class="box say">${icon('user')}<div><b>${L('From your coach','من مدربك')}</b><p dir="auto">${esc(plan.m)}</p></div></section>`:''}
    ${homeTip()}${train}
    <section class="box"><div class="head"><h2>${L('Weight today','وزن اليوم')}</h2>${wt?`<span>${icon('check')}<bdi>${wt[1]}</bdi> ${L('kg','كغ')}</span>`:''}</div>
    ${wt?btn('weigh-again',L('Change','تعديل'),{cls:'small'}):`<p class="sub">${L('In the morning, after the toilet and before eating. 3–4 mornings a week.','صباحاً بعد الحمام وقبل الأكل، 3–4 مرات في الأسبوع.')}</p>${weighForm()}`}</section>
    ${checkDue()?`<section class="box"><h2>${L('How was your week?','كيف كان أسبوعك؟')}</h2><p class="sub">${L('Five quick questions for your coach.','خمسة أسئلة سريعة لمدربك.')}</p>${btn('check',L('Answer','الإجابة'))}</section>`:''}
    ${food}${train.includes('data-a="send"')?'':sendCard()}`
}
const weighForm=(v='')=>`<form class="weigh" data-form="weigh"><label for="kg">${L('Weight in kg','الوزن بالكغ')}</label><input id="kg" inputmode="decimal" autocomplete="off" maxlength="6" value="${esc(v)}"><button class="btn">${L('Save','حفظ')}</button></form>`;
const waterLine=()=>plan.f.w?`<p class="sub">${L(`Water: about ${plan.f.w} L a day, more when it is hot.`,`الماء: نحو ${plan.f.w} لتر يومياً، وأكثر في الحر.`)}</p>`:`<p class="sub">${L('Water: the amount you agreed with your doctor.','الماء: الكمية المتفق عليها مع طبيبك.')}</p>`;
const eaten=d=>{const e=mine('ate',{});return e[d]||[]};
const checkDue=()=>{const c=mine('checks',[]).at(-1);return c?daysBetween(c[0],todayISO())>=7:daysBetween(mine('since',todayISO()),todayISO())>=5};
function pageTrain(){
  if(!plan.p)return`<h1>${L('Training','التمرين')}</h1><p>${L('Your coach did not send a program yet.','لم يرسل مدربك برنامجاً بعد.')}</p>`;
  const w=week(),nx=nextUp(),d=mine('draft',null);
  if(lastDays()&&!d)return`<h1>${L('Training','التمرين')}</h1><p class="date">${esc(say(plan.p.n))}</p>${dayPlan(lastDays())}`;
  return`<h1>${L('Training','التمرين')}</h1><p class="date">${esc(say(plan.p.n))}</p>${weekLine(w)}<p>${stopText(w)}</p>
    ${days().map(x=>`<details class="box" ${x.i===nx.day?'open':''}><summary><h2>${esc(say(x.name))}</h2><span>${L(`about ${minOf(x,w)} min`,`نحو ${minOf(x,w)} دقيقة`)}</span>${icon('chev')}</summary>${mobList(L('Warm-up','الإحماء'),x.warm)}${listEx(x.main,w)}${mobList(L('Cool-down','التهدئة'),x.cool)}${d?(d.di===x.i?btn('resume',L('Continue','متابعة'),{cls:'main',ic:'play'}):''):btn('start',L('Start this workout','ابدأ هذا التمرين'),{v:x.i,cls:x.i===nx.day?'main':'',ic:'play'})}</details>`).join('')}
    <section class="box"><h2>${L('For the gym','للنادي')}</h2><p class="sub">${L('Save all the moving pictures on the phone, so they work without internet. Use Wi-Fi: about','احفظ كل الصور المتحركة على الهاتف لتعمل بدون إنترنت. استخدم الواي فاي: نحو')} <bdi>${Math.max(1,Math.round(pictures().length*.27))}</bdi> ${L('MB.','ميغابايت.')}</p>${btn('pictures',L('Save the pictures','حفظ الصور'),{ic:'photo'})}</section>`
}
const mobList=(t,l)=>l?.length?`<div class="mob"><h3>${t}</h3><ul>${l.map(([r,d])=>{const n=refName(r);return`<li><button type="button" data-a="ex" data-v="${esc(n)}">${esc(exName(n))}</button> <bdi>${esc(dose(d))}</bdi></li>`}).join('')}</ul></div>`:'';
const pictures=()=>[...new Set(plan.p.d.flatMap(d=>[...d[2],...d[3],...d[4]].map(x=>exPic(refName(x[0])))))].filter(Boolean);
function pageFood(){
  if(!plan.f)return`<h1>${L('Food','الطعام')}</h1><p>${L('Your coach did not send a meal plan yet.','لم يرسل مدربك خطة وجبات بعد.')}</p>`;
  const many=plan.f.d.length>1,d=foodDay??foodToday(),ms=mealsOn(d),t=dayTotals(ms),names=Array.from({length:7},(_,i)=>{const x=new Date(2026,0,4+(i+(plan.f.b||0))%7,12);return x.toLocaleDateString(lang==='ar'?'ar-EG':'en-GB',{weekday:lang==='ar'?'long':'short'})});
  return`<h1>${L('Food','الطعام')}</h1>${many?`<div class="days" role="group" aria-label="${L('Day','اليوم')}">${names.map((n,i)=>`<button type="button" data-a="foodday" data-v="${i}" aria-pressed="${i===d}">${n}${i===foodToday()?`<i>${L('today','اليوم')}</i>`:''}</button>`).join('')}</div>`:''}
    <dl class="macros"><div><dt>${L('Calories','السعرات')}</dt><dd>${fmtN(t.cal)}</dd></div><div><dt>${L('Protein','بروتين')}</dt><dd>${g(t.prot)}</dd></div><div><dt>${L('Carbs','كربوهيدرات')}</dt><dd>${g(t.carb)}</dd></div><div><dt>${L('Fat','دهون')}</dt><dd>${g(t.fat)}</dd></div></dl>
    ${ms.map(m=>mealBox(m)).join('')}${waterLine()}${btn('shop',L('Shopping list for the week','قائمة مشتريات الأسبوع'),{ic:'cart'})}`
}
function mealBox(m,sheet=false){const cal=Math.round(m.items.reduce((s,i)=>s+i.cal,0)),H=sheet?'h1':'h2';
  return`<section class="${sheet?'':'box'}"><div class="head"><${H}>${esc(say(m.name))}</${H}><span><bdi>${fmtN(cal)}</bdi> ${L('kcal','سعرة')}</span></div><ul class="items">${m.items.map(i=>`<li>${i.name?`<button type="button" data-a="food" data-v="${esc(i.name)}">${esc(foodName(i.name))}</button>`:esc(foodName(null))}<span>${amount(i)}</span></li>`).join('')}</ul>${m.supps.length?`<p class="sub">${icon('pill')}${m.supps.map(([n,d])=>`${esc(say(n))}: ${esc(say(d))}`).join(L(', ','، '))}</p>`:''}</section>`}
function pageMe(){
  const b=mine('body',[]),lg=[...log()].reverse(),others=Object.entries(people()).filter(([k])=>k!==who);
  return`<h1>${esc(plan.n)}</h1>${sendCard(true)}
    <section class="box"><h2>${L('Weight','الوزن')}</h2>${chart(b)}${b.length?`<details><summary>${L('All weigh-ins','كل القياسات')}</summary><ul class="rows">${[...b].reverse().map(([d,k])=>`<li><span>${niceDate(d,{day:'numeric',month:'short',year:'numeric'})}</span><b><bdi>${k}</bdi> ${L('kg','كغ')}</b><button type="button" class="link" data-a="unweigh" data-v="${d}">${L('Delete','حذف')}</button></li>`).join('')}</ul></details>`:`<p class="sub">${L('No weigh-ins yet.','لا توجد قياسات بعد.')}</p>`}${btn('weigh-again',L('Add today’s weight','إضافة وزن اليوم'),{cls:'small'})}</section>
    <section class="box"><h2>${L('My workouts','تماريني')}</h2>${lg.length?`<ul class="rows">${lg.slice(0,30).map(w=>`<li><button type="button" class="link" data-a="past" data-v="${esc(w.id)}">${esc(say(w.day))}</button><span>${niceDate(w.date,{weekday:'short',day:'numeric',month:'short'})}</span></li>`).join('')}</ul>`:`<p class="sub">${L('Finished workouts appear here.','تظهر هنا التمارين المنتهية.')}</p>`}</section>
    <section class="box"><h2>${L('How was your week?','كيف كان أسبوعك؟')}</h2>${btn('check',L('Answer five questions','الإجابة عن خمسة أسئلة'),{cls:'small'})}</section>
    <section class="box"><h2>${L('Your plan','خطتك')}</h2><p class="sub">${L('Sent on','أُرسلت في')} ${niceDate(plan.t)}</p>${btn('paste',L('Paste a new plan','لصق خطة جديدة'),{cls:'small'})}${standalone()?'':btn('install',L('Put it on the home screen','إضافة إلى الشاشة الرئيسية'),{cls:'small'})}
    ${others.map(([k,n])=>btn('person',esc(L(`Open ${n}’s plan`,`فتح خطة ${n}`)),{v:k,cls:'small'})).join('')}</section>
    <p class="sub">${L('Everything stays on this phone. Your coach sees it only when you send it.','كل شيء يبقى على هذا الهاتف. لا يراه مدربك إلا عندما ترسله.')}</p>
    <p class="sub">${L('Pain, dizziness or feeling unwell? Stop training and tell your coach or a doctor.','ألم أو دوخة أو تعب غير معتاد؟ أوقف التمرين وأخبر مدربك أو طبيباً.')}</p>
    ${btn('erase',L('Remove everything from this phone','حذف كل شيء من هذا الهاتف'),{cls:'small quiet'})}`
}
function chart(b){
  const p=b.slice(-40);if(p.length<2)return'';const X=p.map(x=>isoNum(x[0])),Y=p.map(x=>x[1]),lo=Math.min(...Y),hi=Math.max(...Y),pad=Math.max(.5,(hi-lo)*.15),W=320,H=120;
  const x=v=>8+(v-X[0])/Math.max(1,X.at(-1)-X[0])*(W-16),y=v=>H-8-(v-lo+pad)/(hi-lo+2*pad)*(H-16);
  const diff=+(Y.at(-1)-Y[0]).toFixed(1);
  return`<p class="big"><bdi>${Y.at(-1)}</bdi> ${L('kg','كغ')} <small><bdi>${diff>0?'+':diff<0?'−':''}${Math.abs(diff)}</bdi> ${L('kg since','كغ منذ')} ${niceDate(p[0][0],{day:'numeric',month:'short'})}</small></p><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L('Weight over time','الوزن مع الوقت')}"><polyline points="${p.map((_,i)=>x(X[i]).toFixed(1)+','+y(Y[i]).toFixed(1)).join(' ')}"/>${p.map((_,i)=>`<circle cx="${x(X[i]).toFixed(1)}" cy="${y(Y[i]).toFixed(1)}" r="3"/>`).join('')}</svg>`
}
const isoNum=d=>Math.round(parseISO(d)/DAY);

// ── the workout ──
const doneSets=d=>[d.ex.reduce((t,e)=>t+e.sets.filter(s=>s.done).length,0),d.ex.reduce((t,e)=>t+e.sets.length,0)];
function makeEx(row,name=refName(row[0]),reps=row[2]){const s=advice(row,name,reps,week());
  return{name,reps,plan:s.sets,rest:row[3]||90,kind:s.kind,sug:s.text,ph:s.ph,sets:Array.from({length:s.sets},()=>({w:s.w??null,r:null,done:false}))}}
function startWorkout(i){
  if(mine('draft',null))return openWork();const day=days()[i],w=week();if(!day)return;
  save('draft',{id:'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),date:todayISO(),day:day.name,di:i,week:w.num,deload:w.easy,start:Date.now(),at:0,warm:day.warm?.length?0:1,note:'',ex:day.main.map(m=>makeEx(m))});openWork()
}
function openWork(){$('#work').hidden=false;document.body.classList.add('working');pushWork();drawWork();stayAwake()}
function closeWork(){$('#work').hidden=true;document.body.classList.remove('working');wake?.release?.().catch(()=>{});wake=null;clearInterval(tick);tick=null;draw()}
function pushWork(){if(window.history.state?.work)return;window.history.pushState({work:1},'')}
async function stayAwake(){try{if(!$('#work').hidden&&!document.hidden)wake=await navigator.wakeLock.request('screen')}catch{}}
const units=e=>{const count=SET_UNITS[woUnit(e.reps)][0],time=count[0]!=='reps',none=woIncrement(e.name)===0||time;
  return{time,count,none,w:L(...kgLabel(e.name)),r:!time&&/side|leg|arm|each/i.test(repsShow(e.name,e.reps))?L('reps each side','تكرارات لكل جهة'):L(...count)}};
const aim=(e,j)=>e.sets[j]?.r??e.ph?.[j]??e.ph?.at(-1)??null;
function drawWork(){
  const d=mine('draft',null);if(!d)return closeWork();const box=$('#work'),[done,total]=doneSets(d),i=clamp(d.at,0,d.ex.length-1),e=d.ex[i],top=`<header class="wtop"><button type="button" class="round" data-a="leave" aria-label="${L('Close, keep the workout','إغلاق مع حفظ التمرين')}">${icon('back')}</button><div class="segs">${d.ex.map((x,n)=>{const k=x.sets.filter(s=>s.done).length;return`<button type="button" data-a="goto" data-v="${n}" class="${k===x.sets.length?'full':k?'part':''}" ${n===i&&d.warm?'aria-current="step"':''} aria-label="${esc(`${n+1}. ${exName(x.name)}: ${k}/${x.sets.length}`)}"><i></i></button>`}).join('')}</div></header>`;
  if(!d.warm){const day=days()[d.di];box.innerHTML=top+`<div class="wmain"><h1>${L('Warm-up','الإحماء')}</h1><p class="sub">${L('Do these first. They make the first sets feel better.','ابدأ بهذه الحركات، فهي تجهّزك للمجموعات الأولى.')}</p>${mobCards(day?.warm||[])}${btn('warmed',L('Warm-up done','انتهى الإحماء'),{cls:'main'})}</div>`;return}
  if(done===total||d.end){const day=days()[d.di];box.innerHTML=top+`<div class="wmain"><h1>${done===total?L('All sets done','اكتملت كل المجموعات'):L('Finish here?','إنهاء التمرين الآن؟')}</h1><p class="sub">${L(`${done} of ${total} sets`,`${done} من ${total} مجموعة`)}</p>
    ${day?.cool?.length?`<h2>${L('Cool-down','التهدئة')}</h2>${mobCards(day.cool)}`:''}<label class="field" for="note">${L('Note for your coach (optional)','ملاحظة لمدربك (اختياري)')}</label><textarea id="note" maxlength="300" rows="3" dir="auto" data-in="note">${esc(d.note)}</textarea>
    ${btn('finish',L('Save workout','حفظ التمرين'),{cls:'main'})}${done<total?btn('unend',L('Back to the workout','العودة إلى التمرين')):''}</div>`;return}
  const fix=d.fix!=null&&e.sets[d.fix]?.done?d.fix:null,j=fix??e.sets.findIndex(s=>!s.done),s=e.sets[j],u=units(e),row=days()[d.di]?.main.find(m=>refName(m[0])===(e.was||e.name)),next=nextOpen(d,i);
  const step=(k,val,ph,unit,label)=>`<div class="step"><button type="button" data-a="step" data-v="${k}-" aria-label="${L('Less','أقل')}: ${label}">${icon('minus')}</button><label><input id="in-${k}" data-in="${k}" inputmode="${k==='w'?'decimal':'numeric'}" autocomplete="off" maxlength="6" value="${val==null?'':fmtKg(val)}" placeholder="${ph==null?'–':fmtKg(ph)}" aria-label="${label}"><span>${unit}</span></label><button type="button" data-a="step" data-v="${k}+" aria-label="${L('More','أكثر')}: ${label}">${icon('plus')}</button></div>`;
  box.innerHTML=top+`<div class="wmain">${pic(e.name)}<h1>${esc(exName(e.name))}</h1><p class="target"><b><bdi>${e.sets.length} × ${esc(goal(e.name,e.reps))}</bdi></b><button type="button" class="link" data-a="ex" data-v="${esc(e.name)}">${L('How to do it','طريقة الأداء')}</button>${row?.[6]?.length&&!e.sets.some(x=>x.done)?`<button type="button" class="link" data-a="swap">${L('Machine busy?','الجهاز مشغول؟')}</button>`:''}</p>
    ${e.was?`<p class="sub">${L('Today instead of','اليوم بدلاً من')} ${esc(exName(e.was))}</p>`:''}<p class="tip ${esc(e.kind)}">${icon({up:'up',down:'down',deload:'moon',first:'target'}[e.kind]||'refresh')}<span>${esc(dose(e.sug))}</span></p>
    <div class="sets" role="group" aria-label="${L('Sets','المجموعات')}">${e.sets.map((x,n)=>x.done?`<button type="button" data-a="fix" data-v="${n}" class="done ${n===j?'now':''}">${icon('check')}<bdi>${x.w?`${fmtKg(x.w)} × `:''}${fmtKg(x.r)}</bdi></button>`:`<span class="${n===j?'now':''}">${n+1}</span>`).join('')}</div>
    ${s?`${step('w',s.w,u.none?0:null,u.w,L('Weight in kg','الوزن بالكغ'))}${step('r',aim(e,j),null,u.r,{reps:L('Reps','التكرارات'),seconds:L('Seconds','الثواني')}[u.count[0]]||u.r)}${btn('done',fix!=null?L('Save the change','حفظ التعديل'):L(`Set ${j+1} done`,`تمت المجموعة ${j+1}`),{cls:'main'})}`
      :btn('goto',next<0?L('Finish','إنهاء'):L('Next exercise','التمرين التالي'),{v:next<0?i:next,cls:'main'})}
    <div id="rest"></div>${next>=0&&s?`<p class="sub">${L('Then','ثم')}: ${esc(exName(d.ex[next].name))}</p>`:''}
    <div class="wfoot">${i<d.ex.length-1&&s?btn('goto',L('Skip for now','تجاوز الآن'),{v:i+1,cls:'small quiet'}):''}${btn('end',L('Finish workout','إنهاء التمرين'),{cls:'small quiet'})}</div></div>`;
  drawRest()
}
const nextOpen=(d,i)=>{for(let k=1;k<d.ex.length;k++){const n=(i+k)%d.ex.length;if(d.ex[n].sets.some(s=>!s.done))return n}return-1};
const pic=n=>exPic(n)?`<button type="button" class="pic" data-a="pic" aria-label="${L('Stop or start the movement','إيقاف الحركة أو تشغيلها')}"><img src="${exPic(n)}" alt="" width="540" height="540"><canvas width="540" height="540" hidden></canvas></button>`:'';
const mobCards=l=>`<ul class="rows">${l.map(([r,d])=>{const n=refName(r);return`<li><button type="button" class="link" data-a="ex" data-v="${esc(n)}">${esc(exName(n))}</button><bdi>${esc(dose(d))}</bdi></li>`}).join('')}</ul>`;
const num=(v,hi)=>{const t=String(v).trim().replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[,٫]/g,'.');if(t==='')return null;const n=+t;return Number.isFinite(n)&&n>=0&&n<=hi?Math.round(n*100)/100:NaN};
function current(d){const e=d.ex[d.at],fix=d.fix!=null&&e.sets[d.fix]?.done?d.fix:null;return{e,j:fix??e.sets.findIndex(s=>!s.done),fix}}
function setValue(k,val){const d=mine('draft',null),{e,j}=current(d);if(j<0)return;e.sets[j][k]=val;
  if(k==='w')for(let n=j+1;n<e.sets.length;n++)if(!e.sets[n].done)e.sets[n].w=val;save('draft',d)}
function readInputs(){const w=num($('#in-w').value,1000),r=num($('#in-r').value,20000);
  for(const [k,v] of [['w',w],['r',r]])$('#in-'+k).classList.toggle('bad',Number.isNaN(v));return Number.isNaN(w)||Number.isNaN(r)?null:{w,r}}
function setDone(){
  const v=readInputs();if(!v)return toast(L('Check the numbers.','راجع الأرقام.'));
  if(!(v.r>0)){$('#in-r').classList.add('bad');return toast(L('Enter how many you did.','أدخل العدد الذي نفذته.'))}
  const d=mine('draft',null),{e,j,fix}=current(d);if(j<0)return;Object.assign(e.sets[j],{w:v.w,r:v.r,done:true});
  if(fix==null)for(let n=j+1;n<e.sets.length;n++)if(!e.sets[n].done)e.sets[n].w=v.w;
  delete d.fix;const more=doneSets(d)[0]<doneSets(d)[1];
  if(fix==null&&more){rest={end:Date.now()+e.rest*1000,all:e.rest};sound(true);if(e.sets.every(s=>s.done)){const n=nextOpen(d,d.at);if(n>=0)d.at=n}}else rest=fix==null?null:rest;
  if(save('draft',d))drawWork();$('#work').scrollTo(0,0)
}
function drawRest(){
  clearInterval(tick);tick=null;const show=()=>{const el=$('#rest');if(!el||!rest)return;const s=Math.ceil((rest.end-Date.now())/1000);
    if(s<=0){el.innerHTML=`<p class="ready">${icon('check')}${L('Rest is over. Next set!','انتهت الراحة. المجموعة التالية!')}</p>`;clearInterval(tick);tick=null;if(s>-3){sound();navigator.vibrate?.([200,100,200])}rest=null;return}
    const t=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;if(!el.firstChild)el.innerHTML=`<div class="rest"><span>${L('Rest','راحة')}</span><b role="timer"></b><button type="button" class="link" data-a="more"><bdi>+30</bdi></button><button type="button" class="link" data-a="skip">${L('Skip','تجاوز')}</button></div><progress max="1"></progress>`;
    el.querySelector('b').textContent=t;el.querySelector('progress').value=clamp((rest.end-Date.now())/1000/rest.all,0,1)};
  if(rest){show();if(rest)tick=setInterval(show,250)}
}
let audio;function sound(wakeOnly){try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();if(wakeOnly)return;for(const t of[0,.25]){const o=audio.createOscillator(),v=audio.createGain();o.frequency.value=880;v.gain.value=.15;o.connect(v).connect(audio.destination);o.start(audio.currentTime+t);o.stop(audio.currentTime+t+.15)}}catch{}}
function finish(){
  const d=mine('draft',null),ex=d.ex.map(e=>({n:movementLabel(e.name),r:e.reps,p:e.plan,t:e.rest,...(e.was?{o:movementLabel(e.was)}:{}),s:e.sets.filter(s=>s.done&&s.r>0).map(s=>[s.w??0,s.r])})).filter(e=>e.s.length);
  if(!ex.length){ls.removeItem(`cr.${who}.draft`);rest=null;leaveWork();return toast(L('No sets were ticked, so nothing was saved.','لم تُنفّذ أي مجموعة، لذلك لم يُحفظ شيء.'))}
  const rec={id:d.id,date:d.date,day:d.day,prog:plan.p.n,progId:plan.p.i,week:d.week,...(d.deload?{deload:true}:{}),start:d.start,end:Date.now(),...(d.note?{note:d.note}:{}),ex};
  const all=[...log().filter(w=>w.id!==rec.id),rec].slice(-400);if(!save('log',all))return;
  ls.removeItem(`cr.${who}.draft`);rest=null;tab='today';leaveWork();toast(L('Workout saved. Well done!','حُفظ التمرين. أحسنت!'))
}
function leaveWork(){if(window.history.state?.work)window.history.back();else closeWork()}
window.addEventListener('popstate',()=>{if($('#sheet').open)$('#sheet').close();if(!$('#work').hidden)closeWork()});

// ── sheets ──
function sheet(html){const s=$('#sheet');$('#sheet-in').innerHTML=`<button type="button" class="round x" data-a="close" aria-label="${L('Close','إغلاق')}">${icon('plus')}</button>${html}`;if(!s.open)s.showModal();s.scrollTop=0}
const shut=()=>{if($('#sheet').open)$('#sheet').close()};
$('#sheet').addEventListener('click',e=>{if(e.target===$('#sheet'))shut()});
function sheetEx(name){const m=exMeta(name);sheet(`${pic(name)}<h1>${esc(exName(name))}</h1>${m?.muscle?`<p class="sub">${esc(L(m.muscle,m.muscleAr))} · ${esc(L(m.equipment,say(m.equipment)===m.equipment?LIB.x[m.id][7]:say(m.equipment)))}</p>`:''}<p>${esc(exHow(name))}</p><p class="sub">${L('Move slowly and in control. Stop if you feel sharp pain, and tell your coach.','تحرك ببطء وتحكم. توقف إن شعرت بألم حاد وأخبر مدربك.')}</p>`)}
function sheetSwap(){const d=mine('draft',null),e=d.ex[d.at],row=days()[d.di].main.find(m=>refName(m[0])===(e.was||e.name)),used=d.ex.map(x=>x.name);
  const list=[...(e.was?[[e.was,row[2]]]:[]),...row[6].map(a=>Array.isArray(a)?[refName(a[0]),a[1]]:[refName(a),row[2]])].filter(([n])=>!used.includes(n));
  sheet(`<h1>${L('Do this instead, today','بديل لهذا اليوم')}</h1><p class="sub">${L('These train the same muscles and fit your plan.','تدرّب العضلات نفسها وتناسب خطتك.')}</p>${list.length?`<ul class="rows">${list.map(([n,r])=>`<li><div><b>${esc(exName(n))}</b><span><bdi>${esc(goal(n,r))}</bdi></span></div>${btn('swapto',L('Choose','اختيار'),{v:JSON.stringify([n,r]),cls:'small'})}</li>`).join('')}</ul>`:`<p>${L('Nothing else fits today. Skip it and come back later.','لا يوجد بديل مناسب اليوم. تجاوزه وعد إليه لاحقاً.')}</p>`}`)}
function swapTo([name,reps]){const d=mine('draft',null),e=d.ex[d.at],from=e.was||e.name,row=days()[d.di].main.find(m=>refName(m[0])===from);if(!row||!exMeta(name))return;
  const x=makeEx(row,name,reps);if(name!==from)x.was=from;d.ex[d.at]=x;save('draft',d);shut();drawWork()}
/* A client with lactose intolerance makes the sweets with lactose-free milk and yogurt, and buys whey isolate */
const milkFree=name=>plan.f?.z&&own(LIB.z,name)?LIB.z[name]:null;
function sheetFood(name){const f=FOOD_BY_NAME[name],d=LIB.d[name];if(!f)return;let body='';
  if(d?.bake){const b=d.bake;body=`<p class="sub">${L(b.makes[0],b.makes[1])} ${L(`${b.min} minutes.`,`${b.min} دقيقة.`)}</p><ul class="items">${b.items.map(([en,ar,q,qa],i)=>`<li>${esc(L(...(milkFree(d.items[i][0])?.slice(1)||[en,ar])))}<span>${esc(L(q,qa))}</span></li>`).join('')}<li>${esc(L(b.cup[0],b.cup[1]))}</li></ul><ol class="how">${b.steps.map(s=>`<li>${esc(L(s[0],s[1]))}</li>`).join('')}</ol><p class="sub">${esc(L(b.keep[0],b.keep[1]))}</p>`}
  else if(d){const tip=Array.isArray(plan.f?.a)&&plan.f.a.find(x=>Array.isArray(x)&&foodAt(x[0])===name);body=`<p><b>${L('When you order:','عند الطلب:')}</b> ${esc(L(...(tip?tip.slice(1).map(String):d.ask)))}</p>`}
  else body=`<ol class="how">${f.how.map(h=>`<li>${esc(L(h[0],h[1]))}</li>`).join('')}</ol>`;
  sheet(`<h1>${esc(foodName(name))}</h1>${body}`)}
function shopping(){const tot={};const add=(name,q)=>{tot[name]=(tot[name]||0)+buyG(name,q)};
  for(let d=0;d<7;d++)mealsOn(plan.f.d.length<7?0:d).forEach(m=>m.items.forEach(i=>{if(!i.name)return;const x=LIB.d[i.name];if(!x)return add(i.name,i.g);if(x.items)x.items.forEach(([n,q])=>add(milkFree(n)?.[0]||n,q*i.g/(x.g*x.pieces/x.serve)))}));return tot}
const buy=(name,q)=>{const[n,unit,whites]=buyAmount(name,q);return unit==='egg'?L(`${n} egg${n===1?'':'s'}`,n+' بيضات'):unit==='carton'?L(`${n} L carton (~${whites} whites)`,`علبة ${n} لتر (~${whites} بياض بيضة)`):`${n} ${L(unit,{kg:'كغ',g:'غ',L:'لتر',ml:'مل'}[unit])}`};
function sheetShop(){const t=shopping(),got=mine('shop',{t:0,g:[]}),on=got.t===plan.at?got.g:[],cats=[['protein',L('Protein','البروتين')],['carb',L('Bread, rice and grains','الخبز والأرز والحبوب')],['fruit',L('Fruit','الفواكه')],['veg',L('Vegetables','الخضار')],['fat',L('Oils, nuts and dairy','الزيوت والمكسرات والألبان')]];
  sheet(`<h1>${L('Shopping list','قائمة التسوق')}</h1><p class="sub">${L('How much to buy for 7 days: fruit and vegetables with peel and stone, rice, pasta and beans dry. Tap what you have.','الكميات للشراء لمدة 7 أيام: الفواكه والخضار مع القشر والنواة، والأرز والمعكرونة والبقول جافة. اضغط على ما اشتريته.')}</p>${cats.map(([c,l])=>{const x=Object.keys(t).filter(n=>FOOD_BY_NAME[n].cat===c).sort((a,b)=>t[b]-t[a]);return x.length?`<h2>${l}</h2><ul class="shop">${x.map(n=>`<li><button type="button" data-a="got" data-v="${esc(n)}" aria-pressed="${on.includes(n)}">${icon('check')}<span>${esc(foodName(n))}</span><b>${buy(n,t[n])}</b></button></li>`).join('')}</ul>`:''}).join('')}`)}
function sheetCheck(){const labels=[L('Sleep (average a night)','النوم (معدل الليلة)'),L('Hunger','الجوع'),L('Energy','الطاقة'),L('Stress','التوتر'),L('Did you follow the meal plan?','هل اتبعت خطة الوجبات؟')];
  sheet(`<h1>${L('How was your week?','كيف كان أسبوعك؟')}</h1><p class="sub">${L('The last 7 days.','آخر 7 أيام.')}</p><form data-form="check">${CI_Q.map((q,i)=>`<fieldset><legend>${labels[i]}</legend><div class="opts">${q[2].map((o,n)=>`<label><input type="radio" name="q${i}" value="${n}" required><span>${esc(L(o,CI_AR[i][n]))}</span></label>`).join('')}</div></fieldset>`).join('')}<label class="field" for="cnote">${L('Anything else? (optional)','شيء آخر؟ (اختياري)')}</label><textarea id="cnote" maxlength="300" rows="2" dir="auto"></textarea><button class="btn main">${L('Save','حفظ')}</button></form>`)}
function sheetPast(id){const w=log().find(x=>x.id===id);if(!w)return;const mins=w.start&&w.end?Math.max(1,Math.round((w.end-w.start)/60000)):0;
  sheet(`<h1>${esc(say(w.day))}</h1><p class="sub">${niceDate(w.date)}${mins?` · ${L(`${mins} min`,`${mins} دقيقة`)}`:''}</p><ul class="rows">${w.ex.map(e=>`<li><span>${esc(labelName(e.n))}</span><bdi>${e.s.map(([a,b])=>a?`${fmtKg(a)}×${fmtKg(b)}`:fmtKg(b)).join(' · ')}</bdi></li>`).join('')}</ul>${w.note?`<p dir="auto">${esc(w.note)}</p>`:''}${sentIds().includes(w.id)?'':btn('unpast',L('Delete this workout','حذف هذا التمرين'),{v:w.id,cls:'small quiet'})}`)}
const labelName=n=>{const s=Object.keys(SUPPORTED_NAMES).find(k=>SUPPORTED_NAMES[k]===n);if(s){const m=exMeta(s);if(m?.sup)return L(m.sup[0],m.sup[1])}return exName(n)};
function ask(title,text,label,act,v=''){sheet(`<h1>${title}</h1><p>${text}</p>${btn(act,label,{v,cls:'main'})}${btn('close',L('Cancel','إلغاء'))}`)}

// ── sending to the coach ──
const sentIds=()=>mine('sent',{ids:[]}).ids;
const pieces=()=>[...log().map(w=>w.id),...mine('body',[]).map(b=>`b${b[0]}=${b[1]}`),...mine('checks',[]).map(c=>`k${c[0]}=${c.slice(1,6).join('')}`)];
const unsent=()=>{const s=new Set(sentIds());return pieces().filter(x=>!s.has(x)).length};
function sendCard(always){const n=unsent();if(!n&&!always)return'';
  return`<div class="send ${always?'box':''}">${n?`<p>${L('Your coach has not seen your latest results.','لم يرَ مدربك آخر نتائجك بعد.')}</p>${btn('send',L('Send to coach','إرسال إلى المدرب'),{cls:'main',ic:'x-right'})}`:`<p class="sub">${pieces().length?`${icon('check')}${L('Everything has been sent to your coach.','أُرسل كل شيء إلى مدربك.')}`:L('After your first workout or weigh-in you can send it to your coach here.','بعد أول تمرين أو قياس وزن يمكنك إرساله إلى مدربك من هنا.')}</p>${pieces().length?btn('send',L('Send again','إرسال مرة أخرى'),{cls:'small'}):''}`}</div>`}
/* Up to the last 5 weeks and anything not sent yet go along, so a lost message never loses a workout. The coach's app skips what it already has. */
async function message(){
  const s=new Set(sentIds()),week7=shiftDate(todayISO(),-6),n=log().filter(x=>x.date>=week7).length,last=mine('body',[]).at(-1);let code='';
  for(const back of [35,21,14,7,0]){const from=back?shiftDate(todayISO(),-back):'9',w=log().filter(x=>x.date>=from||!s.has(x.id)),b=mine('body',[]).filter(x=>x[0]>=from||!s.has(`b${x[0]}=${x[1]}`)),c=mine('checks',[]).filter(x=>x[0]>=from||!s.has(`k${x[0]}=${x.slice(1,6).join('')}`));
    if(!back&&!w.length&&!b.length&&!c.length)break;code=await packText('M',{v:1,k:who,n:plan.n,at:Date.now(),w,b,c});if(code.length<4000)break}
  return{ids:pieces(),text:L(`${plan.n}: ${n} workout${n===1?'':'s'} in the last 7 days${last?`, weight ${last[1]} kg`:''}.\nFor the Coach Ramzi app (copy the whole message):`,`${plan.n}: ${screenCount(n+' تمارين')} في آخر 7 أيام${last?`، الوزن ${last[1]} كغ`:''}.\nلتطبيق Coach Ramzi (انسخ الرسالة كاملة):`)+'\n'+code}
}
let outgoing=null;
async function sheetSend(){outgoing=await message();const tel=/^\d{8,15}$/.test(plan.c||'')?plan.c:'';
  sheet(`<h1>${L('Send to coach','إرسال إلى المدرب')}</h1><p>${L('This makes a message with your workouts, weight and answers. Send it to your coach on WhatsApp.','ستُنشأ رسالة فيها تمارينك ووزنك وإجاباتك. أرسلها إلى مدربك على واتساب.')}</p>
    <a class="btn main" data-a="sent" href="https://wa.me/${tel}?text=${encodeURIComponent(outgoing.text)}" target="_blank" rel="noopener">${icon('x-right')}<span>${L('Open WhatsApp','فتح واتساب')}</span></a>${navigator.share?btn('share',L('Send another way','إرسال بطريقة أخرى')):''}${btn('copy',L('Copy the message','نسخ الرسالة'))}`)}
const markSent=()=>{if(outgoing){save('sent',{ids:outgoing.ids,at:Date.now()});draw(true)}};

// ── a plan arrives ──
async function receive(text,{quiet=false}={}){
  let x;try{x=await unpackText('P',text)}catch(e){if(quiet&&e.message==='none')return false;
    toast({cut:L('Part of the message is missing. Copy the whole message, or ask your coach to send it again.','جزء من الرسالة ناقص. انسخ الرسالة كاملة أو اطلب من مدربك إرسالها مرة أخرى.'),new:L('Close the app, connect to the internet and open it again, then try once more.','أغلق التطبيق واتصل بالإنترنت وافتحه من جديد ثم حاول مرة أخرى.')}[e.message]||L('This message has no plan in it.','لا توجد خطة في هذه الرسالة.'));return false}
  let fine=false;try{fine=okPlan(x)&&!!tidy(x)}catch{}
  if(!fine){toast(L('This plan cannot be read. Ask your coach to send it again.','لا يمكن قراءة هذه الخطة. اطلب من مدربك إرسالها مرة أخرى.'));return false}
  const old=read(x.k+'.plan',null);
  if(old&&old.at>=x.at){if(who!==x.k){usePerson(x.k);draw()}if(!quiet)toast(L('You already have this plan.','هذه الخطة موجودة لديك.'));return true}
  if(!write(x.k+'.plan',x))return false;
  write('people',{...people(),[x.k]:x.n});if(!read(x.k+'.since',null))write(x.k+'.since',todayISO());
  if(!old&&read('lang',null)===null||!who){lang=x.l==='ar'?'ar':'en';write('lang',lang)}
  usePerson(x.k);tab='today';foodDay=null;if(!apple)window.history.replaceState(window.history.state,'',location.pathname);draw();toast(old?L('Your new plan is ready.','خطتك الجديدة جاهزة.'):L('Your plan is ready.','خطتك جاهزة.'));navigator.storage?.persist?.().catch(()=>{});return true
}
async function paste(){try{const t=await navigator.clipboard.readText();if(/CRP\d+[dr]\./.test(t)){if(await receive(t))shut();return}}catch{}
  sheet(`<h1>${L('Paste the message','لصق الرسالة')}</h1><p>${L('In WhatsApp, press and hold your coach’s message and choose Copy. Then paste it here.','في واتساب، اضغط مطولاً على رسالة مدربك واختر نسخ، ثم الصقها هنا.')}</p><form data-form="paste"><label class="field" for="pasted">${L('The message','الرسالة')}</label><textarea id="pasted" rows="5" dir="ltr"></textarea><button class="btn main">${L('Open the plan','فتح الخطة')}</button></form>`);$('#pasted').focus()}

// ── the home screen ──
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1;
let prompt_=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt_=e;if(plan&&$('#work').hidden)draw(true)});
function homeTip(){return standalone()||mine('tip',0)||mine('draft',null)?'':`<section class="box tipbox"><h2>${L('Keep it on your phone','احتفظ به على هاتفك')}</h2><p>${apple?L('Do this now, before your first workout: iPhones can clear pages that are not on the home screen.','افعل هذا الآن قبل أول تمرين، فقد يمسح الآيفون الصفحات غير الموجودة على الشاشة الرئيسية.'):L('Add it to your home screen, so it opens like an app, also without internet.','أضفه إلى الشاشة الرئيسية ليفتح مثل التطبيقات، حتى بدون إنترنت.')}</p>${btn('install',L('Show me how','كيف أفعل ذلك؟'),{cls:'small'})}${btn('notip',L('Not now','ليس الآن'),{cls:'small quiet'})}</section>`}
async function install(){if(prompt_){prompt_.prompt();const r=await prompt_.userChoice;prompt_=null;if(r.outcome==='accepted'){save('tip',1);draw(true)}return}
  sheet(`<h1>${L('Put it on the home screen','إضافة إلى الشاشة الرئيسية')}</h1><ol class="how">${(apple?[L('Open this page in Safari.','افتح هذه الصفحة في سفاري.'),L('Press the Share button (a square with an arrow up).','اضغط زر المشاركة (مربع يخرج منه سهم للأعلى).'),L('Choose “Add to Home Screen”, then “Add”.','اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».'),L('From now on, open Coach Ramzi from the home screen.','من الآن فصاعداً، افتح Coach Ramzi من الشاشة الرئيسية.')]:[L('Press the menu of the browser (three dots).','اضغط قائمة المتصفح (ثلاث نقاط).'),L('Choose “Add to Home screen” or “Install app”.','اختر «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».'),L('From now on, open Coach Ramzi from the home screen.','من الآن فصاعداً، افتح Coach Ramzi من الشاشة الرئيسية.')]).map(t=>`<li>${t}</li>`).join('')}</ol>`)}
/* iPhones keep a home-screen app's data apart from Safari's. Without a manifest the icon opens the page's own address, and that address still holds the plan. */
if(!apple){const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.append(l)}

let toastT;function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('on');if($('#sheet').open)$('#sheet').append(el);else document.body.append(el);clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),4200)}
/* Three tries for each picture: one hiccup of a mobile connection must not stop the whole list */
async function savePictures(b){const all=pictures();if(!('caches'in window))return;b.disabled=true;const label=b.querySelector('span');try{const c=await caches.open(PICTURES);let n=0;for(const u of all){for(let t=0;!await c.match(u);t++){if(t>2)throw 0;if(t)await new Promise(r=>setTimeout(r,1500));await c.add(u).catch(()=>{})}label.textContent=`${++n} / ${all.length}`}label.textContent=L('Saved ✓','حُفظت ✓')}catch{b.disabled=false;label.textContent=L('No internet. Try again.','لا يوجد إنترنت. حاول مجدداً.')}}

// ── buttons ──
const act={
  lang(){lang=lang==='ar'?'en':'ar';write('lang',lang);shut();draw();if(!$('#work').hidden)drawWork()},
  tab(v){tab=v;foodDay=null;draw();$('#main').focus({preventScroll:true})},
  ate(v){const e=mine('ate',{}),d=todayISO(),i=+v,l=e[d]||[];save('ate',{...Object.fromEntries(Object.entries(e).filter(([k])=>k>=shiftDate(d,-14))),[d]:l.includes(i)?l.filter(x=>x!==i):[...l,i]});draw(true)},
  meal(v){const [d,i]=v.split('.').map(Number);sheet(mealBox(mealsOn(d)[i],true))},
  food(v){sheetFood(v)},foodday(v){foodDay=+v;draw(true)},shop(){sheetShop()},
  got(v){const s=mine('shop',{t:0,g:[]}),l=s.t===plan.at?s.g:[];save('shop',{t:plan.at,g:l.includes(v)?l.filter(x=>x!==v):[...l,v]});const y=$('#sheet').scrollTop;sheetShop();$('#sheet').scrollTop=y},
  ex(v){sheetEx(v)},start(v){startWorkout(+v)},resume(){openWork()},leave(){leaveWork()},close(){shut()},
  warmed(){const d=mine('draft');d.warm=1;save('draft',d);drawWork()},
  goto(v){const d=mine('draft');d.at=+v;d.warm=1;delete d.end;delete d.fix;save('draft',d);drawWork();$('#work').scrollTo(0,0)},
  step(v){const k=v[0],dir=v[1]==='+'?1:-1,d=mine('draft'),{e,j}=current(d),el=$('#in-'+k),now=num(el.value,20000);let x=Number.isNaN(now)||now==null?(k==='r'?aim(e,j)||0:0):now;
    x=k==='w'?stepLoad(e.name,x,dir):Math.max(1,x+dir*SET_UNITS[woUnit(e.reps)][1]);el.value=fmtKg(x);el.classList.remove('bad');setValue(k,x)},
  done(){setDone()},fix(v){const d=mine('draft');d.fix=d.fix===+v?null:+v;save('draft',d);drawWork()},
  swap(){sheetSwap()},swapto(v){swapTo(JSON.parse(v))},more(){if(rest){rest.end+=30000;rest.all+=30}},skip(){rest=null;clearInterval(tick);$('#rest').innerHTML=''},
  end(){const d=mine('draft');if(!doneSets(d)[0])return ask(L('Stop this workout?','إيقاف هذا التمرين؟'),L('No set is done yet, so nothing will be saved.','لم تُنفّذ أي مجموعة بعد، لذلك لن يُحفظ شيء.'),L('Stop','إيقاف'),'drop');d.end=1;save('draft',d);drawWork();$('#work').scrollTo(0,0)},
  drop(){shut();ls.removeItem(`cr.${who}.draft`);rest=null;leaveWork()},unend(){const d=mine('draft');delete d.end;save('draft',d);drawWork()},finish(){finish()},
  pic(v,b){const im=b.querySelector('img'),c=b.querySelector('canvas');if(c.hidden){try{c.getContext('2d').drawImage(im,0,0,540,540)}catch{}c.hidden=false;im.hidden=true}else{c.hidden=true;im.hidden=false}},
  'weigh-again'(){const t=mine('body',[]).find(x=>x[0]===todayISO());sheet(`<h1>${L('Weight today','وزن اليوم')}</h1>${weighForm(t?.[1]??'')}`);$('#sheet #kg').focus()},
  unweigh(v){save('body',mine('body',[]).filter(x=>x[0]!==v));draw(true)},check(){sheetCheck()},past(v){sheetPast(v)},unpast(v){save('log',log().filter(w=>w.id!==v));shut();draw(true)},
  send(){sheetSend()},sent(){setTimeout(()=>{markSent();shut()},600)},async share(){try{await navigator.share({text:outgoing.text});markSent();shut()}catch{}},
  async copy(){try{await navigator.clipboard.writeText(outgoing.text);markSent();toast(L('Copied. Paste it in the chat with your coach.','تم النسخ. الصقها في محادثة مدربك.'))}catch{$('#sheet-in').insertAdjacentHTML('beforeend',`<textarea rows="5" readonly dir="ltr">${esc(outgoing.text)}</textarea>`);$('#sheet textarea').select()}},
  paste(){paste()},install(){install()},notip(){save('tip',1);draw(true)},pictures(v,b){savePictures(b)},
  person(v){usePerson(v);tab='today';draw()},
  erase(){ask(L('Remove everything?','حذف كل شيء؟'),L('Your plan, workouts and weigh-ins will be gone from this phone. What you already sent stays with your coach.','ستُحذف خطتك وتمارينك وقياساتك من هذا الهاتف. ما أرسلته يبقى لدى مدربك.'),L('Remove','حذف'),'erased')},
  erased(){for(const k of Object.keys(ls))if(k.startsWith('cr.'))ls.removeItem(k);shut();window.history.replaceState(null,'',location.pathname);usePerson(null);draw()}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;act[b.dataset.a]?.(b.dataset.v,b)});
document.addEventListener('input',e=>{const k=e.target.dataset?.in;if(!k)return;if(k==='note'){const d=mine('draft');d.note=e.target.value.slice(0,300);return void save('draft',d)}const v=num(e.target.value,k==='w'?1000:3600);e.target.classList.toggle('bad',Number.isNaN(v));if(!Number.isNaN(v)&&v!=null)setValue(k,v)});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target.dataset.form;
  if(f==='weigh'){const v=num(e.target.querySelector('input').value,350);if(!(v>=25))return toast(L('Enter a weight between 25 and 350 kg.','أدخل وزناً بين 25 و350 كغ.'));const b=mine('body',[]).filter(x=>x[0]!==todayISO());b.push([todayISO(),Math.round(v*10)/10]);b.sort((x,y)=>x[0]<y[0]?-1:1);if(save('body',b.slice(-800))){shut();draw(true);toast(L('Weight saved.','حُفظ الوزن.'))}}
  if(f==='check'){const a=CI_Q.map((_,i)=>+new FormData(e.target).get('q'+i)),c=mine('checks',[]).filter(x=>x[0]!==todayISO());c.push([todayISO(),...a,$('#cnote').value.trim().slice(0,300)]);if(save('checks',c.slice(-150))){shut();draw(true);toast(L('Saved. Send it to your coach.','حُفظت. أرسلها إلى مدربك.'))}}
  if(f==='paste')receive($('#pasted').value).then(ok=>ok&&shut())});
document.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.closest('.pic')?.remove()},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(!$('#work').hidden)stayAwake();else if(plan&&!$('#sheet').open&&!document.activeElement?.matches('input,textarea'))draw(true)});
window.addEventListener('hashchange',()=>{if(/CRP\d/.test(location.hash))receive(decodeURIComponent(location.hash))});

if(who)usePerson(who);
draw();
if(/CRP\d/.test(location.hash))receive(decodeURIComponent(location.hash),{quiet:!!standalone()});
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){const sw=navigator.serviceWorker;
  /* A newer version has been saved on this phone: show it now, or when a busy client comes back to the app; once an hour at most */
  let newer=false,asked=Date.now();const show=()=>{try{if(!newer||tab!=='today'||!$('#work').hidden||$('#sheet').open||document.activeElement?.matches('input,textarea')||Date.now()-(+sessionStorage.getItem('cr.new')||0)<36e5)return;sessionStorage.setItem('cr.new',Date.now());location.reload()}catch{}};
  if(sw.controller)sw.addEventListener('controllerchange',()=>{newer=true;show()});
  sw.register('sw.js').then(r=>sw.controller&&r.update()).catch(()=>{}); /* ask at every opening, not only when the browser thinks of it */
  /* An app that stays open for days asks for a newer version too, once an hour at most */
  document.addEventListener('visibilitychange',()=>{if(document.hidden)return;show();if(Date.now()-asked<36e5)return;asked=Date.now();sw.getRegistration().then(r=>r?.update()).catch(()=>{})})}
