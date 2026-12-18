# 크리스마스 UI 개선 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 스타일이 없는 추첨 페이지를 딥파인/크림/골드 테마의 한 장짜리 카드 화면으로 다듬고, 결과 화면에 실제 저장은 하지 않는 수령 인증 사진 업로드 UI를 붙인다.

**Architecture:** `app/globals.css`의 Tailwind `@theme`에 색/폰트 토큰을 정의하고, `app/page.tsx`는 기존 서버 로직을 그대로 둔 채 상태별 마크업만 카드 안에 배치한다. 업로드는 `components/ReceiptUpload.tsx` 클라이언트 컴포넌트 하나로 격리하고 네트워크 호출은 넣지 않는다.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS v4(토큰은 `@theme`), TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-19-christmas-ui-design.md`

## Global Constraints

- 새 의존성, 아이콘 패키지, 웹폰트, 테스트 프레임워크를 추가하지 않는다.
- 서버 컴포넌트의 Supabase 호출, `signOut`, 라우팅, 사용자에게 보이는 문구는 바꾸지 않는다(문구는 그대로 옮기기만 한다).
- 페이지를 추가하지 않는다. 모든 상태는 `app/page.tsx` 한 파일의 분기로 유지한다.
- 아이콘은 인라인 SVG, 장식은 CSS만. 애니메이션은 카드 등장 페이드 1개로 제한하고 `prefers-reduced-motion: reduce`에서 끈다.
- 색은 아래 토큰 이름만 사용한다: `pine-950/900/800`, `cream-50/100`, `ink-900/600`, `gold-400/500`, `berry-600`.
- 들여쓰기는 기존 파일과 동일하게 스페이스 4칸.

## Review Focus

- 모바일에서 `capture="environment"` 입력이 실제로 카메라를 여는지 — 빌드로는 확인 불가, 실기기 확인 항목.
- 사진을 다시 고를 때 이전 `blob:` URL이 해제되는지(메모리 누수).
- 아주 긴 상품명이 카드 폭을 밀어내지 않는지(`break-words`).
- 10MB급 사진을 골랐을 때 미리보기가 카드 레이아웃을 깨지 않는지(미리보기 높이 제한).
- 로그인 오류 문구가 길어질 때 버튼이 카드 밖으로 밀리지 않는지.

---

### Task 1: 테마 토큰과 화면 껍데기

**Files:**
- Modify: `app/globals.css` (전체 교체)
- Modify: `app/layout.tsx`

**Interfaces:**
- Produces: CSS 토큰 `--color-pine-950|900|800`, `--color-cream-50|100`, `--color-ink-900|600`, `--color-gold-400|500`, `--color-berry-600`, `--font-display`; 이후 태스크는 `bg-pine-900`, `text-cream-50`, `font-display` 같은 유틸리티로만 색을 쓴다.

- [ ] **Step 1: `app/globals.css`를 아래 내용으로 교체**

```css
@import "tailwindcss";

@theme {
    --color-pine-950: #061713;
    --color-pine-900: #0a2a22;
    --color-pine-800: #103a2f;
    --color-cream-50: #fbf6ea;
    --color-cream-100: #f2e9d6;
    --color-ink-900: #182722;
    --color-ink-600: #4c5c56;
    --color-gold-400: #e2b263;
    --color-gold-500: #c8952f;
    --color-berry-600: #b3323c;
    --font-display: "Nanum Myeongjo", "Batang", "AppleMyungjo", serif;
}

body {
    min-height: 100dvh;
    background-color: var(--color-pine-950);
    /* 눈결: 아주 옅은 점 두 겹 */
    background-image:
        radial-gradient(circle at 20% 15%, rgb(251 246 234 / 0.07) 0 2px, transparent 2px),
        radial-gradient(circle at 75% 65%, rgb(251 246 234 / 0.05) 0 3px, transparent 3px),
        linear-gradient(180deg, var(--color-pine-900), var(--color-pine-950));
    background-size: 180px 180px, 260px 260px, 100% 100%;
    color: var(--color-cream-50);
}

