# 크리스마스 상품 추첨

선린인터넷고 크리스마스 이벤트 웹앱입니다. 학교 Google 계정(`@sunrint.hs.kr`)으로 로그인하면 1인 1회 자동 추첨되고, 결과는 공개 시각 이후에 보입니다.

Next.js(App Router) + Supabase(Auth, Postgres).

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

## Supabase 설정

Authentication에서 Google provider를 켜고, Redirect URL에 `<사이트 주소>/auth/callback`을 등록합니다.

데이터베이스에는 아래 항목이 있어야 합니다(생성 SQL은 이 저장소에 없습니다).

- `prizes`, `raffle_results` 테이블
- `draw_christmas_prize()`: 재고가 있는 상품을 1인당 하나 배정합니다.
- `get_my_christmas_prize()`: 본인 상품 이름만 돌려줍니다.

## 이벤트 설정

학교 도메인과 결과 공개 시각은 `utils/event.ts`에서 바꿉니다. 도메인은 `draw_christmas_prize()`의 검사도 함께 바꿔야 합니다.
