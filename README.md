# GraciumWatch (그라시움워치)

고덕그라시움 아파트 매매가를 추적하는 모바일 웹앱. 세 가지 축으로 구성됨:

1. **호가 추적** — 네이버 부동산 앱 스크린샷을 OCR로 읽어 평형별 최저가 추적
2. **실거래가** — 국토교통부 실거래가 공개시스템 API 기반 실거래 추적
3. **목표가 알림** — 평형별(또는 전체) 목표가를 설정하면 도달 시 텔레그램으로 알림

UI는 네이버 부동산의 색감(네이버 그린 `#03C75A`)과 카드형 리스트 스타일을 참고했다.

## 왜 호가는 "스크린샷 OCR" 방식인가

`new.land.naver.com`(네이버 부동산)은 해외/데이터센터 IP를 네트워크 레벨에서 차단한다
(403이 아니라 TCP 연결 자체가 안 됨 — 실제로 이 서버 IP로 테스트해서 확인함). 그래서 호가
자동 수집은 반드시 **한국 국내 회선**에서 돌아야 하는데, 집 PC/서버를 상시로 켜두고 싶지
않다는 제약이 있었다. 대안으로 시도해본 것들:

- 호갱노노/KB부동산/리치고: `robots.txt`가 일반 크롤러를 명시적으로 차단
- 다방: 단지 상세 페이지 경로 자체를 차단
- 아파트랭킹: robots.txt는 허용해도 앱 자체가 `"No scrap"` 응답으로 능동 차단
- 네이버 검색(`search.naver.com`): 접속은 되지만 정형 가격 데이터가 없고(비정형 블로그
  텍스트뿐), 검색결과 수집도 네이버 약관 위반

결국 **사람이 자기 폰으로 네이버 앱을 보고 스크린샷을 찍어 업로드하면, 서버가 OCR(Tesseract
한글 인식)로 텍스트를 추출**하는 방식으로 정착했다 — 스크래핑이 전혀 아니라서(사람이 자기
앱을 보는 것뿐) 차단/약관 문제 자체가 없다. 다만 OCR은 숫자를 잘못 읽을 수 있어서, 추출된
값은 **반드시 사용자가 확인/수정한 뒤에만** 저장되도록 만들었다(`OcrUploadPanel.tsx` →
`/api/listings/ocr-upload`로 미리보기만 받고, `/api/listings/manual`로 확정 저장).

국내 PC/라즈베리파이 등을 상시로 돌릴 수 있는 환경이 생기면 `poller/naver_price_poller.py`
(Playwright 자동 수집, `/api/listings/ingest`로 전송)로 전환할 수 있도록 그대로 남겨뒀다 —
지금은 선택사항이고 기본 경로는 OCR 업로드다.

실거래가는 사정이 다르다 — `data.go.kr`(국토부)는 어디서든 정상 접속되므로, 이 저장소의
서버(`web/scripts/scheduler.ts`)가 직접 API를 주기적으로 호출한다.

## 디렉토리 구조

```
gracium-watch/
├── web/                    # Next.js 웹앱 (모바일 우선 PWA)
│   ├── src/
│   │   ├── lib/            # store(JSON 파일 DB), molit(국토부 API), telegram, targets, ocr/ocrParse
│   │   ├── pages/api/      # listings, listings/ocr-upload, listings/manual, listings/ingest,
│   │   │                   # trades, trades/sync, targets, alerts, config
│   │   └── components/     # ListingTab(+OcrUploadPanel), TradeTab, TargetTab, SettingsTab
│   ├── scripts/scheduler.ts # 국토부 실거래가 주기 폴링 + 목표가 체크 상시 프로세스
│   ├── data/                # JSON 파일 저장소 (gitignore, 최초 실행 시 자동 생성)
│   └── .env                 # 실제 키 (gitignore) — .env.example 참고
└── poller/
    └── naver_price_poller.py  # (선택) 네이버 호가 자동 수집기 — 국내 PC 전용, README.md 필독
```

### 배포 시 필요한 시스템 패키지

호가 OCR 기능은 서버에 Tesseract 한글 언어팩이 설치돼 있어야 한다 (Docker 이미지에 추가 필요):

```dockerfile
RUN apt-get update && apt-get install -y tesseract-ocr tesseract-ocr-kor
```

## 최초 설정

### 1) 국토부 실거래가 API 키 발급 (필수)