@media (prefers-reduced-motion: no-preference) {
    @keyframes card-in {
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: none; }
    }
    .card-in {
        animation: card-in 420ms ease-out both;
    }
}
```

- [ ] **Step 2: `app/layout.tsx`의 본문을 카드 컨테이너로 감싼다**

`<body>` 안을 아래로 바꾼다. `metadata`는 그대로 둔다.

```tsx
<body className="flex min-h-dvh items-center justify-center px-4 py-10">
    <div className="w-full max-w-md">{children}</div>
</body>
```

- [ ] **Step 3: 빌드로 클래스 생성 확인**

Run: `npm run build`
Expected: 성공. `.next` 산출물에서 `bg-pine-900` 규칙이 생성됐는지 `npm run dev` 없이 신뢰할 수 없으면 Step 4에서 눈으로 확인한다.

- [ ] **Step 4: 커밋**

```bash
git add app/globals.css app/layout.tsx
git commit -m "style: add christmas theme tokens and page shell"
```

---

### Task 2: 상태별 카드 마크업

**Files:**
- Modify: `app/page.tsx`
- Modify: `components/LoginButton.tsx`

**Interfaces:**
- Consumes: Task 1의 토큰.
- Produces: `Home`이 `<main className="card-in ...">` 하나를 렌더하고, `HomeContent`는 `<main>` 없이 조각(fragment)만 반환한다. Task 3은 이 안의 결과 화면 블록에 `<ReceiptUpload />`를 추가한다.

- [ ] **Step 1: `Home`을 카드 껍데기 하나로 정리**

```tsx
export default function Home({ searchParams }: HomeProps) {
    return (
        <main className="card-in rounded-3xl bg-cream-50 p-7 text-ink-900 shadow-2xl shadow-pine-950/60 ring-1 ring-cream-50/10 sm:p-9">
            <p className="mb-8 text-xs font-semibold tracking-[0.2em] text-gold-500 uppercase">
                선린인터넷고 · 크리스마스 이벤트
            </p>
            <Suspense fallback={<p className="text-ink-600">불러오는 중…</p>}>
                <HomeContent searchParams={searchParams} />
            </Suspense>
        </main>
    );
}
```

- [ ] **Step 2: 비로그인 화면을 카드 내용으로 교체**

`if (!user)` 블록의 `<main>`을 `<>`로 바꾸고, 트리 인라인 SVG를 넣는다. 문구는 기존 것을 그대로 쓴다.

```tsx
<>
    <TreeMark />
    <h1 className="mt-4 font-display text-3xl leading-snug font-bold text-pine-900">
        크리스마스 상품 추첨
    </h1>
    <p className="mt-3 text-[15px] leading-relaxed text-ink-600">
        학교 계정으로 로그인하면 즉시 자동 추첨됩니다.
    </p>
    <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-gold-400/15 px-3 py-1.5 text-sm font-semibold text-pine-900">
        결과 공개 · {REVEAL_DATE_LABEL}
    </p>
    {error && Object.hasOwn(LOGIN_ERROR_MESSAGES, error) && (
        <p role="alert" className="mt-5 rounded-xl bg-berry-600/10 px-4 py-3 text-sm leading-relaxed text-berry-600">
            {LOGIN_ERROR_MESSAGES[error as LoginError]}
        </p>
    )}
    <LoginButton />
</>
```

`TreeMark`는 같은 파일 하단에 두는 서버 컴포넌트다.

```tsx
function TreeMark() {
    return (
        <svg viewBox="0 0 64 64" aria-hidden className="h-14 w-14 text-pine-800" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M32 8 20 24h7L16 38h9L14 52h36l-11-14h9L37 24h7z" />
            <path d="M32 52v8" />
            <circle cx="32" cy="8" r="3" className="text-gold-500" stroke="currentColor" />
        </svg>
    );
}
```

- [ ] **Step 3: 응모 완료 화면을 카드 내용으로 교체**

문구는 유지하고 `<main>`을 조각으로, 앞에 골드 체크 원을 둔다.

```tsx
<>
    <StatusMark tone="gold" />
    <h1 className="mt-4 font-display text-2xl leading-snug font-bold text-pine-900">
        자동 응모가 완료되었습니다.
    </h1>
    <p className="mt-3 text-sm break-words text-ink-600">{email} 계정의 추첨 결과가 저장되었습니다.</p>
    <p className="mt-1 text-sm text-ink-600">{REVEAL_DATE_LABEL} 이후 다시 접속해 확인하세요.</p>
