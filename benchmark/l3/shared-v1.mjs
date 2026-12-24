// Separate from the development fixtures in ./tasks. Node 22+, no dependencies.
import { readFileSync, mkdirSync, existsSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const [mode, directory, destination, ...imports] = process.argv.slice(2);
assert(['check','run','import'].includes(mode) && directory && destination,
  'node shared-v1.mjs check|run|import SHARED_PACKAGE EMPTY_NEW_DIRECTORY [results.jsonl ...]');
const pkg = resolve(directory), dest = resolve(destination);
const plugin = resolve(dirname(fileURLToPath(import.meta.url)), '../../plugins/academic-poster');
const sha = b => createHash('sha256').update(b).digest('hex');
const checks = readFileSync(join(pkg,'CHECKSUMS.sha256'));
const fingerprint = '228cf7124bcacb1406b9eb54497ab47edf753521b017b1f217a1e81bdb8c0ee8';
assert.equal(sha(checks), fingerprint, 'Different sibling snapshot. Check out f8c4d6b with LF endings.');
const files = new Map(checks.toString().trim().split('\n').map(l => [l.slice(66),l.slice(0,64)]));
const verify = file => assert.equal(sha(readFileSync(join(pkg,file))),files.get(file),file);
for (const file of files.keys()) {
  if (mode === 'run' || /^(tasks\/|runners\/|graders\/|schemas\/result|VERSION$)/.test(file)) verify(file);
}
const load = file => import(pathToFileURL(join(pkg,file)));
const {expectedHashes,listTasks,listFiles} = await load('runners/lib/workspace.mjs');
const {validate} = await load('runners/lib/jsonschema.mjs');
const schema = JSON.parse(readFileSync(join(pkg,'schemas/result.schema.json')));
const ids = Array.from({length:12},(_,i)=>'AP-'+String(i+1).padStart(3,'0'));
assert.deepEqual(listTasks(pkg),ids);
const expected = {};
for (const id of ids) {
  const spec = JSON.parse(readFileSync(join(pkg,'tasks',id,'task.json')));
  assert.equal(spec.task_id,id);
  for (const prefix of ['cases/'+spec.case_id+'/input/','tasks/'+id+'/input/']) {
    assert.deepEqual(listFiles(join(pkg,prefix)),[...files.keys()].filter(f=>f.startsWith(prefix)).map(f=>f.slice(prefix.length)).sort());
    for (const rel of listFiles(join(pkg,prefix))) verify(prefix+rel);
  }
  expected[id] = expectedHashes(pkg,id,tmpdir());
}
function validateLines(lines) {
  const seen = new Set();
  assert(lines.length,'No result rows');
  for (const row of lines) {
    assert.deepEqual(validate(row,schema),[]);
    assert.equal(row.evaluation_level,'L3');
    assert(['antigravity','claude-code','codex'].includes(row.platform));
    assert(Object.hasOwn(expected,row.task_id),'Missing shared task');
    for(const [k,v] of Object.entries(expected[row.task_id])) assert.equal(row[k],v,k);
    assert(!seen.has(row.run_id),'Duplicate run'); seen.add(row.run_id);
  }
}
const parse = file => readFileSync(file,'utf8').trim().split(/\r?\n/).filter(Boolean).map(l=>JSON.parse(l));
assert(!existsSync(dest),'Use a fresh directory outside the repositories');
assert(!dest.startsWith(pkg+'/') && !dest.startsWith(plugin+'/'));
mkdirSync(dest);
let rows;
if(mode==='check') {
  // Force the unavailable-client path even on a signed-in host. Never invoke a client.
  const tmp = mkdtempSync(join(tmpdir(),'ap-no-cli-'));
  try {
    const f = join(tmp,'dry.jsonl');
    const p=spawnSync(process.execPath,[join(pkg,'runners/run.mjs'),'--platform','antigravity','--tasks','all','--reps','1','--plugin',plugin,'--work',join(tmp,'work'),'--results',f],{env:{...process.env,PATH:tmp},encoding:'utf8'});
    assert.equal(p.status,0,p.stderr);
    rows = parse(f); validateLines(rows);
    assert.deepEqual(rows.map(r=>r.task_id),ids);
    assert(rows.every(r=>r.status==='not_run' && r.evidence.plugin_name==='academic-poster'));
    for(const delta of [{source_hash:'0'.repeat(64)},{prompt_hash:'1'.repeat(64)},{case_id:'wrong-01'},{platform:'mock'},{evaluation_level:'L2'},{status:'pass'}])
      assert.throws(()=>validateLines([{...rows[0],...delta}]));
    assert.throws(()=>validateLines([rows[0],rows[0]]));
  } finally { rmSync(tmp,{force:true,recursive:true}); }
} else if(mode==='run') {
  assert.equal(imports.length,0);
  const f=join(dest,'raw.jsonl');
  const p=spawnSync(process.execPath,[join(pkg,'runners/run.mjs'),'--platform','antigravity','--tasks','all','--reps','1','--plugin',plugin,'--work',join(dest,'work'),'--results',f],{stdio:'inherit'});
  assert.equal(p.status,0,'Inspect retained raw results'); rows=parse(f);
} else {
  rows=imports.flatMap(parse);
}
validateLines(rows);
writeFileSync(join(dest,'validated.jsonl'),rows.map(r=>JSON.stringify(r)+'\n').join(''));
const report=['# Shared v1 · '+mode,'','Snapshot '+fingerprint,'','Status is the runner verdict. Skill evidence is a separate, heuristic signal. Unknown checks require review. No result here establishes visual quality.','','| Task | Platform | Status | Skill evidence | Failure |','|---|---|---|---|---|'];
for(const r of rows) report.push(['',r.task_id,r.platform,r.status,r.checks?.skill_invoked??'unknown',r.failure_category??'—',''].join(' | '));
for(const id of ids)if(!rows.some(r=>r.task_id===id))report.push('| '+id+' | — | missing | — | — |');
writeFileSync(join(dest,'report.md'),report.join('\n')+'\n');
console.log(rows.length,'validated rows;',join(dest,'report.md'));
