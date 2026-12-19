# 아키텍처 & 연동 구조

선린인터넷고 크리스마스 이벤트 웹앱의 현재 코드 구조와 외부 서비스 연계를 정리한다.
기준 커밋: `6808ec1` (2026-12-19)

## 1. 한 줄 요약

Next.js 16 App Router 서버 컴포넌트가 Supabase에서 로그인·응모·당첨 상태를 읽어 한 페이지의 상태를 고르고,
클라이언트 컴포넌트가 눈 쌓인 트리 3D(three.js)·인트로 스와이프·인증서 업로드·결과 연출을 담당한다.
배포는 Vercel, 데이터·인증·사진은 Supabase, 로그인은 학교 Google 계정.

## 2. 기술 스택

| 구분 | 사용 |
|---|---|
| 프레임워크 | Next.js 16.5.1 (App Router, Turbopack, `cacheComponents: true`) |
| UI | React 19.3.1, Tailwind CSS v4 (`@theme` 토큰), 자체 CSS 애니메이션 |
| 3D | three.js 0.187 (`RoomEnvironment`, `RoundedBoxGeometry` 포함) |
| 인증/DB/스토리지 | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) |
| 폰트 | Noto Sans KR via `next/font/google` (빌드 시 Google Fonts에서 내려받음) |
| 배포 | Vercel |

## 3. 디렉터리 구조

```
app/
  layout.tsx        루트 레이아웃. 폰트 변수, page-shell 래퍼
  fonts.ts          Noto Sans KR (--font-noto)
  globals.css       디자인 토큰(@theme), 타입 클래스(t-h1/t-h2/t-h3/t-body/t-small/t-caption),
                    애니메이션(rise, pop, spin, pulse-ring, confetti, throb, page-shell)
  page.tsx          서버 컴포넌트. 로그인/응모/대기/결과 상태 분기 (모든 화면이 이 한 라우트)
  auth/callback/route.ts   OAuth 콜백 (코드 교환 + 도메인 검사)
components/
  EntryForm.tsx     'use client'. 인증서 사진 + 선생님 성함 + 경고 동의 → 서버 액션 submitEntry 호출
  ReceiptUpload.tsx 'use client'. 당첨 화면의 수령 인증 사진 미리보기(저장 안 함)
  LoginButton.tsx   'use client'. Google OAuth 시작
  TreeScene.tsx     'use client'. three.js 눈 쌓인 트리 (charge/lit props)
  RibbonIntro.tsx   'use client'. 응모 직후 1회: 스와이프로 트리 불 켜기 오버레이
  ResultReveal.tsx  'use client'. 결과 전 1.9초 "두근두근" 연출
utils/
  event.ts          공통 상수 (도메인, 날짜, 상품 목록, 로그인 오류 문구)
  has-date-passed.ts  connection() 후 Date.now() 비교
  supabase/client.ts  브라우저 클라이언트
  supabase/server.ts  서버 클라이언트 (cookies)
proxy.ts            Next 프록시(미들웨어). 모든 요청에서 Supabase 세션 쿠키 갱신
supabase/2026-12-19-entry.sql   응모용 버킷/테이블/RPC/권한 SQL
```

라우트는 `/` 하나뿐이고 `/auth/callback`이 OAuth 콜백 전용이다.

## 4. 요청 처리 흐름 (공통)

1. 요청이 오면 `proxy.ts`가 먼저 돈다 (matcher: `_next/static`, `_next/image`, `favicon.ico`, `auth/callback` 제외).
   `supabase.auth.getClaims()`를 호출해 만료된 세션 쿠키를 갱신한다. 결과는 응답 쿠키로 내려간다.
2. `app/page.tsx`의 `Home`이 `<Suspense fallback={<Shell>불러오는 중…</Shell>}>`로 `HomeContent`를 감싼다.
3. `HomeContent`는 `await io()`로 프리렌더에서 빠지고, `supabase.auth.getUser()`로 로그인 여부를 판단한다.
4. 로그인 상태면 `EntryStatus`가 `rpc("get_my_entry")`로 응모 여부를 보고 화면을 고른다.

`cacheComponents`가 켜져 있어 정적 셸을 먼저 보내고, `Suspense` 경계 안의 동적 결과는 스트리밍으로 채운다.
`hasDatePassed`도 내부에서 `connection()`을 호출하므로 날짜 비교는 항상 요청 시점에 일어난다.

## 5. 화면 상태 머신 (`app/page.tsx`)

