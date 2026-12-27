import * as old from './base-cim.ts';
import * as next from './src/adapters/cim.ts';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
let count=0;
function compare(key,arg){
  const expected=old[key](arg);
  const actual=next[key](arg);
  assert.deepEqual(actual,expected);
  assert.equal(JSON.stringify(actual),JSON.stringify(expected));
  count++;
}
const [layers,effects,placements]=Array.from(readFileSync('base-cim-composition.ts','utf8').matchAll(/new Map\(\[([\s\S]*?)\]\);/g),m=>Array.from(m[1].matchAll(/\['([^']+)'/g),x=>x[1]).concat(['unknown',null]));
let seed=55;
function pick(items){seed=(seed*16807)%2147483647;return items[seed%items.length]}
const inputs=[null, false, {}, '', 'a', 0, -0.5, 1, 2, 5, 11, 40, 127, [], [1], [1,2], [-1,2],[0,1],[2,3,4],[21,23,52,34],[1,'2',45,67,33], {x:0,y:1}, {paths: [[[0,0],[1,2]]]}];
const values=()=>pick(inputs);
const color=()=>pick([values(),[0,2,3],[0,44,32,9],{type:pick(['CIMRGBColor','CIMHSVColor','CIMCMYKColor','CIMGrayColor','other']),values:values()}]);
const fields=keys=>Object.fromEntries(keys.split(' ').map(k=>[k,values()]));
const effect=()=>({type:pick(effects),dashTemplate:values(),offset:values(),enable:values()});
function sym(depth){
  const nested=()=>depth ? pick([sym(depth-1),{symbol:sym(depth-1)},values()]) : values();
  const layer=()=>{const type=pick(layers);return {type,color:color(),width:values(),size:values(),effects:pick([null,effect(),[effect(),effect()]]),...fields('capStyle offsetX offsetY joinStyle enable rotation characterIndex'),markerPlacement:pick([null,{type:pick(placements),placementTemplate:values()}]),symbol:depth && ['CIMVectorMarker','CIMCharacterMarker'].includes(type)?nested():null,lineSymbol:depth && type==='CIMHatchFill'?nested():null,colorRamp:{fromColor:color(),toColor:color()},markerGraphics:depth && type==='CIMVectorMarker'?[{geometry:values(),symbol:nested()}]:null}};
  const type=pick(['CIMTextSymbol','CIMMeshSymbol','CIMLineSymbol','CIMPolygonSymbol','CIMPointSymbol']);
  const label=type==='CIMTextSymbol'?{symbol:nested(),haloSymbol:nested(),fontFamilyName:'abc',fontStyleName:'Bold Italic',size:values()}: {};
  return {type,...label,symbolLayers:Array.from({length:pick([1,2,4])},layer),effects:[effect()],useRealWorldSymbolSizes:pick([true,false,false,false]),shadowSymbol:values()};
}
for(let i=0;i<4000;i++){
 compare('cimColorToCss',color());
 compare('cimSymbolToStyle',sym(2));
}
for (const type of ['CIMPolygonSymbol','CIMLineSymbol','CIMPointSymbol']) for(const width of inputs){
 compare('cimSymbolToStyle',{type,symbolLayers:[{type:'CIMSolidStroke',color:[1,2,3],width:1},{type:'CIMSolidStroke',color:[3,4,5],width}]})
}
console.log({count});