function generate(config) {
 const {product,users,days,seed,start,run,returnRate,checkoutA,checkoutB}=config;
 if(!["food","wallet"].includes(product)||!Number.isInteger(users)||users<100||users>10000||!Number.isInteger(days)||days<1||days>90||!Number.isInteger(seed)||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!Number.isFinite(Date.parse(start))||!/^[a-zA-Z0-9_-]{1,40}$/.test(run)||![returnRate,checkoutA,checkoutB].every(p=>typeof p==="number"&&p>=0&&p<=1))throw Error("Invalid configuration");
 let state=seed>>>0;const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}, choose=a=>a[Math.floor(rand()*a.length)];
 const base=Date.parse(start),day=86400000,events=[];
 const catalog=[["pech","margherita",8],["pech","pepperoni",10],["bowl","poke",12],["udon","udon",10],["udon","katsudon",11]];
 for(let i=0;i<users;i++){
  const id=`sim_${product}_${run}_${i}`,joined=Math.floor(rand()*days),variant=choose(["A","B"]),source=choose(["organic","paid_search","referral"]),platform=choose(["Android","iOS","Web"]);
  let registered=false,card=false,token=false,nfc=false,isDefault=false,n=0;
  for(let d=joined;d<days;d++){
   if(d!==joined&&rand()>returnRate)continue;
   const session=base+d*day+Math.floor(rand()*18*3600000);let t=session;
   const emit=(event_type,event_properties={})=>events.push({event_type,user_id:id,device_id:id,session_id:session,time:t+=1000+Math.floor(rand()*4000),insert_id:`${id}_${n++}`,event_properties:{synthetic:true,simulation_run:run,product,...event_properties},user_properties:{acquisition_source:source,device_platform:platform}});
   if(product==="food"){
    const [restaurant,item,price]=choose(catalog),fee=2;
    const props={items_count:1,value:price,currency:"EUR"};
    emit("app_opened");emit("restaurant_list_viewed");if(rand()>.75)continue;
    emit("restaurant_opened",{restaurant_id:restaurant});if(rand()>.65)continue;
    emit("item_added",{item_id:item,restaurant_id:restaurant,price,currency:"EUR"});
    emit("cart_viewed",{...props,delivery_fee:fee});if(rand()>.85)continue;
    emit("checkout_started",{...props,checkout_variant:variant});
    if(rand()>(variant==="A"?checkoutA:checkoutB))continue;
    emit("order_completed",{...props,value:price+fee,restaurant_id:restaurant,delivery_fee:fee,checkout_variant:variant,transaction_id:`${id}_${n}`,payment_method:choose(["card","cash"])});
   }else{
    emit("wallet_opened");if(!registered){if(rand()>.78)continue;emit("wallet_registered");registered=true}
    if(!card){emit("wallet_add_card_started");if(rand()>.68)continue;emit("wallet_card_added",{card_type:"touch"});card=true}
    if(!token){emit("wallet_tokenize_started",{card_type:"touch"});if(rand()>.75)continue;emit("wallet_card_tokenized");token=true}
    if(!nfc&&rand()<.72){nfc=true;emit("wallet_nfc_enabled")}
    if(nfc&&!isDefault&&rand()<.70){isDefault=true;emit("wallet_default_set")}
    const ready=nfc&&isDefault;emit("wallet_payment_attempted",{ready});
    if(ready)emit("wallet_payment_success");else emit("wallet_payment_blocked",{reason:nfc?"not_default":"nfc_off"});
   }
  }
 }
 return events.sort((a,b)=>a.time-b.time);
}

export function practice01(){return generate({product:'food',users:100,days:90,seed:42,start:'2026-08-31',run:'practice01',returnRate:.16,checkoutA:.75,checkoutB:.65});}
