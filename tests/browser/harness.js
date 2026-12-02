(function(){
 var q=new URLSearchParams(location.search); var sc=q.get("sc")||"home"; var qq=q.get("q")||"";
 var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
 var rep={sc:sc,q:qq,innerWidth:innerWidth,innerHeight:innerHeight,dpr:devicePixelRatio,clicks:[],errors:[]};
 window.addEventListener("error",function(e){rep.errors.push(String(e.message).slice(0,200))});
 function find(t,ex){var bs=[].slice.call(document.querySelectorAll("button,a"));return bs.find(function(x){var s=x.textContent.trim().replace(/\s+/g," ");return ex?s===t:s.indexOf(t)>=0})}
 async function ct(t,ex){var b=find(t,ex);rep.clicks.push([t,!!b]);if(b){b.click();await sleep(350);return true}return false}
 async function waitFor(f,ms){var t0=Date.now();while(Date.now()-t0<ms){try{if(f())return true}catch(e){}await sleep(250)}return false}
 function main(){return document.querySelector("main")||document.body}
 function ovf(){var W=innerWidth,out=[];document.querySelectorAll("body *").forEach(function(e){var cs=getComputedStyle(e);if(cs.display==="none"||cs.visibility==="hidden")return;var r=e.getBoundingClientRect();if(r.width===0||r.height===0)return;if(r.right>W+1||r.left<-1){var p=e.parentElement,sc2=false;while(p&&p!==document.body){var c=getComputedStyle(p);if(/(auto|scroll|hidden)/.test(c.overflowX)){sc2=true;break}p=p.parentElement}if(!sc2)out.push({tag:e.tagName,txt:(e.textContent||"").trim().slice(0,40),l:Math.round(r.left),r:Math.round(r.right),w:Math.round(r.width)})}});return {innerWidth:W,scrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth,count:out.length,overflowing:out.slice(0,10)}}
 function taps(){var bs=[].slice.call(main().querySelectorAll("button,a")).filter(function(b){return b.getBoundingClientRect().height>0});var small=bs.filter(function(b){return b.getBoundingClientRect().height<32}).map(function(b){return {t:b.textContent.trim().slice(0,24),h:Math.round(b.getBoundingClientRect().height),w:Math.round(b.getBoundingClientRect().width)}});return {n:bs.length,minH:bs.length?Math.round(Math.min.apply(null,bs.map(function(b){return b.getBoundingClientRect().height}))):0,smallCount:small.length,small:small.slice(0,8)}}
 function minFont(){var m=99,who="";main().querySelectorAll("*").forEach(function(e){if(e.children.length===0&&(e.textContent||"").trim()&&getComputedStyle(e).display!=="none"){var f=parseFloat(getComputedStyle(e).fontSize);if(f<m){m=f;who=e.textContent.trim().slice(0,20)}}});return {px:m,who:who}}
 async function toSymptom(){
   if(!find("증상·노出 단서 점검".replace("出","출"),true)){await ct("전체메뉴",false)}
   if(!find("증상·노출 단서 점검",true)){await ct("신고·상담",false)}
   await ct("증상·노출 단서 점검",true); await sleep(500);
   rep.symptom_h1=!!(document.querySelector("h1")&&/증상·노출 단서 점검/.test(document.body.innerText));
 }
 (async function(){
  try{
   rep.booted=await waitFor(function(){return document.querySelectorAll("header button").length>2&&document.body.innerText.indexOf("{{")<0},45000);
   await sleep(600);
   rep.header=[].slice.call(document.querySelectorAll("header button")).map(function(b){var r=b.getBoundingClientRect();return {t:b.textContent.trim().slice(0,12),l:Math.round(r.left),r:Math.round(r.right),top:Math.round(r.top),h:Math.round(r.height)}}).slice(0,14);
   rep.first_text=document.body.innerText.trim().slice(0,60);
   rep.bg=getComputedStyle(document.body).backgroundColor;
   if(sc==="menu"){await ct("전체메뉴",false)}
   if(/^(sym|red|methanol|apap|int|phys|crisis)$/.test(sc)){
     await toSymptom();
     if(sc==="red"){await ct("갑작스러운 시야 소실",false)}
     if(sc==="methanol"){await ct("시야 흐림",false);await ct("출처 불분명한 술",false)}
     if(sc==="apap"){await ct("아세트아미노펜이 든 약",false);await ct("증상은 아직 없음",false)}
     if(sc==="int"){await ct("병용·상호작용 근거",true);await ct("아세트아미노펜",false);if(!await ct("술(알코올)",false)){await ct("술",true)}}
     if(sc==="phys"){await ct("빛·전자기 인자와 눈 손상",true)}
     if(sc==="crisis"){await ct("시야 흐림",false)}
   }
   await sleep(500);
   var t=main().innerText.replace(/\s+/g," ");
   rep.main_len=t.length; rep.main_head=t.slice(0,260);
   rep.has_119=/119/.test(t); rep.has_109=/109/.test(t); rep.has_scope=/어린이·임신 중인 분·고령자/.test(t);
   rep.has_methanol=/메탄올/.test(t); rep.has_apap=/아세트아미노펜 과량/.test(t); rep.has_int=/아세트아미노펜 \+ 술/.test(t); rep.has_p4=/제4의정서|Protocol IV/.test(t);
   rep.ovf=ovf(); rep.taps=taps(); rep.minFont=minFont(); rep.docH=document.documentElement.scrollHeight;
  }catch(e){rep.fatal=String(e&&e.stack||e).slice(0,400)}
  try{await fetch("/report",{method:"POST",body:JSON.stringify(rep)})}catch(e){}
  document.title="DONE";
 })();
})();