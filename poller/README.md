# 네이버 부동산 호가 폴러 (국내 PC 전용)

`new.land.naver.com`은 해외/데이터센터 IP를 네트워크 레벨에서 차단한다 (TCP 연결 자체가
안 됨, 403이 아니라 타임아웃). 그래서 이 스크립트는 **반드시 한국 국내 회선(가정용 PC,
공유기 아래 등)에서** 실행해야 한다. gracium-watch를 어디에 배포하든(클라우드 서버 등)
이 폴러만큼은 별도로 국내 PC에서 돌리고, 결과만 서버로 올리는 구조다.

## 준비

```bash
cd poller
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium
```

1. 브라우저로 new.land.naver.com에서 "고덕그라시움" 검색 → 단지 페이지 진입 →
   주소창 URL(`.../complexes/12345?...`)에서 숫자(단지 코드)를 복사.
2. `web/.env`에 이미 채워둔 `INGEST_SECRET` 값을 그대로 사용.
3. 환경변수 설정 후 실행:

```bash
export NAVER_COMPLEX_NO=12345          # 위에서 복사한 단지 코드
export BACKEND_URL=http://<서버주소>:3100
export INGEST_SECRET=<web/.env의 INGEST_SECRET 값>
python naver_price_poller.py --debug --dry-run   # 최초 1회: 실제로 매물이 파싱되는지만 확인
python naver_price_poller.py                     # 정상 동작 확인되면 서버로 전송
```

## 최초 실행 시 반드시 확인할 것

이 스크립트는 인터넷이 막힌 샌드박스에서 작성되어 **한 번도 실제로 실행/검증되지
않았다**. 네이버의 내부 API 응답 필드명이 문서에 공개돼 있지 않아 알려진 스크래핑
사례를 참고해 추정했으므로, 최초 실행 시 아래를 꼭 확인할 것:

1. `--debug` 옵션으로 실행하면 `debug_captures/last_capture.json`에 네이버가 실제로
   응답한 원본 JSON이 저장된다. 이 파일을 열어서 매물 가격/평형/층 정보가 어떤 키
   이름으로 들어있는지 확인.
2. `naver_price_poller.py`의 `parse_article()` 함수가 실제 키 이름과 다르면 그 부분만
   고치면 된다 (나머지 로직은 그대로 재사용 가능).
3. "매물 0건 수집됨"이 뜨면 대부분 필드 매핑 문제이지, 접속 자체가 안 되는 문제가
   아닐 가능성이 높다 — `--debug` JSON에 데이터가 있는지부터 확인.

## 스케줄링 (윈도우 작업 스케줄러 예시)

- 프로그램: `C:\...\poller\.venv\Scripts\python.exe`
- 인수: `C:\...\poller\naver_price_poller.py`
- 트리거: 1시간마다 반복 (국내 회선 저빈도 호출 원칙 — 이보다 짧게 잡지 말 것)
- "시작 위치"를 `poller` 폴더로 지정해야 상대경로(debug_captures 등)가 꼬이지 않음