```
비로그인
 └─ 랜딩: 불 켜진 트리(TreeScene) + 타이틀 + 일정 + 1~3등 상품 + Google 로그인 버튼
     └─ 로그인 → /auth/callback → / (error 쿼리로 실패 사유 표시)

로그인
 └─ EntryStatus
     ├─ get_my_entry 오류
     │    ├─ PGRST205/PGRST202 → "응모 테이블이 아직 없습니다…" (SQL 실행 안내)
     │    └─ 그 외 → "응모 정보를 불러오지 못했습니다" + 코드/메시지
     ├─ 응모 없음
     │    ├─ 지금 > ENTRY_CLOSE → "응모 기간이 끝났습니다"
     │    └─ 그 외 → 응모 폼 (<Shell gift="tied"> + EntryForm)
     │         └─ 제출 성공 → sessionStorage "christmas-intro-pending"=1 → router.refresh()
     ├─ 응모 있음 & 지금 < REVEAL_DATE → 응모 완료 화면
     │    + <RibbonIntro/> (pending 플래그가 있을 때만 재생) + <Shell gift="open">
     └─ 응모 있음 & 지금 >= REVEAL_DATE
          └─ rpc("get_my_christmas_prize")
               ├─ 오류 → "상품 결과를 불러오지 못했습니다"
               ├─ null → ResultReveal(두근두근) → "아쉽네요!" (트리)
               └─ 상품명 → ResultReveal(두근두근) → "축하합니다!" + 색종이 + 당첨 상품 + ReceiptUpload
```

응모 폼·결과 화면 모두 `Shell`(최대 430px, 좌우 24px) 안에 있고, 로그아웃 버튼은 `signOut` 서버 액션 → `supabase.auth.signOut()` → `/`로 리다이렉트.

## 6. 컴포넌트 상세

### TreeScene (three.js)
- props: `charge`(0~1), `lit`(boolean). 값은 ref로 받아 rAF 루프에서 읽는다.
- 씬: 밤하늘 배경의 눈 쌓인 트리 — 줄기 + 초록 가지 6단 + 눈 덮개 6단 + 전구 26개 + 꼭대기 별(ExtrudeGeometry) + 바닥 그림자 + 눈 입자 90개.
- 조명: Hemisphere + Directional(key) + Directional(rim, 금색), `RoomEnvironment` PMREM 환경 반사(환경 생성 실패 시 환경 없이 계속).
- `charge`가 커지면 전구가 아래에서 위로 하나씩 켜지고, `lit`이면 전구가 반짝이고 별이 빛난다.
- `prefers-reduced-motion`이면 1프레임만 렌더. `document.hidden`이면 렌더 생략.
- 초기화 전체가 try/catch로 감싸져 있어 3D가 실패해도 페이지는 정상 동작. cleanup에서 rAF·ResizeObserver·PMREM·환경 텍스처·지오메트리/머티리얼·렌더러 정리.
- 카메라 거리는 컨테이너 비율에 맞춰 조정(`resize`).

### RibbonIntro
- 렌더 위치: 응모 완료 화면. `createPortal(..., document.body)`로 body에 직접 붙는다(페이지 숨김에 영향받지 않게).
- 조건: `sessionStorage["christmas-intro-pending"] === "1"`이고 `?intro=off`가 아닐 때만 활성화.
- 동작: 드래그(포인터) 또는 키보드(`←/→/End`, role=slider)로 `pull` 0~1을 올리고, 0.65 이상에서 놓으면 `finish()`.
  - `finish()`: `isReleased` → 트리 불 켜짐, pending 키 삭제 → 0.9초 후 페이드 → 1.5초 후 언마운트.
  - 인트로 동안 `<html>`에 `intro-active` 클래스를 붙여 `.page-shell`을 숨긴다(opacity 0, scale 0.92, translateY 36). 해제 시 페이지가 스프링으로 올라온다.
  - 안전장치: 인트로가 6초 안에 끝나지 않으면 클래스를 강제로 제거.
- 건너뛰기 버튼 있음.

### ResultReveal
- 결과 내용을 감싸 1.9초 동안 불 꺼진 `TreeScene` + "두근두근…"(throb) + "당첨 결과를 확인하고 있어요"를 보여준 뒤 children 표시.
- reduced-motion이면 지연 0.

### EntryForm
- 입력: 사진(`accept="image/*" capture="environment"`), 선생님 성함, 경고 동의 체크박스.
- 검증: 사진 존재·이미지 타입·8MB 이하, 성함 2자 이상, 동의.
- 처리: 서버 액션 `app/actions/entry.ts`의 `submitEntry(formData)`
  1. 서버 클라이언트로 `auth.getUser()` 확인
  2. 이미지 저장 API `POST https://api.minjun.xyz/images` (`X-API-Key: API_KEY`, multipart `file` + `metadata` JSON) → 이미지 `id` 수령
  3. `rpc("submit_entry", { p_teacher_name, p_photo_path: <이미지 id> })`
  4. RPC 실패 시 `DELETE /images/<id>`로 방금 올린 사진 정리
  5. 성공 시 클라이언트가 `sessionStorage["christmas-intro-pending"]="1"`, `intro-active` 클래스, `router.refresh()`
