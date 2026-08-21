#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
고덕그라시움 네이버 부동산 호가(매매) 수집기 — 반드시 "국내" PC/네트워크에서 실행할 것.

배경: new.land.naver.com은 해외/데이터센터 IP를 네트워크 단에서 통째로 막아버려서
(TLS 연결 자체가 안 됨) 클라우드 서버에서는 이 스크립트를 돌릴 수 없다. 그래서 이 스크립트는
사용자의 가정용 PC 등 "국내 일반 회선"에서 주기적으로(작업 스케줄러/cron) 실행하고,
수집 결과만 gracium-watch 백엔드의 /api/listings/ingest 로 올리는 구조로 분리했다.

동작 방식: requests로 API를 직접 호출하지 않고 Playwright로 실제 크로미움 브라우저를
띄워 new.land.naver.com 매물 목록 페이지를 그대로 로드한다. 인증 토큰을 우리가 직접
재현하지 않고, 브라우저가 페이지 로드 중 스스로 호출하는 내부 API 응답
(/api/articles/complex/...)을 네트워크 레벨에서 가로채는 방식이라 네이버의 인증 방식이
바뀌어도(토큰 만료 등) 상대적으로 안정적이다. 다만 이 스크립트 자체는 이 리포를 만든
샌드박스(네이버 접속 차단)에서 실행/검증하지 못했으므로, 최초 실행 시 --debug로
캡처된 원본 JSON을 확인하고 필드 매핑(parse_article 함수)이 실제 응답과 맞는지
검증해야 한다.

사전 준비:
  1) pip install playwright requests
     playwright install chromium
  2) 브라우저로 https://new.land.naver.com 에서 "고덕그라시움" 검색 → 단지 페이지 진입 →
     주소창의 숫자(단지 코드, complexNo)를 복사해 아래 NAVER_COMPLEX_NO 에 채워넣기
  3) web/.env 의 INGEST_SECRET 값을 아래 INGEST_SECRET 에 동일하게 채워넣기
  4) BACKEND_URL을 실제 gracium-watch 서버 주소로 변경 (배포 전엔 http://localhost:3100 등)
  5) 윈도우 작업 스케줄러 등으로 `python naver_price_poller.py` 를 1시간 간격으로 반복 실행
     (국내 회선 저빈도 호출 원칙 — 이보다 자주 호출하지 말 것)
