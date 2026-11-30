import assert from 'node:assert/strict';
import {prepare,filterData,funnel,overview,retention,experiment,segmentation,FLOWS} from './engine.mjs';
import {generate} from '../simulator/engine.mjs';
const T=Date.parse('2026-01-01'),D=86400000;
const ev=(id,name,t,s=0,p={})=>({user_id:id,event_type:name,time:T+t,session_id:T+s,insert_id:id+'_'+name+'_'+t,event_properties:{product:'food',simulation_run:'fixture',...p},user_properties:{device_platform:'Android'}});
const raw=[ev('u1','app_opened',0),ev('u1','item_added',1000),ev('u1','order_completed',2000),ev('u1','app_opened',D,D),ev('u2','item_added',0),ev('u2','app_opened',1000),ev('u2','order_completed',2000),ev('u3','app_opened',0),ev('u3','item_added',D,D),ev('u3','order_completed',D+1000,D),ev('u4','app_opened',D,D),ev('u4','app_opened',2*D,2*D)];
const data=prepare([...raw,raw[0]]),f=filterData(data,{product:'food',run:'fixture',from:'2026-01-01',to:'2026-01-03'});
assert.equal(data.duplicates,1);
const steps=['app_opened','item_added','order_completed'];
assert.deepEqual(funnel(f,steps).map(x=>x.count),[6,1,1]);
assert.deepEqual(funnel(f,steps,{unit:'user',hours:48}).map(x=>x.count),[4,2,2]);
assert.deepEqual(funnel(f,steps,{unit:'user',hours:1}).map(x=>x.count),[4,1,1]);
assert.equal(overview(f,'food').users,4);
assert.equal(segmentation(f,'device_platform','app_opened','users')[0].value,4);
const r=retention(f,f,'food','2026-01-03',[0,1,3]);assert.equal(r.totals[1].eligible,4);assert.equal(r.totals[1].returned,2);assert.equal(r.totals[2].rate,null);
const m=(g,mode='assigned')=>({experiment_id:'test',experiment_variant:g,experiment_mode:mode});
const x=prepare([ev('a','experiment_exposed',0,0,m('A')),ev('a','order_completed',1000,0,m('A')),ev('b','experiment_exposed',0,0,m('B')),ev('b','order_completed',1000,0,m('B','preview')),ev('c','experiment_exposed',0,0,m('B','preview')),ev('d','experiment_exposed',0,0,m('B')),ev('d','order_completed',1000,0,m('A'))]);
const e=experiment(x.events,'food','test');assert.equal(e.groups.A.users,1);assert.equal(e.groups.A.rate,1);assert.equal(e.groups.B.users,1);assert.equal(e.groups.B.rate,0);assert.equal(e.conflicts,1);
for(const product of ['food','wallet']){
 const sim=generate({product,users:1000,days:30,start:'2026-10-01',run:'test_analytics',seed:42,split:50,feeB:1,scenario:'baseline'});
 const d=prepare(sim.events),o=overview(d.events,product),a=experiment(d.events,product,sim.meta.experimentId);
 assert.equal(o.users,1000);assert.equal(o.events,sim.meta.eventCount);
 for(const g of ['A','B']){assert.equal(a.groups[g].users,sim.summary[g].users);assert.equal(a.groups[g].converted,sim.summary[g].converted);assert.equal(a.groups[g].orders,product==='food'?sim.summary[g].orders:sim.summary[g].payments);}
 if(product==='food')assert.ok(Math.abs(o.margin-sim.summary.A.margin-sim.summary.B.margin)<0.0001);
 const n=funnel(d.events,FLOWS[product]);assert.ok(n.every((x,i)=>!i||x.count<=n[i-1].count));console.log(product+' '+o.users+' users / '+o.events+' events: OK');
}
console.log('All analytics checks passed');