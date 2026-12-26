
const fs = require("fs"), path = require("path");
const { JSDOM, ResourceLoader, VirtualConsole } = require("jsdom");
const htmlPath = path.resolve(process.argv[2]); const script = process.argv[3] ? require(path.resolve(process.argv[3])) : null;
const NM = path.join(__dirname, "node_modules");
const LOCAL = {}; const LOCAL_OLD = {
  "https://unpkg.com/react@18.3.1/umd/react.production.min.js": path.join(NM, "react/umd/react.production.min.js"),
  "https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js": path.join(NM, "react-dom/umd/react-dom.production.min.js"),
  "https://unpkg.com/@babel/standalone@7.29.0/babel.min.js": path.join(NM, "@babel/standalone/babel.min.js"),
};
class Loader extends ResourceLoader {
  fetch(url, options) {
    if (LOCAL[url]) return Promise.resolve(fs.readFileSync(LOCAL[url]));
    if (url.startsWith("file:")) return super.fetch(url, options);
    process.stderr.write('EXT '+url+'\n'); return Promise.resolve(Buffer.from(""));  // fonts/css from CDN are ignored offline
  }
}
const errors = [], logs = [];
const vc = new VirtualConsole();
vc.on("jsdomError", e => errors.push("jsdomError: " + (e.detail && e.detail.message || e.message || e).toString().slice(0, 300)));
vc.on("error", (...a) => errors.push("console.error: " + a.map(String).join(" ").slice(0, 400)));
vc.on("warn", (...a) => logs.push("warn: " + a.map(String).join(" ").slice(0, 200)));
(async () => {
  const dom = await JSDOM.fromFile(htmlPath, { runScripts: "dangerously", resources: new Loader(), pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.fetch = async (u) => { if (process.env.NOFETCH) return { ok:false, status:0, text: async()=>'' }; process.stderr.write('FETCHCALL '+String(u).slice(0,120)+'\n'); const s = String(u); const jm = /(?:^|\/)(xd_rows|hub_sections)\.json(?:\?|$)/.exec(s.split('#')[0]); if (jm) { if (process.env.NOFETCH) return { ok:false, status:0, text: async()=>'' }; const txt = fs.readFileSync(path.join(path.dirname(htmlPath), jm[1] + '.json'), 'utf8'); return { ok: true, status: 200, text: async () => txt, json: async () => JSON.parse(txt) }; } if (s.startsWith('file:')) { const p = require('url').fileURLToPath(s.split('#')[0].split('?')[0]); return { ok: true, status: 200, text: async () => fs.readFileSync(p, 'utf8') }; } if (s.endsWith('substances_ext.json') && process.env.EXTJSON) { const txt = fs.readFileSync(process.env.EXTJSON, 'utf8'); return { ok: true, status: 200, text: async () => txt, json: async () => JSON.parse(txt) }; } return { ok: false, status: 404, text: async () => '' }; }; w.scrollTo = () => {}; w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {} })); w.innerWidth = 1280; } });
  const w = dom.window, d = w.document;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let booted = false; for (let i = 0; i < 150; i++) { const nb = d.querySelectorAll("header nav button"); if (nb.length > 3 && !d.body.textContent.includes("{{ n.label }}")) { booted = true; break; } await sleep(100); }
  if (!booted) errors.push("NOT BOOTED: raw template still visible after 15s");
  const T = () => d.body.textContent.replace(/\s+/g, " ");
  const btns = () => Array.from(d.querySelectorAll("button"));
  const api = {
    w, d, sleep, T, btns, errors, logs,
    async click(text, root) { const b = btns().find(x => (root ? root.contains(x) : true) && x.textContent.trim() === text); if (!b) throw new Error("button not found: " + text); b.click(); await sleep(120); },
    async clickIncludes(text) { const b = btns().find(x => x.textContent.includes(text)); if (!b) throw new Error("button(includes) not found: " + text); b.click(); await sleep(120); },
    navLabels() { return Array.from(d.querySelectorAll("header nav button")).map(b => b.textContent.trim()); },
    h1() { const h = d.querySelector("main h1"); return h ? h.textContent.trim() : null; },
  };
  let out = {};
  try { out = script ? await script(api) : { navLabels: api.navLabels(), h1: api.h1(), textLen: T().length }; }
  catch (e) { out = { testException: String(e && e.stack || e).slice(0, 800) }; }
  out.errors = errors.slice(0, 15); out.errorCount = errors.length;
  console.log(JSON.stringify(out, null, 1));
  try { w.close(); } catch (e) {} process.exit(0);
})();
