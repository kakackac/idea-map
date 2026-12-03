# Supabase 설정

앱의 로그인과 기기 간 이어짐은 Supabase 프로젝트 하나를 씁니다. 아래 순서대로 한 번만 하면 됩니다.

## 1. 데이터베이스 만들기

1. Supabase 대시보드에서 프로젝트를 열고 왼쪽 메뉴의 **SQL Editor** 로 갑니다.
2. [`migrations/0001_items.sql`](migrations/0001_items.sql) 의 내용을 전부 복사해 붙여 넣고 **Run** 을 누릅니다. "Success" 가 나오면 끝입니다. 여러 번 실행해도 괜찮습니다.
3. 확인: 왼쪽 **Table Editor** 에 `items` 표가 보이고, 표 이름 옆에 RLS 가 켜져 있다고 나옵니다.

이 스크립트가 만드는 것

- `items` 표: 섹터, 아이디어, 블록을 한 줄씩 저장합니다.
- 접근 규칙(RLS): 로그인한 본인의 줄만 읽고 쓸 수 있습니다. 로그인하지 않은 접근은 모두 막힙니다.
- 실시간 전달: 한 기기에서 고치면 다른 기기에 바로 전달됩니다.
- `delete_account()`: 앱 안의 "회원 탈퇴"가 부르는 기능으로, 본인 계정과 노트를 모두 지웁니다.

## 2. 앱 주소 등록

로그인은 "앱 → 구글 등 → 다시 앱" 순서로 돌아오기 때문에, 돌아올 앱 주소를 Supabase 에 알려 줘야 합니다.

1. 대시보드 **Authentication > URL Configuration** 으로 갑니다.
2. **Site URL** 에 배포한 앱 주소(예: `https://내주소.example/`)를 넣습니다.
3. **Redirect URLs** 에 같은 주소를 추가합니다. 내 컴퓨터에서 시험하려면 `http://localhost:5173/` 도 추가합니다.

## 3. 로그인 방법 켜기

대시보드 **Authentication > Sign In / Providers** 에서 하나씩 켭니다. 각 회사의 개발자 사이트에서 "클라이언트 ID"와 "비밀 값"을 받아 여기에 넣고, Supabase 가 보여 주는 **Callback URL** 을 그 회사 쪽에 등록하는 방식입니다.

| 로그인 | 준비하는 곳 | 메모 |
| --- | --- | --- |
| Google | Google Cloud Console | [Supabase 안내](https://supabase.com/docs/guides/auth/social-sign-in/auth-google). 가장 먼저 붙이기를 권합니다. |
| 카카오 | Kakao Developers | Supabase 기본 지원. |
| Apple | Apple Developer (유료 개발자 계정 필요) | Supabase 기본 지원. 스토어 출시 때 꼭 필요합니다. |
| 네이버 | NAVER Developers | 기본 목록에 없어 **New Provider > Manual configuration** 으로 추가합니다. 식별자는 반드시 `custom:naver` 로 합니다. 네이버가 돌려주는 회원 정보 형식이 Supabase 와 맞는지는 아직 확인하지 못했습니다. ([Supabase 안내](https://supabase.com/docs/guides/auth/custom-oauth-providers)) |

## 알아둘 점

- 앱에는 **Publishable key** 만 들어갑니다(`app/.env`). **Secret key 와 데이터베이스 비밀번호는 어디에도 올리지 않습니다.**
- 사진은 지금은 노트 내용 안에 함께 저장됩니다. 사진이 많아지면 파일 저장소로 옮길 예정입니다.
- 무료 요금제는 1주일 동안 쓰지 않으면 프로젝트가 멈춥니다. 대시보드에서 다시 켜면 됩니다.
