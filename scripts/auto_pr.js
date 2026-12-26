// Opens a Pull Request (never pushes to main, never merges) when the staged site differs from the repository.
// Token: environment variable GITHUB_TOKEN only (fine-grained, ONE repository: Contents + Pull requests [+ Issues] read/write).
// The token is never printed or written to a file. Usage: node scripts/auto_pr.js [--dry] [--fail-issue=<report file>]
// Exit codes: 0 ok / no change, 1 error, 2 no token, 3 tests gate, 5 protected area changed (const SYD / disclaimer labels).
const { p, fs, gitBlobSha, sha256 } = require("./lib");
const REPO = process.env.GITHUB_REPO || "hyunjeongshin83/npcc-research-hub", BASE = process.env.GITHUB_BRANCH || "main";
const args = process.argv.slice(2), dry = args.includes("--dry");
const failFile = (args.find((a) => a.startsWith("--fail-issue=")) || "").slice(13);
const token = (process.env.GITHUB_TOKEN || "").trim();
const die = (m, c = 1) => { console.error(m); process.exit(c); };
const redact = (s) => String(s).replace(/(ghp_|gho_|ghs_|ghu_|ghr_|github_pat_)[A-Za-z0-9_]{10,}/g, "[REDACTED]");
if (!token && !dry) die("No token. Set GITHUB_TOKEN (scripts/set_token.ps1 stores it encrypted; never put it in a file).", 2);

const api = async (method, urlPath, body, raw) => {
  const headers = { Accept: raw ? "application/vnd.github.raw" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "npcc-site-auto", "Cache-Control": "no-cache" };
  if (token) headers.Authorization = "Bearer " + token;
  if (body) headers["Content-Type"] = "application/json";
  const r = await fetch("https://api.github.com/repos/" + REPO + urlPath, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (raw && r.status === 200) return { status: 200, buf: Buffer.from(await r.arrayBuffer()) };
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) {}
  return { status: r.status, json: j };
};
const today = () => new Date().toISOString().slice(0, 10);

// brace-balanced block starting at the first "{" after marker (strings are skipped)
const block = (s, marker) => {
  const a = s.indexOf(marker); if (a < 0) return null;
  let d = 0, q = null, e = false;
  for (let j = s.indexOf("{", a); j >= 0 && j < s.length; j++) {
    const c = s[j];
    if (q) { if (e) e = false; else if (c === "\\") e = true; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === "`") { q = c; continue; }
    if (c === "{") d++; else if (c === "}") { d--; if (d === 0) return s.slice(a, j + 1); }
  }
  return null;
};
const count = (s, t) => s.split(t).length - 1;
// The three data regions the pipeline rewrites (NEWS, PAPERS, areas) are compared by VALUE, so a change that is only
// formatting (spacing, key quoting) does not open a pull request. Everything else is compared as exact text.
const vm = require("vm");
const REGIONS = [
  [/const NEWS=\[[\s\S]*?\];/, (v) => "const NEWS=" + v + ";", /^const NEWS=([\s\S]*);$/],
  [/const PAPERS=\[[\s\S]*?\];/, (v) => "const PAPERS=" + v + ";", /^const PAPERS=([\s\S]*);$/],
  [/areas:\[[\s\S]*?\}\s*\],(?=\s*resTabs:)/, (v) => "areas:" + v + ",", /^areas:([\s\S]*),$/]
];
const normalize = (s) => {
  for (const [re, mk, inner] of REGIONS) {
    const m = s.match(re); if (!m) continue;
    try { const lit = m[0].match(inner)[1]; const val = vm.runInNewContext("(" + lit + ")", Object.create(null), { timeout: 1000 }); s = s.replace(re, () => mk(JSON.stringify(val))); } catch (e) {}
  }
  return s;
};

async function failIssue(file) {
  if (!fs.existsSync(file)) die("report file not found: " + file);
  const list = await api("GET", "/issues?state=open&per_page=100");
  if (list.status !== 200) die("cannot list issues: HTTP " + list.status);
  const open = (list.json || []).find((i) => !i.pull_request && String(i.title).startsWith("[auto-run]"));
  if (open) { console.log("An [auto-run] issue is already open: #" + open.number + " (not creating another)"); return; }
  const tail = redact(fs.readFileSync(file, "utf8")).slice(-5000);
  const r = await api("POST", "/issues", { title: "[auto-run] 자동 실행 실패 " + today(), body: "자동 실행에서 빌드·시험·감사 중 하나가 실패해 사이트를 올리지 않았습니다.\n\n```\n" + tail + "\n```\n" });
  if (r.status !== 201) die("issue create failed: HTTP " + r.status + " " + (r.json && r.json.message));
  console.log("Issue opened: " + r.json.html_url);
}

