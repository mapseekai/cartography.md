import type { ExtractedStyle } from '../ir.js';
export function extractAdvanced(renderer: Record<string,unknown>, path:string, name:string, ir:ExtractedStyle):void {
  const reason = 'Unsupported CIM renderer: '+String(renderer.type);
  ir.inventory.push({path,kind:'renderer',status:'unsupported',reason});
  ir.skipped.push({source:'lyrx',layer:name,reason});
}
