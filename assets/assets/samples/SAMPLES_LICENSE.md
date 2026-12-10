# 템플릿 미리보기 샘플 영상

`sample_01.mp4` ~ `sample_06.mp4` — 템플릿 갤러리 미리보기 전용 소재.

- 제작: Gradie 개발 과정에서 ffmpeg `gradients` 필터로 직접 합성 (2026-11-06)
- 촬영물·타인의 저작물·인물 없음 → 초상권·저작권 이슈 없음
- 라이선스: **CC0 1.0** (퍼블릭 도메인 헌정)
- 규격: 360×640 · 30fps · 12초 · H.264, 개당 약 30~90KB

재생성:

```bash
ffmpeg -f lavfi -i "gradients=s=360x640:r=30:d=12:speed=0.02:type=linear:n=3:c0=0xFF6B35:c1=0xF7C59F:c2=0xD7263D" \
  -c:v libx264 -preset slow -crf 30 -pix_fmt yuv420p -profile:v main -movflags +faststart -an sample_01.mp4
```

(나머지는 색·`type`·`speed`만 다름 — 커밋 기록 참고)

## 실제 촬영 영상 (M6.52, 2026-11-10)

`sample_07.mp4` ~ `sample_23.mp4` — 갤러리 템플릿 미리보기 전용 소재.

- 출처: [Pexels](https://www.pexels.com) — **Pexels 라이선스** (https://www.pexels.com/license/).
  무료, 출처 표기 불필요, 편집·앱 안 사용 허용. 금지: 다른 스톡 사이트 재배포,
  편집 없이 그대로 판매, 인물·브랜드가 보증하는 것처럼 쓰기, 상표로 쓰기.
- 가공: 540×960 버전을 내려받아 360×640 · 30fps · 최대 12초로 잘라 다시 인코딩(소리 없음).
  원본은 저장소에 넣지 않는다.
- 얼굴이 알아볼 만큼 나오는 영상은 넣지 않았다 (손·음식·풍경·발·뒷모습).
  템플릿 미리보기 이외의 용도(광고 소재 등)로 쓰기 전에 다시 확인할 것.

| 파일 | 장면 | Pexels 영상 | 만든 사람 | 구간 |
| :-- | :-- | :-- | :-- | :-- |
| sample_07.mp4 | 라테 붓기 | https://www.pexels.com/video/28889095/ | Ammad Rasool | 0~12초 |
| sample_08.mp4 | 가니시 올리기 | https://www.pexels.com/video/7008582/ | Anna Tarazevich | 0~11초 |
| sample_09.mp4 | 플레이팅 | https://www.pexels.com/video/7008573/ | Anna Tarazevich | 0~10초 |
| sample_10.mp4 | 달걀 버거 | https://www.pexels.com/video/6092266/ | alleksana | 0~11초 |
| sample_11.mp4 | 카페 공간 | https://www.pexels.com/video/35490941/ | Zeynep Coşkun | 0~12초 |
| sample_12.mp4 | 김 나는 머그 | https://www.pexels.com/video/20736942/ | Emrah | 0~12초 |
| sample_13.mp4 | 비 오는 창가 | https://www.pexels.com/video/35170762/ | Marwa Basbous | 0~12초 |
| sample_14.mp4 | 해변 파도 | https://www.pexels.com/video/31158076/ | Magda Ehlers | 5~17초 |
| sample_15.mp4 | 위에서 본 파도 | https://www.pexels.com/video/11295300/ | Dronepilot Chile | 0~12초 |
| sample_16.mp4 | 산길 드라이브 | https://www.pexels.com/video/33587167/ | Lindsey Mateo | 0~12초 |
| sample_17.mp4 | 길 걷는 발 | https://www.pexels.com/video/34913017/ | Burak Elçi | 2~14초 |
| sample_18.mp4 | 책상 필기 | https://www.pexels.com/video/34616248/ | Jakub Zerdzicki | 0~12초 |
| sample_19.mp4 | 옷장 정리 | https://www.pexels.com/video/37356839/ | Letícia Alvares | 0~12초 |
| sample_20.mp4 | 선물 언박싱 | https://www.pexels.com/video/36599068/ | Saliha Nur Söğütlü | 0~12초 |
| sample_21.mp4 | 화장품 | https://www.pexels.com/video/7614789/ | Tima Miroshnichenko | 0~12초 |
| sample_22.mp4 | 야시장 불빛 | https://www.pexels.com/video/10529564/ | Natalya Fedorova | 0~12초 |
| sample_23.mp4 | 스케치하는 손 | https://www.pexels.com/video/7857064/ | Greta Hoffman | 0~10초 |
