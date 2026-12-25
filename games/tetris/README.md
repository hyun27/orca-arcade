# 🎮 Orca Test Tetris

외부 라이브러리나 빌드 과정 없이 **단일 HTML 파일(`index.html`)** 로 만든 다크 모드 웹 테트리스 게임입니다.  
**Orca**의 멀티 에이전트 협업 기능을 테스트하면서, **Gemini**(기획·조율·확인)와 **Claude**(구현·검증)의 역할 분담으로 제작했습니다.

👉 **[Orca Arcade에서 바로 플레이하기](https://hyun27.github.io/orca-arcade/games/tetris/)**

![테트리스 플레이 화면](./docs/preview.png)

## ✨ 주요 기능

- **표준 10×20 게임판 & 7-bag 랜덤**: 모든 블록이 고르게 등장하며, 고스트 블록 미리보기와 다음 블록 미리보기를 제공합니다.
- **홀드(Hold) 기능**: `C` 또는 `Shift` 키로 블록을 보관/교체할 수 있습니다 (1드롭당 1회 제한, 사용 시 흐리게 표시).
- **SRS 회전 & T-스핀**: JLSTZ / I 표준 SRS 월 킥 테이블을 지원하며, 3코너 규칙 기반의 **T-스핀 / T-스핀 미니**(5번째 킥 승격 포함), **백투백(1.5×)**, **콤보 보너스**, 페이드아웃 알림 토스트가 구현되어 있습니다.
- **락 딜레이(Lock Delay)**: 바닥에 닿은 상태에서 이동/회전 시 최대 15회까지 고정 타이머를 초기화해 T-스핀을 여유 있게 마무리할 수 있습니다.
- **Web Audio API 효과음**: 별도 오디오 파일 없이 브라우저에서 직접 합성한 효과음을 재생하며, `M` 키 또는 버튼으로 음소거할 수 있습니다(`localStorage` 저장).
- **편의 기능**: 창 포커스가 벗어나면 자동 일시정지되며, `P` / `Esc` 키로 일시정지 및 재개가 가능합니다.
- **무의존성 단일 파일**: HTML + CSS + Vanilla JavaScript로만 구성되어 어디서든 바로 열 수 있습니다.

## ⌨️ 조작법

| 키 | 동작 |
| --- | --- |
| `←` / `→` | 좌우 이동 |
| `↓` | 빨리 내리기 (소프트 드롭) |
| `Space` | 바로 내리기 (하드 드롭) |
| `↑` / `X` | 오른쪽(시계 방향) 회전 |
| `Z` | 왼쪽(반시계 방향) 회전 |
| `C` / `Shift` | 홀드 (교체) |
| `P` / `Esc` | 일시정지 / 계속하기 |
| `M` | 음소거 토글 |
| `R` | 다시 시작 |
| `Enter` | 시작 화면에서 게임 시작 |

> 💡 Windows 환경에서는 `Shift`를 빠르게 5번 누르면 고정 키 안내가 뜰 수 있으므로 홀드 키는 **`C`** 사용을 권장합니다.

## 📁 프로젝트 구조

```text
orca-test-tetris/
├── index.html        # 단일 파일 테트리스 게임 (HTML + CSS + JS)
├── docs/
│   └── preview.png   # README 미리보기 스크린샷
├── .gitignore
├── LICENSE           # MIT License
└── README.md
```

## 🚀 로컬에서 실행하기

빌드나 패키지 설치가 필요 없습니다. 저장소를 내려받은 뒤 `index.html`을 브라우저로 열기만 하면 됩니다.

```bash
git clone https://github.com/hyun27/orca-arcade.git
cd orca-test-tetris
```

## 🛠️ 제작 과정 (Orca 멀티 에이전트 협업)

1. **기획 및 작업 조율 (Gemini / Antigravity)**: 목표 설정, 기능 명세 정리, Orca Orchestration으로 Claude 워커 실행 및 후속 작업 전달
2. **구현 및 자동 검증 (Claude)**: `index.html` 단일 파일 구현, 헤드리스 브라우저 기반 핵심 로직 및 SRS/T-스핀 검증
3. **최종 확인 및 배포 (Gemini + Orca)**: Orca 내장 브라우저에서 렌더링·콘솔 오류 확인, `Esc` 일시정지 개선, GitHub Pages 배포

## 📄 라이선스

[MIT License](./LICENSE)
