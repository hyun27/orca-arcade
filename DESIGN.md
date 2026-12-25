# Orca Arcade 디자인 시스템 (`DESIGN.md`)

AI 기본 템플릿(어두운 네이비 + 모노스페이스 + 얇은 테두리 + 틸/앰버 네온)을 피하고, **인쇄된 레트로 아케이드 팜플렛 / 스위스 포스터** 톤앤매너로 설계합니다.

## 1. 핵심 원칙
- **밝은 종이 배경 & 진한 잉크**: `#f5f0e6` 배경 + `#141414` 잉크, 2.5px 직각 보더, 하드 오프셋 그림자(`4px 4px 0 #141414`)
- **과한 네온/그라데이션 금지**: 글로우(box-shadow blur) 대신 단색 면 분할과 도트 패턴으로 질감을 표현
- **텍스트-온리 카드 금지**: 16종 모든 게임 카드에 **고유 SVG 일러스트 썸네일**(`createElementNS` 기반, `innerHTML` 미사용)을 배치
- **절제된 타이포 위계**:
  - 제목/본문: 굵은 고딕 계열 시스템 산세리프 (`Pretendard`, `Malgun Gothic`, `Apple SD Gothic Neo`, `system-ui`)
  - 모노스페이스: 카탈로그 번호(`NO. 01`), 점수, 키캡(`<kbd>`)에만 제한적으로 사용

## 2. 컬러 토큰
| 용도 | HEX |
| --- | --- |
| Paper (배경) | `#f5f0e6` |
| Card Surface | `#fffdf8` |
| Ink (텍스트/선) | `#141414` |
| Muted Ink | `#52504a` |
| Action (Vermilion) | `#d93b2b` |
| Shooter (Cobalt) | `#1d4ed8` |
| Puzzle (Forest) | `#166534` |
| Highlight (Ochre) | `#f5b82e` |

## 3. 보안 / 호환성
- 외부 폰트 CDN, 외부 이미지, 외부 스크립트 **0건**
- DOM 생성은 `document.createElement` / `document.createElementNS` / `.textContent`만 사용
