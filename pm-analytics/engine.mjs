// PM Analytics: deterministic calculations, independent from Amplitude.
// All timestamps are UTC; no external requests.
const DAY=86400000;
export const FLOWS={food:['app_opened','restaurant_list_viewed','restaurant_opened','item_added','cart_viewed','checkout_started','order_completed'],wallet:['wallet_opened','wallet_registered','wallet_add_card_started','wallet_card_added','wallet_tokenize_started','wallet_card_tokenized','wallet_payment_attempted','wallet_payment_success']};
const day=t=>new Date(t).toISOString().slice(0,10);
const ratio=(a,b)=>b?a/b:null;
const mapCount=(m,k,n=1)=>m.set(k,(m.get(k)||0)+n);
const outcome=p=>p==='wallet'?'wallet_payment_success':'order_completed';
export function prepare(raw){
 if(!Array.isArray(raw)||!raw.length||raw.length>650000)throw Error('Ожидается JSON-массив: 1–650 000 событий.');
 const seen=new Set(),events=[];let duplicates=0;
 for(const e of raw){
  if(!e||typeof e.event_type!=='string'||!e.event_type||typeof e.user_id!=='string'||!e.user_id||!Number.isSafeInteger(e.time)||e.time<0||e.time>8640000000000000||!Number.isSafeInteger(e.session_id)||e.session_id>e.time)throw Error('Некорректное событие: нужны event_type, user_id, time, session_id.');
  if(e.insert_id){if(seen.has(e.insert_id)){duplicates++;continue}seen.add(e.insert_id)}
  const p=e.event_properties||{},u=e.user_properties||{},product=p.product||(/^(wallet_)/.test(e.event_type)?'wallet':'food');
  if(!['food','wallet'].includes(product))throw Error('Неизвестный product: '+product);
  events.push({name:e.event_type,user:e.user_id,time:e.time,session:e.session_id,product,run:p.simulation_run||'(без run)',p,u});
 }
 events.sort((a,b)=>a.time-b.time);
 if(!events.length)throw Error('Нет событий после удаления дублей.');
 return {events,duplicates,products:[...new Set(events.map(e=>e.product))].sort(),runs:[...new Set(events.map(e=>e.run))].sort(),from:day(events[0].time),to:day(events.at(-1).time)};
}
export function filterData(data,f={}){
 const start=f.from?Date.parse(f.from+'T00:00:00Z'):-Infinity,end=f.to?Date.parse(f.to+'T00:00:00Z')+DAY:Infinity;
 if(Number.isNaN(start)||Number.isNaN(end)||start>=end)throw Error('Неверный диапазон дат.');
 return data.events.filter(e=>(!f.product||e.product===f.product)&&(!f.run||e.run===f.run)&&e.time>=start&&e.time<end&&(!f.platform||e.u.device_platform===f.platform)&&(!f.source||e.u.acquisition_source===f.source)&&(!f.segment||e.u.customer_segment===f.segment)&&(!f.group||e.p.experiment_variant===f.group));
}
function groupEvents(events,key){const m=new Map();for(const e of events){const k=key(e);let v=m.get(k);if(!v)m.set(k,v=[]);v.push(e)}return m}
const sessionKey=e=>JSON.stringify([e.product,e.user,e.session]);
const userKey=e=>JSON.stringify([e.product,e.user]);
export function funnel(events,steps,{unit='session',hours=24}={}){
 if(!Array.isArray(steps)||steps.length<2||steps.length>12||steps.some(s=>!s))throw Error('Укажите от 2 до 12 событий.');
 if(!['session','user'].includes(unit)||!Number.isFinite(hours)||hours<=0)throw Error('Invalid funnel mode');
 const counts=steps.map(()=>0),groups=groupEvents(events,unit==='session'?sessionKey:userKey),window=hours*3600000;
 for(const list of groups.values()){
  // Keep the latest valid start at each prefix; allows another first event to start a new path.
  const best=steps.map(()=>-Infinity);let reached=0;
  for(const e of list){
   for(let k=steps.length-1;k>=1;k--)if(e.name===steps[k]&&best[k-1]!==-Infinity&&(unit==='session'||e.time-best[k-1]<=window)){
    best[k]=Math.max(best[k],best[k-1]);reached=Math.max(reached,k+1);
   }
   if(e.name===steps[0]){best[0]=e.time;reached=Math.max(reached,1)}
  }
  for(let k=0;k<reached;k++)counts[k]++;
 }
 return counts.map((n,i)=>({event:steps[i],count:n,conversion:ratio(n,counts[0]),stepConversion:i?ratio(n,counts[i-1]):ratio(n,n),drop:i?counts[i-1]-n:0}));
}
export function overview(events,product){
 const users=new Set(),sessions=new Set(),converted=new Set(),daily=new Map(),counts=new Map();
 let orders=0,gmv=0,gmvCount=0,revenue=0,cost=0,margin=0,econ=0;
 for(const e of events){const k=userKey(e);users.add(k);sessions.add(sessionKey(e));mapCount(counts,e.name);
  const d=day(e.time);let t=daily.get(d);if(!t)daily.set(d,t={users:new Set(),events:0,outcomes:0});t.users.add(k);t.events++;
  if(e.name===outcome(product)){converted.add(k);orders++;t.outcomes++;
   if(product==='food'&&Number.isFinite(e.p.order_gmv)){gmv+=e.p.order_gmv;gmvCount++;}
   else if(product==='food'&&Number.isFinite(e.p.value)&&Number.isFinite(e.p.delivery_fee)&&e.p.currency==='EUR'){gmv+=e.p.value-e.p.delivery_fee;gmvCount++;}
   else if(product==='wallet'&&Number.isFinite(e.p.value)&&e.p.currency==='RUB'){gmv+=e.p.value;gmvCount++;}
   if(product==='food'&&[e.p.service_revenue,e.p.variable_cost,e.p.contribution_margin].every(Number.isFinite)){econ++;revenue+=e.p.service_revenue;cost+=e.p.variable_cost;margin+=e.p.contribution_margin;}
  }
 }
 return {users:users.size,sessions:sessions.size,events:events.length,converted:converted.size,orders,conversion:ratio(converted.size,users.size),gmv,gmvCount,econ,revenue,cost,margin,daily:[...daily].map(([date,x])=>({date,users:x.users.size,events:x.events,outcomes:x.outcomes})),counts:[...counts].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count)};
}
export function segmentation(events,dimension,eventName,metric='users'){
 const m=new Map();for(const e of events){if(eventName&&e.name!==eventName)continue;const k=dimension==='event_type'?e.name:dimension==='experiment_variant'?(e.p.experiment_variant||'(нет)'):dimension==='restaurant_id'?(e.p.restaurant_id||'(нет)'):(e.u[dimension]||'(нет)');
  let x=m.get(k);if(!x)m.set(k,x={users:new Set(),events:0,sessions:new Set()});x.users.add(userKey(e));x.sessions.add(sessionKey(e));x.events++;
 }
 return [...m].map(([segment,x])=>({segment:String(segment),users:x.users.size,events:x.events,sessions:x.sessions.size,value:metric==='events'?x.events:metric==='sessions'?x.sessions.size:x.users.size})).sort((a,b)=>b.value-a.value);
}
export function retention(events,allEvents,product,to,offsets=[0,1,3,7,14,30]){
 const open=product==='wallet'?'wallet_opened':'app_opened',first=new Map(),active=new Map(),cohorts=new Map(),selected=new Set(events.map(userKey));
 for(const e of allEvents){if(e.name!==open||!selected.has(userKey(e)))continue;const id=userKey(e),d=Math.floor(e.time/DAY);if(!first.has(id))first.set(id,d);}
 for(const e of events){if(e.name!==open)continue;const id=userKey(e),d=Math.floor(e.time/DAY);let s=active.get(id);if(!s)active.set(id,s=new Set());s.add(d);}
 const end=Math.floor(Date.parse(to+'T00:00:00Z')/DAY);
 for(const [id,days] of active){const d=first.get(id);if(!days.has(d))continue;let c=cohorts.get(d);if(!c)cohorts.set(d,c=[]);c.push(days)}
 const totals=offsets.map(o=>({offset:o,eligible:0,returned:0}));const rows=[];
 for(const [d,users] of [...cohorts].sort((a,b)=>a[0]-b[0])){
  const cells=offsets.map((o,i)=>{if(d+o>end)return null;const n=users.filter(s=>s.has(d+o)).length;totals[i].eligible+=users.length;totals[i].returned+=n;return ratio(n,users.length)});
  rows.push({date:day(d*DAY),users:users.length,cells});
 }
 return {offsets,rows,totals:totals.map(x=>({...x,rate:ratio(x.returned,x.eligible)}))};
}
export function experiment(events,product,experimentId){
 const eligible=events.filter(e=>e.p.experiment_id===experimentId&&e.p.experiment_mode==='assigned'),exposure=new Map(),conflicts=new Set();
 for(const e of eligible){if(!['A','B'].includes(e.p.experiment_variant))continue;const k=userKey(e),x=exposure.get(k);
  if(x&&x.variant!==e.p.experiment_variant)conflicts.add(k);
  if(e.name==='experiment_exposed'&&!x)exposure.set(k,{variant:e.p.experiment_variant,time:e.time,converted:false,orders:0,margin:0,econ:0});
 }
 // Check all variants, including events before exposure.
 for(const e of eligible){const k=userKey(e),x=exposure.get(k);if(x&&['A','B'].includes(e.p.experiment_variant)&&x.variant!==e.p.experiment_variant)conflicts.add(k)}
 for(const e of eligible){const k=userKey(e),x=exposure.get(k);if(!x||conflicts.has(k)||e.time<x.time||e.name!==outcome(product))continue;x.converted=true;x.orders++;if(Number.isFinite(e.p.contribution_margin)){x.margin+=e.p.contribution_margin;x.econ++}}
 const groups={A:{users:0,converted:0,orders:0,margin:0,econ:0},B:{users:0,converted:0,orders:0,margin:0,econ:0}};
 for(const [k,x] of exposure){if(conflicts.has(k))continue;const g=groups[x.variant];g.users++;g.converted+=Number(x.converted);g.orders+=x.orders;g.margin+=x.margin;g.econ+=x.econ;}
 for(const g of Object.values(groups)){g.rate=ratio(g.converted,g.users);g.marginPerUser=product==='food'&&g.econ===g.orders?ratio(g.margin,g.users):null}
 const {A,B}=groups;return {groups,conflicts:conflicts.size,delta:A.rate!==null&&B.rate!==null?B.rate-A.rate:null};
}
export function analyst(events,product,from,to){
 const steps=product==='food'?['app_opened','restaurant_list_viewed','restaurant_opened','item_added','cart_viewed','checkout_started','order_completed']:['wallet_opened','wallet_payment_attempted','wallet_payment_success'];
 const f=funnel(events,steps),notes=[];
 if(f[0].count<30)return [{title:'Недостаточно наблюдений',text:'Меньше 30 входов в воронку. Не делайте выводов об эффекте.'}];
 const worst=f.slice(1).filter(x=>x.stepConversion!==null).sort((a,b)=>a.stepConversion-b.stepConversion)[0];
 if(worst)notes.push({title:'Проверьте этап '+worst.event,text:'Потеря '+worst.drop+' сессий, переход '+(worst.stepConversion*100).toFixed(1)+'%. Это место потерь, не доказанная причина.'});
 const end=Date.parse(to+'T00:00:00Z')+DAY,start=Date.parse(from+'T00:00:00Z'),span=Math.floor((end-start)/DAY),half=Math.floor(span/2);
 if(half>=2){const cut=end-half*DAY,prev=cut-half*DAY,old=events.filter(e=>e.time>=prev&&e.time<cut),recent=events.filter(e=>e.time>=cut&&e.time<end);
  const conv=x=>{const a=funnel(x,steps);return {n:a[0].count,rate:a.at(-1).conversion}};const a=conv(old),b=conv(recent);
  if(a.n>=30&&b.n>=30){const delta=b.rate-a.rate;notes.push({title:'Динамика конверсии по сессиям',text:'Последние '+half+' дней против предыдущих '+half+': '+(a.rate*100).toFixed(1)+'% → '+(b.rate*100).toFixed(1)+'% ('+(delta*100).toFixed(1)+' п.п.).'});
   const platforms=[...new Set(events.map(e=>e.u.device_platform).filter(Boolean))],changes=[];
   for(const p of platforms){const x=conv(old.filter(e=>e.u.device_platform===p)),y=conv(recent.filter(e=>e.u.device_platform===p));if(x.n>=20&&y.n>=20)changes.push({p,d:y.rate-x.rate})}
   changes.sort((a,b)=>a.d-b.d);if(changes[0]&&changes[0].d<-.03)notes.push({title:'Сегмент для проверки: '+changes[0].p,text:'Изменение '+(changes[0].d*100).toFixed(1)+' п.п. Проверьте сбои, версии приложения и состав аудитории. Корреляция не доказывает причину.'});
  }
 }
 return notes;
}
