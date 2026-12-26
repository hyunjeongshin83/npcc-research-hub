// 연구 지식 탭 본문(hub_sections.json)을 받기 전에 탭을 열어도, 받은 뒤에는 본문이 채워지는지 본다.
// XDDELAY(ms) 만큼 받기를 늦추는 것은 run.js 가 맡는다.
module.exports = async (api) => {
  const { d, w, sleep } = api; const R = {}; const fails = [];
  const ok = (n, c, info) => { R[n] = !!c; if (!c) fails.push(n + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 300) : "")); };
  const main = () => d.querySelector("main");
  const MT = () => main().textContent.replace(/\s+/g, " ");
  const subBtns = () => { const n = d.querySelector('nav[aria-label="하위 메뉴"]'); return n ? Array.from(n.querySelectorAll("button")) : []; };
  const active = () => subBtns().filter(b => b.getAttribute("aria-current") === "page").map(b => b.textContent.trim());
  const scrolls = []; w.Element.prototype.scrollIntoView = function () { scrolls.push(this.id); };
  const popEl = () => Array.from(d.querySelector('header').children).find(c => /absolute/.test(c.getAttribute('style') || '')) || null;
  const openMenu = async () => { const b = api.btns().find(x => x.textContent.includes("전체메뉴")); b.click(); await sleep(150); };
  const col = (label) => { const pop = popEl(); return Array.from(pop.querySelectorAll("button")).find(b => b.textContent.trim() === label && b.parentElement.querySelectorAll("button").length > 1).parentElement; };
  const item = async (group, label) => { await openMenu(); const c = col(group); const b = Array.from(c.querySelectorAll("button")).find(x => x.textContent.trim() === label); if (!b) throw new Error("no item " + group + "/" + label); b.click(); await sleep(250); };
  await item("해외 사례·비교", "거버넌스·재원 유형");
  ok("loading_first", MT().includes("자세한 내용을 읽는 중") && !MT().includes("유형론"), MT().slice(0, 200));
  await sleep(Number(process.env.XDDELAY || 1500) + 1200);
  ok("filled_after", MT().includes("유형론") && !MT().includes("자세한 내용을 읽는 중"), MT().slice(0, 200));
  return { passCount: Object.values(R).filter(Boolean).length, failCount: fails.length, fails, R };
};
