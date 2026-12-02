# -*- coding: utf-8 -*-
"""공통 도구: CAS 검증, 이름 정리 (표준 라이브러리만)"""
import re

CAS_RE = re.compile(r"^\d{2,7}-\d{2}-\d$")

def cas_valid(cas):
    """CAS 번호 형식 + 체크섬 검증"""
    if not cas or not CAS_RE.match(cas.strip()): return False
    d = cas.strip().replace("-", "")
    body, chk = d[:-1], int(d[-1])
    tot = sum((i + 1) * int(c) for i, c in enumerate(reversed(body)))
    return tot % 10 == chk

def find_cas(strings):
    """문자열 목록에서 체크섬이 맞는 CAS 번호를 순서대로 모두 반환 (중복 제거)"""
    out = []
    for s in strings or []:
        t = (s or "").strip()
        if CAS_RE.match(t) and cas_valid(t) and t not in out:
            out.append(t)
    return out

_JUNK = re.compile(r"^(RefChem|CHEMBL|SCHEMBL|DTXSID|DTXCID|UNII|EINECS|EC|NSC|BRN|CCRIS|HSDB|UN|CAS|CID|SID|DSSTox|CHEBI|MFCD|BIDD|AKOS|Caswell|EPA|FEMA|NCGC|NCI|ZINC|BDBM|HMS|MLS|SMR|STK|BBL|LS-|DB\d|FT-|AC-|CS-|BCP|WLN|AI3|ENT|OMS|NA\d|MeSH|Wikidata)\b|^[A-Z]\d{4,6}$|^[a-z]\d{3,}$|-d\d+$|\bNo\.\s*\d", re.I)

def pick_synonyms(syns, title="", n=5):
    """검색용 동의어 선별. PubChem 의 순서(널리 기탁된 이름이 앞)를 유지하고, 식별 코드·데이터베이스 ID·
    동위원소 표지물·숫자 비율이 높은 이름을 제외한다. 대소문자 중복 제거."""
    seen = {title.lower()} if title else set()
    out = []
    for s in syns or []:
        t = (s or "").strip()
        if not (4 <= len(t) <= 50): continue
        if CAS_RE.match(t): continue
        if re.search(r"[가-힣]", t): continue          # 한글은 따로 처리
        if _JUNK.search(t): continue
        letters = sum(c.isalpha() for c in t)
        if letters < 3 or (sum(c.isdigit() for c in t) / len(t)) > 0.3: continue
        if t.isupper() and len(t) > 8 and not re.search(r"[AEIOU]", t): continue
        k = t.lower()
        if k in seen: continue
        seen.add(k); out.append(t)
        if len(out) >= n: break
    return out

def hangul_syns(syns):
    return [s.strip() for s in (syns or []) if isinstance(s, str) and re.search(r"[가-힣]", s)]
