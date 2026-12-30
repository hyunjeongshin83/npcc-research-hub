
module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = [];
  const ok = (n, c, info) => { R[n] = !!c; if (!c) fails.push(n + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 400) : "")); };
  const main = () => d.querySelector("main"); const MT = () => main().textContent.replace(/\s+/g, " ");
  const setV = (el, v) => { const s = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const scrolls = []; w.Element.prototype.scrollIntoView = function () { scrolls.push(this.id); };
  const openMenu = async () => { api.btns().find(x => x.textContent.includes("전체메뉴")).click(); await sleep(150); };
  const popEl = () => Array.from(d.querySelector("header").children).find(c => /absolute/.test(c.getAttribute("style") || ""));
  const item = async (group, label) => { await openMenu(); const c = Array.from(popEl().querySelectorAll("button")).find(b => b.textContent.trim() === group && b.parentElement.querySelectorAll("button").length > 1).parentElement; Array.from(c.querySelectorAll("button")).find(x => x.textContent.trim() === label).click(); await sleep(250); };
  const cardsN = () => Array.from(main().querySelectorAll("button")).filter(b => /CAS /.test(b.textContent) && b.querySelector("span")).length;
  const count = () => { const m = MT().match(/(\d+)개 물질/); return m ? +m[1] : -1; };
  const search = async (q) => { setV(main().querySelector("input"), q); await sleep(250); };

  await api.click("독성물질 검색", d.querySelector("header nav")); await sleep(200);
  const total = count(); ok("db_total_ge_70", total >= 70, total);
  ok("db_note", /요약이 있는 시안 물질 8종과, 식별 정보·연구 자료 링크만 있는 물질 \d+종/.test(MT()), MT().slice(0, 300));
  ok("db_first_page_24", cardsN() === 24, cardsN());
  const moreBtn = Array.from(main().querySelectorAll("button")).find(b => /더 보기/.test(b.textContent)); ok("db_more_btn", !!moreBtn);
  moreBtn.click(); await sleep(200); ok("db_more_48", cardsN() === 48, cardsN());
  const chips = Array.from(main().querySelectorAll("button")).map(b => b.textContent.trim());
  ["농약", "산·염기", "산업화학물질", "환경오염물질", "산업용 용제", "중금속", "의약품", "가스"].forEach(c => ok("chip_" + c, chips.includes(c), c));
  await api.click("농약", main()); await sleep(200); ok("cat_pesticide_4", count() === 4 && MT().includes("글리포세이트"), count());
  await api.click("전체", main()); await sleep(200);
  await search("아세톤"); ok("q_ko_acetone", count() === 1 && MT().includes("식별 정보"), [count(), MT().slice(0, 200)]);
  await search("Toluene"); ok("q_en", MT().includes("톨루엔"));
  await search("108-88-3"); ok("q_cas", count() === 1 && MT().includes("톨루엔"), count());
  await search("IPA"); ok("q_syn", MT().includes("이소프로필알코올"), MT().slice(0, 200));
  await search("부동액"); ok("q_product_syn", MT().includes("에틸렌글리콜"));
  await search("ㅇㅅㅌ"); ok("q_choseong", MT().includes("아세톤") && MT().includes("아세트산"), MT().slice(0, 200));
  await search("메탄올"); ok("q_original_still", count() === 1 && MT().includes("메탄올"));
  // QA 제안(2026-12-11): CAS 입력 변형 — 하이픈 없음·접두어·괄호는 같은 물질, 검사숫자 불일치는 결과 없음
  await search("67561"); ok("q_cas_nohyphen", count() === 1 && MT().includes("메탄올"), [count(), MT().slice(0, 160)]);
  await search("67562"); ok("q_cas_badcheck_none", count() === 0 && !MT().includes("메탄올"), [count(), MT().slice(0, 160)]);
  await search("CAS No. 67-56-1"); ok("q_cas_prefix", count() === 1 && MT().includes("메탄올"), [count(), MT().slice(0, 160)]);
  await search("(67-56-1)"); ok("q_cas_paren", count() === 1 && MT().includes("메탄올"), [count(), MT().slice(0, 160)]);
  await search("  메탄올  "); ok("q_trim_spaces", count() === 1 && MT().includes("메탄올"), [count(), MT().slice(0, 160)]);
  await search("아세톤");
  Array.from(main().querySelectorAll("button")).find(b => /CAS 67-64-1/.test(b.textContent)).click(); await sleep(400);
  ok("detail_ext_banner", MT().includes("식별 정보와 연구 자료 링크만 수록") && MT().includes("PubChem 대조는 아직"), MT().slice(0, 300));
  const links = Array.from(main().querySelectorAll("a")); const hrefs = links.map(a => a.getAttribute("href"));
  ok("detail_pubchem_link", hrefs.some(h => h === "https://pubchem.ncbi.nlm.nih.gov/#query=67-64-1"), hrefs);
  ok("detail_refs_block", MT().includes("연구 자료·외부 링크") && links.length >= 3 && /찾지 못했습니다|언급된 항목입니다/.test(MT()) && MT().includes("국내 물질 정보 조회처"), [links.length, MT().slice(0,200)]);
  ok("detail_119", MT().includes("즉시 119에 연락하세요"));
  // original substance detail has refs too
  await item("독성물질 검색", "물질 검색"); await search("메탄올");
  Array.from(main().querySelectorAll("button")).find(b => /CAS 67-56-1/.test(b.textContent)).click(); await sleep(400);
  const l2 = Array.from(main().querySelectorAll("a")); ok("detail_orig_refs", MT().includes("연구 자료·외부 링크") && l2.filter(a => /^https?:/.test(a.getAttribute("href")||"")).length >= 2 && !MT().includes("식별 정보와 연구 자료 링크만"), l2.length);
  // product view: 8 families; every listed substance resolves
  await item("독성물질 검색", "제품군별 보기"); const fam = Array.from(main().querySelectorAll("a")).length;
  const txt = MT(); ok("product_8_families", ["세정·표백·소독","배수관·화장실 세정(산·알칼리)","도료·신너·접착제·세척제","자동차·연료·난방","방충제·방향제·향료","플라스틱·어린이용품·가구","페인트·도자기·수입 화장품·금속 제품","의약품·담배"].every(t => txt.includes(t)));
  const pb = Array.from(main().querySelectorAll("button")).find(b => /CAS 7647-01-0/.test(b.textContent)); ok("product_hcl_button", !!pb); pb.click(); await sleep(300); ok("product_to_hcl_detail", MT().includes("염산") && MT().includes("Hydrochloric") || MT().includes("염산"));
  // routing from home
  Array.from(d.querySelectorAll("header button")).find(b => b.textContent.includes("독극성물질연구센터")).click(); await sleep(200);
  const f = Array.from(main().querySelectorAll("form")).find(x => x.querySelector("input")); setV(f.querySelector("input"), "아세톤을 마셨어요"); await sleep(100);
  f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(500);
  const arts = Array.from(main().querySelectorAll("article")); ok("route_emergency_then_acetone", arts[0].querySelector("span").textContent.trim() === "EMERGENCY" && arts.some(a => a.querySelector("h3") && a.querySelector("h3").textContent.trim() === "아세톤"), arts.map(a => a.querySelector("span").textContent));
  // ---- R&D academic panel for every industrial substance
  await item("R&D (연구자)", "연구자 로그인");
  d.querySelector("main form").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(300);
  const rows = Array.from(main().querySelectorAll("button")).filter(b => b.textContent.trim() === "AI 분석");
  ok("rnd_rows_6", rows.length === 6, rows.length);
  const names = ["트리클로로에틸렌", "폼알데하이드", "디클로로메탄", "벤젠", "톨루엔", "메탄올"]; const report = {};
  for (let i = 0; i < 6; i++) {
    const bs = Array.from(main().querySelectorAll("button")).filter(b => b.textContent.trim() === "AI 분석" || b.textContent.trim() === "분석 중");
    // pick row by substance name
    const rowBtn = bs.find(b => { const rowEl = b.parentElement; return rowEl && names.some(n => rowEl.textContent.includes(n)) && !report[names.find(n => rowEl.textContent.includes(n))]; });
    if (!rowBtn) break;
    const nm = names.find(n => rowBtn.parentElement.textContent.includes(n)); rowBtn.click(); await sleep(1200);
    const panel = d.getElementById("rnd-acad");
    const secs = panel ? Array.from(panel.querySelectorAll("a")).length : 0;
    report[nm] = { panel: !!panel, title: panel && panel.textContent.includes("학술정보 심화 · " + nm), tiles: panel ? panel.textContent.includes("검토 대기 관련 문헌") && panel.textContent.includes("CAS · 영문명") && !panel.textContent.includes("측정 사업장") : false, links: secs, kr: panel && panel.textContent.includes("국내 기관·연구소 자료"), intl: panel && panel.textContent.includes("국제 기관 자료"), qs: panel && panel.textContent.includes("연구에서 확인할 점"), facts: panel && panel.textContent.includes("IARC 발암성 분류") && panel.textContent.includes("출처 대조 전"), pub: panel ? Array.from(panel.querySelectorAll("a")).some(a => /pubchem\.ncbi\.nlm\.nih\.gov\/#query=/.test(a.getAttribute("href") || "")) : false, litNote: panel ? (panel.textContent.includes("직접 일치하는 문헌은 찾지 못해") ? "fallback" : "matched") : null };
  }
  console.error("ACAD", JSON.stringify(report));
  ok("rnd_acad_all6", Object.keys(report).length === 6 && Object.values(report).every(r => r.panel && r.title && r.tiles && r.links >= 8 && r.kr && r.qs && r.pub && r.facts), report);
  const litKinds = Object.entries(report).map(([k, v]) => k + ":" + v.litNote).join(",");
  ok("rnd_acad_has_link_to_detail", Array.from(d.getElementById("rnd-acad").querySelectorAll("a")).some(a => /물질 상세 보기/.test(a.textContent)));
  Array.from(d.getElementById("rnd-acad").querySelectorAll("a")).find(a => /물질 상세 보기/.test(a.textContent)).click(); await sleep(300);
  ok("rnd_acad_to_detail", MT().includes("연구 자료·외부 링크"));
  R._litKinds = litKinds;
  return { results: R, fails, failCount: fails.length, passCount: Object.values(R).filter(v => v === true).length, litKinds, errors: api.errors, errorCount: api.errors.length };
};
