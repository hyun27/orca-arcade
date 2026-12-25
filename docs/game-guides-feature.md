# 게임 방법·설명 매뉴얼 모달 및 다국어(KO/EN) 설계 문서

`Orca Arcade` 허브에서 50종 게임의 **목표 · 게임 하는 방법 · 조작법 · 플레이 팁**을 즉시 확인할 수 있는 매뉴얼 모달과 **한국어(KO) / 영어(EN)** 언어 전환 기능의 구조·검증 기록입니다.

## 1. 변경 파일 및 코드 구조

- `game-guides.js` (신규)
  - `window.ORCA_GAME_GUIDES` 전역 객체에 50종 게임의 한국어 가이드를 `id` 키로 분리 저장.
  - 각 항목 구조: `{ goal: string, steps: string[], tips: string[] }`.
- `game-guides-en.js` (신규)
  - `window.ORCA_GAME_GUIDES_EN` 전역 객체에 50종 게임의 영어 메타데이터(`description`, `controls`)와 가이드를 `id` 키로 분리 저장.
- `index.html`
  - 마스트헤드 메타 영역에 `KO / EN` 언어 토글 버튼(`.lang-switch`) 추가.
  - `role="dialog"`, `aria-modal="true"`, `aria-labelledby="guideTitle"` 기반 매뉴얼 모달 마크업 추가.
  - `games.js` 앞에 `game-guides.js`, `game-guides-en.js` 순서로 로드.
- `games.js`
  - `I18N` 사전으로 허브 UI(제목, 메타, 검색, 필터, 빈 상태, 모달 헤더/버튼, 푸터)를 `ko`/`en`으로 전환.
  - `localStorage` 키 `orcaArcade.lang`에 선택 언어를 저장해 재방문 시 유지.
  - `<html lang>` 및 `document.title` 동기화.
  - 카드 하단 `.card-actions`에 `? 설명` / `? Guide` 버튼 추가 및 모달 열기/닫기(`Esc`, 배경 클릭, 포커스 복원, 스크롤 잠금).
  - 검색(`getVisibleGames`) 시 한국어/영어 메타데이터와 가이드 키워드를 모두 포함해 검색 가능.
- `style.css`
  - `DESIGN.md`의 크림 종이(`#f5f0e6`)·잉크(`#141414`)·직각 보더·하드 오프셋 그림자 토큰을 그대로 재사용해 언어 토글 및 매뉴얼 모달 스타일링.

## 2. 설계 의도 및 고려사항

1. **데이터/UI 분리(모듈화)**: 50종 게임의 한국어·영어 가이드를 별도 파일로 분리해 `games.js` 비대화를 방지하고 유지보수 편의성을 확보.
2. **보안/오프라인 원칙 준수**: 외부 CDN/폰트/이미지 0건, `innerHTML` 미사용(`document.createElement` + `textContent`만 사용).
3. **범위 안내**: 이번 작업의 영문 지원 범위는 **허브 UI 및 50종 게임 카드 설명·매뉴얼 모달**입니다. 각 개별 게임 폴더(`games/*/`) 내부의 캔버스/HUD 텍스트 영문화는 별도 후속 작업으로 분리합니다.

## 3. 검증 방법

- Python 정적 검사: `game-guides.js` 및 `game-guides-en.js` 모두 50종 ID 1:1 매핑·누락/중복 0건, 보안 위험 패턴 0건 확인.
- 헤드리스 Chrome(`--mute-audio`): 허브 초기 렌더링(50개 버튼), KO 모달 열기·`Esc` 닫기, EN 전환 후 카드/모달 영문 표시, 가이드 키워드 검색, 데스크톱 스크린샷 확인.
