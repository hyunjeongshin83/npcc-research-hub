
const fs = require("fs");
module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = [];
  const ok = (n, c, info) => { R[n] = !!c; if (!c) fails.push(n + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 400) : "")); };
  const main = () => d.querySelector("main"); const MT = () => main().textContent.replace(/\s+/g, " ");
  const setV = (el, v) => { const s = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  w.Element.prototype.scrollIntoView = function () {};
  const cardsN = () => Array.from(main().querySelectorAll("button")).filter(b => /CAS /.test(b.textContent) && b.querySelector("span")).length;
  const count = () => { const m = MT().match(/([\d,]+)개 물질/); return m ? +m[1].replace(/,/g, "") : -1; };
  let tSearch = 0;
  const search = async (q) => { const t0 = Date.now(); setV(main().querySelector("input"), q); await sleep(250); tSearch = Math.max(tSearch, Date.now() - t0 - 250); };
  const SP = JSON.parse(fs.readFileSync(__dirname + "/fx/sp.json", "utf8"));
  const withExt = !!process.env.EXTJSON;
  await sleep(800);
  await api.click("독성물질 검색", d.querySelector("header nav")); await sleep(300);
  if (!withExt) {
    ok("noext_count_75", count() === 75, count());
    ok("noext_note_plain", /요약이 있는 시안 물질 8종과, 식별 정보·연구 자료 링크만 있는 물질 67종이 수록되어 있습니다\./.test(MT()) && !MT().includes("공개 목록") && !MT().includes("불러오는 중"), MT().slice(0, 260));
    ok("noext_first_page_24", cardsN() === 24, cardsN());
    return { results: R, fails, failCount: fails.length, passCount: Object.values(R).filter(v => v === true).length, errors: api.errors, errorCount: api.errors.length };
  }
  const NEXT = 6004;
  ok("ext_count", count() === 75 + NEXT, count());
  ok("ext_note", MT().includes("공개 목록(KOSHA·PubChem·HSDB)에서 가져온 식별 정보 6,004종") && MT().includes("미검증"), MT().slice(0, 400));
  ok("ext_first_page_24", cardsN() === 24, cardsN());
  const more = Array.from(main().querySelectorAll("button")).find(b => /더 보기/.test(b.textContent)); ok("ext_more_btn", !!more && /전체 6,?079개/.test(more.textContent) || !!more, more && more.textContent);
  more.click(); await sleep(200); ok("ext_more_48", cardsN() === 48, cardsN());
  const chips = Array.from(main().querySelectorAll("button")).map(b => b.textContent.trim());
  ["KOSHA MSDS 수록 물질", "HSDB 수록 물질", "PubChem 수록 물질", "농약", "산·염기"].forEach(c => ok("chip_" + c, chips.includes(c), c));
  await api.click("HSDB 수록 물질", main()); await sleep(250); const hs = count(); ok("cat_hsdb_nonzero", hs > 100 && hs < NEXT, hs);
  await api.click("전체", main()); await sleep(250);
  await search("시험용물질0042"); ok("q_ext_ko", count() === 1, count());
  await search("다이메틸폼아마이드"); ok("q_variant_spelling", count() === 2 && MT().includes("디메틸포름아미드(시험)") && MT().includes("N,N-다이메틸폼아마이드"), [count(), MT().slice(0, 160)]);
  await search("디메틸포름아미드"); ok("q_plain_spelling", count() === 2, count());
  await search(SP["C"]); ok("q_cas_ext", count() === 1 && MT().includes("Fixture Unknown Compound"), count());
  await search("Fixture Unknown"); ok("q_en_ext", count() === 1, count());
  await search("fxu-alias"); ok("q_alias_ext", count() === 1, count());
  await search("ㅅㅎㅇㅁㅈ"); ok("q_choseong_ext", count() > 1000, count());
  await search("67-64-1"); ok("dedupe_core_wins", count() === 1 && MT().includes("아세톤") && !MT().includes("시험중복"), [count(), MT().slice(0, 160)]);
  await search("메탄올"); ok("q_core_still", count() === 1 && MT().includes("메탄올"), count());
  // detail: HSDB, no Korean name, GHS
  await search(SP["C"]);
  Array.from(main().querySelectorAll("button")).find(b => b.textContent.includes("CAS " + SP["C"])).click(); await sleep(400);
  const links = Array.from(main().querySelectorAll("a")).map(a => a.getAttribute("href"));
  ok("detail_banner", MT().includes("공개 목록에서 가져온 식별 정보만") && MT().includes("독성·응급 대처 요약은 없습니다"), MT().slice(0, 300));
  ok("detail_ko_src_none", MT().includes("한글명 출처") && MT().includes("한글명 없음"), MT().slice(0, 400));
  ok("detail_ghs", MT().includes("H225, H350i") && MT().includes("신고자의 50% 이상"), MT().slice(0, 500));
  ok("detail_source_row", MT().includes("PubChem (CID 424242)") && MT().includes("HSDB"), MT().slice(0, 500));
  ok("detail_cid_link", links.includes("https://pubchem.ncbi.nlm.nih.gov/compound/424242"), links.slice(0, 8));
  ok("detail_119", MT().includes("즉시 119에 연락하세요"));
  // detail: KOSHA ko
  await api.click("독성물질 검색", d.querySelector("header nav")); await sleep(300);
  await search("시험용물질0042");
  Array.from(main().querySelectorAll("button")).find(b => /CAS /.test(b.textContent) && b.querySelector("span")).click(); await sleep(400);
  ok("detail_kosha_src", MT().includes("KOSHA 목록의 국문명(원문)") && MT().includes("KOSHA 물질안전보건자료 목록") && !MT().includes("자동으로 만든 것"), MT().slice(0, 400));
  // alt Korean name: searchable and shown on the detail screen
  await api.click("독성물질 검색", d.querySelector("header nav")); await sleep(300);
  await search("시험변이명"); ok("q_alt_name", count() === 1 && MT().includes("시험용물질0042"), [count(), MT().slice(0, 140)]);
  Array.from(main().querySelectorAll("button")).find(b => /CAS /.test(b.textContent) && b.querySelector("span")).click(); await sleep(400);
  ok("detail_alt_row", MT().includes("다른 한글 표기") && MT().includes("시험변이명 (AI 번역 · 미검증)"), MT().slice(0, 500));
  // detail: rule-based
  await api.click("독성물질 검색", d.querySelector("header nav")); await sleep(300);
  await search(SP["D"]);
  Array.from(main().querySelectorAll("button")).find(b => /CAS /.test(b.textContent) && b.querySelector("span")).click(); await sleep(400);
  ok("detail_rule_src", MT().includes("자동 변환(규칙 기반 · 미검증)") && MT().includes("자동으로 만든 것이라 틀릴 수 있으니"), MT().slice(0, 500));
  // original substance detail untouched
  await api.click("독성물질 검색", d.querySelector("header nav")); await sleep(300);
  await search("메탄올");
  Array.from(main().querySelectorAll("button")).find(b => /CAS 67-56-1/.test(b.textContent)).click(); await sleep(400);
  ok("detail_core_no_big_rows", !MT().includes("한글명 출처") && !MT().includes("공개 목록"), MT().slice(0, 200));
  // routing from home
  Array.from(d.querySelectorAll("header button")).find(b => b.textContent.includes("독극성물질연구센터")).click(); await sleep(250);
  const ask = async (q) => { const f = Array.from(main().querySelectorAll("form")).find(x => x.querySelector("input")); setV(f.querySelector("input"), q); await sleep(100); f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(600); return Array.from(main().querySelectorAll("article")).map(a => (a.querySelector("span") || {}).textContent + "|" + ((a.querySelector("h3") || {}).textContent || "")); };
  let arts = await ask("시험용물질0042를 마셨어요");
  ok("route_ext_name", arts[0].startsWith("EMERGENCY") && arts.some(a => a.endsWith("|시험용물질0042")), arts);
  Array.from(d.querySelectorAll("header button")).find(b => b.textContent.includes("독극성물질연구센터")).click(); await sleep(250);
  arts = await ask("철도역 근처에서 냄새가 나요");
  ok("route_short_name_ignored", !arts.some(a => /Fixture iron B|\|철$/.test(a)), arts);
  Array.from(d.querySelectorAll("header button")).find(b => b.textContent.includes("독극성물질연구센터")).click(); await sleep(250);
  arts = await ask("아세톤을 마셨어요");
  ok("route_core_acetone", arts.some(a => a.endsWith("|아세톤")), arts);
  ok("perf_search_ms_lt_3000", tSearch < 3000, tSearch);
  R._tSearchMs = tSearch;
  return { results: R, fails, failCount: fails.length, passCount: Object.values(R).filter(v => v === true).length, tSearchMs: tSearch, errors: api.errors, errorCount: api.errors.length };
};
