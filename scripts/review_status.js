// 연구 지식 탭의 '문헌 후보' 문장마다 검토 목록 번호와 검토 단계를 붙이기 위한 데이터(const REVQ)를 만든다.
// 원본: reports/candidate_review_queue_KO.md (1~) + reports/candidate_review_queue_unlisted_KO.md (S-001~)
// 사용: node scripts/review_status.js          -> src/site.dc.html 의 const REVQ 줄을 새로 쓴다(없으면 HUBD 다음 줄에 넣는다)
//       node scripts/review_status.js --check  -> 고치지 않고, REVQ 가 최신인지·목록에 없는 후보가 있는지만 알려 준다(최신이 아니면 exit 1)
// 의존성 없음. 줄바꿈(CRLF)은 그대로 둔다.
const { p, fs } = require("./lib");
const SITE = p("src/site.dc.html");
const QUEUES = [p("reports/candidate_review_queue_KO.md"), p("reports/candidate_review_queue_unlisted_KO.md")];
const check = process.argv.includes("--check");

// 사이트 런타임의 revqH 와 같은 해시(FNV-1a 32bit, UTF-16 코드 단위)
const revqH = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
// 사이트의 hubSections 와 같은 후보 판정
const isC = (t) => /^[^"(]{0,20}후보\s*\(근거 등급: 미확인/.test(t);

// 검토 단계: h = 사람 검토 기록 있음, a = AI 대조만, w = 대조 기록 없음(사람 검토 전)
const stageOf = (r) => /사람 검토\s*[),·]|사람 검토\s*(완료|끝|마침)/.test(r) ? "h" : /AI 대조/.test(r) ? "a" : "w";
const RANK = { w: 0, a: 1, h: 2 };
// 다른 메뉴의 데이터로 옮겨도 되는 문헌: 검토 결과가 '유지'이고 사람 검토 기록이 있는 것만(2026-12-23 소유자 결정)
const menuOk = (r) => /(^|[^가-힣])유지/.test(r) && stageOf(r) === "h";

