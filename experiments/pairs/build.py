"""python build.py path/to/replay-folders output-folder"""
import sys,json,hashlib,itertools,collections,base64
from pathlib import Path
def digest(b): return hashlib.sha256(b).hexdigest()
def key(x): return digest(('pilot1'+str(x)).encode())
def build(src,out):
 out.mkdir(parents=True,exist_ok=True)
 rows={}; groups=collections.defaultdict(dict); images={}; rev=set()
 for f in sorted(src.rglob('results.jsonl')):
  for line in f.read_text().splitlines():
   r=json.loads(line)
   if r.get('evaluation_level') not in ['L0','L1','L2']: continue
   sid=r['scenario_id']
   if sid in rows: raise ValueError('duplicate '+sid)
   rows[sid]=r; rev.add(r['commit_sha'])
   m=r['metrics'].get('plugin',{})
   if r['scenario']['kind']!='render' or r['status']!='pass' or m.get('verdict')!='PRINT_READY' or not r['artifact_paths']:continue
   img=f.parent/'artifacts'/(sid+'.png')
   b=img.read_bytes()
   assert b.startswith(b'\x89PNG') and r['source_hash'] and isinstance(m['quality_score'],int)
   h=digest(b);images[h]=b
   groups[r['case_id'],r['source_hash'],r['scenario']['board']].setdefault(h,(sid,m['quality_score'],r['scenario']['layout']))
 if len(rev)!=1 or len(rows)!=638:raise ValueError((rev,len(rows)))
 pools=collections.defaultdict(list)
 for (case,source,board),items in sorted(groups.items()):
  for a,b in itertools.combinations(sorted(items),2):
   pools[case].append((a,b,items[a],items[b],case,board,source))
 chosen=[];used=set()
 categories=collections.defaultdict(list)
 for case in sorted(pools,key=key):categories[case[:6]].append(case)
 order=[v for row in itertools.zip_longest(*categories.values()) for v in row if v]
 for level in (0,1,2):
  for case in order:
   options=[p for p in pools[case] if p not in chosen and sum(x in used for x in p[:2])<=level and p[2][2]!=p[3][2]]
   if not options:continue
   p=min(options,key=key);chosen.append(p);used.update(p[:2])
   if len(chosen)==36:break
  if len(chosen)==36:break
 if len(chosen)<30:raise ValueError('Too few distinct pairs: '+str(len(chosen)))
 study=key([sorted(rev),chosen])[:16]
 code={x:key(x)[:14] for x in used}
 data={'id':study,'pairs':[[code[a],code[b]] for a,b,*_ in chosen],'images':{code[h]:base64.b64encode(images[h]).decode() for h in sorted(used)}}
 (out/'rate.html').write_text(Path(__file__).with_name('form.html').read_text().replace('/*DATA*/null',json.dumps(data)))
 (out/'key.json').write_text(json.dumps({'id':study,'commit':list(rev),'pairs':chosen},indent=1))
 (out/'summary.json').write_text(json.dumps({'outcomes':dict(collections.Counter(x['status'] for x in rows.values())),'exceptions':[(k,v['failure_category'],v['evidence'][:1]) for k,v in rows.items() if v['status']!='pass'],'pairs':len(chosen),'cases':len(set(p[4] for p in chosen))},indent=1))
 print((out/'summary.json').read_text()[:1500])
if __name__=='__main__':build(*map(Path,sys.argv[1:]))
