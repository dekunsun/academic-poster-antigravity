#!/usr/bin/env node
// Check a results.jsonl against benchmark/schema/result.schema.json without a JSON Schema library: every required
// key is present (null allowed where the schema allows it), enumerations hold, ids have the right shape.
//
//   node benchmark/tools/validate-results.mjs benchmark/results/<run_id>/results.jsonl
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BENCH } from "../lib/common.mjs";

const file = process.argv[2];
if (!file) { console.error("usage: node validate-results.mjs <results.jsonl>"); process.exit(2); }
const schema = JSON.parse(readFileSync(join(BENCH, "schema", "result.schema.json"), "utf8"));
const lines = readFileSync(file, "utf8").split("\n").filter(Boolean);
const problems = [];
const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v);
lines.forEach((l, i) => {
  let r; try { r = JSON.parse(l); } catch { problems.push(`line ${i + 1}: not JSON`); return; }
  for (const k of schema.required) if (!(k in r)) problems.push(`line ${i + 1} (${r.scenario_id}): missing ${k}`);
  for (const [k, def] of Object.entries(schema.properties)) {
    if (!(k in r)) continue;
    const v = r[k], t = typeOf(v);
    if ("const" in def && v !== def.const) problems.push(`line ${i + 1}: ${k} is ${JSON.stringify(v)}, expected ${JSON.stringify(def.const)}`);
    if (def.enum && !def.enum.includes(v)) problems.push(`line ${i + 1}: ${k} is ${JSON.stringify(v)}, not one of ${def.enum.join(", ")}`);
    if (def.type) { const allowed = [].concat(def.type); if (!allowed.includes(t) && !(t === "integer" && allowed.includes("number"))) problems.push(`line ${i + 1}: ${k} is a ${t}, expected ${allowed.join(" or ")}`); }
    if (def.pattern && typeof v === "string" && !new RegExp(def.pattern).test(v)) problems.push(`line ${i + 1}: ${k} "${v}" does not match ${def.pattern}`);
  }
  if (r.status === "pass" && r.failure_category) problems.push(`line ${i + 1}: a pass with a failure category`);
  if ((r.status === "fail" || r.status === "error") && !r.failure_category) problems.push(`line ${i + 1}: a ${r.status} with no failure category`);
});
const ids = lines.map((l) => { try { return JSON.parse(l).scenario_id; } catch { return null; } });
const dup = ids.filter((x, i) => x && ids.indexOf(x) !== i);
if (dup.length) problems.push(`duplicate scenario ids: ${[...new Set(dup)].slice(0, 5).join(", ")}`);
console.log(problems.length ? problems.slice(0, 30).join("\n") : `${lines.length} lines valid against schema ${schema.properties.schema_version.const}`);
process.exit(problems.length ? 1 : 0);