- 사진은 Supabase Storage가 아니라 이미지 API에 저장되고, `entries.photo_path`에는 이미지 id가 들어간다.
- 버튼: 제출 중 스피너, 실패 시 한국어 오류.

### ReceiptUpload (당첨 화면)
- 사진 선택 → `URL.createObjectURL` 미리보기만. **저장하지 않음** (`shortcut:` 주석).
- 이전/언마운트 시 revokeObjectURL.
- "인증 사진 올리기"를 누르면 "지금은 사진을 기기에만 띄워 봅니다" 안내.

### LoginButton
- `signInWithOAuth({ provider: "google", queryParams: { hd: SCHOOL_DOMAIN, prompt: "select_account" }, redirectTo: `${origin}/auth/callback` })`.

## 7. 인증 흐름과 외부 연동

```
브라우저
  └─ LoginButton → supabase.auth.signInWithOAuth(google, redirectTo=/auth/callback)
        └─ Google OAuth (계정 선택)
              └─ https://<project-ref>.supabase.co/auth/v1/callback   [Google Cloud Console에 등록된 URI]
                    └─ Supabase Auth → redirectTo 검증 후 /auth/callback?code=... 로 리다이렉트
                          └─ app/auth/callback/route.ts
                               ├─ error 파라미터 → /?error=auth_failed | account_creation_failed
                               ├─ code 없음 → /?error=auth_failed
                               ├─ exchangeCodeForSession(code) 실패 → /?error=auth_failed
                               ├─ 이메일이 @sunrint.hs.kr 아님 → signOut → /?error=invalid_domain
                               └─ 성공 → /  (세션 쿠키 설정)
```

- 세션은 Supabase SSR 쿠키. `proxy.ts`가 매 요청마다 갱신.
- Google Cloud Console의 Authorized redirect URI는 **Supabase 콜백** 하나면 되고, 앱의 Vercel 도메인은 **Supabase → Authentication → URL Configuration**의 Site URL / Redirect URLs에 등록해야 한다.
- `utils/event.ts`의 `SCHOOL_DOMAIN`은 로그인 시 `hd` 파라미터와 콜백의 이메일 검사 양쪽에 쓰인다. DB `submit_entry` 함수도 같은 도메인을 검사하므로 바꿀 때 함께 바꿔야 한다.

## 8. 데이터베이스 / 스토리지

### 응모 (`supabase/2026-12-19-entry.sql`)

| 객체 | 내용 |
|---|---|
| 버킷 `certificates` | (예전) Supabase Storage용. 지금 인증서 사진은 이미지 API에 저장되어 쓰이지 않는다 |
| 테이블 `entries` | `id`, `user_id`(unique), `email`, `teacher_name`, `photo_path`(이미지 API id), `created_at`, `is_valid`(검수), `reviewed_at`. RLS 켜짐, `select` 정책만 본인 |
| `submit_entry(p_teacher_name, p_photo_path)` | security definer. 인증/도메인/성함 길이(2자 이상)/이미지 id 형식 검증 후 `insert ... on conflict do nothing` (`2026-12-21-image-api.sql`) |
| `get_my_entry()` | security definer. 본인 응모 1건 반환 |
| `is_admin()`, `admin_list_entries()`, `admin_list_prizes()`, `admin_set_entry_valid()` | 관리자 패널용. `admins` 테이블에 있는 이메일만 허용 (`2026-12-20-admin.sql`, `2026-12-21-review.sql`) |

앱은 `entries`를 직접 조회하지 않고 `get_my_entry()` RPC만 쓴다(테이블 GRANT 문제 회피). SQL에는 `grant select on public.entries to authenticated`도 함께 넣어 둠.

### 기존 추첨 테이블

| 객체 | 내용 |
|---|---|
| `prizes` | `id, name, total_count, remaining_count, weight`. 1~7등, 공지 기준 총 25명 (1·2·3·3·4·5·7) |
| `raffle_results` | 당첨자 배정 결과 |
| `get_my_christmas_prize()` | 본인 당첨 상품 이름 반환 (없으면 null) |

- 추첨은 자동이 아니다. 12/24 마감 후 학생회가 인증서를 검수하고 당첨자를 정해 `raffle_results`에 넣는다.
- 결과 화면의 상품명은 **DB `prizes.name`이 기준**이다. `utils/event.ts`의 `PRIZES`는 랜딩 표시용.

### 검수 참고 SQL

```sql
-- 응모 목록 (service key / 대시보드)
select e.email, e.teacher_name, e.photo_path, e.created_at
from public.entries e
order by e.teacher_name;

-- 같은 선생님 성함끼리 묶어 보기
select teacher_name, count(*) from public.entries group by teacher_name order by 2 desc;

-- 사진은 관리자 패널의 "사진 보기" 또는 이미지 API `GET /images/<photo_path>` (X-API-Key)로 확인
```

