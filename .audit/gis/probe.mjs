import {runCli} from '../../.agents/skills/cartography-init/src/cli.ts'
import {lint} from '../../packages/cli/dist/api.js'
import {execFileSync} from 'node:child_process'
import {readFileSync, mkdirSync, writeFileSync, existsSync, mkdtempSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('./',import.meta.url))
const fixture=root+'../../.agents/skills/cartography-init/fixtures/'
const run=mkdtempSync(root+'probe-')+'/'
const src=JSON.parse(readFileSync(root+'sources.json','utf8'))
const samples={}
for(const [f,[repo,rev,path,sha]] of Object.entries(src)){
  assert.equal(execFileSync('git',['hash-object',root+f],{encoding:'utf8'}).trim(),sha,f)
  samples[f]=root+f
}
for(const f of ['arcgis-min.lyrx','qgis-min.qgs','qgis-rulebased.qgs']) samples[f]=fixture+f
function add(f,s){
  samples[f]=run+f
  writeFileSync(run+f,typeof s==='string'?s:JSON.stringify(s,null,2))
}
const stroke={type:'CIMSolidStroke',enable:true,width:1.5,color:{type:'CIMRGBColor',values:[51,136,255,50]}}
const sym=(...layers)=>({type:'CIMSymbolReference',symbol:{type:'CIMLineSymbol',symbolLayers:layers}})
const range={type:'CIMClassBreak',label:'Low',upperBound:10,symbol:sym(stroke)}
function arc(f,renderer,extra={}){add(f+'.lyrx',{type:'CIMLayerDocument',layerDefinitions:[{type:'CIMFeatureLayer',name:'roads',...extra,renderer}]})}
for(const key of ['breaks','classBreaks'])arc(key,{type:'CIMClassBreaksRenderer',field:'speed',minimumBreak:0,[key]:[range]})
arc('stack',{type:'CIMSimpleRenderer',symbol:sym({...stroke,width:5,effects:[{type:'CIMGeometricEffectDashes',dashTemplate:[4,2]}]},{...stroke,enable:false,width:1})},{minScale:10000,featureTable:{type:'CIMFeatureTable',definitionExpression:'speed > 20'},labelClasses:[{type:'CIMLabelClass',expression:'$feature.name'}]})
arc('heat',{type:'CIMHeatMapRenderer'})
const xml=readFileSync(samples['qgis-min.qgs'],'utf8')
const rule=readFileSync(samples['qgis-rulebased.qgs'],'utf8')
add('true.qgs',rule.replace('value="1" type="bool"','value="true" type="bool"'))
add('rule-control.qgs',readFileSync(samples['test_project_legend_rule.qgs'],'utf8').replace('type="RuleRenderer"','type="RuleBased"'))
add('option.qgs',xml.replace(/(<prop.*\/>)/,m=>'<Option type="Map">'+m.replaceAll(/<prop k="([^"]+)" v="([^"]+)"\/>/g,'<Option name="$1" type="QString" value="$2"/>')+'</Option>'))
add('graduated.qgs',xml.replace('type="singleSymbol">','type="graduatedSymbol" attr="speed"><ranges><range lower="10" upper="100" label="Low" symbol="0" render="true"/></ranges>'))
add('category.qgs',xml.replace('type="singleSymbol">','type="categorizedSymbol" attr="kind"><categories><category value="park" label="Park" render="false" symbol="0"/></categories>'))
add('marker.qgs',xml.replace('type="line"','type="marker" alpha="0.4"').replace(/<layer class=.*<\/layer>/,'<layer class="SimpleMarker"><prop k="color" v="255,0,0,255"/><prop k="outline_width_unit" v="MM"/><prop k="size_unit" v="Pixels"/><prop k="size" v="12"/></layer>'))
add('dash.qgs',xml.replace('</layer>','<prop k="line_style" v="solid"/><prop k="customdash" v="3;2"/><prop k="customdash_unit" v="Pixels"/><prop k="use_custom_dash" v="1"/></layer>'))
add('label.qgs',xml.replace('</maplayer>','<labeling type="simple"><settings><text-style fieldName="name" fontFamily="Arial" fontSize="12" fontSizeUnit="Points"><text-buffer bufferDraw="1" bufferSize="2" bufferColor="255,255,255,255"/></text-style></settings></labeling></maplayer>'))
const results={}
for (const [f,path] of Object.entries(samples)){
  const dir=run+f+'.out/'
  mkdirSync(dir)
  const doc=dir+'CARTOGRAPHY.md',json=dir+'INIT_REPORT.json',md=dir+'INIT_REPORT.md'
  const log=[]
  const {log:pr,error:err}=console
  console.log=console.error=(...args)=>log.push(args.join(' '))
  const code=await runCli(['--input',path,'--output',doc,'--report-json',json,'--report',md])
  const r=existsSync(json)?JSON.parse(readFileSync(json,'utf8')):null
  const check=r?await runCli(['--check-report',json]):null
  console.log=pr;console.error=err
  const raw=existsSync(doc)?readFileSync(doc,'utf8'):null
  const valid=raw?lint(raw,{sourcePath:'CARTOGRAPHY.md'}).valid:null
  const row={code,check,valid,files:[doc,json,md].map(existsSync),...r?.statistics,bindings:r?.bindings.map(b=>b.expression),scales:r?.scaleHints.length,missing:r?.unresolved.length,errors:code?log:[]}
  writeFileSync(dir+'status.json',JSON.stringify(row,null,2))
  results[f]=row
  pr(f,code,check,valid,row.elements,row.skipped,row.bindings?.length,row.errors[0]?.slice(0,100)??'')
}
writeFileSync(run+'results.json',JSON.stringify(results,null,2))
console.log(run)
const get=f=>readFileSync(run+f+'.out/CARTOGRAPHY.md','utf8')
assert.match(get('qgis-min.qgs'),/0\.26mm/)
assert.match(get('qgis-min.qgs'),/#dd8844/)
assert.equal(results['FlowLines.lyrx'].bindings.filter(x=>x.includes('[object Object]')).length,4)
assert.equal(results['template.stylx'].skipped,2916)
assert.equal(results['test_project_legend_rule.qgs'].elements,0)
assert.equal(results['test_project_legend_rule.qgs'].check,0)
assert.equal(results['breaks.lyrx'].elements,0)
assert.equal(results['classBreaks.lyrx'].elements,1)
assert.equal(results['option.qgs'].code,1)
assert.deepEqual(results['graduated.qgs'].bindings,['10'])
assert.match(get('marker.qgs'),/12mm/)
