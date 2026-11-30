import assert from 'node:assert/strict';
import {generate} from './engine.mjs';
for(const product of ['food','wallet']){
 const c={product,users:150,days:15,start:'2026-01-01',run:'test_lab_v2',seed:42,split:50,feeB:1,scenario:'baseline'};
 const a=generate(c),b=generate(c);
 assert.deepEqual(a,b);
 assert.equal(a.summary.A.users+a.summary.B.users,c.users);
 assert.equal(a.events.filter(e=>e.event_type==='experiment_exposed').length,c.users);
 assert.equal(new Set(a.events.map(e=>e.insert_id)).size,a.events.length);
 assert.ok(a.events.every(e=>e.event_properties.synthetic===true&&e.event_properties.simulation_run===c.run&&e.event_properties.experiment_mode==='assigned'));
 for(const variant of ['A','B']){
  const list=a.events.filter(e=>e.event_properties.experiment_variant===variant),s=a.summary[variant];
  assert.ok(s.users>0);
  const success=list.filter(e=>e.event_type===(product==='food'?'order_completed':'wallet_payment_success'));
  assert.equal(success.length,product==='food'?s.orders:s.payments);
  assert.equal(new Set(success.map(e=>e.user_id)).size,s.converted);
  if(product==='food'){
   const fee=variant==='A'?2:1;
   assert.ok(success.every(e=>e.event_properties.delivery_fee===fee&&e.event_properties.value===e.event_properties.order_gmv+fee));
   assert.ok(Math.abs(success.reduce((sum,e)=>sum+e.event_properties.contribution_margin,0)-s.margin)<0.0001);
  }
 }
 assert.throws(()=>generate({...c,users:99}));
 assert.throws(()=>generate({...c,start:'2099-01-01'}));
 assert.throws(()=>generate({...c,run:'a/b'}));
 assert.ok(generate({...c,scenario:'incident'}).events.length>0);
 assert.ok(generate({...c,scenario:'challenge'}).events.length>0);
 console.log(product+' OK: '+a.events.length+' events');
}
