#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
kosha_fetch.py - 공공데이터포털 'KOSHA 물질안전보건자료 조회 서비스'(OpenAPI)에서 물질 목록을 받아 CSV로 저장합니다.
(내 PC에서 실행하세요. 표준 라이브러리만 사용 / 재개 가능 / 개발계정 일일 호출 한도 2,000회를 고려해 페이지를 크게 요청)

준비
  1. data.go.kr 로그인 -> '한국산업안전보건공단_물질안전보건자료 조회 서비스'(데이터 15157612) -> 활용신청
     (개발계정은 자동승인). 마이페이지에서 '일반 인증키(Decoding)' 복사.
  2. 인증키는 파일에 적지 말고 환경변수로 넘기세요.   PowerShell:  $env:DATA_GO_KR_KEY="복사한키"
사용
  python kosha_fetch.py --probe              # 엔드포인트·응답 구조 확인 (호출 2~3회). 결과 파일을 저에게 알려주세요
  python kosha_fetch.py --mode dash          # 전체 목록 수집 시도 (CAS 검색어 '-')
  python kosha_fetch.py --mode syllables     # '-' 가 안 될 때: 국문명 첫 글자 기준으로 훑기 (호출 수 많음)
산출물: kosha_msds_list.csv (chem_id, name_ko, cas, ke_no, un_no, en_no, last_date), kosha_probe_*.xml

주의: 일부 파라미터·응답 필드 이름은 공식 명세서(활용신청 후 '참고문서')로 확인되지 않은 추정입니다.
      --probe 로 실제 응답을 먼저 확인하고, 필드 이름이 다르면 --map 옵션으로 맞출 수 있습니다.
