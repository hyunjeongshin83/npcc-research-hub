#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
pubchem_fetch.py - PubChem에서 물질 식별 정보(CID, 영문명, 동의어, CAS, 선택적으로 GHS H코드)를 수집합니다.
표준 라이브러리만 사용 / 재개 가능(이미 받은 CAS·CID는 건너뜀) / 초당 약 4회 이하로 호출

사용 예
  # 1) 연결·응답 형식 확인 (CAS 5개) - 꼭 먼저 실행
  python pubchem_fetch.py --smoke
  # 2) KOSHA 목록의 CAS를 PubChem으로 대조
  python pubchem_fetch.py --cas-csv kosha_msds_list.csv --cas-col cas --out pubchem_substances.jsonl
  # 3) HSDB(유해물질 데이터뱅크) 수록 화합물 약 6천 건 (PUG-View 'CAS' 주석 목록 사용)
  python pubchem_fetch.py --hsdb --out pubchem_substances.jsonl
  # GHS H코드까지: --ghs (물질당 호출 1회 추가; ECHA 신고자의 50% 이상이 보고한 코드만)

실서버 확인(2026-11-27): --smoke(CAS 5개)와 기존 75종 대조는 성공. HSDB 목록은 PUG-View 'CAS' 주석 목록 방식입니다.
"""
import argparse, csv, json, os, re, sys, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from common import cas_valid, find_cas, pick_synonyms, hangul_syns

PUG = "https://pubchem.ncbi.nlm.nih.gov/rest/pug"
VIEW = "https://pubchem.ncbi.nlm.nih.gov/rest/pug_view"
UA = "npcc-substance-pipeline/1.0"
H_RE = re.compile(r"\bH[2-4]\d\d[A-Za-z]?\b")

class Http:
    def __init__(self, delay=0.25, tries=4, opener=None):
        self.delay, self.tries = delay, tries
        self.opener = opener or urllib.request.urlopen
        self.calls = 0
        self._lock = threading.Lock(); self._next = 0.0
    def _throttle(self):
        """여러 스레드가 함께 써도 요청 시작 간격이 delay 이상이 되도록 조절"""
        with self._lock:
            self.calls += 1
            now = time.time(); wait = self._next - now
            if wait > 0: time.sleep(wait)
            self._next = max(now, self._next) + self.delay
    def get_json(self, url, data=None, timeout=60):
        """JSON 응답 반환. 404(결과 없음)는 None. 5xx/429 는 재시도."""
        for k in range(self.tries):
            self._throttle()
            try:
                body = urllib.parse.urlencode(data).encode() if data else None
                req = urllib.request.Request(url, data=body, headers={"User-Agent": UA, "Accept": "application/json"})
                with self.opener(req, timeout=timeout) as r:
                    return json.load(r)
            except urllib.error.HTTPError as e:
                if e.code == 404: return None
                if e.code in (429, 500, 502, 503, 504) and k < self.tries - 1:
                    time.sleep(2 ** (k + 1)); continue
                raise
            except urllib.error.URLError:
                if k < self.tries - 1: time.sleep(2 ** (k + 1)); continue
                raise

def cids_by_cas(http, cas):
    j = http.get_json(f"{PUG}/compound/name/{urllib.parse.quote(cas)}/cids/JSON")
    return (j or {}).get("IdentifierList", {}).get("CID", []) if j else []

def props(http, cids):
    out = {}
    for i in range(0, len(cids), 100):
        chunk = cids[i:i+100]
        j = http.get_json(f"{PUG}/compound/cid/{','.join(map(str, chunk))}/property/Title,IUPACName,MolecularFormula,InChIKey/JSON")
        for p in (j or {}).get("PropertyTable", {}).get("Properties", []):
            out[p["CID"]] = p
    return out

def synonyms(http, cid):
    j = http.get_json(f"{PUG}/compound/cid/{cid}/synonyms/JSON")
    info = (j or {}).get("InformationList", {}).get("Information", [])
    return info[0].get("Synonym", []) if info else []

def _walk_strings(node, acc):
    if isinstance(node, dict):
        for v in node.values(): _walk_strings(v, acc)
    elif isinstance(node, list):
        for v in node: _walk_strings(v, acc)
    elif isinstance(node, str):
        acc.append(node)

PCT_RE = re.compile(r"^(H[2-4]\d\d[A-Za-z]*)\s*\(\s*[<>]?\s*([\d.]+)\s*%\)")

def ghs_codes(http, cid, min_pct=50.0):
    """PubChem 'GHS Classification' 중 ECHA C&L 신고 요약(예: 'H225 (> 99.9%)')에서
    신고자의 min_pct% 이상이 보고한 H코드만 반환. 비율 정보가 없으면 [] (여러 출처의 합집합은 과대 표시되어 쓰지 않음)."""
    j = http.get_json(f"{VIEW}/data/compound/{cid}/JSON?heading=GHS+Classification")
    if not j: return []
    acc = []; _walk_strings(j, acc)
    best = {}
    for t in acc:
        m = PCT_RE.match(t.strip())
        if m:
            code = m.group(1)[:4].upper() + m.group(1)[4:].lower()
            best[code] = max(best.get(code, 0.0), float(m.group(2)))
    return sorted(c for c, v in best.items() if v >= min_pct)

def build_record(http, cas, cid, prop, want_ghs):
    syn = synonyms(http, cid)
    cas_all = find_cas(syn)
    rec = {
        "cas": cas or (cas_all[0] if cas_all else ""),
        "cid": cid,
        "title": prop.get("Title", ""),
        "iupac": prop.get("IUPACName", ""),
        "formula": prop.get("MolecularFormula", ""),
        "inchikey": prop.get("InChIKey", ""),
        "cas_in_synonyms": (cas in cas_all) if cas else None,
        "cas_all": cas_all,
        "synonyms": pick_synonyms(syn, prop.get("Title", "")),
        "ko_syn": hangul_syns(syn),
        "syn_raw": [s for s in syn[:40] if isinstance(s, str)],     # 나중에 동의어 선별 규칙을 바꿔도 다시 받지 않도록 보존
    }
    if want_ghs: rec["ghs"] = ghs_codes(http, cid)
    return rec

def resolve_cas(http, cas, want_ghs=False):
    """CAS -> 기록. 동의어에 해당 CAS가 실제로 있는 CID만 verified=True."""
    cids = cids_by_cas(http, cas)
    if not cids: return {"cas": cas, "cid": None, "verified": False, "note": "PubChem 검색 결과 없음"}
    cand = cids[:3]
    pr = props(http, cand)
    best = None
    for cid in cand:
        rec = build_record(http, cas, cid, pr.get(cid, {}), want_ghs=False)
        if rec["cas_in_synonyms"]:
            best = rec; best["verified"] = True; break
        if best is None:
            best = rec; best["verified"] = False
    if best and want_ghs and best.get("verified"): best["ghs"] = ghs_codes(http, best["cid"])
    if best and not best["verified"]: best["note"] = "이름 검색으로 찾았으나 동의어에 해당 CAS가 없음(염·이성질체 가능)"
    return best

def hsdb_entries(http, log=print, max_pages=40):
    """HSDB(유해물질 데이터뱅크) 수록 화합물 목록.
    PubChem PUG-View 의 'CAS' 항목 주석 목록(출처별로 묶여 반환됨)을 페이지별로 읽고,
    출처가 HSDB 인 항목만 모읍니다. HSDB 가 없는 페이지가 나오면 멈춥니다.
    반환: [{'cid', 'cas', 'name'}]  (CAS 체크섬이 맞고 CID가 연결된 항목만, CAS 중복 제거)"""
    out, seen, page, n_total = [], set(), 1, 0
    while page <= max_pages:
        url = f"{VIEW}/annotations/heading/CAS/JSON?heading_type=Compound&page={page}"
        j = http.get_json(url, timeout=240)
        anns = ((j or {}).get("Annotations") or {}).get("Annotation", [])
        n_h = 0
        for a in anns:
            if not str(a.get("SourceName", "")).startswith("Hazardous Substances Data Bank"): continue
            n_h += 1
            cids = (a.get("LinkedRecords") or {}).get("CID", [])
            strings = []; _walk_strings(a.get("Data"), strings)
            cas = find_cas([s.strip() for s in strings])
            if cids and cas and cas[0] not in seen:
                seen.add(cas[0]); out.append({"cid": cids[0], "cas": cas[0], "name": a.get("Name", "")})
        n_total += n_h
        log(f"[HSDB] 페이지 {page}: HSDB {n_h}건 (누적 {n_total}, 채택 {len(out)})")
        if n_h == 0: break
        page += 1
    return out

def load_done(path):
    done_cas, done_cid = set(), set()
    if os.path.exists(path):
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                try: r = json.loads(line)
                except Exception: continue
                if r.get("cas"): done_cas.add(r["cas"])
                if r.get("cid"): done_cid.add(r["cid"])
    return done_cas, done_cid

def main(argv=None, http=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--smoke", action="store_true", help="CAS 5개로 연결·형식 확인")
    ap.add_argument("--cas-csv"); ap.add_argument("--cas-col", default="cas")
    ap.add_argument("--hsdb", action="store_true")
    ap.add_argument("--ghs", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--out", default="pubchem_substances.jsonl")
    ap.add_argument("--delay", type=float, default=0.22); ap.add_argument("--workers", type=int, default=4)
    a = ap.parse_args(argv)
    http = http or Http(delay=a.delay)
    if a.smoke:
        try:
            for cas in ["67-64-1", "71-43-2", "50-00-0", "7681-52-9", "117-81-7"]:
                r = resolve_cas(http, cas, want_ghs=True)
                print(cas, "->", json.dumps({k: r.get(k) for k in ("cid","title","verified","ghs")}, ensure_ascii=False))
        except (urllib.error.URLError, OSError) as e:
            print("PubChem에 연결하지 못했습니다:", type(e).__name__, str(e)[:100]); print("네트워크·방화벽·허용 목록(pubchem.ncbi.nlm.nih.gov)을 확인하세요."); return 4
        return 0
    done_cas, done_cid = load_done(a.out)
    out = open(a.out, "a", encoding="utf-8")
    try:
        n = 0
        if a.cas_csv:
            with open(a.cas_csv, encoding="utf-8-sig", newline="") as f:
                rows = [r.get(a.cas_col, "").strip() for r in csv.DictReader(f)]
            todo = [c for c in dict.fromkeys(rows) if cas_valid(c) and c not in done_cas]
            if a.limit: todo = todo[:a.limit]
            print(f"CAS {len(todo)}개 조회 (이미 완료 {len(done_cas)}개 제외)")
            fails = 0
            for i, cas in enumerate(todo, 1):
                try: rec = resolve_cas(http, cas, want_ghs=a.ghs); fails = 0
                except Exception as e:
                    fails += 1; print("오류", cas, type(e).__name__, str(e)[:80])
                    if fails >= 5: print("연속 5회 실패 - 네트워크를 확인한 뒤 다시 실행하세요(이어서 진행됩니다)."); break
                    continue
                out.write(json.dumps(rec, ensure_ascii=False) + "\n"); out.flush(); n += 1
                if i % 50 == 0: print(f"  {i}/{len(todo)}")
        if a.hsdb:
            lp = a.out + ".hsdb_list.json"
            if os.path.exists(lp):
                with open(lp, encoding="utf-8") as fh: entries = json.load(fh)
                print(f"HSDB 목록 캐시 사용: {len(entries)}건 ({lp})")
            else:
                entries = hsdb_entries(http)
                with open(lp, "w", encoding="utf-8") as fh: json.dump(entries, fh, ensure_ascii=False)
            entries = [e for e in entries if e["cas"] not in done_cas]      # CAS 기준(여러 CAS가 같은 CID를 공유할 수 있음)
            if a.limit: entries = entries[:a.limit]
            print(f"HSDB {len(entries)}건 처리 (작업 스레드 {a.workers}개)")
            pr = {}
            for i in range(0, len(entries), 100):
                pr.update(props(http, [e["cid"] for e in entries[i:i+100]]))
            def work(e):
                rec = build_record(http, e["cas"], e["cid"], pr.get(e["cid"], {}), want_ghs=a.ghs)
                rec["verified"] = True            # HSDB 가 이 CID 에 CAS 를 직접 연결해 둔 항목
                rec["hsdb"] = True; rec["hsdb_name"] = e.get("name", "")
                return rec
            fails = 0; done_n = 0
            with ThreadPoolExecutor(max_workers=a.workers) as ex:
                futs = {ex.submit(work, e): e for e in entries}
                for fu in as_completed(futs):
                    try:
                        rec = fu.result(); fails = 0
                    except Exception as ex_:
                        fails += 1; print("오류", futs[fu]["cid"], type(ex_).__name__, str(ex_)[:80])
                        if fails >= 8:
                            print("연속 실패 - 중단합니다(이어서 진행됩니다)."); 
                            for f2 in futs: f2.cancel()
                            break
                        continue
                    out.write(json.dumps(rec, ensure_ascii=False) + "\n"); out.flush(); n += 1; done_n += 1
                    if done_n % 200 == 0: print(f"  {done_n}/{len(entries)}")
    finally:
        out.close()
    print(f"완료: 이번 실행 {n}건 기록 -> {a.out}  (HTTP 호출 {http.calls}회)")
    return 0

if __name__ == "__main__":
    sys.exit(main())