(async () => {
  if (failFile) return failIssue(failFile);
  // gate: only a build that passed the test suites
  const dist = p("dist/index.html"), stampFile = p("dist/tests_passed.json");
  if (!fs.existsSync(dist)) die("dist/index.html missing", 3);
  let okGate = false;
  try { okGate = JSON.parse(fs.readFileSync(stampFile, "utf8").replace(/^\uFEFF/, "")).sha256 === sha256(fs.readFileSync(dist)); } catch (e) {}
  if (!okGate) die("dist/index.html has not passed the tests (no matching dist/tests_passed.json). No PR.", 3);

  const DEPLOY = ["index.html", "m/index.html", "substances_ext.json", "xd_rows.json", "hub_sections.json", "xd_rows.js", "hub_sections.js"];
  const SOURCES = ["data/news.json", "data/papers.json", "data/areas.json"]; // only if the repository already tracks them
  const changes = []; let remoteIndex = null;
  for (const name of DEPLOY.concat(SOURCES)) {
    const local = p(name);
    if (!fs.existsSync(local)) continue;
    const buf = fs.readFileSync(local), want = gitBlobSha(buf);
    const info = await api("GET", "/contents/" + name.split("/").map(encodeURIComponent).join("/") + "?ref=" + BASE);
    if (info.status === 404) { if (SOURCES.includes(name)) continue; changes.push({ name, buf, sha: null, isNew: true }); continue; }
    if (info.status !== 200) die("GET " + name + " failed: HTTP " + info.status + " " + (info.json && info.json.message));
    if (info.json.sha === want) continue;
    if (name === "index.html") {
      const raw = await api("GET", "/contents/index.html?ref=" + BASE, null, true);
      if (raw.status === 200) {
        remoteIndex = raw.buf.toString("utf8");
        if (normalize(buf.toString("utf8")) === normalize(remoteIndex)) { console.log("index.html: 데이터 값은 같고 서식만 다릅니다(NEWS/PAPERS/areas) — 변경으로 보지 않습니다."); continue; }
      }
    }
    changes.push({ name, buf, sha: info.json.sha, isNew: false });
  }

  // protected area (human approval only): symptom-check data and the "prototype / not reviewed" labels must not change
  const idxChange = changes.find((c) => c.name === "index.html");
  if (idxChange && remoteIndex) {
    const L = idxChange.buf.toString("utf8");
    const a = block(L, "const SYD"), b = block(remoteIndex, "const SYD");
    if (a !== b) die("PROTECTED: const SYD (증상·노출 단서 점검 데이터) differs from the repository. Human-approval area: no PR created.", 5);
    for (const lab of ["연구용 프로토타입", "의료 전문가 검토 전"]) {
      if (count(L, lab) < count(remoteIndex, lab)) die("PROTECTED: the label '" + lab + "' appears fewer times than in the repository. No PR created.", 5);
    }
  }

  if (!changes.length) { console.log("변경 없음 — PR을 만들지 않습니다."); return; }
  console.log("변경 파일: " + changes.map((c) => c.name + (c.isNew ? " (new)" : "") + " " + c.buf.length + "B").join(", "));

  if (token || !dry) {
    const pulls = await api("GET", "/pulls?state=open&per_page=50");
    if (pulls.status === 200) {
      const mine = (pulls.json || []).find((x) => x.head && String(x.head.ref).startsWith("auto/"));
      if (mine) { console.log("이미 열린 자동 PR이 있습니다: #" + mine.number + " " + mine.html_url + " — 새로 만들지 않습니다."); return; }
    }
  }
  if (dry) { console.log("[dry-run] would create branch auto/" + today() + "-… from " + BASE + " and open a pull request. Nothing was changed."); return; }

  const ref = await api("GET", "/git/ref/heads/" + BASE);
  if (ref.status !== 200) die("cannot read " + BASE + ": HTTP " + ref.status);
  const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 12);
  const branch = "auto/" + stamp.slice(0, 8) + "-" + stamp.slice(8, 12);
  const mk = await api("POST", "/git/refs", { ref: "refs/heads/" + branch, sha: ref.json.object.sha });
  if (mk.status !== 201) die("cannot create branch " + branch + ": HTTP " + mk.status + " " + (mk.json && mk.json.message));
  for (const c of changes) {
    const put = await api("PUT", "/contents/" + c.name.split("/").map(encodeURIComponent).join("/"), Object.assign({ message: "자동 갱신: " + c.name, content: c.buf.toString("base64"), branch }, c.sha ? { sha: c.sha } : {}));
    if (put.status !== 200 && put.status !== 201) die("PUT " + c.name + " failed on branch " + branch + ": HTTP " + put.status + " " + (put.json && put.json.message));
    console.log("committed " + c.name + " -> " + branch);
  }
  let tests = ""; try { tests = (JSON.parse(fs.readFileSync(stampFile, "utf8").replace(/^\uFEFF/, "")).results || []).map((x) => "- " + x).join("\n"); } catch (e) {}
  const body = [
    "자동 실행(예약 작업)이 만든 PR입니다. **자동으로 병합되지 않으며, 사람이 확인한 뒤 병합합니다.**", "",
    "## 변경 파일", ...changes.map((c) => "- `" + c.name + "` (" + c.buf.length + " bytes)" + (c.isNew ? " — 새 파일" : "")), "",
    "## 시험 결과 (병합 전 통과한 것만 PR이 됩니다)", tests || "- (결과 파일 없음)", "",
    "## 병합 전 확인",
    "- [ ] `inbox/approved`의 문안이 맞게 반영되었는지(센터가 확정한 문안만)",
    "- [ ] 증상·노출 단서 점검 데이터와 ‘연구용 프로토타입 · 의료 전문가 검토 전’ 표시는 바뀌지 않았음(자동 확인됨)",
    "- [ ] 실제 브라우저(PC·휴대전화)에서 화면 확인",
    "- 병합 후: GitHub Pages 빌드 완료 확인, 브라우저에서 Ctrl+F5"
  ].join("\n");
  const pr = await api("POST", "/pulls", { title: "자동 갱신 " + today(), head: branch, base: BASE, body });
  if (pr.status !== 201) die("PR create failed (branch " + branch + " was created): HTTP " + pr.status + " " + (pr.json && pr.json.message));
  console.log("PR opened: " + pr.json.html_url);
})().catch((e) => die("ERROR: " + redact(e.message), 1));