## 9. 외부 서비스 연계 요약

| 서비스 | 무엇에 쓰나 | 설정 위치 |
|---|---|---|
| Google Cloud OAuth | 학교 계정 로그인 | Authorized redirect URI = `https://<project-ref>.supabase.co/auth/v1/callback` |
| Supabase Auth | 세션, OAuth 중개 | Providers > Google, URL Configuration (Site URL / Redirect URLs에 배포 도메인 + `/auth/callback`) |
| Supabase Postgres (PostgREST) | `entries`, `prizes`, `raffle_results`, RPC | SQL Editor |
| 이미지 저장 API (`api.minjun.xyz`) | 인증서 사진 업로드/조회/삭제 (`X-API-Key`) | env `API_KEY` (서버 전용). 관리자 사진은 `/api/admin/images/[id]` 프록시가 `is_admin()` 확인 후 대신 조회 |
| Vercel Analytics | 방문자/페이지뷰 (`<Analytics />` in layout) | Vercel 프로젝트 Analytics 탭 |
| Vercel | 호스팅/빌드 | env `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `API_KEY` (Production에 필요, 변경 시 Redeploy) |
| Google Fonts | Noto Sans KR 빌드 시 다운로드 | `next/font/google` (런타임 요청 없음) |

## 10. 환경 변수

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
API_KEY            # 이미지 저장 API 키. 서버(서버 액션·관리자 프록시)에서만 쓰고 브라우저에 노출하지 않는다
```

Supabase 두 개는 브라우저에 노출되는 공개 키(anon/publishable). service key는 코드에 없다.

## 11. 이벤트 상수 (`utils/event.ts`)

| 상수 | 값 |
|---|---|
| `SCHOOL_DOMAIN` | `sunrint.hs.kr` |
| `ENTRY_CLOSE` | 2026-12-24 23:59:59+09:00 |
| `REVEAL_DATE` | 2026-12-28 00:00:00+09:00 |
| `PRIZES` | 1~7등 이름·수량 (공지 기준 1/2/3/3/4/5/7명, 총 25명) |

- 응모 시작(`ENTRY_OPEN`)은 현재 코드에서 검사하지 않는다(마감만 막음).
- 결과 공개 전에는 응모 완료 화면까지만 보이고, 공개 후부터 `get_my_christmas_prize`를 호출한다.

## 12. 디자인/스타일

- 포스터 테마: 밤하늘 남색 `#0a1130`~`#1d2c63`, 눈 흰색, 트리 초록 `#157a3a`, 금색 별·전구·주요 동작 `#ffc63d`(글씨는 남색 `#101a44`).
- 제목(t-h1/h2/h3)은 손글씨 폰트 `온글잎 박다현체`(`app/fonts/OngleipParkDahyun.ttf`, `next/font/local`, `--font-hand`), 본문은 Noto Sans KR.
- 기준 문서: `docs/DESIGN.md` (Toss)의 구조·타입·포커스 계약을 유지하고 색과 제목 폰트를 포스터에 맞춤.
- 접근성: `prefers-reduced-motion`이면 rise/pop/spin/pulse-ring/confetti/throb 및 3D 애니메이션 정지.
- `/?intro=off`로 인트로를 건너뛴다(검수/스크린샷용).

## 13. 운영 시 주의

- `entries`와 `certificates`는 SQL을 실행하기 전까지 없다. 로그인 시 오류 화면에 `PGRST205/PGRST202` 코드가 뜬다.
- 인증서 사진은 클라이언트에서 Storage에 올린 뒤 RPC를 호출한다. RPC 실패 시 파일은 지워지지만, 네트워크가 끊기면 고아 파일이 남을 수 있다(대시보드에서 정리).
- 사진 형식은 `image/*`만 검사한다. iPhone HEIC는 브라우저가 변환해 주지 않으면 업로드는 되지만 미리보기가 안 될 수 있다.
- `raffle_results`를 지우면 결과가 "아쉽네요"가 되고, `prizes.remaining_count`는 직접 되돌려야 한다.
- 결과 공개 전에 날짜를 테스트용으로 바꿀 때는 `REVEAL_DATE`를 되돌리고 커밋해야 한다.

## 14. 변경 시 체크리스트

- 화면 문구/상태를 바꾸면 `app/page.tsx`의 상태 분기와 `EntryForm`/`ResultReveal` 연동 확인.
- DB 스키마를 바꾸면 `supabase/2026-12-19-entry.sql`과 `app/page.tsx`(RPC 이름), `EntryForm.tsx`(버킷/함수 인자)를 함께 수정.
- `three`는 `dependencies`에 있어야 Vercel 빌드가 통과한다.
- `npm ci && npm run build`로 클린 설치 빌드를 한 번 확인.
