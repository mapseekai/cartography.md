from pathlib import Path
import json,sys,re,hashlib,collections
d=Path(sys.argv[1])
results=json.loads((d/'results.json').read_text())
assert len(results)==32
counts=[2,6,22,10,5,5,2,8,2,7,1,25,2664,2,1,2,1,1,1,0,2,2,1,1,0,1,1,2,1,2,5,4]
docs={}
n=0
status=collections.Counter()
refs=0
for (f,v),count in zip(results.items(),counts,strict=True):
 out=d/(f+'.out')
 positive=f not in {'heat.lyrx','category.qgs'}
 assert (v['code'],v['valid'],v['files'])==(int(not positive),True if positive else None,[positive,True,True]),f
 assert v['elements']==count,(f,count,v['elements'])
 assert v['check']==int(f not in ('qgis-min.qgs','option.qgs')),f
 assert v['dup']==0 and not v['status'].get('lost'),f
 j=json.loads((out/'INIT_REPORT.json').read_text())
 p=next(p for p in (d/f,d.parent/f,Path('.agents/skills/cartography-init/fixtures')/f) if p.exists())
 assert hashlib.sha256(p.read_bytes()).hexdigest()==j['source']['sha256'],f
 assert (j['validation']['status']=='passed')==positive,f
 assert '[object Object]' not in str(j['bindings']),f
 assert len(j['inventory'])==j['statistics']['records']==len({i['path'] for i in j['inventory']}),f
 assert len(j['bindings'])==j['statistics']['bindings'],f
 status.update(v['status'])
 doc=(out/'CARTOGRAPHY.md').read_text() if positive else ''
 docs[f]=doc
 assert '[object Object]' not in doc,f
 keys=set(s.strip('"') for s in re.findall(r'^  ([^ \n:]+):$',doc.split('elements:\n')[-1].split('\n---')[0],re.M))
 assert len(keys)==count,(f,len(keys),count)
 used=[s for i in j['inventory'] for s in i.get('symbolRefs',[])]+[b['symbolRef'] for b in j['bindings'] if b.get('symbolRef')]
 assert not set(used)-keys,(f,list(set(used)-keys)[:3])
 refs+=len(used)
 if f.startswith('Flow'):
  renderer=json.loads(p.read_text(encoding='utf-8-sig'))['layerDefinitions'][0]['renderer']
  expected=[(renderer['fields'],[a['fieldValues'] for a in c['values']]) for g in renderer['groups'] for c in g['classes']]
  actual=[(c['fields'],c['tuples']) for b in j['bindings'] if (c:=b.get('condition',{})).get('tuples')]
  assert actual==expected,(f,len(expected),len(actual))
  n+=len(actual)
 if f=='template.stylx':
  items=[i for i in j['inventory'] if i['kind']=='item']
  assert len(items)==2916 and v['skipped']==0
  assert sum(bool(i.get('symbolRefs')) for i in items)==2664
  assert sum(i['status']=='externalized' for i in items)==252
 if f=='category.qgs':assert j['bindings'][0]['condition']['enabled']==False
 if f=='graduated.qgs':assert v['bindings']==['speed [10, 100]']
 if f in ('breaks.lyrx','classBreaks.lyrx'):assert v['bindings']==['speed >= 0 AND speed <= 10']
 if f=='stack.lyrx':assert 'speed > 20' in v['bindings'] and 'minScale = 10000' in str(j['scaleHints'])
 if f in ('test_project_legend_rule.qgs','rule-control.qgs'):assert len(j['bindings'])==2
 if f=='true.qgs':assert len(j['bindings'])==3
assert n==35
assert docs['option.qgs']==docs['qgis-min.qgs']
for name,terms in [('option.qgs',['#dd8844','0.26mm']),('stack.lyrx',['5pt','4pt','2pt','0.5']),('marker.qgs',['12px','0.4']),('dash.qgs',['3px','2px']),('label.qgs',['Arial','12pt','2mm'])]:
 for term in terms:assert term in docs[name],(name,term)
print('PASS 32/32, 30 valid drafts, 2 diagnosed rejections, 35/35 classes, 2916/2916 items,',refs,'references verified')
print(status)