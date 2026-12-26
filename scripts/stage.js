// Copies the built site into the repository root (the folder GitHub Pages serves):
//   dist/index.html -> ./index.html     data/substances_ext.json -> ./substances_ext.json
// Refuses unless dist/tests_passed.json matches dist/index.html (written by the test runner).
// Used by cloud scheduled tasks: after `npm run stage` the agent commits and pushes to a claude/ branch (no token needed).
const { p, fs, gitBlobSha, sha256 } = require("./lib");
const die = (m) => { console.error(m); process.exit(1); };
const idx = p("dist/index.html"); if (!fs.existsSync(idx)) die("dist/index.html missing: run npm run build");
let ok = false; try { ok = JSON.parse(fs.readFileSync(p("dist/tests_passed.json"), "utf8").replace(/^\uFEFF/, "")).sha256 === sha256(fs.readFileSync(idx)); } catch (e) {}
if (!ok) die("dist/index.html has not passed the tests (no matching dist/tests_passed.json). Not staging.");
const pairs = [["dist/index.html", "index.html"], ["dist/m/index.html", "m/index.html"], ["data/substances_ext.json", "substances_ext.json"], ["data/xd_rows.json", "xd_rows.json"], ["data/hub_sections.json", "hub_sections.json"], ["dist/xd_rows.js", "xd_rows.js"], ["dist/hub_sections.js", "hub_sections.js"]];
for (const [from, to] of pairs) {
  fs.mkdirSync(require("path").dirname(p(to)), { recursive: true });
  if (!fs.existsSync(p(from))) { console.log("skip (missing): " + from); continue; }
  const a = fs.readFileSync(p(from)), had = fs.existsSync(p(to)) ? fs.readFileSync(p(to)) : null;
  if (had && gitBlobSha(had) === gitBlobSha(a)) { console.log("unchanged  " + to); continue; }
  fs.copyFileSync(p(from), p(to)); console.log("staged     " + to + " (" + a.length + " bytes)");
}