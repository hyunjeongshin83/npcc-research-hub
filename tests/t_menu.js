
module.exports = async (api) => {
  const { d, w, sleep } = api;
  const fsx = require("fs"), pathx = require("path");
  const DATA_DIR = process.env.NPCC_DATA_DIR || pathx.join(__dirname, "..", "data");
  const readJ = (f, dflt) => { try { return JSON.parse(fsx.readFileSync(pathx.join(DATA_DIR, f), "utf8").replace(/^\uFEFF/, "")); } catch (e) { return dflt; } };
  const NEWSJ = readJ("news.json", [{ tag: "세미나", src: "국회입법조사처 세미나·간담회 자료" }, { tag: "보도", src: "헬스경향" }, { tag: "보도" }, { tag: "보도" }, { tag: "보도" }, { tag: "보도", src: "후생신보" }, { tag: "세미나", src: "서울신문 (보도 2021.08.25)" }]);
  const cntN = (tag) => NEWSJ.filter(n => !tag || n.tag === tag).length;
  const firstSrc = (tag) => (NEWSJ.find(n => n.tag === tag && n.src) || {}).src;
  const PAP = readJ("papers.json", []); const AREAS = readJ("areas.json", []);
  const AREA_MARK = AREAS.length ? AREAS[0].title : "연구 분야 문안 준비 중";
  const resOk = (t, MTf) => { const rows = PAP.filter(p => (p.t || ({ "논문": "research", "연구과제": "project", "데이터": "data" })[p.type]) === t); return rows.length === 0 ? MTf().includes("등록된 연구 성과가 아직 없습니다") : rows.every(p => MTf().includes(p.title)); };
  const R = {}; const fails = [];
  const ok = (name, cond, info) => { R[name] = !!cond; if (!cond) fails.push(name + (info !== undefined ? " :: " + JSON.stringify(info) : "")); };
  const main = () => d.querySelector("main");
  const MT = () => main().textContent.replace(/\s+/g, " ");
  const subBtns = () => { const n = d.querySelector('nav[aria-label="하위 메뉴"]'); return n ? Array.from(n.querySelectorAll("button")) : []; };
  const active = () => subBtns().filter(b => b.getAttribute("aria-current") === "page").map(b => b.textContent.trim());
  const scrolls = []; w.Element.prototype.scrollIntoView = function () { scrolls.push(this.id); };
  const popEl = () => Array.from(d.querySelector('header').children).find(c => /absolute/.test(c.getAttribute('style') || '')) || null;
  const openMenu = async () => { const b = api.btns().find(x => x.textContent.includes("전체메뉴")); b.click(); await sleep(150); };
  const col = (label) => { const pop = popEl(); return Array.from(pop.querySelectorAll("button")).find(b => b.textContent.trim() === label && b.parentElement.querySelectorAll("button").length > 1).parentElement; };
  const item = async (group, label) => { await openMenu(); const c = col(group); const b = Array.from(c.querySelectorAll("button")).find(x => x.textContent.trim() === label); if (!b) throw new Error("no item " + group + "/" + label); b.click(); await sleep(250); };
  const menuClosed = () => !popEl();

  // ---- about
  await item("센터 소개", "센터 소개"); ok("about0", MT().includes(AREA_MARK) && MT().includes("방준석") && active()[0] === "센터 소개", active());
  await item("센터 소개", "센터장 인사"); ok("about1", MT().includes("인사말 원고는") && MT().includes("방준석") && !MT().includes(AREA_MARK) && active()[0] === "센터장 인사", active());
  await item("센터 소개", "연구 분야"); ok("about2", MT().includes(AREA_MARK) && !MT().includes("인사말 원고는") && active()[0] === "연구 분야", active());
  await item("센터 소개", "오시는 길"); ok("about3", MT().includes("청파로47길 100") && !MT().includes(AREA_MARK) && active()[0] === "오시는 길", active());
  ok("menuClosedAfterClick", menuClosed());
  // sub-bar buttons work too
  subBtns().find(b => b.textContent.trim() === "센터장 인사").click(); await sleep(150);
  ok("about_subbar_click", MT().includes("센터장 인사말") && active()[0] === "센터장 인사");

  // ---- research
  const papersOf = () => PAP.filter(p => MT().includes(p.title)).length;
  await item("연구 성과", "논문"); ok("res_paper", resOk("research", MT), MT().slice(0, 160));
  await item("연구 성과", "연구과제"); ok("res_project", resOk("project", MT), MT().slice(0, 160));
  await item("연구 성과", "공개 데이터"); ok("res_data", resOk("data", MT) && !/샘플/.test(MT()), MT().slice(0, 160));

  // ---- search
  await item("독성물질 검색", "물질 검색"); ok("search_list", !!main().querySelector("input") && /\d+개 물질/.test(MT()) && active()[0] === "물질 검색", active());
  await item("독성물질 검색", "물질 상세"); ok("detail", MT().includes("메탄올") && MT().includes("응급 대처") && active()[0] === "물질 상세", active());
  await item("독성물질 검색", "제품군별 보기"); ok("search_product", MT().includes("세정·표백·소독") && !main().querySelector("input") && active()[0] === "제품군별 보기", active());
  // product -> substance detail
  const pb = Array.from(main().querySelectorAll("button")).find(b => b.textContent.includes("납") && b.textContent.includes("7439-92-1")); pb.click(); await sleep(200);
  ok("product_to_detail", MT().includes("납") && MT().includes("CAS 7439-92-1") && active()[0] === "물질 상세", active());
  // back to search from detail resets to list
  Array.from(main().querySelectorAll("button")).find(b => b.textContent.includes("←")).click(); await sleep(200);
  ok("detail_back_list", !!main().querySelector("input"));
  // 초성 검색
  const inp = main().querySelector("input"); const setV = (el, v) => { const s = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new w.Event("change", { bubbles: true })); el.dispatchEvent(new w.Event("input", { bubbles: true })); };
  setV(inp, "ㅁㅌㅇ"); await sleep(200); ok("choseong_methanol", MT().includes("메탄올") && MT().includes("메틸이소티아졸리논"), MT().slice(0, 200));
  setV(inp, "ㅇㅅㅎ"); await sleep(200); ok("choseong_co", MT().includes("일산화탄소"));
  setV(inp, "ㅁㅌㅇㅅ"); await sleep(200); ok("choseong_mit_only", MT().includes("메틸이소티아졸리논(MIT)") && !MT().includes("메탄올"));
  setV(inp, "ㅇㅅㅌㅇㅁㄴㅍ"); await sleep(200); ok("choseong_acetaminophen", MT().includes("1개 물질") && MT().includes("아세트아미노펜"));
  setV(inp, "ㅍㅌ"); await sleep(200); ok("choseong_phthalate", MT().includes("DEHP"), MT().slice(0, 200));
  setV(inp, "67-56-1"); await sleep(200); ok("cas_search_still", MT().includes("1개 물질") && MT().includes("메탄올"));
  setV(inp, ""); await sleep(150);

  // ---- report
  const repActive = () => Array.from(main().querySelectorAll("button")).filter(b => /border-bottom:\s*3px solid var\(--ac\)/.test(b.getAttribute("style") || "")).map(b => b.textContent.trim());
  await item("신고·상담", "전문가 상담"); ok("rep_consult", MT().includes("독성 자문 요청") && repActive()[0] === "전문가 상담", repActive());
  await item("신고·상담", "나쁜 제품 경험 리포트"); ok("rep_product", repActive()[0] === "나쁜 제품 경험 리포트", repActive());
  await item("신고·상담", "중독 사고 신고"); ok("rep_incident", repActive()[0] === "중독 사고 신고" && MT().includes("119에 먼저 연락"), repActive());

  // ---- news
  const linkN = () => main().querySelectorAll("a[target=_blank]").length;
  await item("공지·소식", "공지사항"); ok("news_notice", linkN() === cntN("공지") && (cntN("공지") > 0 || MT().includes("아직 게시된 센터 공지가 없습니다")) && active()[0] === "공지사항", [linkN(), cntN("공지"), active()]);
  await item("공지·소식", "언론 보도"); ok("news_press", linkN() === cntN("보도") && (!firstSrc("보도") || MT().includes(firstSrc("보도"))) && active()[0] === "언론 보도", [linkN(), cntN("보도")]);
  await item("공지·소식", "세미나"); ok("news_seminar", linkN() === cntN("세미나") && (!firstSrc("세미나") || MT().includes(firstSrc("세미나"))), [linkN(), cntN("세미나")]);
  // 리서치 탭: 연구 지식의 검토 대기 문헌(const RSCH)을 근거 등급 미확인 표시와 함께 보여 준다
  await item("공지·소식", "리서치"); { const rschN = (() => { try { const h = fsx.readFileSync(pathx.join(DATA_DIR, "..", "src", "site.dc.html"), "utf8"); const m = h.match(/const RSCH=(\[[\s\S]*?\]);const RSUB=/); return m ? JSON.parse(m[1]).length : -1; } catch (e) { return -1; } })();
    ok("news_research", (rschN < 0 || linkN() === rschN) && linkN() > 0 && MT().includes("근거 등급: 미확인") && active()[0] === "리서치", [linkN(), rschN, active()]); }
  // 여러 논문을 묶은 사이트 문장을 제목으로 쓰면 다른 물질의 논문이 그 물질 문헌으로 잡힌다(PR #79 지적). 같은 제목 항목이 없어야 한다.
  { let rs = null, ru = null; try { const h = fsx.readFileSync(pathx.join(DATA_DIR, "..", "src", "site.dc.html"), "utf8"); const m = h.match(/const RSCH=(\[[\s\S]*?\]);const RSUB=(\{[\s\S]*?\});/); if (m) { rs = JSON.parse(m[1]); ru = JSON.parse(m[2]); } } catch (e) {}
    const dupT = rs ? rs.length - new Set(rs.map(r => r.title)).size : -1; const tceUrls = rs && ru && ru.tce ? ru.tce.map(i => rs[i].url) : [];
    ok("research_titles_unique", !rs || (dupT === 0 && !tceUrls.some(u => /uiag043/.test(u))), [dupT, tceUrls]); }
  subBtns().find(b => b.textContent.trim() === "전체").click(); await sleep(150);
  ok("news_all", linkN() === cntN() && active()[0] === "전체" && !/샘플 데이터/.test(MT()), [linkN(), cntN()]);

  // ---- stats
  await item("통계", "상담 연령대"); ok("stats_month", MT().includes("2022년 상담 연령대(%)") && !MT().includes("원인 물질 상위 4개"), MT().slice(0, 120));
  await item("통계", "원인 물질"); ok("stats_cause", !MT().includes("2022년 상담 연령대(%)") && MT().includes("원인 물질 상위 4개"));
  await item("통계", "정책 브리프"); const briefBtns = Array.from(main().querySelectorAll("button")).filter(b => b.textContent.includes("연구 지식에서 보기"));
  ok("stats_brief", briefBtns.length === 4 && !MT().includes("2022년 상담 연령대(%)"), briefBtns.length);
  briefBtns[0].click(); await sleep(250); ok("stats_brief_to_hub", d.querySelector("main h1") && d.querySelector("main h1").textContent.includes("연구 지식"), d.querySelector("main h1") && d.querySelector("main h1").textContent);
  // ---- hub: unverified literature candidates are folded under "후보 N건(미확인)" in each section
  { const strips = () => { const ps = []; Array.from(main().querySelectorAll("button")).forEach(b => { const p = b.parentElement; if (p && !ps.includes(p)) ps.push(p); }); return ps.map(p => Array.from(p.querySelectorAll(":scope > button"))); };
    const groupBtns = (strips().find(a => a.length >= 2 && a.length <= 6) || []).map(b => b.textContent.trim());
    let nCand = 0, nTabs = 0, badSum = [], leaked = [], badRq = [];
    for (const g of groupBtns) { const gb = (strips().find(a => a.length >= 2 && a.length <= 6) || []).find(b => b.textContent.trim() === g); if (!gb) continue; gb.click(); await sleep(120);
      const labels = (strips().find(a => a.length >= 6) || []).map(b => b.textContent.trim());
      for (const l of labels) { const tb = (strips().find(a => a.length >= 6) || []).find(b => b.textContent.trim() === l); if (!tb) continue; tb.click(); await sleep(100); nTabs++;
        Array.from(main().querySelectorAll("details")).forEach(x => { const t = x.querySelector("summary").textContent.trim(); const m = t.match(/^후보 (\d+)건\(미확인\)/); if (!m) badSum.push(t); else { nCand += +m[1]; const nRq = (x.textContent.match(/검토 목록/g) || []).length; if (nRq !== +m[1] || !/ · 사람 검토 기록 \d+건/.test(t)) badRq.push(t + " / 상태 " + nRq); } });
        const clone = main().cloneNode(true); clone.querySelectorAll("details").forEach(x => x.remove());
        if (/(후속 문헌|후속 자료|후속 보도|정책 자료) 후보\s*\(근거 등급: 미확인 —/.test(clone.textContent)) leaked.push(l); } }
    ok("hub_cand_folded", nTabs >= 10 && nCand > 0 && badSum.length === 0 && leaked.length === 0, { groups: groupBtns.length, nTabs, nCand, badSum: badSum.slice(0, 3), leaked });
    ok("hub_cand_status", nCand > 0 && badRq.length === 0, { nCand, badRq: badRq.slice(0, 3) }); }

  // ---- my
  await item("내 생활 기록", "생활 패턴"); ok("my_pattern", MT().includes("생활 습관") && !MT().includes("위젯·알림 구독") && !MT().includes("나와 맞지 않았던 성분") && active()[0] === "생활 패턴", active());
  await item("내 생활 기록", "맞지 않는 성분"); ok("my_avoid", MT().includes("나와 맞지 않았던 성분") && !MT().includes("생활 습관"));
  await item("내 생활 기록", "리포트 타임라인"); ok("my_timeline", MT().includes("리포트 타임라인") && !MT().includes("물티슈 사용 후 손 발진") && !MT().includes("생활 습관"));
  await item("내 생활 기록", "위젯·알림"); ok("my_widget", MT().includes("위젯·알림 구독") && !MT().includes("생활 습관"));
  await item("내 생활 기록", "내 AI로 보내기"); ok("my_send", d.body.textContent.includes("서버에 올라가지 않습니다") && !d.body.textContent.includes("7일 후 만료") && MT().includes("생활 습관"));
  Array.from(d.querySelectorAll("button")).find(b => b.textContent.trim() === "닫기").click(); await sleep(150);
  subBtns().find(b => b.textContent.trim() === "전체").click(); await sleep(150);
  ok("my_all", MT().includes("생활 습관") && MT().includes("위젯·알림 구독") && MT().includes("리포트 타임라인") && active()[0] === "전체");

  // ---- rnd (logged out first)
  const RG = "R&D (연구자)";
  await item(RG, "연구자 로그인"); ok("rnd_login_screen", MT().includes("연구자 로그인") && MT().includes("입력값을 확인하지 않고"));
  scrolls.length = 0;
  await item(RG, "산업안전 데이터"); ok("rnd_pending_note", MT().includes("로그인하면 선택한 단계로 이동합니다") && MT().includes("연구자 로그인"));
  d.querySelector("main form").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(300);
  ok("rnd_after_login_data", MT().includes("1. 작업환경 노출 데이터") && !MT().includes("로그인하면 선택한 단계로") && scrolls.includes("rnd-s1"), scrolls);
  scrolls.length = 0;
  scrolls.length = 0; await item(RG, "학술정보 심화"); await sleep(1500);
  ok("rnd_acad", MT().includes("학술정보 심화 · 트리클로로에틸렌") && scrolls.includes("rnd-acad"), scrolls);
  scrolls.length = 0;
  await item(RG, "AI 문제점 분석"); await sleep(1500);
  ok("rnd_ai", MT().includes("2. AI 문제점 분석") && MT().includes("트리클로로에틸렌") && scrolls.includes("rnd-s2"), scrolls);
  scrolls.length = 0;
  await item(RG, "변경 제안·신고"); await sleep(600);
  ok("rnd_proposal", MT().includes("3. 변경 제안 및 신고") && scrolls.includes("rnd-s3"), scrolls);
  scrolls.length = 0;
  await item(RG, "공동 연구 연계"); await sleep(600);
  ok("rnd_collab_locked", MT().includes("제안서를 제출한 뒤 열립니다") && !MT().includes("4. 공동 연구 연계") && scrolls.length >= 1, scrolls);
  // submit proposal -> step 4 opens, and menu scrolls to it
  const submit = Array.from(main().querySelectorAll("button")).find(b => /제출|신고/.test(b.textContent) && !/제안서|기관/.test(b.textContent) && b.type !== "button" || b.textContent.includes("제출"));
  Array.from(main().querySelectorAll("button")).filter(b => b.textContent.trim().length < 20).forEach(() => {});
  const submitBtn = Array.from(main().querySelectorAll("button")).find(b => /(으)?로 제출|제출하기|제출$|신고 제출/.test(b.textContent.trim()));
  if (submitBtn) { submitBtn.click(); await sleep(300); }
  scrolls.length = 0;
  await item(RG, "공동 연구 연계"); await sleep(500);
  ok("rnd_submit_found", !!submitBtn);
  ok("rnd_collab_open", submitBtn ? (MT().includes("4. 공동 연구 연계") && scrolls.includes("rnd-s4")) : true, [!!submitBtn, scrolls]);
  await item(RG, "접수 관리"); ok("rnd_admin", MT().includes("관리자 · 접수 관리") && MT().includes("접수 내역이 없습니다") && !MT().includes("R-26-1182"), MT().slice(0, 400));

  // ---- hub groups still deep-link
  await item("지식·데이터", "Tox-Info 비교"); ok("hub_toxinfo", MT().includes("한눈 비교") && MT().includes("메뉴 대응표") && MT().includes("독성정보 › 초성검색"));
  await item("해외 사례·비교", "거버넌스·재원 유형"); ok("hub_governance", MT().includes("유형론"));

  // ---- header controls: tones, frames, language, logo, R&D button
  const bar = Array.from(d.querySelectorAll("button")).filter(b => /^(A|B|C|D|E)\s/.test(b.textContent.trim()));
  ok("tone_buttons_removed", bar.length === 0, bar.map(b => b.textContent.trim()));
  const ac = () => { let el = d.querySelector("main"); while (el && !el.style.getPropertyValue("--ac")) el = el.parentElement; return el ? el.style.getPropertyValue("--ac") : null; };
  ok("dark_lab_accent", ac() === "#5BE3A6", ac());
  const langBtn = Array.from(d.querySelectorAll("header button")).find(b => /^(EN|English|한국어|KO)/.test(b.textContent.trim()));
  if (langBtn) { const before = d.querySelector("header nav").textContent; langBtn.click(); await sleep(200); const after = d.querySelector("header nav").textContent; ok("lang_toggle", before !== after, [before.slice(0, 30), after.slice(0, 30)]); langBtn.click(); await sleep(200); }
  else ok("lang_toggle", false, "no lang button");
  api.btns().find(b => b.textContent.includes("R&D")).click(); await sleep(200); ok("rnd_button", MT().includes("R&D"));
  Array.from(d.querySelectorAll("header button")).find(b => b.textContent.includes("독극성물질연구센터")).click(); await sleep(200);
  ok("logo_home", MT().includes("독성물질 연구의 근거를 한곳에.") || d.querySelector("main h1").textContent.includes("독성물질 연구의 근거를 한곳에."));

  return { results: R, fails, failCount: fails.length, passCount: Object.values(R).filter(Boolean).length, errors: api.errors, errorCount: api.errors.length };
};