</>
```

- [ ] **Step 4: 결과 화면을 카드 내용으로 교체**

```tsx
<>
    <p className="text-xs break-words text-ink-600">{email}</p>
    <h1 className="mt-1 font-display text-2xl font-bold text-pine-900">축하합니다!</h1>
    <div className="mt-5 rounded-2xl border border-gold-400/40 bg-white/60 px-5 py-6 text-center">
        <p className="text-xs font-semibold tracking-[0.18em] text-gold-500 uppercase">당첨 상품</p>
        <p className="mt-2 font-display text-2xl leading-snug font-bold break-words text-pine-900">{prizeName}</p>
    </div>
    <ReceiptUpload />
</>
```

이 태스크에서는 `ReceiptUpload` import와 배치를 주석으로 표시하지 말고, Task 3에서 바로 추가한다. Task 2 완료 시점에는 위 블록에서 `<ReceiptUpload />` 줄을 빼고 커밋한다.

- [ ] **Step 5: 두 오류 화면과 로그아웃 폼을 다듬는다**

두 오류 블록은 `<main>`을 조각으로 바꾸고 `<StatusMark tone="berry" />`, `h1`은 `font-display text-2xl font-bold text-pine-900`, `role="alert"` 문단은 Task 2 Step 2의 붉은 박스와 같은 클래스를 쓴다. 로그아웃 폼은 카드 하단으로 보낸다.

```tsx
<form action={signOut} className="mt-8 border-t border-ink-900/10 pt-5">
    <button type="submit" className="text-sm font-semibold text-ink-600 underline underline-offset-4 hover:text-pine-900">
        로그아웃
    </button>
</form>
```

- [ ] **Step 6: `LoginButton`을 카드 버튼으로 교체**

```tsx
<button
    type="button"
    onClick={handleLogin}
    disabled={isLoading}
    className="mt-8 w-full rounded-full bg-pine-900 px-6 py-3.5 text-[15px] font-semibold text-cream-50 transition-colors hover:bg-pine-800 focus-visible:ring-2 focus-visible:ring-gold-500 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50 focus-visible:outline-none disabled:opacity-60"
>
    {isLoading ? "로그인 페이지로 이동 중…" : "Google 계정으로 로그인"}
