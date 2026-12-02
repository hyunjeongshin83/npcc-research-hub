// Build dist/index.html = src/index.head.html (runtime + <head>, ends with </head>) + body of src/site.dc.html
// The design source has the same body as index.html. Guards against the "runtime JS shown as text" bug:
// the dc runtime re-fetches the page and takes the FIRST <x-dc> in the raw HTML, so the inlined runtime
// must not contain a raw "<x-dc" / "</x-dc" (they are written as <x-\x64c in src/index.head.html).
const { p, fs, gitBlobSha, sha256 } = require("./lib");
const fail = (m) => { console.error("BUILD FAILED: " + m); process.exit(1); };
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