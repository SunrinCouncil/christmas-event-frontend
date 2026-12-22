import type { ReactNode } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import EntryForm from "@/components/EntryForm";
import TreeScene from "@/components/TreeScene";
import LoginButton from "@/components/LoginButton";
import ResultReveal from "@/components/ResultReveal";
import RibbonIntro from "@/components/RibbonIntro";
import {
    ENTRY_CLOSE,
    LOGIN_ERROR_MESSAGES,
    PRIZES,
    REVEAL_DATE,
    type LoginError,
} from "@/utils/event";
import { hasDatePassed } from "@/utils/has-date-passed";
import { createClient } from "@/utils/supabase/server";

const ENTRY_PERIOD_LABEL = "12월 21일 ~ 12월 24일";
const REVEAL_DAY_LABEL = "12월 28일";

// 큰 사진 업로드를 포함한 서버 액션이 기본 실행 시간에 잘리지 않게 여유를 둔다.
export const maxDuration = 30;

const ALERT = "t-small mt-4 rounded-[6px] bg-[#ffeeee] px-4 py-3 text-danger";

// 당첨 화면 색종이. 서버와 클라이언트가 같은 배치를 그리도록 고정된 계산만 쓴다.
const CONFETTI_COLORS = ["#ffc63d", "#ffe08a", "#157a3a", "#9fd3ff", "#ffffff"];
const CONFETTI = Array.from({ length: 26 }, (_, index) => {
    const rand = (seed: number) => {
        const value = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;
        return value - Math.floor(value);
    };
    return {
        left: Math.round(rand(1) * 96),
        delay: Math.round(rand(2) * 900),
        duration: 1800 + Math.round(rand(3) * 1000),
        drift: Math.round((rand(4) - 0.5) * 180),
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    };
});

type HomeProps = {
    searchParams: Promise<{ error?: string; resubmit?: string }>;
};

export default function Home({ searchParams }: HomeProps) {
    return (
        <Suspense fallback={<Shell>불러오는 중…</Shell>}>
            <HomeContent searchParams={searchParams} />
        </Suspense>
    );
}

