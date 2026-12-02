
module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = [];
  const ok = (n, c, info) => { R[n] = !!c; if (!c) fails.push(n + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 400) : "")); };
  const main = () => d.querySelector("main"); const MT = () => main().textContent.replace(/\s+/g, " ");
  const setV = (el, v) => { const s = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  w.Element.prototype.scrollIntoView = function () {};
  await sleep(500);
  const home = () => Array.from(d.querySelectorAll("header button")).find(b => b.textContent.includes("독극성물질연구센터")).click();
  home(); await sleep(250);
  const h1 = () => main().querySelector("h1");
  const tabBtn = (label) => Array.from(main().querySelectorAll("button")).find(b => b.textContent.includes(label));
  const before = (a, b) => !!(a.compareDocumentPosition(b) & w.Node.DOCUMENT_POSITION_FOLLOWING);
  const SUB = "숙명여자대학교 독극성물질연구센터가 모은 문헌·독성 자료·해외 사례를 근거 등급과 원문 링크와 함께 정리했습니다. 독성물질 검색과 R&D 산업안전 데이터도 함께 볼 수 있습니다. 연구원·의료진·시민·행정 중 역할을 고르거나 궁금한 것을 물어보면 AI가 필요한 자료를 모아 보여 줍니다. 직접 둘러보려면 전체 보기를 선택하세요.";
  const heroP = () => Array.from(main().querySelectorAll("p")).find(p => p.textContent.includes("역할을 고르거나 궁금한 것을 물어보면"));
  for (const [label, key] of [["AI 맞춤 구성", "ai"], ["목적으로 찾기", "purpose"], ["홈페이지 전체 보기", "all"]]) {
    const tb = tabBtn(label); ok("tab_exists_" + key, !!tb);
    tb.click(); await sleep(200);
    const t2 = tabBtn(label), p = heroP();
    ok("hero_title_" + key, h1() && h1().textContent.trim() === "독성물질 연구의 근거를 한곳에.", h1() && h1().textContent);
    ok("hero_sub_exact_" + key, p && p.textContent.trim() === SUB, p && p.textContent);
    ok("hero_above_tabs_" + key, h1() && p && t2 && before(h1(), t2) && before(p, t2));
  }
  ok("old_headline_gone", !MT().includes("필요한 정보만") && !MT().includes("당신에게 맞게"), MT().slice(0,200));
  ok("institute_headline", MT().includes("독성물질 연구의 근거를 한곳에.") && MT().includes("숙명여자대학교 독극성물질연구센터가 모은"));
  // descriptions of the three tabs
  const tabs = Array.from(main().querySelectorAll("button")).filter(b => ["AI 맞춤 구성", "목적으로 찾기", "홈페이지 전체 보기"].some(l => b.textContent.trim().startsWith(l)));
  ok("three_tabs", tabs.length === 3, tabs.length);
  const tt = tabs.map(b => b.textContent.replace(/\s+/g, " ").trim());
  ok("tab_desc_ai", tt[0].includes("센터 자료를 모아 보여 줍니다"), tt[0]);
  ok("tab_desc_purpose", tt[1].includes("연구 자료·물질 검색·신고"), tt[1]);
  ok("tab_desc_all", tt[2].includes("센터 소개·연구·물질 검색·R&D 전체 메뉴"), tt[2]);
  // note + emergency wording still present
  ok("hero_note", MT().includes("연구센터의 연구 자료 안내입니다. 진료·응급 상담 기관이 아닙니다. 위급하면 119."));
  // purposes
  tabBtn("목적으로 찾기").click(); await sleep(200);
  const pt = MT();
  ["119 연결 안내와 센터에 사고 사례 신고", "독성물질 DB로 생활용품 속 성분 확인", "맞지 않았던 제품·성분을 연구 자료로 남기기", "의료진용 정보 시안 · 검증 전 자료", "센터가 모은 문헌·자료·사례의 원문 링크", "공개된 중독 통계와 정책 브리프"].forEach((x, i) => ok("purpose_desc_" + i, pt.includes(x), x));
  ["중독이 의심돼요", "제품 성분이 궁금해요", "나쁜 제품 경험을 남길래요", "치료 지침이 필요해요", "연구 자료를 찾아요", "통계·정책 자료", "해외 운영 사례를 비교해요", "제품·성분 DB를 설계해요", "AI 안전성을 평가해요"].forEach((x, i) => ok("purpose_label_" + i, pt.includes(x), x));
  ok("old_desc_gone", !pt.includes("지금 해야 할 응급 대처") && !pt.includes("의료진용 해독·검사 정보"));
  // full view cards
  tabBtn("홈페이지 전체 보기").click(); await sleep(200);
  const allT = MT(); ["센터 소개", "연구 성과", "R&D", "독성물질 검색", "지식·데이터", "해외 사례·비교"].forEach((x, i) => ok("all_has_" + i, allT.includes(x), x));
  // AI tab: placeholder + example buttons
  tabBtn("AI 맞춤 구성").click(); await sleep(200);
  const inp = main().querySelector("input"); ok("placeholder", inp && inp.getAttribute("placeholder") === "예: 벤젠 관련 문헌과 원문 링크를 찾고 싶어요", inp && inp.getAttribute("placeholder"));
  const exBtns = Array.from(main().querySelectorAll("button")).filter(b => b.getAttribute("style") && b.getAttribute("style").includes("dashed"));
  const exLabels = exBtns.map(b => b.textContent.trim());
  ok("examples_4", JSON.stringify(exLabels) === JSON.stringify(["벤젠 관련 문헌과 원문 링크", "화장품·수돗물 해외 운영 사례 비교", "물티슈 쓰고 손에 발진이 났어요", "아이가 락스를 조금 마신 것 같아요"]), exLabels);
  // every example works: produces at least one card; emergency example puts emergency card first
  const kinds = {};
  for (let i = 0; i < exBtns.length; i++) {
    home(); await sleep(200); tabBtn("AI 맞춤 구성").click(); await sleep(150);
    const b = Array.from(main().querySelectorAll("button")).filter(x => x.getAttribute("style") && x.getAttribute("style").includes("dashed"))[i];
    b.click(); await sleep(900);
    const arts = Array.from(main().querySelectorAll("article")).map(a => ((a.querySelector("span") || {}).textContent || "").trim() + "|" + ((a.querySelector("h3") || {}).textContent || "").trim());
    kinds[exLabels[i]] = arts;
  }
  ok("ex_all_have_cards", Object.values(kinds).every(a => a.length >= 1), kinds);
  ok("ex_emergency_first", kinds["아이가 락스를 조금 마신 것 같아요"][0].startsWith("EMERGENCY"), kinds["아이가 락스를 조금 마신 것 같아요"]);
  ok("ex_benzene_has_refs_or_substance", kinds["벤젠 관련 문헌과 원문 링크"].some(a => /벤젠|REFERENCES|레퍼런스|자료/i.test(a)), kinds["벤젠 관련 문헌과 원문 링크"]);
  // english labels
  home(); await sleep(200);
  Array.from(d.querySelectorAll("header button")).find(b => b.textContent.trim() === "EN").click(); await sleep(250);
  ok("en_hero", MT().includes("The evidence behind toxic-substance research, in one place.") && MT().includes("Literature, toxicity resources and overseas cases collected by the Sookmyung"), MT().slice(0, 300));
  ok("en_tab_desc", MT().includes("All center menus: about, research, substances, R&D"));
  return { results: R, fails, failCount: fails.length, passCount: Object.values(R).filter(v => v === true).length, kinds, errors: api.errors, errorCount: api.errors.length };
};