</button>
```

실패 문단에는 `className="mt-3 text-sm text-berry-600"`을 붙인다. 핸들러 로직은 건드리지 않는다.

- [ ] **Step 7: `StatusMark` 추가**

`app/page.tsx` 하단에 두는 서버 컴포넌트.

```tsx
function StatusMark({ tone }: { tone: "gold" | "berry" }) {
    const color = tone === "gold" ? "text-gold-500 bg-gold-400/15" : "text-berry-600 bg-berry-600/10";
    return (
        <span className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${color}`}>
            <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                {tone === "gold" ? <path d="m5 13 4 4L19 7" /> : <path d="M12 8v5m0 3.5v.5M12 3l9 17H3z" />}
            </svg>
        </span>
    );
}
```

- [ ] **Step 8: 확인**

Run: `npm run lint`
Expected: 오류 없음.

Run: `npm run build`
Expected: 성공.

- [ ] **Step 9: 커밋**

```bash
git add app/page.tsx components/LoginButton.tsx
git commit -m "style: restyle raffle states as a christmas card"
```

---

### Task 3: 수령 인증 업로드 UI

**Files:**
- Create: `components/ReceiptUpload.tsx`
- Modify: `app/page.tsx` (결과 블록에 `<ReceiptUpload />` import 및 배치)

**Interfaces:**
- Consumes: Task 2의 결과 화면 블록, Task 1의 토큰.
- Produces: 인자 없는 기본 export `ReceiptUpload(): JSX.Element`. 네트워크 호출 없음.

- [ ] **Step 1: `components/ReceiptUpload.tsx` 작성**

```tsx
"use client";

import { useEffect, useRef, useState } from "react";

export default function ReceiptUpload() {
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const previewUrlRef = useRef<string | null>(null);

    // 선택을 반복해도 이전 blob URL이 남지 않게 한다.
    useEffect(() => () => {
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    }, []);

    const handlePick = (file: File | undefined) => {
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            setError("이미지 파일만 선택할 수 있습니다.");
            return;
        }
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        const url = URL.createObjectURL(file);
        previewUrlRef.current = url;
        setPreviewUrl(url);
        setError(null);
        setIsSubmitted(false);
    };

    return (
        <section className="mt-6 rounded-2xl border border-dashed border-ink-900/25 px-4 py-5">
            <h2 className="text-sm font-bold text-pine-900">수령 인증 사진</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
                상품을 받을 때 사인한 모습을 찍어 올려 주세요.
            </p>

            {previewUrl ? (
                <img
                    src={previewUrl}
                    alt="선택한 수령 인증 사진 미리보기"
                    className="mt-4 max-h-56 w-full rounded-xl object-cover"
                />
            ) : null}

            <div className="mt-4 flex gap-2">
                <label className="flex-1 cursor-pointer rounded-full bg-pine-900 px-4 py-2.5 text-center text-sm font-semibold text-cream-50 transition-colors hover:bg-pine-800">
                    사진 찍기
                    <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        onChange={(event) => handlePick(event.target.files?.[0])}
                    />
                </label>
                <label className="flex-1 cursor-pointer rounded-full border border-ink-900/20 px-4 py-2.5 text-center text-sm font-semibold text-pine-900 transition-colors hover:bg-cream-100">
                    앨범에서 선택
                    <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(event) => handlePick(event.target.files?.[0])}
                    />
                </label>
            </div>

            {error ? (
                <p role="alert" className="mt-3 text-xs text-berry-600">{error}</p>
            ) : null}

            {previewUrl ? (
                <button
                    type="button"
                    onClick={() => setIsSubmitted(true)}
                    className="mt-3 w-full rounded-full border border-gold-400 bg-gold-400/20 px-4 py-2.5 text-sm font-bold text-pine-900 transition-colors hover:bg-gold-400/35"
                >
                    인증 사진 올리기
                </button>
            ) : null}

            {isSubmitted ? (
                // shortcut: 저장 미연결. Supabase Storage 업로드를 붙일 때 이 문구와 버튼 동작을 교체한다.
                <p className="mt-3 rounded-xl bg-cream-100 px-3 py-2.5 text-xs leading-relaxed text-ink-600">
                    지금은 사진을 기기에만 띄워 봅니다. 저장 기능은 아직 연결되지 않았습니다.
                </p>
            ) : null}
        </section>
    );
}
```

`<img>` 사용은 ESLint `@next/next/no-img-element` 경고를 낼 수 있다. 경고가 나오면 해당 줄에 `{/* eslint-disable-next-line @next/next/no-img-element */}`를 붙인다(blob URL은 `next/image` 최적화 대상이 아니다).

- [ ] **Step 2: 결과 블록에 연결**

`app/page.tsx`에서 `import ReceiptUpload from "@/components/ReceiptUpload";`를 추가하고, Task 2 Step 4의 당첨 상품 박스 다음에 `<ReceiptUpload />`를 넣는다.

- [ ] **Step 3: 확인**

Run: `npm run lint`
Expected: 오류 없음(위 ESLint 예외 외).

Run: `npm run build`
Expected: 성공. 결과 화면이 정적 프리렌더 단계에서 클라이언트 컴포넌트를 포함해도 실패하지 않는다.

Run: `npm run dev` 후 로그인 상태로 결과 화면에서 사진을 두 번 연속 선택
Expected: 미리보기가 매번 새 사진으로 바뀌고 콘솔 오류가 없다.

- [ ] **Step 4: 커밋**

```bash
git add components/ReceiptUpload.tsx app/page.tsx
git commit -m "feat: add receipt photo capture ui (no storage yet)"
```

---

## 수동 확인 체크리스트

- [ ] 비로그인/응모 완료/결과/오류 네 상태가 모두 카드 하나 안에서 중앙 정렬된다.
- [ ] 폭 360px 화면에서 버튼과 긴 상품명이 카드 밖으로 넘치지 않는다.
- [ ] 모바일 실기기에서 "사진 찍기"가 카메라를 연다.
- [ ] 결과 공개 전 상태를 보고 싶으면 `.env.local`을 만든 뒤 `REVEAL_DATE`를 미래로 임시 변경해 확인하고 되돌린다.
