module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = []; const info = {};
  const fsx = require("fs"), pathx = require("path");
  const DATA_DIR = process.env.NPCC_DATA_DIR || pathx.join(__dirname, "..", "data");
  const readJ = (f, dflt) => { try { return JSON.parse(fsx.readFileSync(pathx.join(DATA_DIR, f), "utf8").replace(/^\uFEFF/, "")); } catch (e) { return dflt; } };
  const NEWSJ = readJ("news.json", [{ tag: "세미나", src: "국회입법조사처 세미나·간담회 자료" }, { tag: "보도", src: "헬스경향" }, { tag: "보도" }, { tag: "보도" }, { tag: "보도" }, { tag: "보도", src: "후생신보" }, { tag: "세미나", src: "서울신문 (보도 2021.08.25)" }]);
  const cntN = (tag) => NEWSJ.filter(n => !tag || n.tag === tag).length;
  const firstSrc = (tag) => (NEWSJ.find(n => n.tag === tag && n.src) || {}).src;
  const PAP = readJ("papers.json", []); const AREAS = readJ("areas.json", []);
  const AREA_MARK = AREAS.length ? AREAS[0].title : "연구 분야 문안 준비 중";
  const resOk = (t, MTf) => { const rows = PAP.filter(p => (p.t || ({ "논문": "research", "연구과제": "project", "데이터": "data" })[p.type]) === t); return rows.length === 0 ? MTf().includes("등록된 연구 성과가 아직 없습니다") : rows.every(p => MTf().includes(p.title)); };
  const ok = (n, c, i) => { R[n] = !!c; if (!c) fails.push(n + (i !== undefined ? " :: " + JSON.stringify(i).slice(0, 300) : "")); };
  w.Element.prototype.scrollIntoView = function () {};
  await sleep(1800);
  const main = () => d.querySelector("main");
  const MT = () => main().textContent.replace(/\s+/g, " ");
  const BT = () => d.body.textContent.replace(/\s+/g, " ");
  const popEl = () => Array.from(d.querySelector("header").children).find(c => /absolute/.test(c.getAttribute("style") || "")) || null;
  const openMenu = async () => { const b = api.btns().find(x => x.textContent.includes("전체메뉴")); b.click(); await sleep(150); };
  const col = (label) => { const pop = popEl(); return Array.from(pop.querySelectorAll("button")).find(b => b.textContent.trim() === label && b.parentElement.querySelectorAll("button").length > 1).parentElement; };
  const item = async (group, label) => { await openMenu(); const c = col(group); const b = Array.from(c.querySelectorAll("button")).find(x => x.textContent.trim() === label); if (!b) throw new Error("no item " + group + "/" + label); b.click(); await sleep(250); };
  const setV = (el, v) => { const s = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new w.Event("change", { bubbles: true })); el.dispatchEvent(new w.Event("input", { bubbles: true })); };

  // ---- dark lab only, no tone bar
  const rootEl = Array.from(d.querySelectorAll("div")).find(e => e.style && e.style.getPropertyValue("--bg"));
  ok("dark_root_vars", !!rootEl && rootEl.style.getPropertyValue("--bg") === "#0F1412" && rootEl.style.getPropertyValue("--ac") === "#7FD6A8", rootEl && rootEl.style.getPropertyValue("--bg"));
  const bt = BT();
  const pre = d.body.textContent.split(d.querySelector("header").textContent.trim().slice(0, 12))[0];
  ok("no_tone_bar_text_above_header", !/시안|D 그린\+블루|A 클리니컬|B 에디토리얼|C 다크 랩|E 블루\+그린|모바일 400px|반응형/.test(pre), pre.slice(0, 120));
  ok("no_tone_buttons", !api.btns().some(b => /^(D|A|B|C|E) /.test(b.textContent.trim()) || b.textContent.trim() === "반응형"));
  ok("page_starts_with_emergency_bar", /^\s*생명이 위급하면 즉시 119/.test(d.body.textContent.trim()), d.body.textContent.trim().slice(0, 40));
  const hdr = d.querySelector("header");
  const row = Array.from(hdr.children).find(c => c.tagName === "DIV" && c.querySelector("button"));
  info.widthAtStart = w.innerWidth;
  ok("header_desktop_row_single_line", !!row && !/flex-wrap:\s*wrap/.test(row.getAttribute("style") || ""), row && row.getAttribute("style"));
  // narrow screen (400px): header row must wrap and the brand button must be allowed to shrink
  w.innerWidth = 400; w.dispatchEvent(new w.Event("resize")); await sleep(400);
  const row2 = Array.from(d.querySelector("header").children).find(c => c.tagName === "DIV" && c.querySelector("button"));
  const home = d.querySelector("header button[aria-label]");
  ok("header_row_wraps_on_narrow", !!row2 && /flex-wrap:\s*wrap/.test(row2.getAttribute("style") || ""), row2 && row2.getAttribute("style"));
  ok("brand_button_can_shrink", !!home && /min-width:\s*0/.test(home.getAttribute("style") || ""), home && home.getAttribute("style"));
  const rg = Array.from(row2.children).find(c => c.querySelector && /EN|한/.test(c.textContent) && c.querySelectorAll("button").length >= 2);
  ok("header_right_group_wraps_on_narrow", !!rg && /flex-wrap:\s*wrap/.test(rg.getAttribute("style") || ""), rg && rg.getAttribute("style"));
  ok("narrow_all_header_buttons_present", ["전체메뉴", "R&D"].every(x => Array.from(d.querySelector("header").querySelectorAll("button")).some(b => b.textContent.includes(x))));
  w.innerWidth = 1280; w.dispatchEvent(new w.Event("resize")); await sleep(300);

  // ---- news: real items with outbound links, no sample note
  await item("공지·소식", "언론 보도");
  ok("news_real_press", (!firstSrc("보도") || MT().includes(firstSrc("보도"))) && !/샘플|예시/.test(MT()), MT().slice(0, 200));
  const links = Array.from(main().querySelectorAll("a[href]")).map(a => ({ h: a.getAttribute("href"), t: a.getAttribute("target"), r: a.getAttribute("rel") }));
  ok("news_links_https_blank_noopener", links.length === cntN("보도") && links.every(l => /^https?:\/\//.test(l.h) && l.t === "_blank" && /noopener/.test(l.r || "")), links);
  await item("공지·소식", "공지사항"); ok("news_center_notices_empty_state", (cntN("공지") > 0 || MT().includes("아직 게시된 센터 공지가 없습니다")) && (!firstSrc("보도") || !MT().includes(firstSrc("보도"))), MT().slice(0, 160));
  await item("공지·소식", "세미나"); ok("news_seminar", !firstSrc("세미나") || MT().includes(firstSrc("세미나")), MT().slice(0, 200));

  // ---- research / about: no sample items
  await item("연구 성과", "논문"); ok("research_empty_state", resOk("research", MT) && !/샘플|예시 학술지/.test(MT()), MT().slice(0, 200));
  await item("센터 소개", "센터 소개"); ok("about_no_sample_text", MT().includes("방준석") && !/프로토타입|예시|생활화학제품 위해성 평가/.test(MT()), MT().slice(0, 220));

  // ---- stats: public figures with sources
  await item("통계", "상담 연령대"); ok("stats_public_age", MT().includes("77.5%") && MT().includes("이 센터의 접수 통계는 접수 개시 후 게시") && !/1,284|예시/.test(MT()), MT().slice(0, 220));
  await item("통계", "원인 물질"); ok("stats_public_cats", MT().includes("치료 약물") && MT().includes("56.6%") && MT().includes("출처: 한국일보"), MT().slice(0, 220));

  // ---- report: honest about no server
  await item("신고·상담", "중독 사고 신고"); ok("report_notice_no_server", MT().includes("접수 서버가 아직 연결되어 있지 않습니다"), MT().slice(0, 200));
  const form = main().querySelector("form"); ok("report_form_present", !!form);
  if (form) { form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(250); }
  ok("report_after_submit_honest", MT().includes("아직 전송되지 않았습니다") && MT().includes("119") && !/접수번호|연락드립니다|R-26-/.test(MT()), MT().slice(0, 260));

  // ---- my record: empty, local-only notice, add item persists
  await item("내 생활 기록", "생활 패턴");
  ok("my_empty_no_sample", !/주방 세제|초음파 가습기|헤어 염색약|손등 접촉 피부염|물티슈/.test(MT()), MT().slice(0, 200));
  ok("my_local_only_notice", MT().includes("이 브라우저(이 기기)에만 저장되며 서버로 전송되지 않습니다"));
  const inp = Array.from(main().querySelectorAll("input")).find(i => /제품 추가/.test(i.getAttribute("placeholder") || ""));
  ok("my_product_input", !!inp);
  if (inp) { setV(inp, "시험용 제품"); await sleep(120); const f = inp.closest("form"); f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(300); }
  ok("my_product_added", MT().includes("시험용 제품"), MT().slice(0, 200));
  let ls = null; try { ls = w.localStorage.getItem("npcc_my"); } catch (e) { info.localStorage = "unavailable: " + String(e).slice(0, 80); }
  if (ls !== null) ok("my_saved_in_localStorage", /시험용 제품/.test(ls), ls); else info.localStorageNote = "skipped (no localStorage in this harness)";
  // share modal: no fake link
  const sendBtn = api.btns().find(b => /내 AI로 보내기|Send to my AI/.test(b.textContent)); if (sendBtn) { sendBtn.click(); await sleep(200); }
  ok("share_modal_no_fake_link", !/toxcenter\.sookmyung|7일 후 만료/.test(BT()), BT().slice(-200));
  return { results: R, fails, failCount: fails.length, passCount: Object.values(R).filter(v => v === true).length, info, errors: api.errors, errorCount: api.errors.length };
};
