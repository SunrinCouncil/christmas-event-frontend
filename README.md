# 크리스마스 이벤트

선린인터넷고 크리스마스 이벤트 웹앱입니다.

- 참가: 1·2학년, 1인 1회
- 응모: 12/21 ~ 12/24 — 로그인 → 칭찬 인증서 사진 + 선생님 성함 + 경고 확인 → 응모
- 발표: 12/28 — 로그인 후 당첨 결과 확인 (1~7등, 총 25명)
- 흐름: 응모 폼 → 제출 성공 시 트리 불 켜기 인트로 → 완료 / 발표 후 결과 화면

Next.js(App Router) + Supabase(Auth, Postgres, Storage) + three.js.

## 실행

`.env.local`을 만듭니다.

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

```bash
npm install
npm run dev
```

`/?intro=off`로 인트로 없이 화면을 볼 수 있습니다(검수·스크린샷용).

## Supabase 설정

1. Authentication에서 Google provider를 켜고, Redirect URL에 `<사이트 주소>/auth/callback`을 등록합니다.
2. SQL Editor에서 `supabase/2026-12-19-entry.sql`을 실행합니다. 다음이 만들어집니다.
   - 비공개 버킷 `certificates` (본인 폴더에만 업로드/조회)
   - `entries` 테이블 (사용자당 1건: 이메일, 선생님 성함, 사진 경로, 시각)
   - RPC `submit_entry(선생님 성함, 사진 경로)` · `get_my_entry()`
3. 관리자 패널을 쓰려면 `supabase/2026-12-20-admin.sql`과 `supabase/2026-12-21-review.sql`을 실행하고, `admins` 테이블에 허용할 관리자 이메일을 직접 등록합니다.
   이후 `/admin`에서 로그인하면 응모 현황·선생님별 묶음·인증서 사진 열람·**검수(통과/제외)**·상품 재고를 볼 수 있습니다.
   당첨 배정은 자동으로 하지 않으며, 검수 통과(`is_valid = true`)한 응모 중에서 나중에 직접 `raffle_results`에 넣습니다.

4. 기존 테이블을 준비합니다.
   - `prizes`: `id, name, total_count, remaining_count, weight` — 1~7등, 공지 기준 총 25개 (1·2·3·3·4·5·7)
   - `raffle_results`: 당첨자 배정 결과
   - RPC `get_my_christmas_prize()`: 본인 당첨 상품 이름을 돌려줍니다.

추첨은 자동이 아닙니다. 12/24 마감 후 인증서를 검수하고, 당첨자를 정해 `raffle_results`에 넣으면 12/28부터 결과 화면에 나옵니다.

## 이벤트 설정

학교 도메인, 응모 마감, 공개 시각, 상품 목록은 `utils/event.ts`에 있습니다. 상품 이름은 DB `prizes` 테이블이 기준이고, `utils/event.ts`의 `PRIZES`는 랜딩 화면 표시용입니다.
