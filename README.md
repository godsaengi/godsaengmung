# 🐾 갓생멍 | 매일 1분 컴공 챌린지

로그인 없이 하루 한 문제부터 시작하는 컴퓨터공학 CS 퀴즈 웹앱입니다. **정답 확인 → 오답 복습 → 결과 카드 → 친구와 문제 공유** 흐름을 지원합니다.

## 주요 기능

- HTTP·네트워크 / 데이터베이스 / 운영체제 18문제 (기존 12문제 확장)
- 한국 시간 기준 오늘의 문제
- 랜덤 10문제 챌린지, 주제별 연습
- 오답 복습 (다시 정답을 맞히면 오답 목록에서 제거)
- 풀이 수·첫 정답률·연속 학습일 기록 (`localStorage`, 로그인 불필요)
- `?q=문제번호` 방식의 친구 도전 링크, Web Share 또는 복사
- 정답을 노출하지 않는 1080×1350 PNG 결과 카드
- 모바일 화면, 키보드 포커스, 결과 안내

## 실행하기

`index.html`을 브라우저로 열면 됩니다. 호스팅하면 복사·공유 기능과 링크 전달이 더 잘 작동합니다.

### GitHub Pages 무료 배포

저장소의 **Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save** 로 설정하세요. Pages 활성화는 GitHub 저장소 설정 권한이 필요합니다. 활성화된 배포 주소에서 링크를 공유하세요.

## Instagram

https://www.instagram.com/godsaeng.dog.ai/

## 데이터/보안

- 개인 학습기록은 브라우저 내부에서만 보관됩니다. 서버·로그인·광고·분석 스크립트는 없습니다.
- 기존 v1의 첫 답변을 가져오며, v2 이후의 데이터는 `godsaengmung-v2` 키에 보관됩니다.
- 같은 브라우저가 아니면 기록은 동기화되지 않습니다.
- 공유 링크에는 문제 번호만 포함됩니다. 정답·개인 기록은 전송되지 않습니다.
- 날짜와 연속 학습은 `Asia/Seoul` 기준입니다.

## 검증 항목

정적 문법·데이터 검증 외에 배포 뒤 브라우저에서 직접 확인할 항목: 퀴즈 정답/오답, 오늘 문제, 10문제 결과, 오답 복습, 연속 학습, `?q=` 공유 링크, 모바일, PNG 저장, 새로고침 후 기록 유지.


## 2.0 verification notes

- Official Instagram: https://www.instagram.com/godsaeng.dog.ai/
- Topic challenges contain up to 10 questions (6 per topic in the current bank).
- Friend links share one question, not a complete randomized challenge. A publicly deployed HTTP(S) URL is required; local file paths are not shared.
- Reset also removes the legacy v1 record.

Browser checks passed: 18-question bank, 10-question scoring, answer locking, wrong-answer review, PNG download, persistence, friend question links, mobile width, topic filtering, and legacy record reset.