const ids = (t) => {
  const pm = [...t.matchAll(/PMID[:\s]*(\d{6,9})|pubmed\.ncbi\.nlm\.nih\.gov\/(\d{6,9})/gi)].map((m) => m[1] || m[2]);
  const bare = t.match(/[.:]\s(\d{8})\.\s*$/); if (bare) pm.push(bare[1]);
  const doi = [...t.matchAll(/\b(10\.\d{4,9}\/[^\s,;)"'<>\]，]+)/g)].map((m) => { let d = m[1]; try { d = decodeURIComponent(d); } catch (e) {} return d.toLowerCase().replace(/[).,;\]]+$/, "").replace(/\.$/, ""); });
  const url = [...t.matchAll(/https?:\/\/(?!doi\.org|pubmed)[^\s,;)"'<>\]]+/g)].map((m) => m[0].replace(/[.)]+$/, ""));
  return [...new Set([...pm.map((x) => "p:" + x), ...doi.map((x) => "d:" + x), ...url.map((x) => "u:" + x)])];
};

// 1) 검토 목록 행 읽기
const rows = [];
for (const f of QUEUES) {
  if (!fs.existsSync(f)) continue;
  let day = ""; // 행이 속한 절의 날짜(예: "## 추가 (2026-12-15 04시)")
  for (const l of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
    const hd = l.match(/^#{1,3} .*?(\d{4}-\d{2}-\d{2})/); if (hd) day = hd[1];
    const m = l.match(/^\|\s*(S-\d{3}|\d+)\s*\|([^|]*)\|([^|]*)\|([^|]*)\|?(.*)$/);
    if (!m) continue;
    const res = (m[5] || "").replace(/\|\s*$/, "").trim();
    rows.push({ n: m[1], tab: m[2].trim(), start: m[4].trim(), res, day, stage: stageOf(res), menu: menuOk(res), keys: ids(m[3] + " " + m[4]), idcol: m[3] });
  }
}
const byKey = {}; rows.forEach((r) => r.keys.forEach((k) => (byKey[k] = byKey[k] || []).push(r)));

// 2) 사이트 후보 문장 읽기
const src = fs.readFileSync(SITE, "utf8");
const lines = src.split("\r\n");
const hi = lines.findIndex((l) => l.startsWith("const HUBG="));
if (hi < 0) { console.error("const HUBG 줄을 찾지 못했습니다"); process.exit(1); }
const HUBG = JSON.parse(lines[hi].slice("const HUBG=".length).replace(/;\s*$/, ""));
// 연구 지식 탭 본문(sections)은 data/hub_sections.json 에 따로 있다(첫 화면을 가볍게 하려고 나중에 읽음)
const HUBS = JSON.parse(fs.readFileSync(p("data/hub_sections.json"), "utf8").replace(/^\uFEFF/, ""));
HUBG.forEach((g) => g.tabs.forEach((tb) => { if (!tb.sections) tb.sections = HUBS[tb.id] || []; }));
const cands = [];
HUBG.forEach((g) => g.tabs.forEach((tb) => (tb.sections || []).forEach((x) => [...(x.ps || []), ...(x.ul || [])].filter(isC).forEach((t) => cands.push({ tab: tb.label, t })))));

// 3) 대조: 식별자 → 없으면 문장 앞부분
const REVQ = {}; const miss = [];
for (const c of cands) {
  const hit = new Set(); ids(c.t).forEach((k) => (byKey[k] || []).forEach((r) => hit.add(r)));
  if (!hit.size) {
    const body = c.t.replace(/^[^:]*근거 등급: 미확인[^:]*:\s*/, "");
    rows.forEach((r) => { const s = r.start.replace(/…$/, "").replace(/^,\s*[^:]*:\s*/, "").slice(0, 25); if (s.length >= 12 && body.includes(s)) hit.add(r); });
  }
  if (!hit.size) { miss.push(c); continue; }
  const hs = [...hit].sort((a, b) => String(a.n).localeCompare(String(b.n), "en", { numeric: true }));
  const stage = hs.map((r) => r.stage).sort((a, b) => RANK[a] - RANK[b])[0]; // 여러 행이면 가장 덜 진행된 단계
  REVQ[revqH(c.t)] = [hs.map((r) => r.n).join("·"), stage];
  hs.forEach((r) => { if (!r.site) r.site = c.t; });
}

// 3-1) 공지·소식 › 리서치 목록(const RSCH): 검토 목록의 문헌을 한 줄씩. 모두 근거 등급: 미확인.
// 치료·처치 서술이라 사이트에 싣지 않기로 한 행('치료 관련', '기록만', '사이트 반영하지 않음' 등)은 넣지 않는다.
const NOSHOW = /치료 관련|기록만|사이트 반영하지 않음|사이트 미반영|반영 부적합/;
const RST = { h: "사람 검토 기록 있음", a: "AI 대조만 함 · 사람 검토 전", w: "사람 검토 전" };
const firstUrl = (idcol, text) => {
  const d = (idcol + " " + text).match(/\b(10\.\d{4,9}\/[^\s,;)"'<>\]，]+)/); if (d) return "https://doi.org/" + d[1].replace(/[).,;\]]+$/, "");
  const pm = (idcol + " " + text).match(/PMID[:\s]*(\d{6,9})|pubmed\.ncbi\.nlm\.nih\.gov\/(\d{6,9})|[.:]\s(\d{8})\.\s*$/); if (pm) return "https://pubmed.ncbi.nlm.nih.gov/" + (pm[1] || pm[2] || pm[3]) + "/";
  const u = (idcol + " " + text).match(/https:\/\/[^\s,;)"'<>\]]+/); return u ? u[0].replace(/[.)]+$/, "") : "";
};
const clean = (s) => s.replace(/^[^:]{0,20}후보\s*\([^)]*?\)\s*:\s*/, "").replace(/^[^:]*근거 등급: 미확인[^:]*:\s*/, "").replace(/^,\s*[^:]*\):\s*/, "").replace(/\s+/g, " ").trim();
const cut = (s, n) => { if (s.length <= n) return s; const i = s.lastIndexOf(" ", n); return s.slice(0, i > n * 0.6 ? i : n).replace(/[,(·\s]+$/, "") + "…"; };
const RSCH = [];
// 사이트 문장 하나가 여러 행(서로 다른 논문)을 묶어 소개하면, 그 문장을 제목으로 쓰지 않고 각 행의 검토 목록 문장을 쓴다.
// 묶음 문장을 그대로 쓰면 다른 물질의 논문이 그 물질 문헌으로 잡히고, 같은 제목끼리 하나로 합쳐져 맞는 논문이 빠진다.
const siteUse = {}; rows.forEach((r) => { if (r.site) siteUse[r.site] = (siteUse[r.site] || 0) + 1; });
for (const r of rows) {
  if (NOSHOW.test(r.res) || NOSHOW.test(r.start) || (r.site && NOSHOW.test(r.site))) continue;
  const text = r.site && siteUse[r.site] === 1 ? r.site : r.start || r.site;
  const url = firstUrl(r.idcol, text); if (!/^https:\/\//.test(url)) continue;
  const look = (text.match(/조회 (\d{4}-\d{2}-\d{2})/) || [])[1] || r.day || "2026-12-23";
  const no = /^S-/.test(r.n) ? r.n : r.n + "번";
  RSCH.push({ tag: "리서치", title: cut(clean(text).replace(/[<>{}]/g, ""), 140), date: look.replace(/-/g, "."), src: `검토 목록 ${no} · ${r.tab.replace(/[<>{}]/g, "")} · 근거 등급: 미확인 · ${RST[r.stage]}`, url, st: r.stage, n: r.n, full: clean(text) });
}
RSCH.sort((a, b) => b.date.localeCompare(a.date) || String(b.n).localeCompare(String(a.n), "en", { numeric: true }));
// 3-2) R&D 연구실 물질(IND)별 관련 문헌: 한글 물질명·영문 동의어·CAS 가 문장에 나오는 리서치 항목의 순번
const indLine = lines.find((l) => l.startsWith("const IND=")) || ""; const indxLine = lines.find((l) => l.startsWith("const INDX=")) || "";
const IND = indLine ? Function('"use strict";return(' + indLine.slice("const IND=".length).replace(/;\s*$/, "") + ")")() : [];
const INDX = indxLine ? Function('"use strict";return(' + indxLine.slice("const INDX=".length).replace(/;\s*$/, "") + ")")() : {};
const KO_ALT = { hcho: ["포름알데히드", "포르말린"], dcm: ["염화메틸렌"], tce: ["TCE"], meoh: ["메틸알코올"] };
const RSUB = {};
for (const it of IND) {
  const toks = [it.name, it.cas, ...(INDX[it.id] || []), ...(KO_ALT[it.id] || [])].filter(Boolean).map((x) => String(x).toLowerCase());
  RSUB[it.id] = RSCH.map((r, i) => (toks.some((k) => (k.length <= 3 ? new RegExp("(^|[^a-z])" + k + "([^a-z]|$)").test(r.full.toLowerCase()) : r.full.toLowerCase().includes(k))) ? i : -1)).filter((i) => i >= 0);
}
RSCH.forEach((r) => delete r.full);

const count = (s) => Object.values(REVQ).filter((v) => v[1] === s).length;
console.log(JSON.stringify({ candidates: cands.length, listed: Object.keys(REVQ).length, notListed: miss.length, human: count("h"), aiOnly: count("a"), none: count("w") }));
const menuRows = rows.filter((r) => r.menu);
console.log("메뉴 데이터로 옮길 수 있는 문헌(유지 + 사람 검토): " + (menuRows.length ? menuRows.map((r) => r.n).join(", ") : "없음"));
console.log("R&D 물질별 관련 문헌: " + Object.entries(RSUB).map(([k, v]) => k + " " + v.length).join(", "));
console.log("리서치 목록(RSCH): " + RSCH.length + "건 (치료 관련·링크 없는 행 " + (rows.length - RSCH.length) + "건 제외)");
miss.slice(0, 10).forEach((c) => console.log("목록에 없음: [" + c.tab + "] " + c.t.replace(/^[^:]*:\s*/, "").slice(0, 60)));

// 4) const REVQ 줄 (런타임 도우미 포함)
const line = "const REVQ=" + JSON.stringify(REVQ) + ";const revqH=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(36)};"
  + "const REVQ_ST={h:'사람 검토 기록 있음',a:'AI 대조만 함 · 사람 검토 전',w:'사람 검토 전'};"
  + "const revqText=t=>{const q=REVQ[revqH(t)];return q?`검토 목록 ${/^S-/.test(q[0])?q[0]:q[0]+'번'} · ${REVQ_ST[q[1]]}`:'검토 목록에 아직 없음'};"
  + "const revqHuman=t=>(REVQ[revqH(t)]||[])[1]==='h';"
  + "const RSCH=" + JSON.stringify(RSCH) + ";const RSUB=" + JSON.stringify(RSUB) + ";";
const ri = lines.findIndex((l) => l.startsWith("const REVQ="));
if (check) {
  if (ri < 0 || lines[ri] !== line) { console.error("REVQ 가 최신이 아닙니다. `npm run review-status` 를 실행하세요."); process.exit(1); }
  console.log("REVQ 최신"); process.exit(0);
}
if (ri >= 0) lines[ri] = line;
else { const di = lines.findIndex((l) => l.startsWith("const HUBD=")); if (di < 0) { console.error("const HUBD 줄을 찾지 못했습니다"); process.exit(1); } lines.splice(di + 1, 0, line); }
fs.writeFileSync(SITE, lines.join("\r\n"), "utf8");
console.log("src/site.dc.html 의 const REVQ 를 갱신했습니다");
