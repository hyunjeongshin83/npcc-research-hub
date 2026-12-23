import json, threading, http.server, socketserver, functools, time, sys, os
from playwright.sync_api import sync_playwright
ROOT='/home/claude/npcc-research-hub'
# 원시 산출물은 공개되지 않도록 reports/qa/out/ 에 쓴다(.gitignore, 커밋하지 않음)
OUT=os.path.join(ROOT,'reports','qa','out'); os.makedirs(OUT,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
H=functools.partial(Q,directory=ROOT)
srv=socketserver.TCPServer(('127.0.0.1',0),H); port=srv.server_address[1]
threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{port}/index.html'
OVF='''()=>{const W=innerWidth,out=[];document.querySelectorAll("body *").forEach(e=>{const cs=getComputedStyle(e);if(cs.display==="none"||cs.visibility==="hidden")return;const r=e.getBoundingClientRect();if(!r.width||!r.height)return;if(r.right>W+1||r.left<-1){let p=e.parentElement,sc=false;while(p&&p!==document.body){const c=getComputedStyle(p);if(/(auto|scroll|hidden)/.test(c.overflowX)){sc=true;break}p=p.parentElement}if(!sc)out.push({tag:e.tagName,txt:(e.textContent||"").trim().slice(0,30),l:Math.round(r.left),r:Math.round(r.right)})}});return {iw:W,sw:document.documentElement.scrollWidth,n:out.length,ex:out.slice(0,5)}}'''
res=[]
def run(p,name,ctxargs,browser='chromium'):
    t0=time.time()
    b=getattr(p,browser).launch(executable_path=None if browser!='chromium' else None)
    c=b.new_context(**ctxargs); pg=c.new_page()
    errs=[];fails=[];warns=[]
    pg.on('console',lambda m: errs.append(m.text[:160]) if m.type=='error' else (warns.append(m.text[:120]) if m.type=='warning' else None))
    pg.on('pageerror',lambda e: errs.append('pageerror:'+str(e)[:160]))
    pg.on('requestfailed',lambda r: fails.append((r.url[:90],str(r.failure)[:50])))
    pg.on('response',lambda r: fails.append((r.url[:90],r.status)) if r.status>=400 else None)
    pg.route('**/*',lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1') else r.abort())
    pg.goto(URL,wait_until='load',timeout=60000)
    booted=False
    for _ in range(120):
        ok=pg.evaluate('()=>document.querySelectorAll("header button").length>2&&document.body.innerText.indexOf("{{")<0')
        if ok: booted=True;break
        time.sleep(0.5)
    time.sleep(1)
    nav=pg.evaluate('()=>{const n=performance.getEntriesByType("navigation")[0];return {dcl:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd)}}')
    ovf=pg.evaluate(OVF)
    first=pg.evaluate('()=>document.body.innerText.trim().slice(0,50)')
    junk=pg.evaluate('()=>/<x-dc|import React|ReactDOM\\.createRoot/.test(document.body.innerText)')
    func={}
    try:
        pg.evaluate('()=>{const go=t=>{const b=[...document.querySelectorAll("button,a")].find(x=>x.textContent.trim()===t);if(b)b.click()};go("시작하기");go("전체메뉴")}'); time.sleep(.8)
        pg.evaluate('()=>{const b=[...document.querySelectorAll("button,a")].find(x=>x.textContent.trim()==="독성물질 검색"&&x.offsetParent);if(b)b.click()}'); time.sleep(1.2)
        inp=pg.locator('input[placeholder*="CAS"]').first
        func['search_input']=inp.count()>0
        if func['search_input']:
            inp.fill('616-23-9'); time.sleep(1.2)
            func['cas_hit']=pg.evaluate('()=>/디클로로|Dichloro/i.test(document.body.innerText)')
            inp.fill(''); inp.fill('@@@###'); time.sleep(0.8)
            func['junk_input_no_crash']=pg.evaluate('()=>document.body.innerText.length>200')
            inp.fill('')
    except Exception as e: func['err']=str(e)[:100]
    pg.screenshot(path=os.path.join(OUT,f'shot_{name}.png'))
    r=dict(name=name,booted=booted,nav=nav,ovf=ovf,first=first,code_text_leak=junk,func=func,errors=errs[:5],warns=len(warns),failed=fails[:5],secs=round(time.time()-t0,1))
    res.append(r); print(json.dumps(r,ensure_ascii=False)); c.close(); b.close()
with sync_playwright() as p:
    d=p.devices
    cfg=[('desktop1280',dict(viewport={'width':1280,'height':900})),
         ('tablet768',dict(viewport={'width':768,'height':1024})),
         ('mobile400',dict(viewport={'width':400,'height':800},device_scale_factor=2,is_mobile=True,has_touch=True)),
         ('mobile360',dict(viewport={'width':360,'height':740},device_scale_factor=2,is_mobile=True,has_touch=True)),
         ('iPhone13',d['iPhone 13']),('Pixel7',d['Pixel 7']),('iPadMini',d['iPad Mini'])]
    for n,a in cfg:
        try: run(p,n,a)
        except Exception as e: print('ERR',n,str(e)[:200]); res.append(dict(name=n,error=str(e)[:200]))
    for br in ('firefox','webkit'):
        try: run(p,'desktop_'+br,dict(viewport={'width':1280,'height':900}),br)
        except Exception as e: print('SKIP',br,str(e).splitlines()[0][:150]); res.append(dict(name=br,skipped=str(e).splitlines()[0][:150]))
json.dump(res,open(os.path.join(OUT,'result.json'),'w'),ensure_ascii=False,indent=1)
