import {practice01} from './practice01.mjs';
import {generate} from '../simulator/engine.mjs';
import {prepare,filterData,overview,funnel,retention,segmentation,experiment,analyst,FLOWS} from './engine.mjs';
let data=null;
self.onmessage=async ({data:m})=>{
 try{
  if(m.type==='load'||m.type==='generate'||m.type==='practice'){
   const raw=m.type==='load'?JSON.parse(await m.file.text()):m.type==='practice'?practice01():generate(m.config).events;
   const next=prepare(raw);data=next;
   const properties={};for(const k of ['device_platform','acquisition_source','customer_segment'])properties[k]=[...new Set(data.events.map(e=>e.u[k]).filter(x=>typeof x==='string'))].sort();
   self.postMessage({type:'loaded',id:m.id,info:{products:data.products,runs:data.runs,from:data.from,to:data.to,duplicates:data.duplicates,count:data.events.length,properties}});
  }else if(m.type==='query'){
   if(!data)throw Error('Сначала загрузите данные.');
   const f=m.filters,e=filterData(data,f),all=filterData(data,{product:f.product,run:f.run}),product=f.product,steps=m.steps?.length?m.steps:FLOWS[product];
   const expEvents=filterData(data,{...f,group:''});const exps=[...new Set(expEvents.map(x=>x.p.experiment_id).filter(x=>typeof x==='string'))].sort();
   const expId=exps.includes(m.experimentId)?m.experimentId:exps[0];
   self.postMessage({type:'report',id:m.id,result:{overview:overview(e,product),funnel:funnel(e,steps,{unit:m.unit,hours:m.hours}),retention:retention(e,all,product,f.to),segments:segmentation(e,m.dimension,m.eventName,m.metric),experiments:exps,experimentId:expId,experiment:expId?experiment(expEvents,product,expId):null,notes:analyst(e,product,f.from,f.to)}});
  }
 }catch(e){self.postMessage({type:'error',id:m.id,message:e.message})}
};