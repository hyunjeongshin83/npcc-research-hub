module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = [];
  const ok = (n, c, info) => { R[n] = !!c; if (!c) fails.push(n + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 300) : "")); };
  const FULL = "숙명여자대학교 독극성물질연구센터", FULL_EN = "Sookmyung Women's University Toxic Substance Research Center";
  await sleep(1800);
  // 보안 정책(CSP): 쪽 안에서 실행되는 스크립트마다 script-src 에 맞는 sha256 해시가 있어야 화면이 돈다(요즘 브라우저는 해시가 있으면 'unsafe-inline' 을 무시함).
  // src/index.head.html 의 런타임·React·이동 스크립트를 고치면 해시도 같이 바꿀 것. HTML 파서는 CRLF 를 LF 로 바꾼 뒤 해시한다.
  { const fs = require("fs"), cr = require("crypto"), path = require("path");
    for (const f of ["index.html", "m/index.html"]) {
      const h = fs.readFileSync(path.join(__dirname, "..", "dist", f), "utf8");
      const csp = (h.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1] || "";
      const ss = (csp.split(";").map(s => s.trim()).find(s => s.startsWith("script-src")) || "");
      const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/g; let m, miss = 0, n = 0;
      while ((m = re.exec(h))) { const a = m[1] || ""; if (/\bsrc=/.test(a) || /type="text\/x-dc"/.test(a)) continue; n++;
        if (!ss.includes("'sha256-" + cr.createHash("sha256").update(m[2].replace(/\r\n?/g, "\n"), "utf8").digest("base64") + "'")) miss++; }
      ok("csp_hash_" + f.replace(/\W/g, "_"), n > 0 && miss === 0, { file: f, scripts: n, missing: miss });
    } }
  const leafs = (el) => [...el.querySelectorAll("span")].filter(s => s.children.length === 0 && s.textContent.trim()).map(s => s.textContent.trim());
  ok("tab_title_full_name", d.title.startsWith(FULL), d.title);
  let hb = d.querySelector("header button[aria-label]");
  ok("home_button_aria_label_full", !!hb && hb.getAttribute("aria-label") === FULL, hb && hb.getAttribute("aria-label"));
  let lf = hb ? leafs(hb) : [];
  ok("lockup_order_univ_then_center", lf.length === 2 && lf[0] === "숙명여자대학교" && lf[1] === "독극성물질연구센터", lf);
  const tx = hb ? hb.textContent.replace(/\s+/g, "") : "";
  ok("lockup_reads_full_name", tx === FULL.replace(/\s+/g, ""), tx);
  const sp = hb ? [...hb.querySelectorAll("span")].filter(s => s.children.length === 0 && s.textContent.trim()) : [];
  ok("lockup_two_text_lines", sp.length === 2, sp.map(s => s.textContent));
  const en = [...d.querySelectorAll("header button")].find(b => b.textContent.trim() === "EN");
  ok("lang_button_found", !!en);
  if (en) {
    en.click(); await sleep(500);
    hb = d.querySelector("header button[aria-label]");
    ok("en_aria_label_full", !!hb && hb.getAttribute("aria-label") === FULL_EN, hb && hb.getAttribute("aria-label"));
    lf = hb ? leafs(hb) : [];
    ok("en_lockup_order", lf.length === 2 && lf[0] === "Sookmyung Women's University" && lf[1] === "Toxic Substance Research Center", lf);
    const ko = [...d.querySelectorAll("header button")].find(b => b.textContent.trim() === "한");
    if (ko) { ko.click(); await sleep(500); }
    hb = d.querySelector("header button[aria-label]");
    ok("back_to_ko_label", !!hb && hb.getAttribute("aria-label") === FULL, hb && hb.getAttribute("aria-label"));
  }
  const body = d.body.textContent.replace(/\s+/g, " ");
  const shortCtx = []; { const re = /(?<!숙명여자대학교 ?)독극성물질연구센터/g; let m; while ((m = re.exec(body))) shortCtx.push(body.slice(Math.max(0, m.index - 40), m.index + 30)); }
  const shortOnly = shortCtx.length;
  ok("home_has_full_name_in_hero", body.includes(FULL), body.slice(0, 80));
  return { results: R, fails, failCount: fails.length, passCount: Object.values(R).filter(v => v === true).length, info: { shortOnlyCountOnHome: shortOnly, shortCtx, title: d.title }, errors: api.errors, errorCount: api.errors.length };
};
