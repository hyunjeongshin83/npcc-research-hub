// Publishes dist/index.html, README.md, data/substances_ext.json to the GitHub repo through the Contents API.
// Token: environment variable GITHUB_TOKEN (fine-grained, ONE repository, Contents: Read and write) or `gh auth login`.
// The token is never printed or written to a file.  Usage: node scripts/publish.js [--dry] [--message="..."]
const cp = require("child_process");
const { p, fs, gitBlobSha, sha256 } = require("./lib");
const REPO = process.env.GITHUB_REPO || "hyunjeongshin83/npcc-research-hub", BRANCH = process.env.GITHUB_BRANCH || "main";
const args = process.argv.slice(2), dry = args.includes("--dry");
const message = ((args.find((a) => a.startsWith("--message=")) || "").slice(10)) || "Update site";
const die = (m, c = 1) => { console.error(m); process.exit(c); };
let token = (process.env.GITHUB_TOKEN || "").trim();
if (!token && !dry) { try { token = cp.execFileSync("gh", ["auth", "token"], { encoding: "utf8", timeout: 10000, stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch (e) {} }
if (!token && !dry) die("No token. Set the GITHUB_TOKEN environment variable (never put it in a file) or run `gh auth login`.", 2);
// gate: publish only a build that passed the test suites
const stamp = p("dist/tests_passed.json"), idx = p("dist/index.html");
if (!fs.existsSync(idx)) die("dist/index.html missing: run npm run build", 2);
let okGate = false; try { okGate = JSON.parse(fs.readFileSync(stamp, "utf8").replace(/^\uFEFF/, "")).sha256 === sha256(fs.readFileSync(idx)); } catch (e) {}
if (!okGate) die("dist/index.html has not passed `npm test` (no matching dist/tests_passed.json). Not publishing.", 3);
const FILES = [["dist/index.html", "index.html"], ["README.md", "README.md"], ["data/substances_ext.json", "substances_ext.json"], ["dist/m/index.html", "m/index.html"], ["data/xd_rows.json", "xd_rows.json"], ["data/hub_sections.json", "hub_sections.json"], ["dist/xd_rows.js", "xd_rows.js"], ["dist/hub_sections.js", "hub_sections.js"]];
const api = async (method, urlPath, body) => {
  const r = await fetch("https://api.github.com/repos/" + REPO + urlPath, { method, headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "npcc-site-publisher", "Cache-Control": "no-cache", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) {}
  return { status: r.status, json: j };
};
const enc = (s) => s.split("/").map(encodeURIComponent).join("/");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  let lastCommit = null;
  for (const [local, remote] of FILES) {
    const file = p(local); if (!fs.existsSync(file)) { console.log("skip (missing): " + local); continue; }
    const buf = fs.readFileSync(file), want = gitBlobSha(buf);
    let cur = dry && !token ? { status: 0 } : await api("GET", "/contents/" + enc(remote) + "?ref=" + BRANCH);
    const curSha = cur.status === 200 ? cur.json.sha : null;
    if (curSha === want) { console.log("unchanged  " + remote); continue; }
    if (dry) { console.log("would update " + remote + " (" + buf.length + " bytes)"); continue; }
    const put = await api("PUT", "/contents/" + enc(remote), Object.assign({ message, content: buf.toString("base64"), branch: BRANCH }, curSha ? { sha: curSha } : {}));
    if (put.status !== 200 && put.status !== 201) die("PUT " + remote + " failed: HTTP " + put.status + " " + (put.json && put.json.message), 4);
    lastCommit = put.json.commit.sha;
    const chk = await api("GET", "/contents/" + enc(remote) + "?ref=" + BRANCH + "&_=" + Date.now());
    console.log((chk.json && chk.json.sha === want ? "updated    " : "UPDATED BUT HASH DIFFERS ") + remote + " commit " + lastCommit.slice(0, 10));
  }
  if (lastCommit) { for (let i = 0; i < 12; i++) { await sleep(10000); const b = await api("GET", "/pages/builds/latest"); if (b.json && b.json.commit === lastCommit) { console.log("Pages build: " + b.json.status); if (b.json.status !== "building") break; } } }
  console.log("Done. Browser/CDN caches can show the old page for up to ~10 minutes (hard refresh Ctrl+F5).");
})().catch((e) => die("ERROR: " + e.message, 1));