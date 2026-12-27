import {readFileSync,readdirSync} from 'node:fs';
import {parseLyrx,parseStylx} from './src/adapters/arcgis.js';
import {initializeDocument} from './src/init.js';
const root='../../gis/';
for (const src of [root,root+'probe-W9rKPH/']) for(const file of readdirSync(src).filter(s=>s.endsWith('.lyrx')||s.endsWith('stylx'))){
 const ir=(file.endsWith('stylx')?parseStylx:parseLyrx)(readFileSync(src+file),file);
 console.log(file,ir.elements.length, ir.bindings.length, ir.inventory.length,ir.inventory.length-new Set(ir.inventory.map(i=>i.path)).size,
 Object.entries(Object.groupBy(ir.skipped,s=>s.reason)).map(([k,v])=>[k,v?.length]).slice(0,8),ir.bindings[0]?.expression?.slice(0,130));
 try{const res=initializeDocument(ir,{sourceFile:file});console.log('valid',res.document.length,res.reportJson.length,res.reportJson.includes('[object Object]'))}catch(e){console.log(String(e).slice(0,1200))}
}
