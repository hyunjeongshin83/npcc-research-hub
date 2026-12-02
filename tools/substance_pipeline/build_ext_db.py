#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_ext_db.py - KOSHA 목록 + PubChem 수집 결과 + 기존 수록 물질을 합쳐 사이트용 substances_ext.json 을 만듭니다.

  python build_ext_db.py --kosha kosha_msds_list.csv --pubchem pubchem_substances.jsonl --out substances_ext.json
  (선택) --ai anthropic --model <모델ID>   : 규칙으로 못 바꾼 이름을 LLM으로 번역 (ANTHROPIC_API_KEY 필요)
  (선택) --overrides ko_overrides.csv      : 검토자가 고친 한글명 (열: cas,ko) - 최우선 적용

산출물
  substances_ext.json   사이트가 읽는 파일 (index.html 과 같은 폴더에 두면 자동 로드)
  build_report.json     건수·출처별 한글명 비율·번역 정확도(KOSHA 대조)
  ko_review.csv         규칙/AI 로 만든 한글명 목록 - 검토 후 ko_overrides.csv 로 되먹임
"""
import argparse, csv, datetime, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import cas_valid
import ko_names as KN


# 공개 사이트에 기본으로 올리지 않는 항목: 화학무기금지협약(CWC) 1군 화학작용제, 신경작용제·BZ·겨자 계열의 직접 전구체,
# 선택 독소(select-agent toxin). 이름·CAS는 공개 식별자이지만 공개 서비스에 포함할지는 센터·기관의 판단 사항이다.
# 포스젠·시안화수소·DMMP·티오디글리콜처럼 산업에서 흔하고 중독 정보에서 자주 다루는 물질은 남긴다.
# --include-restricted 로 포함할 수 있다(기관 판단 후에만).
RESTRICTED_CAS = {
    # CWC 1군
    "107-44-8", "96-64-0", "77-81-6", "50782-69-9", "329-99-7",            # 사린·소만·타분·VX·사이클로사린
    "505-60-2", "3563-36-8", "63918-89-8", "693-07-2",                      # 겨자 계열(2-클로로에틸에틸설파이드 포함)
    "541-25-3", "40334-69-8", "40334-70-1",                                 # 루이사이트
    "538-07-8", "51-75-2", "555-77-1",                                      # 질소 머스터드
    # 직접 전구체·BZ·기타 CWC 2군 특수물질
    "1445-76-7", "7040-57-5", "676-97-1", "676-99-3",                       # 사린·소만 전구체, 메틸포스폰산 이염화물·이불화물
    "6581-06-2", "78-53-5", "382-21-8", "1619-34-7", "464-07-3",           # BZ, 아미톤, PFIB, 3-퀴누클리디놀, 피나콜릴알코올
    # 독소
    "35523-89-8", "35554-08-6", "21259-20-1", "9009-86-3",                  # 삭시톡신(염 포함), T-2 독소, 리신
}

SRC_LABEL = {"k": "kosha", "c": "curated", "p": "pubchem", "r": "rule", "a": "ai"}

def load_kosha(path):
    out, bad = {}, 0
    if not path or not os.path.exists(path): return out, bad
    with open(path, encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            cas = (r.get("cas") or "").strip()
            if not cas_valid(cas): bad += 1; continue
            if cas not in out or (r.get("name_ko") and not out[cas].get("name_ko")): out[cas] = r
    return out, bad

def load_pubchem(path):
    out = {}
    if not path or not os.path.exists(path): return out
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            try: r = json.loads(line)
            except Exception: continue
            cas = r.get("cas")
            if not cas or not r.get("verified") or not cas_valid(cas): continue
            prev = out.get(cas)
            if prev is None or (r.get("hsdb") and not prev.get("hsdb")): out[cas] = r
    return out

def load_overrides(path):
    out = {}
    if path and os.path.exists(path):
        with open(path, encoding="utf-8-sig", newline="") as f:
            for r in csv.DictReader(f):
                if r.get("cas") and r.get("ko") and KN.valid_ko(r["ko"]): out[r["cas"].strip()] = r["ko"].strip()
    return out

def build(core_path, kosha_path, pubchem_path, out_path, overrides_path=None, ai_call=None, ai_max=20000, ai_cache="ko_ai_cache.json", ai_alt=False, include_restricted=False, report_path="build_report.json", review_path="ko_review.csv", eval_n=300):
    with open(core_path, encoding="utf-8") as fh: core = json.load(fh)
    core_cas = {c["cas"] for c in core}
    kosha, kosha_bad = load_kosha(kosha_path)
    pub = load_pubchem(pubchem_path)
    over = load_overrides(overrides_path)
    cas_all = (set(kosha) | set(pub)) - core_cas
    n_restricted = len(cas_all & RESTRICTED_CAS)
    if not include_restricted: cas_all -= RESTRICTED_CAS

    recs = {}
    for cas in cas_all:
        k, p = kosha.get(cas), pub.get(cas)
        flags = ("K" if k else "") + ("P" if p else "") + ("H" if p and p.get("hsdb") else "")
        recs[cas] = {
            "cas": cas, "flags": flags,
            "ko_kosha": (k or {}).get("name_ko", ""), "kid": (k or {}).get("chem_id", ""),
            "en": (p or {}).get("title", ""), "cid": (p or {}).get("cid") or 0,
            "syn": (p or {}).get("synonyms", []), "ko_syn": (p or {}).get("ko_syn", []),
            "h": (p or {}).get("ghs", []),
        }
    # 번역 정확도 평가 (KOSHA 국문명 vs 규칙/AI) - 실제 대조 자료가 있을 때만
    ev = {"n_pairs": 0}
    pairs = [(r["cas"], r["en"], r["ko_kosha"]) for r in recs.values() if r["en"] and r["ko_kosha"]]
    if pairs:
        rule_hit = [(c, e, kk, KN.rule_translate(e)) for c, e, kk in pairs]
        cov = [x for x in rule_hit if x[3]]
        agree = [x for x in cov if KN.ko_search_key(x[2]) == KN.ko_search_key(x[3])]
        ev = {"n_pairs": len(pairs), "rule_covered": len(cov), "rule_coverage": round(len(cov)/len(pairs), 4),
              "rule_exact_agree_of_covered": round(len(agree)/len(cov), 4) if cov else None,
              "note": "KOSHA 국문명과 표기 변이 통일 후 완전 일치한 비율. 불일치 중 상당수는 표기 관행 차이(디/다이 등)일 수 있어 하한치입니다."}
        if ai_call:
            samp = pairs[:eval_n]
            tr = KN.LLMTranslator(ai_call, cache_path=None)
            got = tr.translate([(c, e) for c, e, _ in samp])
            hit = [(c, e, kk, got[(c, e)][0]) for c, e, kk in samp if (c, e) in got]
            ag = [x for x in hit if KN.ko_search_key(x[2]) == KN.ko_search_key(x[3])]
            ev.update({"ai_sampled": len(samp), "ai_answered": len(hit), "ai_exact_agree_of_answered": round(len(ag)/len(hit), 4) if hit else None})
    # 한글명 결정
    tr = KN.LLMTranslator(ai_call, cache_path=ai_cache) if ai_call else None
    need_ai = []
    for r in recs.values():
        ko, src = KN.resolve_ko(r["cas"], r["en"], kosha_ko=r["ko_kosha"], curated_ko=over.get(r["cas"]), synonyms=r["ko_syn"])
        r["ko"], r["ko_src"], r["ko_alt"] = ko, src, ""
        if r["en"] and (ko is None or (src == "rule" and ai_alt)): need_ai.append((r["cas"], r["en"]))
    if tr and need_ai:
        ai_res = tr.translate(need_ai[:ai_max], progress=lambda a, b: print(f"  AI 번역 {a}/{b}"))
        for r in recs.values():
            hit = ai_res.get((r["cas"], r["en"]))
            if not hit: continue
            if r["ko"] is None: r["ko"], r["ko_src"] = hit[0], "ai"
            elif r["ko_src"] == "rule" and KN.ko_search_key(hit[0]) != KN.ko_search_key(r["ko"]): r["ko_alt"] = hit[0]
    # 직렬화
    code = {"kosha": "k", "curated": "c", "pubchem": "p", "rule": "r", "ai": "a", None: ""}
    ordered = sorted(recs.values(), key=lambda r: (0 if r["ko"] else 1, KN.ko_search_key(r["ko"] or r["en"])))
    rows = [[r["cas"], r["ko"] or "", r["en"], r["flags"], code[r["ko_src"]], r["syn"][:5], r["cid"], r["kid"], r["h"], r["ko_alt"]] for r in ordered]
    out = {"v": 1, "built": datetime.date.today().isoformat(), "n": len(rows),
           "sources": {"kosha": len(kosha), "pubchem_verified": len(pub), "core_excluded": len(core_cas & (set(kosha) | set(pub)))},
           "rows": rows}
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    # 검토용 목록 (규칙/AI/PubChem 한글명)
    with open(review_path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f); w.writerow(["cas", "en", "ko", "source", "ai_alt", "confirmed_ko(검토자 입력)"])
        for r in ordered:
            if r["ko_src"] in ("rule", "ai", "pubchem"): w.writerow([r["cas"], r["en"], r["ko"], r["ko_src"], r["ko_alt"], ""])
    from collections import Counter
    cnt = Counter(r["ko_src"] or "none" for r in recs.values())
    report = {"built": out["built"], "total_ext_rows": len(rows), "kosha_rows_valid_cas": len(kosha), "kosha_rows_invalid_cas_dropped": kosha_bad,
              "pubchem_verified": len(pub), "excluded_because_already_in_core": out["sources"]["core_excluded"], "excluded_restricted_agents": 0 if include_restricted else n_restricted,
              "ko_source_counts": dict(cnt), "rows_with_ai_alt_name": sum(1 for r in recs.values() if r["ko_alt"]), "with_ko_pct": round(100 * (len(rows) - cnt.get("none", 0)) / max(1, len(rows)), 1),
              "translation_eval_vs_kosha": ev, "file_bytes": os.path.getsize(out_path)}
    with open(report_path, "w", encoding="utf-8") as fh: json.dump(report, fh, ensure_ascii=False, indent=1)
    return report

def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--core", default="curated_core.json"); ap.add_argument("--kosha"); ap.add_argument("--pubchem")
    ap.add_argument("--out", default="substances_ext.json"); ap.add_argument("--overrides")
    ap.add_argument("--ai", choices=["none", "anthropic"], default="none"); ap.add_argument("--model")
    ap.add_argument("--ai-max", type=int, default=20000)
    ap.add_argument("--include-restricted", action="store_true", help="CWC 1군 화학작용제 등 기본 제외 항목도 포함(기관 판단 후에만)")
    ap.add_argument("--ai-alt", action="store_true", help="규칙으로 변환한 이름에도 AI 번역을 받아, 다르면 '다른 한글 표기'로 함께 수록(검색됨)")
    a = ap.parse_args(argv)
    call = None
    if a.ai == "anthropic":
        if not a.model: print("--model 을 지정하세요 (사용할 Anthropic 모델 ID)"); return 2
        call = KN.anthropic_call(a.model)
    rep = build(a.core, a.kosha, a.pubchem, a.out, a.overrides, call, a.ai_max, ai_alt=a.ai_alt, include_restricted=a.include_restricted)
    print(json.dumps(rep, ensure_ascii=False, indent=1)); return 0

if __name__ == "__main__":
    sys.exit(main())