"""
from __future__ import annotations

import argparse
import json
import os
import random
import re
import sys
import time
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any

import requests

# ── 설정 (환경변수로도 오버라이드 가능) ──────────────────────────────────────
# 고덕그라시움 = 113907 (search.naver.com 검색 결과에 노출된 link.naver.com/complexes/113907
# 로부터 확인 — 실제 매물 조회는 안 되니 실행 전 반드시 브라우저로 직접 재확인할 것)
NAVER_COMPLEX_NO = os.environ.get("NAVER_COMPLEX_NO", "113907")
BACKEND_URL = os.environ.get("BACKEND_URL", "http://localhost:3100")
INGEST_SECRET = os.environ.get("INGEST_SECRET", "")
TRADE_TYPE = os.environ.get("NAVER_TRADE_TYPE", "A1")  # A1=매매, B1=전세, B2=월세
DEBUG_DIR = Path(__file__).parent / "debug_captures"


@dataclass
class Article:
    articleNo: str
    pyeongLabel: str
    areaM2: float
    floor: str
    priceManwon: int
    dealType: str = "매매"
    realtorName: str | None = None
    confirmDate: str | None = None


def parse_price_to_manwon(text: str) -> int | None:
    """네이버가 주는 가격 표기("9억 5,000", "15억", "8,000")를 만원 단위 정수로 변환."""
    if not text:
        return None
    text = text.replace(",", "").strip()
    m = re.match(r"^(?:(\d+)억)?\s*(\d+)?$", text)
    if not m:
        return None
    eok = int(m.group(1)) if m.group(1) else 0
    man = int(m.group(2)) if m.group(2) else 0
    return eok * 10000 + man


def parse_article(raw: dict[str, Any]) -> Article | None:
    """
    네이버 내부 API의 article 객체 하나를 우리 스키마로 변환.
    ⚠ 필드명은 공개된 스크래핑 사례들을 참고해 추정한 것 — 실제 응답과 다르면
    --debug로 저장된 JSON(debug_captures/)을 열어 실제 키 이름으로 고쳐야 한다.
    """
    article_no = str(raw.get("articleNo") or raw.get("atclNo") or "")
    if not article_no:
        return None

    price_raw = raw.get("dealOrWarrantPrc") or raw.get("prc") or raw.get("price")
    price = parse_price_to_manwon(str(price_raw)) if price_raw is not None else None
    if price is None:
        return None

    pyeong_label = str(raw.get("areaName") or raw.get("spc") or raw.get("pyeongName") or "미상")
    area_m2 = raw.get("area2") or raw.get("exclusiveArea") or raw.get("spc2") or 0
    floor = str(raw.get("floorInfo") or raw.get("flrInfo") or "")

    return Article(
        articleNo=article_no,
        pyeongLabel=pyeong_label,
        areaM2=float(area_m2) if area_m2 else 0.0,
        floor=floor,
        priceManwon=price,
        realtorName=raw.get("realtorName") or raw.get("rltrNm"),
        confirmDate=raw.get("articleConfirmYmd") or raw.get("atclCfmYmd"),
    )


def collect_articles(complex_no: str, debug: bool) -> list[Article]:
    from playwright.sync_api import sync_playwright  # 지연 임포트 — 미설치 환경에서도 --help는 동작하게

    captured_payloads: list[dict[str, Any]] = []

    def handle_response(response):
        if "/api/articles/complex/" not in response.url:
            return
        try:
            data = response.json()
        except Exception:
            return
        captured_payloads.append(data)

    url = f"https://new.land.naver.com/complexes/{complex_no}?tradeType={TRADE_TYPE}&ms=APT"

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(user_agent=(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
        ))
        page.on("response", handle_response)
        page.goto(url, wait_until="networkidle", timeout=30000)

        # 매물이 여러 페이지면 "다음" 버튼을 눌러가며 계속 수집 (최대 20페이지 안전장치).
        # 페이지 사이 3~5초 랜덤 지연 — 서버 예의(courtesy) 차원, 차단 우회 목적 아님.
        for _ in range(20):
            try:
                next_btn = page.query_selector("a.pagination__btn--next:not(.pagination__btn--disabled)")
                if not next_btn:
                    break
                time.sleep(random.uniform(3, 5))
                next_btn.click()
                page.wait_for_load_state("networkidle", timeout=10000)
            except Exception:
                break

        browser.close()

    if debug:
        DEBUG_DIR.mkdir(exist_ok=True)
        out = DEBUG_DIR / "last_capture.json"
        out.write_text(json.dumps(captured_payloads, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"[debug] 원본 응답 {len(captured_payloads)}개 페이지를 {out} 에 저장함")

    articles: list[Article] = []
    seen: set[str] = set()
    for payload in captured_payloads:
        items = payload.get("articleList") or payload.get("body") or []
        if not isinstance(items, list):
            continue
        for raw in items:
            art = parse_article(raw)
            if art and art.articleNo not in seen:
                seen.add(art.articleNo)
                articles.append(art)

    return articles


def send_to_backend(articles: list[Article]) -> None:
    if not INGEST_SECRET:
        raise SystemExit("INGEST_SECRET이 설정되지 않음 — web/.env의 값을 채워넣을 것")
    resp = requests.post(
        f"{BACKEND_URL}/api/listings/ingest",
        json={"articles": [asdict(a) for a in articles]},
        headers={"X-Ingest-Secret": INGEST_SECRET},
        timeout=15,
    )
    resp.raise_for_status()
    print("[ingest]", resp.json())


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--debug", action="store_true", help="원본 API 응답을 debug_captures/에 저장")
    ap.add_argument("--dry-run", action="store_true", help="백엔드로 전송하지 않고 콘솔에만 출력")
    args = ap.parse_args()

    if not NAVER_COMPLEX_NO:
        sys.exit(
            "NAVER_COMPLEX_NO가 비어있음 — new.land.naver.com에서 '고덕그라시움' 검색 후 "
            "단지 페이지 URL의 숫자를 환경변수 NAVER_COMPLEX_NO로 설정할 것"
        )

    articles = collect_articles(NAVER_COMPLEX_NO, debug=args.debug)
    print(f"매물 {len(articles)}건 수집됨")
    for a in articles[:10]:
        print(" ", a)

    if args.dry_run:
        return
    if not articles:
        print("수집된 매물이 없어 전송을 건너뜀 (필드 매핑이 안 맞을 가능성 — --debug로 확인할 것)")
        return
    send_to_backend(articles)


if __name__ == "__main__":
    main()