"""
import argparse, csv, json, os, re, sys, time
import urllib.error, urllib.parse, urllib.request
import xml.etree.ElementTree as ET

HOSTS = ["https://apis.data.go.kr/B552468/msdschem1", "https://apis.data.go.kr/B552468/msdschem"]
LIST_OPS = ["getChemList001", "getChemList"]
# 응답 필드 별칭 (소문자·밑줄 제거 후 비교)
ALIASES = {
    "chem_id": ["chemid"], "name_ko": ["chemnamekor", "chemnameko", "namekor", "chemname"],
    "cas": ["casno", "cas"], "ke_no": ["keno"], "un_no": ["unno"], "en_no": ["enno"], "last_date": ["lastdate", "revdate"],
}

def norm(t): return re.sub(r"[^a-z0-9]", "", t.lower())

def enc_key(k):
    return k if "%" in k else urllib.parse.quote(k, safe="")

def fetch(url, tries=4, delay=0.4, opener=None):
    opener = opener or urllib.request.urlopen
    for k in range(tries):
        time.sleep(delay)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "npcc-substance-pipeline/1.0"})
            with opener(req, timeout=60) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and k < tries - 1: time.sleep(2 ** (k + 1)); continue
            raise
        except urllib.error.URLError:
            if k < tries - 1: time.sleep(2 ** (k + 1)); continue
            raise

def parse_items(xml_bytes, fmap):
    """XML에서 <item>들을 평탄화 -> [dict]. 오류 코드가 있으면 (items, header) 로 반환"""
    root = ET.fromstring(xml_bytes)
    header = {}
    for tag in ("resultCode", "resultMsg", "totalCount", "pageNo", "numOfRows"):
        e = root.find(".//" + tag)
        if e is not None and e.text is not None: header[tag] = e.text.strip()
    items = []
    for it in root.iter("item"):
        flat = {norm(c.tag): (c.text or "").strip() for c in it}
        row = {}
        for std, al in ALIASES.items():
            al = [norm(fmap.get(std, ""))] + al if fmap.get(std) else al
            row[std] = next((flat[a] for a in al if a in flat and flat[a] != ""), "")
        row["_raw_keys"] = sorted(flat)
        items.append(row)
    return items, header

def build_url(host, op, key, wrd, cnd, page, rows):
    q = f"serviceKey={enc_key(key)}&searchWrd={urllib.parse.quote(wrd)}&searchCnd={cnd}&pageNo={page}&numOfRows={rows}"
    return f"{host}/{op}?{q}"

def find_endpoint(key, fetcher=fetch, log=print):
    for host in HOSTS:
        for op in LIST_OPS:
            url = build_url(host, op, key, "벤젠", 0, 1, 3)
            try: raw = fetcher(url)
            except Exception as e:
                log(f"  시도 {host.split('/')[-1]}/{op}: 실패 {type(e).__name__} {str(e)[:60]}"); continue
            try: items, hdr = parse_items(raw, {})
            except ET.ParseError:
                log(f"  시도 {host.split('/')[-1]}/{op}: XML 아님 {raw[:80]!r}"); continue
            log(f"  시도 {host.split('/')[-1]}/{op}: header={hdr} items={len(items)}")
            if items: return host, op, raw
    return None, None, None

def run(args, fetcher=fetch, log=print):
    key = args.key or os.environ.get("DATA_GO_KR_KEY")
    if not key: log("인증키가 없습니다. 환경변수 DATA_GO_KR_KEY 를 설정하세요."); return 2
    fmap = json.loads(args.map) if args.map else {}
    host, op, raw = find_endpoint(key, fetcher, log)
    if not host: log("엔드포인트를 찾지 못했습니다. 인증키·활용신청 승인 상태·네트워크를 확인하세요."); return 3
    with open("kosha_probe_list.xml", "wb") as fh: fh.write(raw)
    items, hdr = parse_items(raw, fmap)
    log(f"사용 엔드포인트: {host}/{op}  | 응답 필드: {items[0]['_raw_keys']}")
    if args.probe: log("probe 완료. kosha_probe_list.xml 을 확인하세요(인증키는 포함되지 않습니다)."); return 0

    seen, rows_out = {}, []
    if os.path.exists(args.out):
        with open(args.out, encoding="utf-8-sig", newline="") as f:
            for r in csv.DictReader(f): seen[r["chem_id"] or r["cas"]] = r
    def sweep(wrd, cnd):
        page, got = 1, 0
        while True:
            raw = fetcher(build_url(host, op, key, wrd, cnd, page, args.rows))
            items, hdr = parse_items(raw, fmap)
            if hdr.get("resultCode") not in (None, "00", "0"): log(f"  응답 코드 {hdr}"); return got, hdr
            for r in items:
                k = r["chem_id"] or r["cas"]
                if k and k not in seen: seen[k] = {c: r[c] for c in ALIASES}; got += 1
            total = int(hdr.get("totalCount", "0") or 0)
            if not items or page * args.rows >= total: return got, hdr
            page += 1
            if page > args.max_pages: return got, hdr
    def save():
        with open(args.out, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(ALIASES)); w.writeheader()
            for r in seen.values(): w.writerow({c: r.get(c, "") for c in ALIASES})
        log(f"저장: {args.out} ({len(seen)}행)")
    try:
        if args.mode == "dash":
            got, hdr = sweep("-", 1); log(f"'-' 검색: 신규 {got}건, 헤더 {hdr}")
        else:
            # 국문명 첫 글자 훑기: 흔한 음절 목록 (호출 수가 많으므로 --max-calls 로 제한)
            sylls = list("가나다라마바사아자차카타파하개거고구기네노누니다더도두드디러로루리머모무미버보부비서소수스시어여오우유이저조주지처초추치카코쿠키터토투티파포푸피하호후히") + list("메에프벤톨자황염질인수과산아암일이삼사")
            for sy in dict.fromkeys(sylls):
                g, hdr = sweep(sy, 0)
                log(f"  '{sy}': 신규 {g}건 (누적 {len(seen)})")
    finally:
        save()
    return 0

def main(argv=None, fetcher=fetch):
    ap = argparse.ArgumentParser()
    ap.add_argument("--key"); ap.add_argument("--probe", action="store_true")
    ap.add_argument("--mode", choices=["dash", "syllables"], default="dash")
    ap.add_argument("--rows", type=int, default=500); ap.add_argument("--max-pages", type=int, default=100)
    ap.add_argument("--out", default="kosha_msds_list.csv"); ap.add_argument("--map", help='필드 이름 대응 JSON 예: {"name_ko":"chemNameKor"}')
    return run(ap.parse_args(argv), fetcher)

if __name__ == "__main__":
    sys.exit(main())
