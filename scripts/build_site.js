// Build dist/index.html = src/index.head.html (runtime + <head>, ends with </head>) + body of src/site.dc.html
// The design source has the same body as index.html. Guards against the "runtime JS shown as text" bug:
// the dc runtime re-fetches the page and takes the FIRST <x-dc> in the raw HTML, so the inlined runtime
// must not contain a raw "<x-dc" / "</x-dc" (they are written as <x-\x64c in src/index.head.html).
const { p, fs, gitBlobSha, sha256 } = require("./lib");
const fail = (m) => { console.error("BUILD FAILED: " + m); process.exit(1); };
// 파일을 내려받아 더블클릭으로 열면(file:) 브라우저가 json 읽기를 막는다 → 같은 내용을 <script> 로 읽는 짝 파일을 만든다
const twin = (j, name, key) => { const t = fs.readFileSync(p(j), "utf8").replace(/^\uFEFF/, ""); fs.writeFileSync(p("dist/" + name + ".js"), "window." + key + "=" + t.trim() + ";\n", "utf8"); };
const head = fs.readFileSync(p("src/index.head.html"), "utf8");
const dc = fs.readFileSync(p("src/site.dc.html"), "utf8");
if (!head.endsWith("</head>")) fail("src/index.head.html must end exactly with </head>");
const i = dc.indexOf("</head>"); if (i < 0) fail("</head> not found in src/site.dc.html");
const out = head + dc.slice(i + "</head>".length);
const opens = [...out.matchAll(/<x-dc(?:\s[^>]*)?>/g)];
if (opens.length !== 1) fail("expected exactly one <x-dc> in the page, found " + opens.length);
if (opens[0].index < head.length) fail("raw <x-dc> found inside the head/runtime (escape it as <x-\\x64c)");
if ((out.match(/<\/x-dc>/g) || []).length !== 1) fail("expected exactly one </x-dc>");
if (/<x-dc/.test(head) || /<\/x-dc/.test(head)) fail("raw x-dc text in head");
const m = out.match(/<title>([^<]*)<\/title>/); if (!m) fail("<title> missing");
fs.mkdirSync(p("dist"), { recursive: true });
fs.writeFileSync(p("dist/index.html"), out, "utf8");
const buf = Buffer.from(out, "utf8");
console.log(JSON.stringify({ file: "dist/index.html", bytes: buf.length, gitBlobSha: gitBlobSha(buf), sha256: sha256(buf), title: m[1] }, null, 1));

// Mobile edition (m/index.html): same page, forced 400px mobile layout, no phone auto-redirect.
const redirRe = /<script id="npcc-redirect">[\s\S]*?<\/script>\r?\n?/;
if (!redirRe.test(out)) fail("npcc-redirect script missing from head");
const mob = out.replace(redirRe, '<script>window.NPCC_EDITION="mobile"</script>\n');
if ((mob.match(/<x-dc(?:\s[^>]*)?>/g) || []).length !== 1) fail("mobile edition must contain exactly one <x-dc>");
fs.mkdirSync(p("dist/m"), { recursive: true });
fs.writeFileSync(p("dist/m/index.html"), mob, "utf8");
console.log("mobile edition: dist/m/index.html " + Buffer.byteLength(mob, "utf8") + " bytes");
// 연구 지식 목록(사례·국가·AI 근거·문헌·자료의 rows)은 첫 화면을 가볍게 하려고 따로 두고 나중에 읽는다
if (!fs.existsSync(p("data/xd_rows.json"))) fail("data/xd_rows.json missing");
try { JSON.parse(fs.readFileSync(p("data/xd_rows.json"), "utf8").replace(/^\uFEFF/, "")); } catch (e) { fail("data/xd_rows.json is not valid JSON"); }
fs.copyFileSync(p("data/xd_rows.json"), p("dist/xd_rows.json"));
// 연구 지식 탭 본문(sections)도 따로 두고 연 뒤에 읽는다. 탭마다 하나씩 있어야 한다
let hubS; try { hubS = JSON.parse(fs.readFileSync(p("data/hub_sections.json"), "utf8").replace(/^\uFEFF/, "")); } catch (e) { fail("data/hub_sections.json missing or not valid JSON"); }
{ const hl = dc.split(/\r?\n/).find((l) => l.startsWith("const HUBG=")); if (!hl) fail("const HUBG line missing");
  const hubG = JSON.parse(hl.slice("const HUBG=".length).replace(/;\s*$/, ""));
  const ids = hubG.flatMap((g) => g.tabs.map((t) => t.id)); const miss = ids.filter((id) => !Array.isArray(hubS[id]));
  if (miss.length) fail("hub_sections.json has no sections for tab(s): " + miss.join(", "));
  if (hubG.some((g) => g.tabs.some((t) => t.sections))) fail("HUBG tabs must not carry sections; keep them in data/hub_sections.json");
  if (/<\/script/i.test(fs.readFileSync(p("data/hub_sections.json"), "utf8"))) fail("hub_sections.json must not contain </script"); }
fs.copyFileSync(p("data/hub_sections.json"), p("dist/hub_sections.json"));
twin("data/hub_sections.json", "hub_sections", "NPCC_HUB_SECTIONS");
console.log("hub tab sections: dist/hub_sections.json " + fs.statSync(p("dist/hub_sections.json")).size + " bytes");
twin("data/xd_rows.json", "xd_rows", "NPCC_XD_ROWS");
console.log("research lists: dist/xd_rows.json " + fs.statSync(p("dist/xd_rows.json")).size + " bytes");
