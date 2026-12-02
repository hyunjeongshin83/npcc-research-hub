// Checks every URL in data/news.json. A 403/429 from a news site often means "blocks bots", not "dead": review by hand before removing.
const { p, fs } = require("./lib");
const items = JSON.parse(fs.readFileSync(p("data/news.json"), "utf8").replace(/^\uFEFF/, ""));
(async () => {
  const rep = [];
  for (const it of items) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 20000); let status = 0, note = "";
    try { const r = await fetch(it.url, { redirect: "follow", signal: ac.signal, headers: { "User-Agent": "npcc-link-check" } }); status = r.status; } catch (e) { note = String(e.message || e).slice(0, 80); }
    clearTimeout(t); rep.push({ date: it.date, src: it.src, url: it.url, status, note });
    console.log((status >= 200 && status < 400 ? "OK   " : "CHECK") + " " + status + " " + it.src + " " + it.url + " " + note);
  }
  fs.mkdirSync(p("reports"), { recursive: true });
  fs.writeFileSync(p("reports/link_report.json"), JSON.stringify({ at: new Date().toISOString(), rep }, null, 1));
  if (rep.some((r) => !(r.status >= 200 && r.status < 400))) process.exitCode = 1;
})();