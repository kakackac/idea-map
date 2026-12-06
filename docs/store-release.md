# 스토어 배포 안내 (구글 플레이 · 앱스토어)

씨앗 앱은 웹 버전(`app/dist`)을 그대로 감싼 앱이다(Capacitor 8). 화면과 기능은 웹과 같고, 아래 세 가지만 앱에서 다르게 동작한다.

- **로그인**: 구글 등은 앱 안 화면에서의 로그인을 막기 때문에 기기의 기본 브라우저가 열리고, 끝나면 `app.ssiat.note://login` 주소로 앱에 돌아온다.
- **내보내기**: 다운로드 대신 공유 창이 열린다(파일에 저장, 사진에 저장, 보내기, 인쇄).
- **안드로이드 뒤로 가기**: 이전 화면으로 가고, 첫 화면에서는 앱을 닫는다.

## 올리기 전에 정할 것

1. **앱 ID** `app.ssiat.note`: 두 스토어에서 앱을 구분하는 영구 이름이다. 첫 업로드 뒤에는 바꿀 수 없다. 바꾸려면 `capacitor.config.ts`, `android/app/build.gradle`(namespace, applicationId), `android/app/src/main/AndroidManifest.xml`(scheme), `android/app/src/main/res/values/strings.xml`, `ios/App/App.xcodeproj`(PRODUCT_BUNDLE_IDENTIFIER), `ios/App/App/Info.plist`(URL scheme), `src/lib/native.ts`(LOGIN_RETURN)를 함께 바꾼다. 보통 본인 소유 도메인을 뒤집어 쓴다.
2. **운영자 연락처**: 약관 화면의 문의 이메일. 두 스토어 모두 개인정보처리방침 주소와 연락처를 요구한다.
3. **개인정보처리방침 주소**: `https://<배포 주소>/#/legal`

## 한 번만 하는 설정

- **Supabase** Authentication → URL Configuration → Redirect URLs에 `app.ssiat.note://login` 추가. 이게 없으면 앱에서 로그인이 끝나도 앱으로 돌아오지 않는다.
- **애플 로그인**: 앱스토어 심사 지침 4.8에 따라, 구글·카카오 같은 외부 로그인을 제공하면 애플 로그인도 함께 제공해야 한다. Supabase에서 Apple 제공자를 켜야 한다.
- **계정 삭제**: 두 스토어 모두 앱 안에서 계정을 지울 수 있어야 한다. 설정 → 회원 탈퇴로 이미 된다.

## 구글 플레이

필요한 것: Google Play 개발자 계정(등록비 25달러, 1회). 개인 계정으로 새로 만들면 정식 공개 전에 비공개 테스트(테스터 12명, 14일)를 거쳐야 한다.

1. 업로드 키를 만든다(한 번, 본인 컴퓨터에서). 이 파일과 비밀번호는 저장소나 다른 사람에게 보내지 않는다. 잃어버리면 구글에 키 재설정을 요청해야 한다.
   `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
2. 빌드 방법은 둘 중 하나.
   - **GitHub에서**: 저장소 Settings → Secrets and variables → Actions에 `ANDROID_KEYSTORE_BASE64`(`base64 -w0 upload.jks` 결과), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`를 넣고 Actions 탭에서 "Android app"을 실행한다. 결과물 `android`에 서명된 `.aab`가 들어 있다.
   - **내 컴퓨터에서**(Android Studio 필요): `app/android/app/keystore.properties`에 `storeFile`, `storePassword`, `keyAlias`, `keyPassword`를 적고 `npm run app:sync` 후 `cd android && ./gradlew bundleRelease`.
3. Play Console에서 앱을 만들고 `.aab`를 올린다. 스토어 등록정보(설명, 스크린샷, 512px 아이콘, 1024x500 그래픽), 데이터 보안 양식(로그인 시 이메일과 노트 내용 수집, 전송 중 암호화, 삭제 요청 가능), 콘텐츠 등급, 개인정보처리방침 주소를 채운다.
4. 새 버전을 올릴 때마다 `android/app/build.gradle`의 `versionCode`를 1씩 올린다.

## 앱스토어

필요한 것: Apple Developer Program(연 99달러), Xcode가 있는 Mac(없으면 Codemagic 같은 클라우드 빌드 서비스).

1. Mac에서 `npm ci && npm run app:ios`로 Xcode를 연다.
2. Signing & Capabilities에서 Team을 고른다. 번들 ID는 `app.ssiat.note`.
3. Product → Archive → Distribute App → App Store Connect.
4. App Store Connect에서 앱 정보, 스크린샷(6.9형 아이폰, 13형 아이패드), 개인정보 처리 항목("앱이 수집하는 데이터": 이메일, 사용자 콘텐츠, 추적 없음), 개인정보처리방침 주소, 심사용 로그인 계정을 채우고 심사를 요청한다.
5. 새 버전마다 Xcode의 Version/Build를 올린다.

## 유료 전환 때 알아둘 점

앱 안에서 디지털 기능을 파는 경우 두 스토어 모두 자체 결제(인앱 결제)를 써야 하고 수수료가 붙는다(보통 15~30%). 웹 결제만 쓰고 앱에서는 결제 화면을 보여 주지 않는 방법도 있다. 유료 모델을 정할 때 함께 결정한다.

## 아직 확인하지 못한 것

- 이 작업 환경에서는 안드로이드 SDK와 Xcode를 쓸 수 없어 실제 기기에서 앱을 실행해 보지 못했다. 빌드는 GitHub Actions에서 확인한다.
- 실제 기기에서 볼 것: 로그인 후 앱으로 돌아오는지, 내보내기 공유 창, 사진 넣기, 펜 필기, 노치·홈 표시줄 여백, 키보드가 입력 칸을 가리지 않는지.
- 아이폰은 저장 공간이 부족하면 앱 안 웹 저장소를 비울 수 있다. 로그인하지 않은 노트는 그때 사라질 수 있으므로 앱에서는 로그인을 권하는 안내를 넣는 것을 검토한다.

## 고칠 때의 흐름

웹 코드를 고친 뒤 `npm run app:sync`를 하면 두 앱 프로젝트에 새 웹 빌드가 들어간다. 아이콘과 시작 화면은 `app/assets`의 원본을 바꾸고 `npx @capacitor/assets generate --android --ios`.
