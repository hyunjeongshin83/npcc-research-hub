// Rewrites `const NEWS=[...]` in src/site.dc.html from data/news.json (the single source of truth for the news list).
// Item: {tag:"공지"|"보도"|"세미나", title, date:"YYYY.MM.DD", src, url:"https://..."}
const { p, fs } = require("./lib");
const fail = (m) => { console.error("NEWS FAILED: " + m); process.exit(1); };
let items; try { items = JSON.parse(fs.readFileSync(p("data/news.json"), "utf8").replace(/^\uFEFF/, "")); } catch (e) { fail("data/news.json: " + e.message); }
if (!Array.isArray(items)) fail("news.json must be an array");
const TAGS = ["공지", "보도", "세미나"]; const seen = new Set();
for (const [k, it] of items.entries()) {
  const where = "item " + k + " (" + (it && it.title) + ")";
  for (const f of ["tag", "title", "date", "src", "url"]) if (typeof it[f] !== "string" || !it[f].trim()) fail(where + ": missing " + f);
  if (!TAGS.includes(it.tag)) fail(where + ": tag must be one of " + TAGS.join("/"));
  if (!/^\d{4}\.\d{2}\.\d{2}$/.test(it.date)) fail(where + ": date must be YYYY.MM.DD");
  if (!/^https:\/\//.test(it.url)) fail(where + ": url must start with https://");
  if (seen.has(it.url)) fail(where + ": duplicate url"); seen.add(it.url);
  for (const f of ["title", "src", "url"]) if (/[<>{}]|\u2028|\u2029/.test(it[f])) fail(where + ": " + f + " contains <, >, { or } (not allowed)");
  if (it.title.length > 140) fail(where + ": title longer than 140 chars");
}
items.sort((a, b) => b.date.localeCompare(a.date));
const file = p("src/site.dc.html"); let s = fs.readFileSync(file, "utf8");
const re = /const NEWS=\[[\s\S]*?\];/g; const m = s.match(re);
if (!m || m.length !== 1) fail("expected exactly one `const NEWS=[...];` in src/site.dc.html, found " + (m && m.length));
s = s.replace(re, () => "const NEWS=" + JSON.stringify(items) + ";");
fs.writeFileSync(file, s, "utf8");
console.log("NEWS updated: " + items.length + " items; newest " + (items[0] && items[0].date));