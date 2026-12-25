// 연구 지식 목록(xd_rows.json)을 받기 전에 레퍼런스 카드를 만들었어도, 받은 뒤에는 결과로 바뀌는지 본다.
// XDDELAY(ms) 만큼 목록 받기를 늦추는 것은 run.js 가 맡는다.
module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = [];
  const ok = (n, c, info) => { R[n] = !!c; if (!c) fails.push(n + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 300) : "")); };
  const main = () => d.querySelector("main");
  const setV = (el, v) => { const s = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, "value").set; s.call(el, v); el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const cards = () => Array.from(main().querySelectorAll("article"));
  const kick = c => c.querySelector("span").textContent.trim();
  const refCard = () => cards().find(c => kick(c).startsWith("REFERENCES"));
  await api.click("연구원", main()); await sleep(250);
  const f = Array.from(main().querySelectorAll("form")).find(x => x.querySelector("input")); setV(f.querySelector("input"), "QSAR 검증 문헌");
  f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await sleep(400);
  const before = refCard();
  ok("loading_first", before && /읽는 중/.test(before.textContent), before && before.textContent.slice(0, 120));
  await sleep(Number(process.env.XDDELAY || 1500) + 1200);
  const after = refCard();
  ok("filled_after", after && /건 일치/.test(kick(after)) && !/읽는 중/.test(after.textContent), after && after.textContent.slice(0, 160));
  return { passCount: Object.values(R).filter(Boolean).length, failCount: fails.length, fails, R };
};
