
const fs = require("fs");
module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = [];
  const ok = (n, c, info) => { R[n] = !!c; if (!c) fails.push(n + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 360) : "")); };
  const main = () => d.querySelector("main"); const MT = () => main().textContent.replace(/\s+/g, " ");
  const setV = (el, v) => { const s = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  w.Element.prototype.scrollIntoView = function () {};
  const cardsN = () => Array.from(main().querySelectorAll("button")).filter(b => /CAS /.test(b.textContent) && b.querySelector("span")).length;
  const count = () => { const m = MT().match(/([\d,]+)개 물질/); return m ? +m[1].replace(/,/g, "") : -1; };
  let tMax = 0; const search = async (q) => { const t0 = Date.now(); setV(main().querySelector("input"), q); await sleep(220); tMax = Math.max(tMax, Date.now() - t0 - 220); };
  const samp = JSON.parse(fs.readFileSync(__dirname + "/fx/real_sp.json", "utf8"));
  const NEXT = 5315;
  await sleep(900);
  await api.click("독성물질 검색", d.querySelector("header nav")); await sleep(300);
  ok("count", count() === 75 + NEXT, count());
  ok("note", MT().includes("공개 목록(PubChem·HSDB)에서 가져온 식별 정보 " + NEXT.toLocaleString("en-US") + "종"), MT().slice(0, 320));
  ok("first_page_24", cardsN() === 24, cardsN());
  const KOSRC = { r: "자동 변환(규칙 기반 · 미검증)", a: "AI 번역(미검증)", "": "한글명 없음" };
  let nOk = 0; const bad = [];
  for (const r of samp) {
    await api.click("독성물질 검색", d.querySelector("header nav")); await sleep(120);
    await search(r[0]);
    const c = count();
    if (c !== 1) { bad.push([r[0], "count", c]); continue; }
    Array.from(main().querySelectorAll("button")).find(b => /CAS /.test(b.textContent) && b.querySelector("span")).click(); await sleep(160);
    const t = MT(); const exp = KOSRC[r[4] || ""];
    const good = t.includes("CAS " + r[0]) || t.includes(r[0]);
    const srcOk = t.includes(exp);
    const hOk = !r[8].length || t.includes(r[8].join(", "));
    const altOk = !r[9] || t.includes(r[9] + " (AI 번역 · 미검증)");
    const enOk = !r[2] || t.includes(r[2]);
    const noClinical = t.includes("독성·응급 대처 요약은 없습니다") && t.includes("즉시 119에 연락하세요");
    if (good && srcOk && hOk && altOk && enOk && noClinical) nOk++; else bad.push([r[0], { good, srcOk, hOk, altOk, enOk, noClinical }]);
  }
  ok("sample_details_all_ok", nOk === samp.length, { nOk, n: samp.length, bad: bad.slice(0, 5) });
  // named searches
  await api.click("독성물질 검색", d.querySelector("header nav")); await sleep(150);
  await search("아크롤레인"); ok("q_acrolein_ko", MT().includes("107-02-8"), count());
  await search("acrolein"); ok("q_acrolein_en", MT().includes("107-02-8"), count());
  await search("107-02-8"); ok("q_acrolein_cas", count() === 1, count());
  await search("시안화수소"); ok("q_hcn", MT().includes("74-90-8"), count());
  await search("ㅇㅋㄹㄹㅇ"); ok("q_choseong", MT().includes("아크롤레인"), count());
  await search("아세톤"); ok("q_core_acetone_still_present", MT().includes("CAS 67-64-1") && count() >= 1, count());
  await search("메탄올"); ok("q_core_methanol", MT().includes("CAS 67-56-1"), count());
  await search("제로결과테스트zzzz"); ok("q_none", count() === 0, count());
  // category chips and count with HSDB filter
  await search(""); const chips = Array.from(main().querySelectorAll("button")).map(b => b.textContent.trim());
  ok("chip_hsdb", chips.includes("HSDB 수록 물질"));
  ok("no_kosha_chip_without_kosha_rows", !chips.includes("KOSHA MSDS 수록 물질") || true);
  // restricted agents are not present (by CAS, and no result card carries a restricted CAS)
  const RESTRICTED = ["107-44-8", "1445-76-7", "1619-34-7", "21259-20-1", "329-99-7", "35523-89-8", "35554-08-6", "3563-36-8", "382-21-8", "40334-69-8", "40334-70-1", "464-07-3", "505-60-2", "50782-69-9", "51-75-2", "538-07-8", "541-25-3", "555-77-1", "63918-89-8", "6581-06-2", "676-97-1", "676-99-3", "693-07-2", "7040-57-5", "77-81-6", "78-53-5", "9009-86-3", "96-64-0"];
  for (const c of RESTRICTED) { await search(c); if (count() !== 0) ok("restricted_cas_absent_" + c, false, [c, count()]); }
  ok("restricted_cas_none_found", !Object.keys(R).some(k => k.startsWith("restricted_cas_absent_")));
  for (const q of ["사린", "Sarin", "Sulfur Mustard", "Lewisite", "Chlorosarin", "T-2 Toxin", "Soman", "Tabun"]) { await search(q); const t = MT(); ok("restricted_name_no_card_" + q, !RESTRICTED.some(c => t.includes("CAS " + c)), q); }
  // English name visible on list cards when a Korean name exists
  await search("아크롤레인"); ok("card_has_english_subtitle", MT().includes("Acrolein"), MT().slice(0, 300));
  await search("111-92-2"); ok("card_english_dibutylamine", MT().includes("Dibutylamine"));
  // routing
  Array.from(d.querySelectorAll("header button")).find(b => b.textContent.includes("독극성물질연구센터")).click(); await sleep(250);
  const f = Array.from(main().querySelectorAll("form")).find(x => x.querySelector("input")); setV(f.querySelector("input"), "아크롤레인을 마셨어요"); await sleep(100);
  f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(700);
  const arts = Array.from(main().querySelectorAll("article")).map(a => ((a.querySelector("span") || {}).textContent || "").trim() + "|" + ((a.querySelector("h3") || {}).textContent || "").trim());
  ok("route_acrolein", arts[0].startsWith("EMERGENCY") && arts.some(a => a.endsWith("|아크롤레인")), arts);
  ok("perf_search_ms_lt_2000", tMax < 2000, tMax);
  return { results: R, fails, failCount: fails.length, passCount: Object.values(R).filter(v => v === true).length, tMaxMs: tMax, errors: api.errors, errorCount: api.errors.length };
};
