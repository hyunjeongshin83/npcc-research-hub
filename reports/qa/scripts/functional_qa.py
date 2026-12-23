import threading,http.server,socketserver,functools,time,json,os
# 원시 산출물은 공개되지 않도록 reports/qa/out/ 에 쓴다(.gitignore, 커밋하지 않음)
OUT='/home/claude/npcc-research-hub/reports/qa/out'; os.makedirs(OUT,exist_ok=True)
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=socketserver.TCPServer(('127.0.0.1',0),functools.partial(Q,directory='/home/claude/npcc-research-hub'));port=srv.server_address[1]
threading.Thread(target=srv.serve_forever,daemon=True).start()
def click(pg,txt,exact=False):
    return pg.evaluate('''([t,ex])=>{const bs=[...document.querySelectorAll("button,a")];const b=bs.find(x=>{const s=x.textContent.trim().replace(/\\s+/g," ");return ex?s===t:s.includes(t)});if(b){b.click();return true}return false}''',[txt,exact])
out=[]
with sync_playwright() as p:
    for name,args in [('desktop1280',dict(viewport={'width':1280,'height':900})),('iPhone13',p.devices['iPhone 13']),('Pixel7',p.devices['Pixel 7']),('mobile360',dict(viewport={'width':360,'height':740},is_mobile=True,has_touch=True))]:
        b=p.chromium.launch();c=b.new_context(**args);pg=c.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)[:120]))
        pg.route('**/*',lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1') else r.abort())
        pg.goto(f'http://127.0.0.1:{port}/index.html')
        for _ in range(80):
            if pg.evaluate('()=>document.querySelectorAll("header button").length>2'):break
            time.sleep(.5)
        time.sleep(1.5)
        r=dict(name=name)
        if not click(pg,'독성물질 검색',True):
            click(pg,'전체메뉴'); time.sleep(.5); click(pg,'독성물질 검색',True)
        time.sleep(1.5)
        inp=pg.locator('input[type=text],input:not([type])').first
        r['tab_input']=inp.count()>0 and inp.is_visible()
        if r['tab_input']:
            r['placeholder']=(inp.get_attribute('placeholder') or '')[:40]
            for key,q,expect in [('cas','616-23-9','디클로로'),('ko','메탄올','메탄올'),('en','Dichloro','Dichloro')]:
                inp.fill(q);time.sleep(1.5)
                t=pg.evaluate('()=>document.body.innerText'); r[key]=expect in t
            inp.fill('');inp.fill('@@@###');time.sleep(1)
            t=pg.evaluate('()=>document.body.innerText');r['junk_ok']=len(t)>200
            inp.fill('');time.sleep(.5);inp.fill('   ');time.sleep(.8)
            r['empty_ok']=pg.evaluate('()=>document.body.innerText.length>200')
        # symptom check opens
        click(pg,'전체메뉴') ; time.sleep(.8); ok2=click(pg,'증상·노출 단서 점검'); time.sleep(1.2)
        r['symptom_open']=bool(ok2) and pg.evaluate('()=>document.body.innerText.includes("연구용 프로토타입")')
        r['symptom_119']=pg.evaluate('()=>document.body.innerText.includes("119")')
        r['overflow']=pg.evaluate('()=>document.documentElement.scrollWidth-document.documentElement.clientWidth')
        r['pageerrors']=errs[:3]
        print(json.dumps(r,ensure_ascii=False));out.append(r);b.close()
json.dump(out,open(os.path.join(OUT,'func_result.json'),'w'),ensure_ascii=False,indent=1)
