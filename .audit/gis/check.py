"""Read-only checks of source counts and observed results for this audit."""
from pathlib import Path
from collections import Counter
import json
import sqlite3
import sys
from xml.etree import ElementTree as ET
root = Path(__file__).resolve().parent
data = json.loads(((Path(sys.argv[1]) if len(sys.argv)>1 else root/'probe-YIsQts')/'results.json').read_text())
assert len(data)==28
conn = sqlite3.connect((root/'template.stylx').as_uri()+'?mode=ro&immutable=1',uri=True)
items = Counter()
for category, payload in conn.execute('SELECT CATEGORY, CONTENT FROM ITEMS'):
    assert category not in ('Symbols','Colors','Labels')
    try:
        items[json.loads(payload)['type']] += 1
    except (ValueError, KeyError, TypeError):
        items['other'] += 1
print(items)
assert sum(items.values())==data['template.stylx']['skipped']==2916
assert sum(items['CIM'+k+'Symbol'] for k in ('Point','Line','Polygon'))==2407
files = 0
bad = 0
for f in json.loads((root/'sources.json').read_text()):
    if not f.endswith('.lyrx'): continue
    r = json.loads((root/f).read_bytes())['layerDefinitions'][0]['renderer']
    if r['type']!='CIMUniqueValueRenderer':continue
    files += 1
    values=[v['fieldValues'] for g in r['groups'] for c in g['classes'] for v in c['values']]
    n=sum('[object Object]' in x for x in data[f]['bindings'])
    assert n==len(values)==len(data[f]['bindings'])
    bad+=n
    print(f,r['fields'],n)
assert (files,bad)==(4,35)
f='test_project_legend_rule.qgs'
assert len(ET.parse(root/f).findall('.//renderer-v2[@type="RuleRenderer"]/rules/rule'))==2
assert (data[f]['elements'],data[f]['skipped'],data[f]['check'])==(0,0,0)
assert data['rule-control.qgs']['elements']==data['qgis-rulebased.qgs']['elements']==2
for f in ['option.qgs','selective_masking_fill_symbollayer.qgz']:
    assert data[f]['code']==1 and not any(data[f]['files'])
assert sum(v['valid'] is True for v in data.values())==26
print('All recorded observations confirmed.')
