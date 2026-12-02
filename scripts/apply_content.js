// Rewrites `const PAPERS=[...]` and `areas:[...]` in src/site.dc.html from data/papers.json and data/areas.json.
// papers.json item: {year:"2026", type:"논문"|"연구과제"|"데이터", title, venue}   areas.json item: {no:"01", title, desc}
// Only put text the center has approved. Empty arrays keep the honest empty-state / placeholder.
const { p, fs } = require("./lib");
const fail = (m) => { console.error("CONTENT FAILED: " + m); process.exit(1); };
const rj = (f) => { try { return JSON.parse(fs.readFileSync(p(f), "utf8").replace(/^\uFEFF/, "")); } catch (e) { fail(f + ": " + e.message); } };
const bad = /[<>{}]|\];|\u2028|\u2029/;
const T = { "논문": "research", "연구과제": "project", "데이터": "data" };
const papers = rj("data/papers.json"), areas = rj("data/areas.json");
if (!Array.isArray(papers) || !Array.isArray(areas)) fail("papers.json and areas.json must be arrays");
const outPapers = papers.map((x, k) => {
  const w = "papers[" + k + "]";
  if (!/^\d{4}$/.test(x.year || "")) fail(w + ": year must be 4 digits");
  if (!T[x.type]) fail(w + ": type must be one of " + Object.keys(T).join("/"));
  for (const f of ["title", "venue"]) { if (typeof x[f] !== "string" || !x[f].trim() || x[f].length > 200 || bad.test(x[f])) fail(w + ": invalid " + f); }
  return { year: x.year, type: x.type, t: T[x.type], title: x.title.trim(), venue: x.venue.trim() };
}).sort((a, b) => b.year.localeCompare(a.year));
const outAreas = areas.length ? areas.map((x, k) => {
  const w = "areas[" + k + "]";
  for (const f of ["no", "title", "desc"]) { if (typeof x[f] !== "string" || !x[f].trim() || x[f].length > 240 || bad.test(x[f])) fail(w + ": invalid " + f); }
  return { no: x.no.trim(), title: x.title.trim(), desc: x.desc.trim() };
}) : [{ no: "—", title: "연구 분야 문안 준비 중", desc: "센터에서 확인한 연구 분야를 게시할 예정입니다." }];
const file = p("src/site.dc.html"); let s = fs.readFileSync(file, "utf8");
const r1 = /const PAPERS=\[[\s\S]*?\];/g, r2 = /areas:\[[\s\S]*?\}\],(?=\s*resTabs:)/g;
const m1 = s.match(r1), m2 = s.match(r2);
if (!m1 || m1.length !== 1) fail("`const PAPERS=[...];` not found exactly once"); if (!m2 || m2.length !== 1) fail("`areas:[...]` not found exactly once");
s = s.replace(r1, () => "const PAPERS=" + JSON.stringify(outPapers) + ";").replace(r2, () => "areas:" + JSON.stringify(outAreas) + ",");
fs.writeFileSync(file, s, "utf8");
console.log("CONTENT updated: papers=" + outPapers.length + ", areas=" + (areas.length || "placeholder"));