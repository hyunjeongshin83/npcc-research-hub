// Guard against fake/sample content in the built page (UI text, not the research-hub literature rows).
// Prints each risky pattern with a short context. Review the list; `--strict` exits 1 if any "must be zero" pattern is found.
const { p, fs } = require("./lib");
const t = fs.readFileSync(p("dist/index.html"), "utf8"); const body = t.slice(t.indexOf("</head>"));
const MUST_ZERO = [/R-26-\d+/g, /P-26-\d+/g, /toxcenter\.sookmyung/g, /목록은 샘플 데이터/g, /프로토타입용 예시/g, /Prototype · Sample/g, /접수되었습니다/g, /담당 연구원이 검토 후 연락/g];
const REVIEW = [/샘플/g, /\(예시\)/g, /예시 데이터/g, /프로토타입/g, /시안/g];
let bad = 0; const ctx = (re) => { const o = []; let m; while ((m = re.exec(body)) && o.length < 6) o.push(body.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, " ")); return o; };
console.log("== must be zero =="); for (const re of MUST_ZERO) { const n = (body.match(re) || []).length; if (n) bad++; console.log((n ? "FOUND " : "ok    ") + re.source + " x" + n); if (n) ctx(re).forEach((c) => console.log("    " + c)); }
console.log("\n== review (research-hub text may legitimately contain some) =="); for (const re of REVIEW) { const n = (body.match(re) || []).length; console.log(re.source + " x" + n); }
if (process.argv.includes("--strict") && bad) process.exit(1);