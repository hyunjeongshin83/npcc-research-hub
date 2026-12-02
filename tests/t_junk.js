
module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = [];
  const ok = (n, c, info) => { R[n] = !!c; if (!c) fails.push(n + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 300) : "")); };
  await sleep(1800);
  const body = d.body.textContent;
  const root = d.getElementById("dc-root");
  const first = root ? root.textContent.replace(/\s+/g, " ").slice(0, 160) : "";
  ok("no_runtime_source_text_on_page", !/Design Component|sibling fetch|updateHtml|adoptParsed|sc-camel/.test(body), first);
  ok("page_starts_with_header_not_code", !!root && !/^\s*(block|function|const|let|var)\b/.test(root.textContent.trim()), first);
  ok("header_brand_present", !!d.querySelector("header") && d.querySelector("header").textContent.includes("독극성물질연구센터"));
  ok("hero_title", !!d.querySelector("main h1") && d.querySelector("main h1").textContent.includes("독성물질 연구의 근거를 한곳에"));
  return { results: R, fails, failCount: fails.length, passCount: Object.values(R).filter(v => v === true).length, firstText: first, errors: api.errors, errorCount: api.errors.length };
};
