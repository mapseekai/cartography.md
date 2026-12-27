import { describe, expect, it } from 'vitest';
import { parseQgis } from '../src/adapters/qgis.js';
import { initializeDocument } from '../src/init.js';

function style(xml: string) {
  return parseQgis(Buffer.from('<qgis>' + xml + '</qgis>'), 'style.qml');
}

const line = '<layer class="SimpleLine"><Option type="Map"><Option name="line_width" value="2"/><Option name="line_color" value="11,12,13,255"/></Option></layer>';
const symbols = '<symbols><symbol name="0" type="line">' + line + '</symbol></symbols>';

describe('QGIS source decisions', () => {
  it('imports standalone styles, modern options, independent units, alpha and enabled overrides', () => {
    const ir = style(`<renderer-v2 type="singleSymbol"><symbols><symbol type="marker" alpha="0.4">
      <layer class="SimpleMarker"><prop k="size" v="1"/><Option type="Map">
        <Option name="outline_width_unit" value="MM"/><Option name="outline_width" value="0.2"/>
        <Option name="size_unit" value="Pixels"/><Option name="size" value="12"/>
      </Option><data_defined_properties><Option><Option name="Size"><Option name="active" value="true"/>
        <Option name="field" value="lanes"/></Option></Option></data_defined_properties></layer>
      <layer enabled="0" class="SimpleMarker"><prop k="size" v="80"/></layer></symbol></symbols></renderer-v2>`);
    expect(ir.elements[0]?.style).toMatchObject({ size: { value: 12, unit: 'px' }, outlineWidth: { value: 0.2, unit: 'mm' }, opacity: 0.4 });
    expect(ir.bindings).toContainEqual(expect.objectContaining({ expression: 'lanes', elementIndices: [0] }));
    expect(ir.inventory.some(row => row.reason?.includes('size'))).toBe(true);
    expect(ir.inventory.some(row => row.kind === 'symbol-layer' && row.status === 'externalized')).toBe(true);
  });

  it('keeps the active casing and custom dash separate from disabled widths and default dash templates', () => {
    const ir = style(`<renderer-v2 type="singleSymbol"><symbols><symbol name="0" type="line">
      <layer class="SimpleLine"><prop k="line_color" v="0,0,0,255"/><prop k="line_width" v="6"/></layer>
      <layer class="SimpleLine" enabled="false"><prop k="line_width" v="12"/></layer>
      <layer class="SimpleLine"><prop k="line_width" v="2"/><prop k="line_style" v="solid"/>
        <prop k="use_custom_dash" v="1"/><prop k="customdash" v="3;2"/><prop k="customdash_unit" v="Pixels"/></layer>
      </symbol></symbols></renderer-v2>`);
    expect(ir.elements[0]?.style).toMatchObject({ casingWidth: { value: 2, unit: 'mm' }, casingColor: '#000000',
      strokeWidth: { value: 2, unit: 'mm' }, dash: [{ value: 3, unit: 'px' }, { value: 2, unit: 'px' }] });
  });

  it('associates nested conditions and duplicate names by source index', () => {
    const ir = style(`<renderer-v2 type="RuleRenderer"><rules><rule filter="a" scalemindenom="25">
      <rule filter="b" symbol="0" label="same"/><rule filter="ELSE" symbol="0" label="same"/>
      <rule checkstate="0" symbol="0" filter="c"/></rule></rules>${symbols}</renderer-v2>`);
    expect(ir.elements).toHaveLength(2);
    expect(ir.bindings.find(b => b.expression.includes('ELSE'))).toMatchObject({ elementIndices: [1], condition: {
      ancestors: [expect.objectContaining({ filter: 'a', scalemindenom: '25' })], else: true,
    } });
    expect(ir.bindings.find(b => b.expression.includes('c'))?.elementIndices).toEqual([]);
    expect(new Set(ir.inventory.map(r => r.path)).size).toBe(ir.inventory.length);
    expect(initializeDocument(ir, { sourceFile: 'style.qml' }).document).not.toContain('ELSE');
  });

  it('retains multi-value categories, lower and upper bounds, and render flags', () => {
    const categories = style(`<renderer-v2 type="categorizedSymbol" attr="kind"><categories>
      <category render="false" symbol="0" value="park"/><category symbol="0"><value value="A"/><value value="B"/></category>
      </categories>${symbols}</renderer-v2>`);
    expect(categories.elements).toHaveLength(1);
    expect(categories.bindings[0]).toMatchObject({ elementIndices: [], condition: { attr: 'kind', value: 'park', render: 'false' } });
    expect(categories.bindings[1]).toMatchObject({ elementIndices: [0], condition: { values: ['A', 'B'] } });
    const ranges = style(`<renderer-v2 type="graduatedSymbol" attr="speed"><ranges><range lower="0" upper="100" symbol="0"/></ranges>${symbols}</renderer-v2>`);
    expect(ranges.bindings[0]).toMatchObject({ condition: { attr: 'speed', lower: '0', upper: '100' }, elementIndices: [0] });
    expect(ranges.bindings[0]?.expression).toContain('100');
  });

  it('keeps label rules, independent buffers, fields and placement outside the draft', () => {
    const ir = style(`<labeling type="rule-based"><rules><rule filter="x"><settings><text-style fieldName="title" fontFamily="Arial" fontSize="12" fontSizeUnit="Point">
      <text-buffer bufferDraw="1" bufferSize="2" bufferColor="255,255,255,255"/></text-style>
      <placement placement="1"/><rendering priority="7"/></settings></rule></rules></labeling>`);
    expect(ir.elements[0]?.style).toMatchObject({ haloWidth: { value: 2, unit: 'mm' }, haloColor: '#ffffff' });
    expect(ir.elements[0]?.rawTypography?.fontSize).toEqual({ value: 12, unit: 'pt' });
    expect(ir.bindings.map(b => b.expression)).toEqual(expect.arrayContaining(['title', 'x']));
    expect(ir.inventory.some(r => r.kind === 'placement')).toBe(true);
    expect(initializeDocument(ir, { sourceFile: 'style.qml' }).document).not.toContain('title');
  });

  it('imports QLR and inventories unknown renderers, raster stops and disabled groups', () => {
    const ir = parseQgis(Buffer.from(`<qlr><layer-tree-group checked="Qt::Unchecked"><layer-tree-layer id="a"/></layer-tree-group>
      <maplayers><maplayer><id>a</id><renderer-v2 type="singleSymbol">${symbols}</renderer-v2></maplayer>
      <maplayer type="raster"><pipe><rasterrenderer type="paletted"><colorPalette><paletteEntry value="3" color="#cc0000"/></colorPalette></rasterrenderer></pipe></maplayer>
      <maplayer><renderer-v2 type="PluginRenderer">${symbols}</renderer-v2></maplayer></maplayers></qlr>`), 'test.qlr');
    expect(ir.elements.map(e => e.geometry)).toEqual(['line', 'raster']);
    expect(ir.inventory.some(r => r.kind === 'maplayer' && r.metadata?.visible === false)).toBe(true);
    expect(ir.elements[1]?.style.fillColor).toBe('#cc0000');
    expect(ir.inventory.some(r => r.status === 'unsupported' && r.reason?.includes('PluginRenderer'))).toBe(true);
  });
});
