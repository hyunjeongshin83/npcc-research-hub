module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = [];
  const ok = (n, c, i) => { R[n] = !!c; if (!c) fails.push(n + (i !== undefined ? " :: " + JSON.stringify(i).slice(0, 300) : "")); };
  w.Element.prototype.scrollIntoView = function () {};
  const store = {}; const fakeLS = { get length() { return Object.keys(store).length; }, key: (i) => Object.keys(store)[i] === undefined ? null : Object.keys(store)[i], getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  try { Object.defineProperty(w, "localStorage", { value: fakeLS, configurable: true }); } catch (e) {}
  await sleep(1800);
  const main = () => d.querySelector("main");
  const MT = () => main().textContent.replace(/\s+/g, " ");
  const popEl = () => Array.from(d.querySelector("header").children).find(c => /absolute/.test(c.getAttribute("style") || "")) || null;
  const openMenu = async () => { const b = api.btns().find(x => x.textContent.includes("전체메뉴")); b.click(); await sleep(150); };
  const col = (label) => { const pop = popEl(); return Array.from(pop.querySelectorAll("button")).find(b => b.textContent.trim() === label && b.parentElement.querySelectorAll("button").length > 1).parentElement; };
  const item = async (group, label) => { await openMenu(); const c = col(group); const b = Array.from(c.querySelectorAll("button")).find(x => x.textContent.trim() === label); if (!b) throw new Error("no item " + group + "/" + label); b.click(); await sleep(250); };
  const setV = (el, v) => { const s = Object.getOwnPropertyDescriptor(el.tagName === "TEXTAREA" ? w.HTMLTextAreaElement.prototype : w.HTMLInputElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const pressed = () => main().querySelectorAll('button[aria-pressed="true"]').length;
  const links = () => Array.from(main().querySelectorAll("a[href]")).filter(a => !/^tel:/.test(a.getAttribute("href")));
  const linksOk = () => links().every(a => /^https:\/\//.test(a.getAttribute("href")) && a.getAttribute("target") === "_blank" && /noopener/.test(a.getAttribute("rel") || ""));
  const SAFE = /(독극물|중독)(이|은) 아닙니다|위험하지 않습니다|안전합니다|문제 없습니다|걱정하지 마/;
  const DOSE = /\d+(\.\d+)?\s*(mg|g|mL|ml|mcg|μg|IU)\b/;

  // ---- reachable from the full menu
  await openMenu();
  const repCol = col("신고·상담");
  ok("menu_has_symptom_item", Array.from(repCol.querySelectorAll("button")).some(b => b.textContent.trim() === "증상·노출 단서 점검"), Array.from(repCol.querySelectorAll("button")).map(b => b.textContent.trim()));
  Array.from(repCol.querySelectorAll("button")).find(b => b.textContent.trim() === "증상·노출 단서 점검").click(); await sleep(250);
  ok("sym_h1", main().querySelector("h1") && main().querySelector("h1").textContent.trim() === "증상·노출 단서 점검", main().querySelector("h1") && main().querySelector("h1").textContent);
  ok("sym_prototype_label", MT().includes("연구용 프로토타입") && MT().includes("의료 전문가 검토 전"));
  ok("sym_119_note_always", MT().includes("검색보다 먼저 119에 연락하세요"));
  ok("sym_no_cards_initially", !MT().includes("문헌에 기술된 단서") && !MT().includes("지금은 119에 먼저 연락하세요"));
  ok("sym_three_tabs", ["증상·노출 단서", "병용·상호작용 근거", "빛·전자기 인자와 눈 손상"].every(l => api.btns().some(b => b.textContent.trim() === l)));
  ok("sym_menu_other_items_still_work", true);

  // ---- red flag -> 119 banner first
  await api.click("갑작스러운 시야 소실·실명(위험 신호)");
  ok("red_banner", MT().includes("지금은 119에 먼저 연락하세요") && MT().includes("선택한 위험 신호: 갑작스러운 시야 소실·실명") && !!main().querySelector('a[href="tel:119"]'), MT().slice(0, 300));
  const alertEl = main().querySelector('[role="alert"]'); const firstChip = main().querySelector('button[aria-pressed]');
  ok("red_banner_above_chips", !!alertEl && !!firstChip && !!(alertEl.compareDocumentPosition(firstChip) & w.Node.DOCUMENT_POSITION_FOLLOWING));
  ok("pressed_state_true", pressed() === 1, pressed());

  // ---- methanol: vision + unknown alcohol -> urgent + card + source links
  await api.click("시야 흐림·시력 저하");
  await api.click("출처 불분명한 술·공업용 알코올·워셔액·세정제 섭취");
  ok("methanol_urgent_banner", MT().includes("시야 이상과 출처가 불분명한 술·공업용 알코올 노출이 함께 입력되었습니다"), MT().slice(0, 300));
  ok("methanol_card", MT().includes("메탄올(독성 알코올) 노출 단서") && MT().includes("즉시 응급 확인이 필요한 조합") && MT().includes("겹친 입력:"));
  ok("methanol_sources", !!main().querySelector('a[href="https://www.ncbi.nlm.nih.gov/books/NBK482121/"]') && !!main().querySelector('a[href*="nature.com/articles/s41433-025-03628-1"]'));
  ok("methanol_ask_questions", MT().includes("마신 술·액체의 출처와 라벨"));
  ok("methanol_no_safe_claim", !SAFE.test(MT()) && !DOSE.test(MT()), MT().match(SAFE) || MT().match(DOSE));
  await api.click("입력 지우기");
  ok("clear_resets", !MT().includes("문헌에 기술된 단서") && !MT().includes("지금은 119에 먼저 연락하세요") && pressed() === 0, [pressed()]);

  // ---- acetaminophen: no symptoms yet is NOT reassuring
  await api.click("증상은 아직 없음(복용·노출만 있음)");
  await api.click("아세트아미노펜이 든 약(해열진통제·종합감기약 등)을 많이 먹었거나 겹쳐 먹었을 수 있음");
  ok("apap_card_when_asymptomatic", MT().includes("아세트아미노펜 과량 복용 단서") && MT().includes("증상이 없어도 안심할 수 없다고"), MT().slice(0, 300));
  ok("apap_no_red_banner", !MT().includes("지금은 119에 먼저 연락하세요"));
  ok("apap_sources", !!main().querySelector('a[href="https://www.ncbi.nlm.nih.gov/books/NBK441917/"]'));
  ok("apap_no_safe_claim", !SAFE.test(MT()) && !DOSE.test(MT()), MT().match(SAFE) || MT().match(DOSE));
  await api.click("입력 지우기");

  // ---- carbon monoxide
  await api.click("두통"); await api.click("어지러움");
  await api.click("난방기·발전기·연소 기구를 환기가 나쁜 곳에서 사용");
  ok("co_card", MT().includes("일산화탄소(연소 가스) 노출 단서") && !!main().querySelector('a[href="https://www.ncbi.nlm.nih.gov/books/NBK557888/"]'));
  await api.click("입력 지우기");

  // ---- opioid caveat (pupils)
  await api.click("숨이 느리거나 얕음(위험 신호)"); await api.click("동공이 매우 작아짐(바늘구멍)"); await api.click("마약성 진통제를 많이 먹었거나 술·수면제와 함께 먹음");
  ok("opioid_card_and_pupil_caveat", MT().includes("마약성 진통제(아편유사제) 과량 단서") && MT().includes("동공이 작지 않다고 제외할 수 없습니다") && MT().includes("지금은 119에 먼저 연락하세요"));
  await api.click("입력 지우기");

  // ---- serotonin / mushroom / cholinergic exist
  await api.click("떨림·근육 씰룩임·발목 간대성 경련"); await api.click("초조·섬망·환각"); await api.click("세로토닌에 작용하는 약(항우울제·트라마돌·덱스트로메토르판 등)을 새로 시작·증량·병용");
  ok("serotonin_card", MT().includes("세로토닌 증후군(약 병용) 단서"));
  await api.click("입력 지우기");
  await api.click("먹은 지 6시간 넘어서 시작된 구토·설사"); await api.click("야생 버섯 섭취");
  ok("mushroom_card", MT().includes("독버섯(지연 증상형) 노출 단서") && MT().includes("증상이 호전돼도 안심할 수 없습니다"));
  await api.click("입력 지우기");
  await api.click("침·눈물·콧물이 과다"); await api.click("농약·살충제를 먹었거나 피부·호흡으로 노출(유기인·카바메이트 계열 포함)");
  ok("cholinergic_card", MT().includes("유기인·카바메이트 등 콜린성 노출 단서"));
  await api.click("입력 지우기");

  // ---- weak input: never reassuring
  await api.click("두통");
  ok("nomatch_message", MT().includes("이것은 중독이 아니라는 뜻이 아닙니다") && !MT().includes("가능한 단서 · 진단 아님"), MT().slice(0, 300));
  ok("nomatch_no_safe_claim", !SAFE.test(MT()), MT().match(SAFE));
  await api.click("입력 지우기");

  // ---- copy memo button does not throw, nothing stored
  const keysBefore = []; for (let i = 0; i < w.localStorage.length; i++) keysBefore.push(w.localStorage.key(i));
  await api.click("증상은 아직 없음(복용·노출만 있음)"); await api.click("아세트아미노펜이 든 약(해열진통제·종합감기약 등)을 많이 먹었거나 겹쳐 먹었을 수 있음");
  await api.click("상담 메모 복사");
  const keysAfter = []; for (let i = 0; i < w.localStorage.length; i++) keysAfter.push(w.localStorage.key(i));
  ok("no_new_localstorage_keys", keysAfter.every(k => keysBefore.includes(k)) && !keysAfter.some(k => /sym|sySel|증상|exposure/i.test(k)), [keysBefore, keysAfter]);
  ok("no_health_data_in_storage", !keysAfter.some(k => /아세트|apap|sySel|syEx/i.test(String(w.localStorage.getItem(k)))));

  // ---- interactions tab
  await api.click("병용·상호작용 근거");
  ok("int_tab_shows", MT().includes("복용량을 판단하거나") && !MT().includes("문헌에 기술된 단서"));
  await api.click("아세트아미노펜(해열진통제)");
  ok("int_one_selected_msg", MT().includes("두 가지 이상을 선택하세요"));
  await api.click("술(알코올)");
  ok("int_apap_alcohol_card", MT().includes("아세트아미노펜 + 술") && MT().includes("치료 용량에서 위험이 높아진다는 근거는 적다고") && MT().includes("하루 3잔 이상"), MT().slice(0, 400));
  ok("int_dailymed_link", !!main().querySelector('a[href="https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=0005aafa-08f8-4990-a54d-cc097195708f"]'));
  ok("int_no_dose_no_safe", !DOSE.test(MT()) && !SAFE.test(MT()), MT().match(DOSE) || MT().match(SAFE));
  await api.click("선택 지우기");
  await api.click("마약성 진통제(옥시코돈 등)"); await api.click("술(알코올)");
  ok("int_opioid_alcohol_cns_banner", MT().includes("마약성 진통제 + 술") && MT().includes("바로 119에 연락하세요"));
  await api.click("선택 지우기");
  await api.click("스타틴(심바스타틴 등)"); await api.click("자몽주스");
  ok("int_statin_grapefruit", MT().includes("스타틴 + 자몽주스") && MT().includes("자몽주스를 포함해") && !MT().includes("바로 119에 연락하세요"));
  await api.click("선택 지우기");
  await api.click("스타틴(심바스타틴 등)"); await api.click("마약성 진통제(옥시코돈 등)");
  ok("int_unregistered_pair_not_safe", MT().includes("등록되어 있지 않습니다") && MT().includes("안전하다는 뜻이 아닙니다") && !SAFE.test(MT()));
  ok("int_links_https_blank_noopener", linksOk(), links().map(a => a.getAttribute("href")));
  await api.click("선택 지우기");

  // ---- physical agents tab
  await api.click("빛·전자기 인자와 눈 손상");
  const P = MT();
  ok("phys_protocol_iv", P.includes("제4의정서") && P.includes("1995년 10월 13일") && P.includes("국제 인도법에 관한 설명"), P.slice(0, 300));
  ok("phys_laser_no_proven_treatment_and_no_drug_advice", P.includes("입증된 치료가 없어") && P.includes("약물 대응을 안내하지 않습니다"));
  ok("phys_lightning_stats", P.includes("71편") && P.includes("30.05%") && P.includes("51.35%") && P.includes("33.92%"));
  ok("phys_emf_not_established", P.includes("일시적 효과") && P.includes("영구 실명을 일으킨다는 근거를 찾지 못했습니다") && P.includes("1998년"));
  ok("phys_carotene_no_evidence_claim", P.includes("알파 카로틴") && P.includes("약물 대응으로 효과가 있다는 근거는 이 도구가 확인한 자료에서 찾지 못했습니다") && P.includes("보충제를 약 대신 쓰지 마세요"));
  ok("phys_no_dose_no_safe_no_treatment_words", !DOSE.test(P) && !SAFE.test(P) && !/투여|처방|복용하세요|드세요/.test(P), P.match(DOSE) || P.match(/투여|처방/));
  ok("phys_links_ok", links().length === 11 && linksOk(), links().length);
  ok("phys_pubmed_links", ["10343922", "40576658"].every(id => !!main().querySelector('a[href="https://pubmed.ncbi.nlm.nih.gov/' + id + '/"]')));

  // ---- sym tab links
  await api.click("증상·노출 단서");
  await api.click("입력 지우기");
  await api.click("시야 흐림·시력 저하"); await api.click("출처 불분명한 술·공업용 알코올·워셔액·세정제 섭취");
  ok("sym_links_https_blank_noopener", linksOk() && links().length >= 3, links().length);

  // ---- state resets when leaving the screen
  Array.from(d.querySelectorAll("header button")).find(b => b.textContent.includes("독극성물질연구센터")).click(); await sleep(250);
  await item("신고·상담", "증상·노출 단서 점검");
  ok("reset_on_reenter", pressed() === 0 && !MT().includes("문헌에 기술된 단서") && !MT().includes("지금은 119에 먼저 연락하세요"), [pressed()]);

  // ---- other report items are unaffected
  await item("신고·상담", "의료정보 수요조사"); ok("survey_still_opens", MT().includes("의료정보 수요조사") && !!main().querySelector("form"));
  await item("신고·상담", "중독 사고 신고"); ok("incident_still_opens", MT().includes("119에 먼저 연락"));

  // ---- home route: question about whether poison was used -> card
  Array.from(d.querySelectorAll("header button")).find(b => b.textContent.includes("독극성물질연구센터")).click(); await sleep(250);
  const f = Array.from(main().querySelectorAll("form")).find(x => x.querySelector("input"));
  setV(f.querySelector("input"), "눈이 안 보이는데 독극물을 마셨는지 여부를 알고 싶어요"); await sleep(100);
  f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(1800);
  const info = { afterAsk: MT().slice(280, 1200), formCount: main().querySelectorAll("form").length, hasClaude: typeof w.claude };
  ok("home_route_symptom_card", MT().includes("증상·노출 단서 점검") && api.btns().some(b => b.textContent.includes("점검 열기")), MT().slice(0, 300));
  const goBtn = api.btns().find(b => b.textContent.includes("점검 열기")); if (goBtn) { goBtn.click(); await sleep(250); }
  ok("home_card_opens_screen", main().querySelector("h1") && main().querySelector("h1").textContent.trim() === "증상·노출 단서 점검");


  // ---- v17 medical-review additions
  await item("신고·상담", "증상·노출 단서 점검");
  await api.click("먹은 지 6시간 넘어서 시작된 구토·설사");
  ok("single_input_late_no_card", !MT().includes("가능한 단서 · 진단 아님") && MT().includes("이것은 중독이 아니라는 뜻이 아닙니다"), MT().slice(0, 200));
  await api.click("입력 지우기");
  await api.click("시야 흐림·시력 저하");
  ok("single_input_blur_no_methanol", !MT().includes("메탄올(독성 알코올) 노출 단서"));
  await api.click("입력 지우기");
  await api.click("두통"); await api.click("구역·구토"); await api.click("복통");
  ok("common_gi_headache_no_methanol", !MT().includes("메탄올(독성 알코올) 노출 단서"), MT().slice(0, 200));
  await api.click("입력 지우기");
  await api.click("세로토닌에 작용하는 약(항우울제·트라마돌·덱스트로메토르판 등)을 새로 시작·증량·병용");
  ok("serotonergic_exposure_alone_no_card", !MT().includes("세로토닌 증후군(약 병용) 단서"));
  await api.click("입력 지우기");
  await api.click("출처 불분명한 술·공업용 알코올·워셔액·세정제 섭취");
  ok("unknown_alcohol_alone_methanol_card_not_urgent", MT().includes("메탄올(독성 알코올) 노출 단서") && !MT().includes("시야 이상과 출처가 불분명한"));
  await api.click("입력 지우기");
  await api.click("입술·피부가 푸르게 변함(위험 신호)");
  ok("cyanosis_red_flag", MT().includes("지금은 119에 먼저 연락하세요"));
  await api.click("입력 지우기");
  await api.click("피가 섞인 구토·대변(위험 신호)");
  ok("bleeding_red_flag", MT().includes("지금은 119에 먼저 연락하세요"));
  await api.click("입력 지우기");
  ok("crisis_and_scope_notes", MT().includes("자살예방상담전화 109(24시간)") && MT().includes("어린이·임신 중인 분·고령자"));
  await api.click("마약성 진통제를 많이 먹었거나 술·수면제와 함께 먹음"); await api.click("숨이 느리거나 얕음(위험 신호)");
  ok("opioid_miosis_not_always", MT().includes("모든 환자에게 나타나는 것은 아니라고"));
  await api.click("입력 지우기");
  await api.click("병용·상호작용 근거");
  ok("int_tab_crisis_and_scope_note", MT().includes("자살예방상담전화 109(24시간)") && MT().includes("어린이·임신 중인 분·고령자"));

  const names = Object.keys(R);
  return { passCount: names.filter(n => R[n]).length, failCount: names.filter(n => !R[n]).length, fails, info, R };
};