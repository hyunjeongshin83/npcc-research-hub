
module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = [];
  const ok = (n, c, info) => { R[n] = !!c; if (!c) fails.push(n + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 300) : "")); };
  const main = () => d.querySelector("main"); const MT = () => main().textContent.replace(/\s+/g, " ");
  const setV = (el, v) => { const s = Object.getOwnPropertyDescriptor(el.tagName === "TEXTAREA" ? w.HTMLTextAreaElement.prototype : w.HTMLInputElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const submit = async (form) => { form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(500); };
  const cards = () => Array.from(main().querySelectorAll("article"));
  const kick = c => c.querySelector("span").textContent.trim();
  const role = async (name) => { await api.click(name, main()); await sleep(250); };
  const resetHome = async () => { Array.from(d.querySelectorAll("header button")).find(b => b.textContent.includes("독극성물질연구센터")).click(); await sleep(200); };
  const ask = async (q) => { const f = Array.from(main().querySelectorAll("form")).find(x => x.querySelector("input")); setV(f.querySelector("input"), q); await sleep(100); await submit(f); };

  ok("hero_note", MT().includes("연구센터의 연구 자료 안내입니다") && MT().includes("119"));
  // ---- researcher
  await role("연구원");
  let cs = cards(); ok("res_cards4", cs.length === 4, cs.map(kick));
  ok("res_first_refs", kick(cs[0]) === "REFERENCES", cs.map(kick));
  const links0 = Array.from(cs[0].querySelectorAll("a")); ok("res_empty_links", links0.length === 5 && links0.some(a => (a.getAttribute("href")||"").includes("nifds.go.kr/toxinfo") && a.getAttribute("target") === "_blank"), links0.map(a => a.getAttribute("href")));
  ok("res_summary_msg", MT().includes("레퍼런스와 원문 링크"));
  await ask("QSAR 검증");
  cs = cards(); const refc = cs.find(c => kick(c).startsWith("REFERENCES"));
  const rl = refc ? Array.from(refc.querySelectorAll("a")) : [];
  ok("res_query_hits", refc && /\d+건 일치/.test(kick(refc)) && rl.length >= 1 && rl.length <= 6, refc && kick(refc));
  ok("res_query_links_https", rl.length > 0 && rl.every(a => /^https?:\/\//.test(a.getAttribute("href") || "") && a.getAttribute("target") === "_blank"), rl.map(a => a.getAttribute("href")));
  ok("res_query_relevant", rl.some(a => /qsar/i.test(a.textContent)), rl.map(a => a.textContent.slice(0, 60)));
  await ask("화장품 알레르기 보존제");
  const rc2 = cards().find(c => kick(c).startsWith("REFERENCES")); const rl2 = rc2 ? Array.from(rc2.querySelectorAll("a")) : [];
  ok("res_cosm_hits", rc2 && rl2.length >= 1, rc2 && kick(rc2));
  await ask("zzzzqqqq없는주제");
  const rc3 = cards().find(c => kick(c).startsWith("REFERENCES"));
  ok("res_no_hits", rc3 && kick(rc3).includes("0건") && rc3.textContent.includes("일치하는 항목이 없습니다"), rc3 && rc3.textContent.slice(0,120));
  await ask("아이가 락스를 마셨어요");
  cs = cards(); ok("res_emergency_first", kick(cs[0]) === "EMERGENCY", cs.map(kick));
  // click refs CTA opens explorer with query prefilled
  await role("연구원"); await ask("메탄올 문헌");
  const refc4 = cards().find(c => kick(c).startsWith("REFERENCES")); Array.from(refc4.querySelectorAll("button")).find(b => b.textContent.includes("탐색기에서 더 보기")).click(); await sleep(300);
  ok("res_cta_hub", main().querySelector("h1") && main().querySelector("h1").textContent.includes("연구 지식"), main().querySelector("h1") && main().querySelector("h1").textContent);
  // ---- medic
  await resetHome(); await role("의료진");
  cs = cards(); ok("medic_cards", cs.length === 4 && cs[0].textContent.includes("의료정보 수요조사") && !MT().includes("의료진용 프로토콜"), cs.map(c => c.textContent.slice(0, 30)));
  ok("medic_specimen_kcase", MT().includes("병원 검체·검사 결과") && MT().includes("한국 사례"));
  Array.from(cs[0].querySelectorAll("button")).find(b => b.textContent.includes("수요조사 참여")).click(); await sleep(300);
  ok("survey_screen", main().querySelector("h1").textContent.includes("의료정보 수요조사") && MT().includes("이 브라우저에만 저장"));
  await submit(main().querySelector("form")); ok("survey_validation", MT().includes("직군 하나와 필요한 정보 한 가지 이상"));
  await api.click("응급의학과", main()); await api.click("해독제 보유·재고 정보", main()); await api.click("사례 보고 방법·절차", main());
  setV(main().querySelector("textarea"), "야간 성분 확인이 어려움"); await sleep(100);
  const pressed = Array.from(main().querySelectorAll('button[aria-pressed="true"]')).map(b => b.textContent.trim());
  ok("survey_chips_pressed", pressed.length === 3, pressed);
  await submit(main().querySelector("form"));
  ok("survey_done", MT().includes("응답을 받았습니다") && MT().includes("해독제 보유·재고 정보") && MT().includes("응급의학과") && MT().includes("야간 성분 확인이 어려움") && MT().includes("센터로 전송되지 않습니다"), MT().slice(0, 300));
  await api.click("응답 복사", main()); await sleep(100); await api.click("다시 작성", main()); ok("survey_reset", MT().includes("필요한 정보 (여러 개 선택)"));
  // sitemap entry
  await resetHome();
  const openMenu = async () => { api.btns().find(x => x.textContent.includes("전체메뉴")).click(); await sleep(150); };
  await openMenu(); const pop = Array.from(d.querySelector("header").children).find(c => /absolute/.test(c.getAttribute("style") || ""));
  Array.from(pop.querySelectorAll("button")).find(b => b.textContent.trim() === "의료정보 수요조사").click(); await sleep(250);
  ok("sitemap_survey", main().querySelector("h1").textContent.includes("의료정보 수요조사"));
  // ---- citizen
  await resetHome(); await role("시민");
  cs = cards(); ok("citizen_cards", cs.length === 4 && kick(cs[0]) === "EMERGENCY" && kick(cs[1]).startsWith("PRODUCT GUIDE"), cs.map(kick));
  const pl = Array.from(cs[1].querySelectorAll("a")); ok("citizen_families", pl.length === 8, pl.map(a => a.textContent.trim().slice(0, 20)));
  ok("citizen_no_brand", /추천하지 않습니다/.test(cs[1].textContent));
  pl[0].click(); await sleep(300);
  ok("citizen_to_product_view", MT().includes("제품군별로 묶어 본") && Array.from(main().querySelectorAll('nav[aria-label="하위 메뉴"] button')).some(b => b.getAttribute("aria-current") === "page" && b.textContent.trim() === "제품군별 보기"));
  await resetHome(); await role("시민"); await ask("새 세제 추천해줘");
  ok("citizen_query_guide", cards().some(c => kick(c).startsWith("PRODUCT GUIDE")), cards().map(kick));
  // ---- policy
  await resetHome(); await role("행정·정책"); ok("admin_cards4", cards().length === 4, cards().map(kick));
  // ---- purpose mode
  await resetHome(); Array.from(main().querySelectorAll("button")).find(b => b.textContent.includes("목적으로 찾기")).click(); await sleep(200);
  Array.from(main().querySelectorAll("button")).find(b => b.textContent.includes("연구 자료를 찾아요")).click(); await sleep(300);
  cs = cards(); ok("purpose_research", cs.length === 3 && kick(cs[0]) === "REFERENCES", cs.map(kick));
  return { results: R, fails, failCount: fails.length, passCount: Object.values(R).filter(Boolean).length, errors: api.errors, errorCount: api.errors.length };
};
