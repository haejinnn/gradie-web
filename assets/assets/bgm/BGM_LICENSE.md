# 내장 BGM 라이선스

| 파일 | 출처 | 라이선스 |
| :-- | :-- | :-- |
| beat_01.mp3 | `scripts/audio/make_bgm.py`로 코드로 직접 합성 (외부 음원·샘플·AI 미사용) | CC0 1.0 (퍼블릭 도메인 헌정) |
| bgm_pop_120.mp3 | `scripts/audio/make_bgm.py`로 코드로 직접 합성 (외부 음원·샘플·AI 미사용) | CC0 1.0 |
| bgm_lofi_85.mp3 | `scripts/audio/make_bgm.py`로 코드로 직접 합성 (외부 음원·샘플·AI 미사용) | CC0 1.0 |
| bgm_cinematic_70.mp3 | `scripts/audio/make_bgm.py`로 코드로 직접 합성 (외부 음원·샘플·AI 미사용) | CC0 1.0 |
| bgm_hype_140.mp3 | `scripts/audio/make_bgm.py`로 코드로 직접 합성 (외부 음원·샘플·AI 미사용) | CC0 1.0 |
| bgm_acoustic_100.mp3 | `scripts/audio/make_bgm.py`로 코드로 직접 합성 (외부 음원·샘플·AI 미사용) | CC0 1.0 |
| bgm_cozy_90.mp3 | `scripts/audio/make_bgm.py`로 코드로 직접 합성 (외부 음원·샘플·AI 미사용) | CC0 1.0 |
| bgm_snap_110.mp3 | `scripts/audio/make_bgm.py`로 코드로 직접 합성 (외부 음원·샘플·AI 미사용) | CC0 1.0 |
| bgm_film_96.mp3 | `scripts/audio/make_bgm.py`로 코드로 직접 합성 (외부 음원·샘플·AI 미사용) | CC0 1.0 |
| bgm_script_80.mp3 | `scripts/audio/make_bgm.py`로 코드로 직접 합성 (외부 음원·샘플·AI 미사용) | CC0 1.0 |

- 141 BPM(한 박 425ms) 트랩 그루브, 반복 없이 30초. M6.68 합성기 v2로 다시 합성 — 스테레오 · -14 LUFS.
  다시 만들기: `python scripts/audio/make_bgm.py beat_01`.
- 템플릿 "비트 훅"의 비트 마커(0 / 0.85 / 1.7 / 2.55 / 3.4 / 5.1 / 7.2 / 10.4 / 15초)에
  임팩트가 정확히 떨어지도록 만들어, 비트 스냅 결과가 귀로도 맞게 들린다.
- 상업적 사용·배포·수정에 제약 없음. 저작권 신고 대상 아님.

## 무드 라이브러리 (M6.21)

- 6곡 모두 30초, 4/4 마디 단위로 반복이 매끄럽게, 빠르기(BPM)가 정확히 일정 — 앱이 BPM만으로 비트 시각을 계산한다.
- 경쾌 팝 120 · 로파이 85 · 시네마틱 70 · 하이프 140 · 어쿠스틱 100 · 코지 재즈 90.
- 다시 만들기: `python scripts/audio/make_bgm.py` (ffmpeg 필요, 무료). 한 곡만: `python scripts/audio/make_bgm.py bgm_snap_110`.
- M6.51 스냅 비트 110 추가 — 정보·꿀팁·맛집 훅용. 손뼉(스냅)·808 서브·짧은 하이햇, 28.4초(13마디).
- M6.65 합성기 v2 — 7곡을 같은 ID·BPM으로 다시 합성(배음 악기·리버브·사이드체인·테이프 질감, 모두 -14 LUFS, 160kbps). 필름 레트로 96 · 다이어리 피아노 80 추가.
- M6.66 같은 합성기로 다시 합성 — 테이프 질감·고음 거슬림 줄임 (라이선스 그대로 CC0).
