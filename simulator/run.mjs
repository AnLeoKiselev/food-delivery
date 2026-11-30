import {readFileSync,writeFileSync} from 'node:fs';
import {generate} from './engine.mjs';
const [file,out='events.json']=process.argv.slice(2);
if(!file)throw Error('Usage: node simulator/run.mjs config.json events.json');
const c=JSON.parse(readFileSync(file,'utf8'));
const {events,meta,summary}=generate(c);
writeFileSync(out,JSON.stringify(events),{flag:'wx'});
console.log(JSON.stringify({meta,summary}));
