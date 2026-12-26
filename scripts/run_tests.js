// Runs the jsdom suites against dist/index.html. Writes dist/tests_passed.json only if everything passes.
const cp = require("child_process");
const { p, fs, sha256 } = require("./lib");
const html = p("dist/index.html"); if (!fs.existsSync(html)) { console.error("Run `npm run build` first."); process.exit(1); }
if (!fs.existsSync(p("tests/node_modules"))) { console.error("Run `npm run setup` first (installs jsdom/react/babel into tests/)."); process.exit(1); }
const REAL = p("data/substances_ext.json"), FX = p("tests/fx/ext.json");
const SUITES = [
  ["t_sym", "run.js", "t_sym.js", {}], ["t_v15", "run.js", "t_v15.js", {}], ["t_name", "run.js", "t_name.js", {}],
  ["t_junk (fetch ok)", "run.js", "t_junk.js", {}], ["t_junk (NOFETCH=1)", "run.js", "t_junk.js", { NOFETCH: "1" }],
  ["t_home2", "run.js", "t_home2.js", {}], ["t_menu", "run.js", "t_menu.js", {}], ["t_db", "run.js", "t_db.js", {}], ["t_roles", "run.js", "t_roles.js", {}], ["t_xdlate (목록 늦게 받기)", "run.js", "t_xdlate.js", { XDDELAY: "1500" }], ["t_hublate (탭 본문 늦게 받기)", "run.js", "t_hublate.js", { XDDELAY: "1500" }],
  ["t_real (real extended DB)", "run_single_ext.js", "t_real.js", { EXTJSON: REAL }], ["t_ext (fixture DB)", "run_single_ext.js", "t_ext.js", { EXTJSON: FX }],
];
const runOne = ([name, runner, script, env]) => new Promise((resolve) => {
  const t0 = Date.now(); let out = "", err = "";
  const ch = cp.spawn(process.execPath, [runner, html, script], { cwd: p("tests"), env: Object.assign({}, process.env, env) });
  const timer = setTimeout(() => { ch.kill(); resolve({ name, status: "TIMEOUT", secs: 300 }); }, 300000);
  ch.stdout.on("data", (d) => out += d); ch.stderr.on("data", (d) => err += d);
  ch.on("close", () => { clearTimeout(timer); let j = null; try { j = JSON.parse(out); } catch (e) {}
    resolve({ name, status: j ? "ok" : "no-json", secs: Math.round((Date.now() - t0) / 1000), pass: j && j.passCount, fail: j && j.failCount, errors: j && j.errorCount, fails: j && (j.fails || []).slice(0, 5), exception: j && j.testException }); });
});
(async () => {
  const res = []; for (const s of SUITES) { const r = await runOne(s); res.push(r); console.log((r.status === "ok" && !r.fail && !r.errors && !r.exception ? "PASS " : "FAIL ") + r.name + " pass=" + r.pass + " fail=" + r.fail + " errors=" + r.errors + " (" + r.secs + "s)" + (r.fails && r.fails.length ? "\n   " + r.fails.join("\n   ") : "") + (r.exception ? "\n   " + String(r.exception).slice(0, 200) : "")); }
  const allOk = res.every((r) => r.status === "ok" && !r.fail && !r.errors && !r.exception && r.pass > 0);
  const buf = fs.readFileSync(html);
  if (allOk) { fs.writeFileSync(p("dist/tests_passed.json"), JSON.stringify({ sha256: sha256(buf), at: new Date().toISOString(), results: res.map((r) => ({ name: r.name, pass: r.pass })) }, null, 1)); console.log("\nALL PASSED -> dist/tests_passed.json written"); }
  else { try { fs.unlinkSync(p("dist/tests_passed.json")); } catch (e) {} console.log("\nTESTS FAILED -> do not publish"); process.exit(1); }
})();