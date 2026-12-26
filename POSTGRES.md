# 갓생멍 PostgreSQL

## 서버 실행

GitHub Pages는 정적 버전만 제공합니다. 서버판은 저장소 루트에서 `pip install -r requirements.txt` 후 `python app.py`로 실행합니다. 호스팅 환경에 전용 PostgreSQL의 DATABASE_URL과 HTTPS 호스트 이름 APP_HOST를 설정합니다. Render에서는 RENDER_EXTERNAL_HOSTNAME을 자동으로 사용합니다. 비밀번호는 호스팅 서비스의 비밀 변수로만 관리합니다. 첫 실행 시 테이블 생성 권한이 필요하며 별도 앱 전용 DB를 사용합니다. 상태 확인은 /health 에서 가능합니다. 서버판도 익명 브라우저 쿠키를 사용하며 계정 기반 동기화는 제공하지 않습니다.

## 로컬 실행

Windows에서 PostgreSQL 18과 Python 3.12를 사용합니다. 압축을 풀고 이 문서가 있는 폴더에서 PowerShell을 엽니다.

```powershell
python -m pip install -r requirements.txt
.\start.ps1 -Check
.\start.ps1
```

서버가 시작되면 http://127.0.0.1:8765/ 를 엽니다. Ctrl+C로 종료합니다. index.html만 열면 브라우저 저장 모드가 실행됩니다.

전용 클러스터는 상위 폴더의 .pg-local/quiz에 생성됩니다. .pg-local에는 인증 정보와 데이터가 있으므로 공유하거나 커밋하지 마세요. 기본 설치 위치는 C:\Program Files\PostgreSQL\18\bin입니다. 포트 충돌이나 초기화 실패 시 .pg-local/quiz.log와 설치 경로를 확인하세요.

DB는 godsaengmung, 포트는 55433입니다. 질문 번호 0~18은 공유 링크와 일치합니다. questions.json은 신규 문항 초기 적재용입니다. 같은 번호의 기존 문항은 덮어쓰지 않습니다. 웹 요청은 mung_web 역할로 처리합니다. POST /api/answer는 서버에서 채점하며 동일한 제출 UUID를 중복 저장하지 않습니다.

로컬 전용입니다. 쿠키로 브라우저를 구분하며 계정 로그인이나 기기 간 동기화를 제공하지 않습니다. 쿠키를 지우면 이전 서버 기록과 연결이 끊깁니다. 공개 사이트와 주소가 달라 기존 공개 앱의 기록은 자동 이전되지 않습니다. 최근 풀이 목록은 IndexedDB에 남습니다. 로컬 주소의 공유 링크는 다른 기기에서 열리지 않습니다. 공개 배포 전에는 별도의 인증, HTTPS, 호스팅 구성이 필요합니다.
