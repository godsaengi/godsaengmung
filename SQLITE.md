# 🐾 갓생멍 — 매일 CS 챌린지

스크롤 1분 대신 컴공 한 문제. 로그인 없이 HTTP·DB·운영체제 19문제를 학습하는 웹앱입니다.

## 기능
- 오늘의 문제, 랜덤 10문제 챌린지, 주제별 학습, 오답 복습
- 실제로 문제를 푼 날짜를 기준으로 연속 학습과 최근 7일 기록 표시
- 친구에게 같은 문제를 보내는 링크와 PNG 결과 카드
- 스크롤 위치에 따라 앞뒤로 회전하는 CSS 3D 큐브
- 운영체제 동작 줄이기 설정과 수동 동작 끄기, 모바일·키보드 지원

## 브라우저에서 실행
`index.html`, `scroll.css`, `scroll.js`를 같은 폴더에 두고 index.html을 엽니다. 학습 기록은 브라우저에 저장됩니다. 공유 링크는 공개 HTTP(S) 배포 주소에서 사용할 수 있습니다.

GitHub Pages를 사용하려면 저장소 Settings → Pages에서 `main` / `(root)`를 선택합니다. 저장소 업로드만으로 Pages 배포가 완료되는 것은 아닙니다.

## SQLite 백엔드
SQLite 백엔드는 FastAPI로 실행하며 `app.py`가 `questions.json`의 19개 문제를 시작 시 DB에 추가합니다. 기존 문제 ID는 바꾸지 않고, DB의 `data/godsaengmung.sqlite3`에 학습 기록을 저장합니다.

로컬 실행:

```powershell
python -m pip install -r requirements.txt
python app.py
```

브라우저에서 `http://127.0.0.1:8765/`를 열고 `/health`에서 문제 개수를 확인합니다. `DATA_DIR` 환경변수로 SQLite 파일 위치를 바꿀 수 있습니다. 배포 호스트에서는 재시작 뒤에도 파일을 유지하는 영구 디스크를 `DATA_DIR`에 연결해야 서버 학습 기록이 보존됩니다. 영구 디스크가 없으면 재배포나 인스턴스 교체 때 SQLite 기록이 사라질 수 있습니다.

SQLite 백엔드는 별도 서비스입니다. GitHub Pages 정적 사이트는 Python API를 실행하지 않으므로, 이 업로드만으로 Pages 앱이 SQLite에 연결되거나 Render 서비스가 배포되지는 않습니다. 브라우저 버전의 기존 기록은 해당 브라우저 저장소에 계속 남습니다.

## 기록과 개인정보
브라우저 버전의 학습 기록은 브라우저 저장소에 남습니다. SQLite 버전은 임의의 브라우저 ID 쿠키와 문제 풀이 상태를 백엔드 DB에 저장합니다. 이름이나 이메일은 수집하지 않습니다. 친구 링크에는 문제 번호만 포함됩니다. 날짜와 연속 학습은 Asia/Seoul 기준입니다.

Instagram: https://www.instagram.com/godsaeng.dog.ai/

## API
- `GET /health`: DB 연결 및 문제 개수
- `POST /api/answer`: 풀이 저장 또는 `X-Reset: yes`로 풀이 기록 초기화

## 검증
`python -m py_compile app.py`로 Python 문법을 확인하고, `node --check sync.js`로 동기화 스크립트 문법을 확인합니다. `GET /health`로 DB 초기화 뒤 19문제가 있는지 확인할 수 있습니다.
