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
  for (const l of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = l.match(/^\|\s*(S-\d{3}|\d+)\s*\|([^|]*)\|([^|]*)\|([^|]*)\|?(.*)$/);
    if (!m) continue;
    const res = (m[5] || "").replace(/\|\s*$/, "").trim();
    rows.push({ n: m[1], start: m[4].trim(), stage: stageOf(res), menu: menuOk(res), keys: ids(m[3] + " " + m[4]) });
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
}

const count = (s) => Object.values(REVQ).filter((v) => v[1] === s).length;
console.log(JSON.stringify({ candidates: cands.length, listed: Object.keys(REVQ).length, notListed: miss.length, human: count("h"), aiOnly: count("a"), none: count("w") }));
const menuRows = rows.filter((r) => r.menu);
console.log("메뉴 데이터로 옮길 수 있는 문헌(유지 + 사람 검토): " + (menuRows.length ? menuRows.map((r) => r.n).join(", ") : "없음"));
miss.slice(0, 10).forEach((c) => console.log("목록에 없음: [" + c.tab + "] " + c.t.replace(/^[^:]*:\s*/, "").slice(0, 60)));

// 4) const REVQ 줄 (런타임 도우미 포함)
const line = "const REVQ=" + JSON.stringify(REVQ) + ";const revqH=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(36)};"
  + "const REVQ_ST={h:'사람 검토 기록 있음',a:'AI 대조만 함 · 사람 검토 전',w:'사람 검토 전'};"
  + "const revqText=t=>{const q=REVQ[revqH(t)];return q?`검토 목록 ${/^S-/.test(q[0])?q[0]:q[0]+'번'} · ${REVQ_ST[q[1]]}`:'검토 목록에 아직 없음'};"
  + "const revqHuman=t=>(REVQ[revqH(t)]||[])[1]==='h';";
const ri = lines.findIndex((l) => l.startsWith("const REVQ="));
if (check) {
  if (ri < 0 || lines[ri] !== line) { console.error("REVQ 가 최신이 아닙니다. `npm run review-status` 를 실행하세요."); process.exit(1); }
  console.log("REVQ 최신"); process.exit(0);
}
if (ri >= 0) lines[ri] = line;
else { const di = lines.findIndex((l) => l.startsWith("const HUBD=")); if (di < 0) { console.error("const HUBD 줄을 찾지 못했습니다"); process.exit(1); } lines.splice(di + 1, 0, line); }
fs.writeFileSync(SITE, lines.join("\r\n"), "utf8");
console.log("src/site.dc.html 의 const REVQ 를 갱신했습니다");
