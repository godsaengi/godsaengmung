# 갓생멍 1.0

웹 버전 2593d22를 바탕으로 제작한 오프라인 앱입니다. 퀴즈 19개, 챌린지, 오답 복습, 기록, 회원가입과 게스트 모드를 지원합니다. 앱의 개인 기록은 해당 기기 앱 안에만 보관됩니다. 웹 버전의 기존 기록은 그대로 남습니다. 비밀번호를 잊거나 앱 데이터를 지우면 계정 기록을 복구할 수 없습니다.

## Android

Android 8 이상과 최신 Android System WebView가 필요합니다. APK를 열어 설치한 뒤 갓생멍 아이콘을 누르세요. Play 스토어 배포본이 아닌 직접 설치용 파일입니다. 앱 자체에는 인터넷, 카메라, 연락처, 위치 또는 저장소 권한이 없습니다. 외부 공유, Instagram 및 파일 저장은 시스템 앱을 통해 처리합니다.

## Windows

Windows 10 또는 11 64비트용입니다. 압축을 풀고 Godsaengmung.exe를 실행하세요. 처음 뜨는 창에서 예를 누르면 사용자 시작 메뉴에 갓생멍 바로가기가 생기고, 아니요를 누르면 설치 없이 실행됩니다. Windows 코드 서명 인증서는 적용하지 않았습니다.

Microsoft Office의 호환되는 WebView2 구성 요소가 있으면 앱 창으로 열립니다. 다른 환경에서는 Edge 또는 Chrome의 앱 창으로 열립니다. 실행 방식에 따라 기록 저장소가 달라질 수 있습니다. 앱을 다시 시작하면 게스트로 열리며 아이디와 비밀번호로 다시 로그인할 수 있습니다.

앱 파일 및 기록은 %LOCALAPPDATA%\Godsaengmung 아래에 있습니다. 제거하려면 앱을 닫고 시작 메뉴에서 갓생멍 바로가기를 제거하세요. 해당 폴더까지 지우면 학습 기록과 계정도 사라집니다.

## 소스에서 빌드하기

저장소 루트에서 아래 명령을 실행합니다. 앱은 웹 버전의 HTML, CSS, JavaScript, 아이콘을 함께 사용합니다. 웹 코드를 수정한 후에는 앱도 다시 빌드해야 변경 사항이 반영됩니다.

### Android

Windows에서 Python 3, JDK 17, Android SDK Platform 36과 Build Tools 36.0.0을 준비하세요. SDK를 다른 위치에 설치했다면 ANDROID_HOME을 설정합니다.

```powershell
python apps/build_android.py
```

결과 파일은 `apps/build/Godsaengmung-1.0.apk`입니다. 최초 실행 시 사용자 홈의 `.godsaengmung/signing`에 서명 파일을 만듭니다. 기존 배포본을 업데이트할 때는 최초 서명 파일이 있는 폴더를 MUNG_SIGNING_DIR로 지정하고 AndroidManifest.xml의 versionCode를 올리세요. 키와 비밀번호는 저장소 밖에 보관하세요.

### Windows

Python 3과 .NET Framework 4.8을 사용합니다. Microsoft.Web.WebView2.Core.dll과 Microsoft.Web.WebView2.WinForms.dll이 있는 폴더를 WEBVIEW2_SDK로 지정할 수 있습니다.

```powershell
./apps/build_windows.ps1
```

결과 파일은 `apps/build/Godsaengmung.exe`입니다.

### 화면 테스트

Node.js와 Playwright가 필요합니다. CHROME_PATH에 설치된 Chrome 실행 파일을 지정하거나 Playwright의 Chromium을 설치하세요.

```powershell
python apps/bundle.py
node apps/check.cjs
```

데스크톱 오프라인 화면과 모바일 화면에서 로그인, 게스트 풀이, 기록 복원과 이미지 생성을 검사합니다. 안드로이드 공유 및 파일 저장은 모의 연결을 사용하므로 실제 기기에서 별도 확인이 필요합니다.
