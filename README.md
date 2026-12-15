# Lottery Machine

이름을 넣으면 참가자마다 구슬 하나가 코스를 굴러 내려갑니다. 장애물을 지나 **결승선에 먼저 닿은 구슬의 주인**이 당첨입니다.

- 휴대폰 한 손으로: 첫 화면에서 이름을 붙여넣고 바로 시작
- 참가자 이름 붙여넣기: 줄바꿈·쉼표 아무거나, `이름*3`(구슬 3개), `이름/2`(무게)도 됩니다
- 당첨 규칙: 1등 / 꼴찌 / 여러 명(순위 범위)
- 결과 화면: 당첨자 이름을 화면 가득 띄우고, 같은 이름으로 바로 다시 뽑을 수 있습니다
- 광고·추적·외부 서버 호출 없음 (글꼴만 jsDelivr에서 받아옵니다)

![첫 화면](docs/preview-setup.png)

휴대폰에서는 이렇게 결과가 나옵니다:

<img src="docs/preview-result.png" alt="당첨 결과 화면" width="320" />

## 원본과 라이선스

이 프로젝트는 [lazygyu/roulette](https://github.com/lazygyu/roulette) (Marble Roulette) 을 포크해 화면과 이름을 새로 만든 사본입니다.

- 원본 코드: Copyright (c) 2022 LazyGyu, **MIT License** — [LICENSE](./LICENSE) 파일에 원문 그대로 남아 있습니다.
- 원본의 물리 동작(참가자별 구슬 경주, `box2d-wasm` 기반)과 맵 데이터는 그대로 사용했습니다.
- **"Marble Roulette" / "마블 룰렛"은 lazygyu의 상표**이며 이 사본의 이름이 아닙니다. 이 앱의 이름은 저장소 이름에 맞춘 **Lottery Machine** 입니다.
- 맵 중 "밤을 달리다(Yoru ni Kakeru)"는 원본 저장소에 기여된 맵(item4)입니다.

## 무엇을 바꿨나

| 영역 | 원본 | 이 사본 |
| --- | --- | --- |
| 이름·화면 | 마블 룰렛™, 좌하단 설정 패널 | Lottery Machine, 왼쪽 설정 카드 + 오른쪽 안내 |
| 색·타이포 | 검정 바탕 + 청록 네온 | 짙은 남색 바탕 + 금색 구슬/흰 코스, Pretendard |
| 첫 화면 | 작은 설정 패널, 이름 입력이 아래 | 큰 제목, 참가자 카드, 하단 고정 "뽑기 시작" 버튼 |
| 결과 연출 | 캔버스에 당첨자 텍스트 | 카운트다운(3·2·1) → 캔버스 연출 → 금색 결과 카드 + 축하 조각 |
| 모바일 | 데스크톱 패널을 그대로 축소 | 세로 화면 전용 배치, 16px 입력 글꼴(확대 방지), 한 손 닿는 하단 버튼 |
| 부가 기능 | 광고, 맵 공유마당, 녹화, 상점, 분석 | 모두 제거 (외부 서버·광고·추적 없음) |
| 코드 | `adService`/`mapSelector`/`adRenderer` 등 | 광고·커뮤니티맵·녹화 코드 삭제, `src/ui.ts` 로 화면 로직 분리 |

## 개발

```shell
npm install
npm run dev     # http://localhost:1235
npm run build   # dist/ (GitHub Pages 경로 /Lottery_Machine_R/ 기준)
```

- TypeScript + [Parcel](https://parceljs.org) + [box2d-wasm](https://github.com/Birch-san/box2d-wasm)
- 물리 시뮬레이션만 돌려보기: `npm run simulate -- bench`, `npm run simulate -- stuck`
- lint: `npm run lint` (Biome)

## 배포

`main` 에 푸시하면 GitHub Actions(`.github/workflows/deploy.yml`)가 빌드해 GitHub Pages 에 올립니다.
공개 주소: **https://gwisin.github.io/Lottery_Machine_R/**

## License

MIT — [LICENSE](./LICENSE). 원본 저작권 고지와 허가 문구를 그대로 유지합니다.
