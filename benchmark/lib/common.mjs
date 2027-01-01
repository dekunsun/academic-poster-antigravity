// Shared helpers for the benchmark: paths, hashing, running the plugin's scripts, small utilities.
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const BENCH = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const ROOT = resolve(BENCH, "..");
export const FIXTURES = join(BENCH, "fixtures");
export const SCHEMA_VERSION = "1.0";
export const BENCHMARK_NAME = "Academic Poster Cross-Platform Benchmark";

// The plugin under test. --plugin <dir> (or BENCH_PLUGIN) points the whole benchmark at another copy, for example a
// snapshot of a commit, so a run is not disturbed by edits to the working tree.
export function pluginPaths(pluginDir) {
  const plugin = resolve(pluginDir || process.env.BENCH_PLUGIN || join(ROOT, "plugins", "academic-poster"));
  const skill = join(plugin, "skills", "academic-poster");
  return { plugin, skill, scripts: join(skill, "scripts"), template: join(skill, "assets", "poster.html") };
}

export const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
export const sha256File = (p) => sha256(readFileSync(p));

// Every file under a folder, sorted, as paths relative to it.
export function listFiles(dir, skip = () => false) {
  const out = [];
  const walk = (d) => {
    for (const n of readdirSync(d).sort()) {
      const p = join(d, n);
      if (skip(relative(dir, p))) continue;
      if (statSync(p).isDirectory()) walk(p); else out.push(relative(dir, p).split("\\").join("/"));
    }
  };
  walk(dir);
  return out;
}
// One hash for a folder: file names and contents, in sorted order.
export function hashTree(dir, skip = () => false) {
  const h = createHash("sha256");
  for (const f of listFiles(dir, skip)) { h.update(f + "\0"); h.update(readFileSync(join(dir, f))); h.update("\0"); }
  return h.digest("hex");
}
// A fixture's source hash covers everything a run reads, except case.json (which stores the hash).
export const fixtureHash = (dir) => hashTree(dir, (rel) => rel === "case.json");

function benchModuleBases() {
  const sep = process.platform === "win32" ? ";" : ":";
  const globals = [];
  if (typeof process.execPath === "string" && existsSync(process.execPath)) {
    globals.push(process.platform === "win32" ? resolve(dirname(process.execPath), "node_modules") : resolve(dirname(process.execPath), "..", "lib", "node_modules"));
  }
  const home = process.env.HOME ? [join(process.env.HOME, ".academic-poster", "node_modules")] : [];
  return [BENCH, join(ROOT, "evals", "node_modules"), ...(process.env.NODE_PATH || "").split(sep).filter(Boolean), ...home, ...globals];
}
export function loadPlaywright() {
  for (const base of benchModuleBases()) {
    const req = createRequire(join(base, "noop.js"));
    for (const name of ["playwright", "playwright-core"]) { try { return req(name); } catch {} }
  }
  return null;
}
export function playwrightVersion() {
  for (const base of benchModuleBases()) {
    const req = createRequire(join(base, "noop.js"));
    for (const pkg of ["playwright/package.json", "playwright-core/package.json"]) { try { return req(pkg).version; } catch {} }
  }
  return null;
}
export const hasTool = (tool) => { try { execFileSync(tool, ["-v"], { stdio: "ignore" }); return true; } catch (e) { return e.code !== "ENOENT"; } };

// Run one of the plugin's scripts. Never throws: the exit code, both streams and the parsed JSON (if any) come back.
export function runScript(scripts, script, args, { cwd, env = {}, timeoutMs = 600000 } = {}) {
  return new Promise((done) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [join(scripts, script), ...args], { cwd, env: { ...process.env, ...env } });
    // The command as recorded: paths inside the repository are shown relative to it, so no machine path is stored.
    const shown = `node scripts/${script} ${args.map((a) => String(a).split(ROOT + "/").join("<repo>/")).join(" ")}`;
    let out = "", err = "", killed = false;
    const timer = setTimeout(() => { killed = true; child.kill("SIGKILL"); }, timeoutMs);
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("close", (code) => {
      clearTimeout(timer);
      let json = null; try { json = JSON.parse(out); } catch {}
      done({ code: killed ? null : code, timedOut: killed, out, err, json, ms: Date.now() - t0, cmd: shown });
    });
    child.on("error", (e) => { clearTimeout(timer); done({ code: null, out, err: String(e), json: null, ms: Date.now() - t0, cmd: shown }); });
  });
}
export function runTool(tool, args, { input } = {}) {
  const r = spawnSync(tool, args, { encoding: "utf8", maxBuffer: 1 << 28, input });
  return { code: r.status, out: r.stdout || "", err: r.stderr || "" };
}

// Boards, worked out here and not taken from the plugin, so the PDF size check is independent of it.
const NAMED = { "A0-portrait": [841, 1189], "A0-landscape": [1189, 841], "A1-portrait": [594, 841], "A1-landscape": [841, 594] };
export function boardMm(name) {
  if (NAMED[name]) return NAMED[name];
  const m = String(name).match(/^([\d.]+)x([\d.]+)(mm|cm|in)$/i);
  if (!m) return null;
  const k = { mm: 1, cm: 10, in: 25.4 }[m[3].toLowerCase()];
  return [parseFloat(m[1]) * k, parseFloat(m[2]) * k];
}
export const boardPx = (name) => boardMm(name).map((v) => Math.round((v / 25.4) * 96));

export function gitInfo() {
  const g = (args) => { const r = spawnSync("git", ["-C", ROOT, ...args], { encoding: "utf8" }); return r.status === 0 ? r.stdout.trim() : null; };
  return { commit: g(["rev-parse", "HEAD"]), branch: g(["rev-parse", "--abbrev-ref", "HEAD"]), dirty: (g(["status", "--porcelain", "--", "plugins"]) || "") !== "" };
}
export const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
export const tryJson = (p) => { try { return readJson(p); } catch { return null; } };
export const exists = existsSync;
