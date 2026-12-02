const http=require("http"),fs=require("fs"),path=require("path");
const ws=process.argv[2], html=process.argv[3], port=+process.argv[4]||8765;
const NM=path.join(ws,"dc_test","node_modules");
const MAP={"/vendor/react.js":path.join(NM,"react/umd/react.production.min.js"),"/vendor/react-dom.js":path.join(NM,"react-dom/umd/react-dom.production.min.js"),"/vendor/babel.js":path.join(NM,"@babel/standalone/babel.min.js")};
const harness=fs.readFileSync(path.join(ws,"dl_check","browser","harness.js"),"utf8");
let page=fs.readFileSync(html,"utf8")
 .split("https://unpkg.com/react@18.3.1/umd/react.production.min.js").join("/vendor/react.js")
 .split("https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js").join("/vendor/react-dom.js")
 .split("https://unpkg.com/@babel/standalone@7.29.0/babel.min.js").join("/vendor/babel.js");
const tag="<script>"+harness+"</script>";
const bi=page.lastIndexOf("</body>"); page = bi>=0 ? page.slice(0,bi)+tag+page.slice(bi) : page+tag;
http.createServer((req,res)=>{const u=req.url.split("?")[0];
  if(req.method==="POST"&&u==="/report"){let d="";req.on("data",c=>d+=c);req.on("end",()=>{try{const j=JSON.parse(d);fs.writeFileSync(path.join(ws,"dl_check","browser","shots2",(j.sc||"x")+"_"+(j.q||"")+".json"),JSON.stringify(j,null,1),"utf8")}catch(e){fs.writeFileSync(path.join(ws,"dl_check","browser","shots2","bad_report.txt"),String(e)+d.slice(0,500))}res.writeHead(200);res.end("ok")});return}
  if(u==="/m"){const qs=new URL(req.url,"http://x").searchParams;const w=+qs.get("w")||400,h=+qs.get("h")||2000,sc=qs.get("sc")||"home";res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});return res.end("<!doctype html><meta charset=utf-8><body style=\"margin:0;background:#888\"><iframe src=\"/?sc="+sc+"&q="+w+"\" style=\"border:0;width:"+w+"px;height:"+h+"px;display:block;background:#fff\"></iframe>")}
  if(MAP[u]){res.writeHead(200,{"Content-Type":"application/javascript"});return res.end(fs.readFileSync(MAP[u]))}
  if(u==="/"||u==="/index.html"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});return res.end(page)}
  res.writeHead(404);res.end("")}).listen(port,"127.0.0.1",()=>fs.writeFileSync(path.join(ws,"dl_check","browser","server.ready"),"ok"));