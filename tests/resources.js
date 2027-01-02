// jsdom 의 하위 자원 불러오기를 시험용으로 바꾼다. jsdom 24 는 ResourceLoader, jsdom 31 부터는 requestInterceptor 를 쓴다.
// LOCAL 에 있는 CDN 주소는 node_modules 안 파일로, file: 은 디스크에서 읽고, 나머지는 빈 응답(오프라인 시험).
const fs = require("fs"), url = require("url"), jsdom = require("jsdom");
function readLocal(u, LOCAL) {
  if (LOCAL[u]) return fs.readFileSync(LOCAL[u]);
  if (u.startsWith("file:")) return fs.readFileSync(url.fileURLToPath(u.split("#")[0].split("?")[0]));
  return null;
}
function makeResources(LOCAL, onExternal) {
  if (typeof jsdom.ResourceLoader === "function") {
    class Loader extends jsdom.ResourceLoader {
      fetch(u, options) {
        if (LOCAL[u]) return Promise.resolve(fs.readFileSync(LOCAL[u]));
        if (u.startsWith("file:")) return super.fetch(u, options);
        if (onExternal) onExternal(u);
        return Promise.resolve(Buffer.from(""));
      }
    }
    return new Loader();
  }
  return {
    interceptors: [jsdom.requestInterceptor((request) => {
      const u = request.url; let body = null;
      try { body = readLocal(u, LOCAL); } catch (e) { return new Response("", { status: 404 }); }
      if (body === null) { if (onExternal) onExternal(u); body = Buffer.from(""); }
      const type = /\.m?js(?:[?#]|$)/.test(u) ? "application/javascript" : /\.css(?:[?#]|$)/.test(u) ? "text/css" : /\.json(?:[?#]|$)/.test(u) ? "application/json" : /\.html?(?:[?#]|$)/.test(u) ? "text/html" : "application/octet-stream";
      return new Response(body, { status: 200, headers: { "Content-Type": type } });
    })],
  };
}
module.exports = { makeResources };
