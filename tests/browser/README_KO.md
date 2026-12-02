# 실제 브라우저 화면 점검 도구 (참고용)

jsdom 시험(`tests/run.js`)은 화면 배치를 계산하지 못합니다. v17 점검에서 모바일 가로 넘침은 실제 브라우저로만 발견됐습니다. 이 폴더는 그때 쓴 방식입니다.

- `server2.js`: 페이지를 로컬(127.0.0.1)에서 제공하고, 점검용 스크립트(`harness.js`)를 **로컬 사본에만** 붙입니다. 공개 파일은 바뀌지 않습니다.
- `harness.js`: 화면을 열고 버튼을 눌러 가로 넘침·버튼 높이·글자 크기·콘솔 오류를 측정해 서버로 보냅니다.
- `run_shots.ps1`: Microsoft Edge 헤드리스로 400px 프레임(최소 창 폭 때문에 iframe 사용)에서 화면을 캡처합니다. 예: `-Html <index.html 경로> -Tag t1 -Scenarios "sym:400:3200:1.5,methanol:400:5200:1.5" -Browser edge`

경로 가정: 작업 폴더 아래 `dl_check/browser/`와 `dc_test/node_modules/`(react, react-dom, @babel/standalone)가 있다고 가정합니다. 이 저장소 구조에 맞게 경로를 고쳐 쓰세요. 사용자의 PC에 Edge 또는 Chrome이 필요합니다. 점검하지 못하는 것: 실제 휴대전화, 터치, 화면 낭독기.