1. [data.go.kr](https://www.data.go.kr) 회원가입 후 **"국토교통부_아파트매매 실거래자료"**
   검색 → 활용신청 (자동승인, 보통 10분~1시간 내 사용 가능)
2. 마이페이지 > 오픈API > 개발계정에서 발급된 인증키(서비스키) 확인
3. `web/.env`의 `MOLIT_SERVICE_KEY`에 붙여넣기

### 2) 텔레그램 알림

`web/.env`에 이미 기존 tg_bot(`telegram_claude_bot.py`)이 쓰는 `TELEGRAM_BOT_TOKEN`과
지금 대화 중인 chat_id(`TELEGRAM_CHAT_ID`, 기본 수신자)를 그대로 채워뒀음 — 별도 설정 불필요.

목표가는 각각 다른 chat_id로 개인화해서 보낼 수 있다 — 목표가·알림 탭에서 등록할 때
"텔레그램 Chat ID"를 비워두면 기본 수신자(`.env` 값)로, 채워넣으면 그 사람에게만 간다.
다른 사람에게 보내려면 그 사람이 먼저 봇과 대화를 시작해야 chat_id를 알 수 있음
(텔레그램 정책상 봇이 먼저 메시지를 보낼 수 없음) — [@userinfobot](https://t.me/userinfobot)에게
말을 걸면 본인 chat_id를 바로 알려준다.

### 3) 네이버 호가 폴러 (국내 PC에서, 선택)

`poller/README.md` 참고. 단지 코드(complexNo)를 새로 찾아 넣어야 하고, 이 저장소를 만든
샌드박스에서는 네이버 접속이 막혀 있어 스크립트가 한 번도 실행/검증되지 않았다 —
최초 실행 시 `--debug --dry-run`으로 먼저 확인할 것.

## 실행

```bash
cd web
npm install
cp .env.example .env   # 이미 채워진 .env가 있다면 생략
npm run build && npm start   # http://localhost:3100

# 별도 터미널 — 실거래가 상시 폴링 (MOLIT_POLL_INTERVAL_MIN 분마다)
npm run scheduler
```

폰에서 접속 후 "홈 화면에 추가"하면 PWA처럼 아이콘으로 실행 가능.

## 데이터 저장 방식

별도 DB 서버 없이 `web/data/*.json` 파일에 저장 (개인용 소규모 앱 규모에 충분).
동시 쓰기 충돌 방지를 위해 파일별로 쓰기를 직렬화하는 큐를 둠(`src/lib/store.ts`).

## 데이터 원칙 (허위 데이터 미출력)

수집/조회에 실패하면 캐시나 추정값 대신 실패 사실을 그대로 보여준다. 모든 API는
`{ status: "success", data }` 또는 `{ status: "fail", error: { code, message, reason, suggestion } }`
포맷으로만 응답하고(`src/lib/apiError.ts`), 프론트는 `status==="fail"`이면 숫자/차트/리스트를
숨기고 에러 카드만 렌더링한다(`src/components/ErrorCard.tsx`). 단, "조회 결과 0건"은
실패가 아니라 정상 성공이므로 에러로 취급하지 않는다 — 예를 들어 국토부 API가
`resultCode=03`(NODATA)을 반환하면 그냥 빈 배열을 돌려준다.

주요 에러 코드:

| 코드 | 발생 상황 |
|---|---|
| `MOLIT_KEY_MISSING` | `.env`에 `MOLIT_SERVICE_KEY`가 비어있음 |
| `MOLIT_KEY_INVALID` | data.go.kr resultCode 20/21/30/31/32/33 (키 오류/미승인) |
| `MOLIT_API_LIMIT` | data.go.kr resultCode 22 (일일 호출 한도 초과) |
| `MOLIT_API_ERROR` | 그 외 국토부 API 호출 실패 |
| `INGEST_AUTH_FAILED` | 폴러가 보낸 `X-Ingest-Secret`이 `.env`와 불일치 |
| `INGEST_INVALID_BODY` | ingest 요청 바디 형식 오류 |
| `TARGET_INVALID_INPUT` | 목표가 등록 입력값 오류 |
| `TELEGRAM_SEND_FAILED` | 텔레그램 발송 실패 (토큰/chat_id 문제 등) |

## 목표가 알림 동작 방식

평형별(또는 "전체 평형 중 최저가") 목표가를 등록하면, 새 데이터가 들어올 때마다
(실거래가 동기화 시 / 호가 ingest 시) 조건을 확인한다. 조건을 **새로** 충족하는 순간에만
텔레그램을 보내고, 조건을 벗어났다가 다시 충족해야 재알림이 간다 — 매 폴링마다 스팸이
가지 않도록.
