from pathlib import Path
import json,sys,hashlib
p=Path('.audit/gis/after-9tF7ws')
q=Path(sys.argv[1])
assert q!=p
cases=json.loads((p/'results.json').read_text())
assert len(cases)==32
rows=[]
bad=[]
for case, expected in cases.items():
 f=case+'.out'
 for name in ('INIT_REPORT.md','INIT_REPORT.json','CARTOGRAPHY.md'):
  a,b=p/f/name,q/f/name
  if not a.exists() and not b.exists():continue
  x,y=[hashlib.sha256(k.read_bytes()).hexdigest() if k.exists() else None for k in (a,b)]
  rows.append({'sample':case,'file':name,'before':x,'after':y})
  if x!=y:bad.append((case,name))
Path('.audit/ox589/compared.json').write_text(json.dumps(rows,indent=2))
print('compared',len(rows),'changed',len(bad),bad[:6])
assert len(rows)==94 and not bad
