// Deterministic offline training model. No network access.
export function generate(c){
 const {product,users,days,start,run,seed,split=50,feeB=1,scenario='baseline'}=c;
 const day=86400000,base=Date.parse(start+'T00:00:00Z');
 if(!['food','wallet'].includes(product)||!Number.isInteger(users)||users<100||users>10000||!Number.isInteger(days)||days<1||days>90||!Number.isFinite(base)||new Date(base).toISOString().slice(0,10)!==start||base+days*day>Math.floor(Date.now()/day)*day||!/^[a-zA-Z0-9_-]{1,40}$/.test(run)||!Number.isSafeInteger(seed)||!Number.isInteger(split)||split<1||split>99||!Number.isFinite(feeB)||feeB<0||feeB>10||!['baseline','incident','challenge'].includes(scenario))throw Error('Проверьте настройки симуляции и даты.');
 let state=seed>>>0;const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296};
 const pick=a=>a[Math.floor(rand()*a.length)],clamp=p=>Math.max(0,Math.min(1,p)),roll=p=>rand()<clamp(p);
 const catalog=[['pech','margherita',8],['pech','pepperoni',10],['pech','cheese',11],['bowl','poke',12],['bowl','hawaii',11],['bowl','teriyaki',12],['udon','udon',10],['udon','katsudon',11]];
 const events=[],summary={A:{users:0,sessions:0,converted:0,orders:0,payments:0,gmv:0,revenue:0,cost:0},B:{users:0,sessions:0,converted:0,orders:0,payments:0,gmv:0,revenue:0,cost:0}};
 const xp=product==='food'?'delivery_fee':'wallet_onboarding';
 const experimentId='sim_'+run+'_'+xp;
 // Challenge behavior is deterministic for the chosen seed; not historical evidence.
 const hidden=scenario==='challenge'?pick(product==='food'?['assortment','outage','price','retention']:['outage','retention','onboarding']):scenario==='incident'?'outage':'none';
 for(let i=0;i<users;i++){
  const id='sim_'+product+'_'+run+'_'+i,group=roll(split/100)?'B':'A',m=summary[group];m.users++;
  const seg=pick(['price_sensitive','convenience','loyal']),source=pick(['organic','paid_search','referral']),device=pick(['Android','iOS','Web']),joined=Math.floor(rand()*days*.65);
  const checkout=pick(['A','B']);let n=0,registered=false,card=false,token=false,nfc=false,def=false,converted=false;
  let retention={price_sensitive:.13,convenience:.19,loyal:.29}[seg];if(source==='referral')retention+=.035;
  for(let d=joined;d<days;d++){
   const weekend=[0,6].includes(new Date(base+d*day).getUTCDay());
   let revisit=retention*(product==='food'&&weekend?1.2:1);
   if(hidden==='retention'&&d>=Math.floor(days/2)&&source==='paid_search')revisit*=.35;
   if(d!==joined&&!roll(revisit))continue;
   const session=base+d*day+Math.floor(rand()*18*3600000),incident=hidden==='outage'&&d>=Math.floor(days*.45)&&d<Math.max(Math.floor(days*.45)+1,Math.ceil(days*.65))&&device==='Android';
   let t=session;m.sessions++;
   const meta={synthetic:true,simulation_run:run,product,experiment_id:experimentId,experiment_name:xp,experiment_variant:group,experiment_mode:'assigned'};
   const emit=(event_type,p={})=>{if(events.length>=650000)throw Error('Слишком много событий для браузера. Сократите период или аудиторию.');events.push({event_type,user_id:id,device_id:id,session_id:session,time:t+=1000+Math.floor(rand()*4000),insert_id:id+'_'+n++,event_properties:{...meta,...p},user_properties:{acquisition_source:source,device_platform:device,customer_segment:seg}})};
   if(product==='food'){
    const fee=group==='A'?2:feeB;
    emit('app_opened');emit('restaurant_list_viewed');
    if(d===joined)emit('experiment_exposed',{exposure_event:'restaurant_list_viewed',delivery_fee:fee});
    let discover=.78+(seg==='loyal'?.08:0);if(hidden==='assortment'&&seg==='convenience')discover-=.25;
    if(!roll(discover))continue;
    const [restaurant,item,price]=pick(catalog);
    emit('restaurant_opened',{restaurant_id:restaurant});
    let add=.65+(seg==='loyal'?.13:0);if(hidden==='assortment'&&seg==='convenience')add-=.25;
    if(!roll(add))continue;
    const quantity=roll(.33)?2:1,value=price*quantity,props={items_count:quantity,value,currency:'EUR'};
    for(let k=0;k<quantity;k++)emit('item_added',{item_id:item,restaurant_id:restaurant,price,currency:'EUR'});
    emit('cart_viewed',{...props,delivery_fee:fee});
    const elasticity=seg==='price_sensitive'?.19:seg==='convenience'?.10:.04;
    let proceed=.82+(2-fee)*elasticity;
    if(hidden==='price'&&seg==='price_sensitive')proceed-=.20;
    if(!roll(proceed))continue;
    emit('checkout_started',{...props,checkout_variant:checkout,delivery_fee:fee});
    const complete=.73+(checkout==='B'?.04:0)+(2-fee)*elasticity*.35-(incident?.55:0);
    if(!roll(complete))continue;
    const revenue=value*.20+fee,cost=3+.5;
    emit('order_completed',{...props,value:value+fee,restaurant_id:restaurant,delivery_fee:fee,checkout_variant:checkout,transaction_id:id+'_'+n,payment_method:pick(['card','cash']),order_gmv:value,service_revenue:Math.round(revenue*100)/100,variable_cost:cost,contribution_margin:Math.round((revenue-cost)*100)/100});
    m.orders++;m.gmv+=value;m.revenue+=revenue;m.cost+=cost;converted=true;
   }else{
    emit('wallet_opened');emit('wallet_screen_viewed',{screen:registered?'home':'welcome'});
    if(d===joined)emit('experiment_exposed',{exposure_event:'wallet_screen_viewed',screen:'welcome'});
    if(!registered){if(!roll(.79))continue;registered=true;emit('wallet_registered')}
    if(!card){
     if(!roll((group==='B'?.91:.70)-(hidden==='onboarding'&&seg==='convenience'?.25:0)))continue;
     emit('wallet_screen_viewed',{screen:'add'});emit('wallet_add_card_started');
     if(!roll(.73))continue;card=true;emit('wallet_card_added',{card_type:'touch'});
    }
    if(!token){emit('wallet_screen_viewed',{screen:'connect'});emit('wallet_tokenize_started',{card_type:'touch'});if(!roll(incident?.35:.79))continue;token=true;emit('wallet_card_tokenized')}
    if(!nfc&&roll(.75)){nfc=true;emit('wallet_nfc_enabled')}
    if(nfc&&!def&&roll(.73)){def=true;emit('wallet_default_set')}
    const ready=nfc&&def;emit('wallet_payment_attempted',{ready});
    if(!ready||incident||roll(.035)){emit('wallet_payment_blocked',{reason:!nfc?'nfc_off':!def?'not_default':incident?'simulated_provider_outage':'simulated_decline'});continue}
    const amount=349;emit('wallet_payment_success',{value:amount,currency:'RUB'});m.payments++;m.gmv+=amount;converted=true;
   }
  }
  if(converted)m.converted++;
 }
 events.sort((a,b)=>a.time-b.time);
 if(new Set(events.map(e=>e.insert_id)).size!==events.length||new Set(events.map(e=>e.user_id)).size!==users||events.some(e=>e.time<base||e.time>=base+days*day||e.time<e.session_id))throw Error('Validation failed');
 for(const s of Object.values(summary)){s.gmv=Math.round(s.gmv*100)/100;s.revenue=Math.round(s.revenue*100)/100;s.cost=Math.round(s.cost*100)/100;s.margin=Math.round((s.revenue-s.cost)*100)/100;}
 return {events,summary,meta:{product,users,days,start,run,experimentId,eventCount:events.length}};
}
