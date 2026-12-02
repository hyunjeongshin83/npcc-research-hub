#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
inject_ext_db.py - substances_ext.json 을 index.html 안에 직접 넣어 '파일 하나'로 배포할 때 사용합니다.
(기본 방식은 index.html 옆에 substances_ext.json 을 같이 올리는 것이며, 그때는 이 스크립트가 필요 없습니다.)

  python inject_ext_db.py index.html substances_ext.json index_embedded.html
"""
import json, sys

def inject(html_path, json_path, out_path):
    with open(html_path, encoding="utf-8") as f: html = f.read()
    with open(json_path, encoding="utf-8") as f: data = json.load(f)
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    tag = "<script>window.NPCC_EXT_DB=" + payload + ";</script>\n"
    marker = "<body>\n<x-dc>"            # 본문 시작 (스크립트 안의 문자열 '<x-dc>' 와 구별)
    j = html.find(marker)
    if j < 0: raise SystemExit("본문 시작 위치(<body> 다음 <x-dc>)를 찾지 못했습니다 (사이트 index.html 이 맞는지 확인하세요)")
    i = j + len("<body>\n")
    if "window.NPCC_EXT_DB=" in html: raise SystemExit("이미 확장 DB가 들어 있습니다")
    with open(out_path, "w", encoding="utf-8") as f: f.write(html[:i] + tag + html[i:])
    print(f"작성: {out_path}  (+{len(tag)/1e6:.2f} MB, 물질 {len(data.get('rows', []))}행)")

if __name__ == "__main__":
    if len(sys.argv) != 4: raise SystemExit(__doc__)
    inject(*sys.argv[1:])
