// Explicit upload to a training project; shared project requires a separate confirmation.
import {readFileSync} from 'node:fs';
function validate(events,product){
 if(!["food","wallet"].includes(product)||!Array.isArray(events)||events.length===0)throw Error("Invalid data or product");
 const seen=new Set(),runs=new Set();
 for(const e of events){
  if(e.event_properties?.synthetic!==true||e.event_properties?.product!==product||typeof e.event_properties?.simulation_run!=="string"||typeof e.user_id!=="string"||!e.user_id.startsWith("sim_"+product+"_")||typeof e.event_type!=="string"||!Number.isSafeInteger(e.time)||!Number.isSafeInteger(e.session_id)||e.session_id>e.time||typeof e.insert_id!=="string"||seen.has(e.insert_id))throw Error("Invalid or duplicate synthetic event");
  seen.add(e.insert_id);runs.add(e.event_properties.simulation_run);
 }
 if(runs.size!==1)throw Error("Expected exactly one simulation run");
 return {events:events.length,run:[...runs][0],batches:Math.ceil(events.length/500)};
}
const [file,product,mode='--dry-run']=process.argv.slice(2);
if(!['--dry-run','--upload'].includes(mode))throw Error('Unknown mode');
const events=JSON.parse(readFileSync(file,'utf8')),stats=validate(events,product);
console.log(JSON.stringify(stats));
if(mode==='--upload'){
 const shared=process.env.CONFIRM_TRAINING_PROJECT==='default:919910:synthetic';
 const expected=product==='food'?'Food Delivery Simulator':'Wallet Simulator';
 if(!shared&&process.env.CONFIRM_TRAINING_PROJECT!==expected)throw Error('Explicit training project confirmation required');
 const key=shared?process.env.AMPLITUDE_SHARED_KEY:process.env[product==='food'?'AMPLITUDE_FOOD_TRAINING_KEY':'AMPLITUDE_WALLET_TRAINING_KEY'];
 if(!key)throw Error('Missing project ingestion key');
 const region=process.env.AMPLITUDE_REGION;
 if(!['US','EU'].includes(region))throw Error('Set AMPLITUDE_REGION to US or EU');
 const endpoint=region==='EU'?'https://api.eu.amplitude.com/batch':'https://api2.amplitude.com/batch';
 let sent=0;
 for(let i=0;i<events.length;i+=500){
  const batch=events.slice(i,i+500);
  let response;
  try{response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:key,events:batch}),signal:AbortSignal.timeout(60000)});}
  catch{throw Error('Network outcome unknown. Stop; reconcile before retrying. Confirmed prior events: '+sent)}
  if(!response.ok)throw Error('Upload stopped with HTTP '+response.status+'; confirmed prior events: '+sent);
  const result=await response.json();
  if(result.code!==200||result.events_ingested!==batch.length)throw Error('Unexpected ingestion count. Stop and reconcile before retrying. Confirmed prior events: '+sent);
  sent+=batch.length;console.log('Confirmed events: '+sent);
 }
}
