"""python analyze.py key.json ratings-ID.json (no external dependencies)"""
import json,sys,collections
from pathlib import Path
def analyze(k,data):
 first={}; counts=collections.Counter(); layout=collections.defaultdict(collections.Counter); gaps=collections.defaultdict(collections.Counter); issues=collections.Counter(); cases=set()
 for j,r in enumerate(data,1):
  if r['study']!=k['id'] or r['trial']!=j or not 0<=r['pair']<len(k['pairs']) or r['flip'] not in [0,1]:raise ValueError('Mismatched export or missing trial')
  p=r['pair']; a,b,x,y,c,board,src=k['pairs'][p]
  f=r['flip']; choice=['A better','B better','Tie','Both unacceptable'].index(r['choice'])
  canonical=choice^f if choice<2 else choice
  if p in first:
   if first[p][1]==f: raise ValueError('Duplicate without side reversal')
   counts['repeat']+=1; counts['consistent']+=int(first[p][0]==canonical);continue
  first[p]=canonical,f;cases.add(c)
  rejects=[r['rejectA'],r['rejectB']][::1-2*f]
  for i,item in enumerate([x,y]):
   l=layout[item[2]]; l['exposures']+=1; l['rejected']+=rejects[i];l['preferred']+=int(canonical==i)
  issues.update(filter(None,r['issues'].split('|')))
  if canonical>=2:counts[['tie','both_rejected'][canonical-2]]+=1;continue
  counts['decisions']+=1
  delta=x[1]-y[1];g=gaps[str(abs(delta)) if abs(delta)<2 else '2+'];g['decisions']+=1
  if not delta:counts['score_tie']+=1;continue
  win=int((delta>0)==(canonical==0)); counts['eligible']+=1; counts['higher_wins']+=win;g['higher_wins']+=win
 def ratio(n,d):return [n,d,n/d if d else None]
 return dict(study=k['id'],rated=len(first),planned=len(k['pairs']),cases=len(cases),counts=counts,agreement=ratio(counts['higher_wins'],counts['eligible']),discrimination=ratio(counts['eligible'],counts['decisions']),consistency=ratio(counts['consistent'],counts['repeat']),unacceptable_exposures=ratio(sum(x['rejected'] for x in layout.values()),2*len(first)),layouts=layout,score_gaps=gaps,issues=issues)
if __name__=='__main__':print(json.dumps(analyze(*(json.loads(Path(f).read_text()) for f in sys.argv[1:])),indent=2))