async function HomeContent({ searchParams }: HomeProps) {
    // Supabase 인증은 Date.now()를 읽으므로 프리렌더에서 빼야 한다. cookies()만으로는 부족하다.
    await io();
    const { error, resubmit } = await searchParams;
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return (
            <Shell>
                <div
                    className="rise mt-2 h-[clamp(110px,15dvh,200px)]"
                    style={{ animationDelay: "40ms" }}
                >
                    <TreeScene charge={0.7} />
                </div>

                <h1 className="rise mt-1" style={{ animationDelay: "120ms" }}>
                    {/* 타이포 SVG는 정적 자산이고 크기가 커서 next/image 최적화 대상에서 뺀다. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/title.svg"
                        alt="선린산타의 선물大작전"
                        className="mx-auto block h-[clamp(84px,13dvh,160px)] w-auto"
                    />
                </h1>

                <div
                    className="rise mt-3 rounded-[10px] bg-surface px-5 py-2.5"
                    style={{ animationDelay: "240ms" }}
                >
                    <div className="flex items-center justify-between gap-4">
                        <span className="t-small text-body">응모 기간</span>
                        <span className="t-small font-semibold text-fg">
                            {ENTRY_PERIOD_LABEL}
                        </span>
                    </div>
                    <div className="my-1.5 h-px bg-line" />
                    <div className="flex items-center justify-between gap-4">
                        <span className="t-small text-body">당첨 발표</span>
                        <span className="t-small font-semibold text-fg">
                            {REVEAL_DAY_LABEL}
                        </span>
                    </div>
                </div>

                <div className="rise mt-2" style={{ animationDelay: "300ms" }}>
                    {PRIZES.filter((prize) => prize.rank <= 3).map((prize) => (
                        <div
                            key={prize.rank}
                            className="flex items-center gap-3 border-b border-white/15 py-1.5 last:border-b-0"
                        >
                            <span className="t-small w-8 shrink-0 font-semibold text-gold">
                                {prize.rank}등
                            </span>
                            {/* 상품 사진은 정적 자산이라 next/image 최적화 없이 쓴다. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={prize.image}
                                alt=""
                                className="h-8 w-8 shrink-0 rounded-[8px] bg-white object-contain"
                            />
                            <span className="t-small text-white">
                                {prize.name}
                            </span>
                        </div>
                    ))}
                    <p className="t-caption mt-1.5 text-white/70">
                        4등부터 {PRIZES.length}등까지 상품이 더 있어요.
                    </p>
                </div>

                {error && Object.hasOwn(LOGIN_ERROR_MESSAGES, error) && (
                    <p role="alert" className={ALERT}>
                        {LOGIN_ERROR_MESSAGES[error as LoginError]}
                    </p>
                )}

                <div className="mt-auto pt-4 sm:mt-4 sm:pt-0">
                    <LoginButton />
                </div>
            </Shell>
        );
    }

    return (
        <Suspense fallback={<Shell>불러오는 중…</Shell>}>
            <EntryStatus
                email={user.email}
                resubmit={resubmit === "1"}
            />
        </Suspense>
    );
}

async function EntryStatus({
    email,
    resubmit = false,
}: {
    email?: string;
    resubmit?: boolean;
}) {
    const supabase = await createClient();
    // 테이블 직접 조회는 GRANT 설정에 따라 42501이 날 수 있어, security definer RPC로 읽는다.
    const { data: entryRows, error: entryError } = await supabase.rpc(
        "get_my_entry",
    );
    const entry = entryRows?.[0] ?? null;

    if (entryError) {
        // 테이블이 아직 없으면 supabase/2026-12-19-entry.sql을 실행해야 한다.
        console.error("Failed to load the entry:", entryError.message);

        const missingTable =
            entryError.code === "PGRST205" || entryError.code === "PGRST202";

        return (
            <Shell>
                <h1 className="t-h3 mt-4 text-white">
                    응모 정보를 불러오지 못했습니다.
                </h1>
                <p role="alert" className={ALERT}>
                    {missingTable
                        ? "응모 테이블이 아직 없습니다. 관리자가 supabase/2026-12-19-entry.sql을 Supabase에서 실행해야 합니다."
                        : "잠시 후 다시 시도해 주세요. 계속 실패하면 학생회에 알려 주세요."}
                </p>
                <p className="t-caption mt-2 break-words text-white/60">
                    오류: {entryError.code ?? "알 수 없음"} · {entryError.message}
                </p>
                <SignOutButton />
            </Shell>
        );
    }

    if (!entry) {
        if (await hasDatePassed(ENTRY_CLOSE)) {
            return (
                <Shell>
                    <h1 className="t-h3 mt-4 text-white">
                        응모 기간이 끝났습니다.
                    </h1>
                    <p className="t-small mt-2 text-white/80">
                        응모는 {ENTRY_PERIOD_LABEL}에 마감됐습니다. 당첨 발표는{" "}
                        {REVEAL_DAY_LABEL}입니다.
                    </p>
                    <SignOutButton />
                </Shell>
            );
        }

        return (
            <Shell>
                <h1 className="t-h3 rise mt-3 text-white">
                    칭찬 인증서로 응모하기
                </h1>
                <p
                    className="t-caption rise mt-1 break-words text-white/70"
                    style={{ animationDelay: "60ms" }}
                >
                    {email}
                </p>
                <EntryForm />
                <SignOutButton />
            </Shell>
        );
    }

    if (!(await hasDatePassed(REVEAL_DATE))) {
        if (resubmit) {
            if (await hasDatePassed(ENTRY_CLOSE)) {
                return (
                    <Shell>
                        <h1 className="t-h3 mt-4 text-white">
                            다시 제출할 수 없습니다.
                        </h1>
                        <p className="t-small mt-2 text-white/80">
                            응모 기간이 끝났습니다.
                        </p>
                        <div className="mt-auto pt-10">
                            <Link
                                href="/"
                                className="tds-focus t-small inline-flex min-h-11 items-center rounded-[6px] px-3 font-semibold text-white/70 underline underline-offset-4"
                            >
                                돌아가기
                            </Link>
                        </div>
                    </Shell>
                );
            }

            return (
                <Shell>
                    <h1 className="t-h3 rise mt-3 text-white">
                        칭찬 인증서 다시 제출하기
                    </h1>
                    <p
                        className="t-caption rise mt-1 break-words text-white/70"
                        style={{ animationDelay: "60ms" }}
                    >
                        {email}
                    </p>
                    <EntryForm
                        mode="resubmit"
                        initialTeacherName={entry.teacher_name}
                    />
                    <div className="mt-auto pt-3">
                        <Link
                            href="/"
                            className="tds-focus t-small inline-flex min-h-11 items-center rounded-[6px] px-3 font-semibold text-white/70 underline underline-offset-4"
                        >
                            돌아가기
                        </Link>
                    </div>
                </Shell>
            );
        }

        return (
            <>
                <RibbonIntro />
                <Shell>
                    <div className="flex flex-1 flex-col items-center justify-center pb-6 text-center">
                        <div className="h-[clamp(160px,26dvh,280px)] w-full">
                            <TreeScene lit />
                        </div>
                        <h1 className="t-h1 pop mt-2 text-white">
                            응모가 완료되었습니다.
                        </h1>
                        <p
                            className="t-body rise mt-2 break-words text-white/85"
                            style={{ animationDelay: "140ms" }}
                        >
                            {email} · {entry.teacher_name} 선생님
                        </p>
                        <p
                            className="t-body rise mt-3 text-white/80"
                            style={{ animationDelay: "220ms" }}
                        >
                            당첨 발표는 {REVEAL_DAY_LABEL}입니다.
                            <br />
                            그날 다시 접속해 확인해 주세요.
                        </p>
                        <Link
                            href="/?resubmit=1"
                            className="tds-focus t-body rise mt-3 inline-flex min-h-11 items-center rounded-[6px] px-3 font-semibold text-white/85 underline underline-offset-4"
                            style={{ animationDelay: "300ms" }}
                        >
                            칭찬 인증서 다시 제출하기
                        </Link>
                    </div>
                    <SignOutButton center />
                </Shell>
            </>
        );
    }

    const { data: prizeName, error: resultError } = await supabase.rpc(
        "get_my_christmas_prize",
    );

    if (resultError) {
        console.error("Failed to load the assigned prize:", resultError.message);

        return (
            <Shell>
                <h1 className="t-h3 mt-4 text-white">
                    상품 결과를 불러오지 못했습니다.
                </h1>
                <p role="alert" className={ALERT}>
                    결과를 조회할 수 없습니다. 관리자에게 권한 설정을 확인해
                    달라고 요청해 주세요.
                </p>
                <p className="t-caption mt-2 break-words text-white/60">
                    오류: {resultError.code ?? "알 수 없음"} · {resultError.message}
                </p>
                <SignOutButton />
            </Shell>
        );
    }

    if (!prizeName) {
        return (
            <Shell>
                <ResultReveal>
                    <div className="flex flex-1 flex-col items-center pt-2 text-center">
                        <div className="h-[clamp(110px,18dvh,160px)] w-full">
                            <TreeScene lit />
                        </div>
                        <h1 className="t-h2 pop mt-2 text-white">아쉽네요!</h1>
                        <p
                            className="t-body rise mt-2 text-white/80"
                            style={{ animationDelay: "140ms" }}
                        >
                            이번에는 당첨되지 않았어요.
                            <br />
                            다음 크리스마스 이벤트에서 다시 만나요.
                        </p>
                        <p className="t-caption rise mt-5 break-words text-white/60">
                            {email}
                        </p>
                        <div className="mt-auto w-full pt-10">
                            <SignOutButton center />
                        </div>
                    </div>
                </ResultReveal>
            </Shell>
        );
    }

    const prizeRank = Number.parseInt(
        /^(\d+)\s*등/.exec(String(prizeName))?.[1] ?? "",
        10,
    );
    const prizeImage =
        prizeRank >= 1 && prizeRank <= PRIZES.length
            ? `/prizes/${prizeRank}.jpg`
            : null;

    return (
        <Shell>
            <ResultReveal>
                <div className="relative flex flex-1 flex-col items-center overflow-hidden pt-2 text-center">
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                    >
                        {CONFETTI.map((bit, index) => (
                            <span
                                key={index}
                                className="confetti"
                                style={
                                    {
                                        left: `${bit.left}%`,
                                        background: bit.color,
                                        animationDelay: `${bit.delay}ms`,
                                        animationDuration: `${bit.duration}ms`,
                                        "--drift": `${bit.drift}px`,
                                    } as React.CSSProperties
                                }
                            />
                        ))}
                    </div>
                    <div className="h-[clamp(110px,18dvh,160px)] w-full">
                        <TreeScene lit />
                    </div>
                    <h1 className="t-h1 pop mt-2 text-white">축하합니다!</h1>
                    <p
                        className="t-body rise mt-2 break-words text-white/85"
                        style={{ animationDelay: "140ms" }}
                    >
                        {email}님이 당첨되셨어요.
                    </p>

                    <div
                        className="rise mt-6 w-full rounded-[10px] bg-surface px-5 py-6"
                        style={{ animationDelay: "220ms" }}
                    >
                        <p className="t-caption text-body">당첨 상품</p>
                        {prizeImage && (
                            <>
                                {/* 상품 사진은 정적 자산이라 next/image 최적화 없이 쓴다. */}
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={prizeImage}
                                    alt={String(prizeName)}
                                    className="mx-auto mt-3 h-28 w-28 rounded-[10px] bg-white object-contain"
                                />
                            </>
                        )}
                        <p className="mt-2 text-[1.5rem] leading-[1.36] font-semibold break-words text-fg">
                            {prizeName}
                        </p>
                    </div>

                    <div className="mt-auto w-full pt-10">
                        <SignOutButton center />
                    </div>
                </div>
            </ResultReveal>
        </Shell>
    );
}

function Shell({ children }: { children: ReactNode }) {
    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-6 pt-6 pb-4">
            <p className="t-caption text-white/70">
                선린인터넷고등학교 학생회
            </p>
            {children}
        </main>
    );
}

function SignOutButton({ center = false }: { center?: boolean }) {
    return (
        <form
            action={signOut}
            className={`mt-auto pt-10 ${center ? "text-center" : ""}`}
        >
            <button
                type="submit"
                className="tds-focus t-small inline-flex min-h-11 items-center rounded-[6px] px-3 font-semibold text-white/70 underline underline-offset-4 transition-colors hover:text-white"
            >
                로그아웃
            </button>
        </form>
    );
}

async function signOut() {
    "use server";
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/");
}
