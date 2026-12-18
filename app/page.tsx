import type { ReactNode } from "react";
import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import LoginButton from "@/components/LoginButton";
import GiftScene from "@/components/GiftScene";
import ReceiptUpload from "@/components/ReceiptUpload";
import {
    LOGIN_ERROR_MESSAGES,
    PRIZES,
    REVEAL_DATE,
    type LoginError,
} from "@/utils/event";
import { hasDatePassed } from "@/utils/has-date-passed";
import { createClient } from "@/utils/supabase/server";

const REVEAL_DATE_LABEL = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
}).format(REVEAL_DATE);

const ENTRY_PERIOD_LABEL = "12월 21일 ~ 12월 24일";
const REVEAL_DAY_LABEL = "12월 28일";

const ALERT = "t-small mt-4 rounded-[6px] bg-[#ffeeee] px-4 py-3 text-danger";

type HomeProps = {
    searchParams: Promise<{ error?: string }>;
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
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        const { error } = await searchParams;

        return (
            <Shell>
                <div
                    className="rise relative mt-2 h-[210px]"
                    style={{ animationDelay: "40ms" }}
                >
                    <div
                        aria-hidden
                        className="absolute bottom-4 left-1/2 h-8 w-40 -translate-x-1/2 rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(25,31,40,0.14),transparent_70%)] blur-[2px]"
                    />
                    <GiftScene />
                </div>

                <h1 className="t-h1 rise mt-1" style={{ animationDelay: "120ms" }}>
                    크리스마스 상품 추첨
                </h1>
                <p
                    className="t-body rise mt-2 text-body"
                    style={{ animationDelay: "180ms" }}
                >
                    1·2학년 1인 1회. 칭찬 인증서에 선생님 싸인을 받아 사진으로
                    올려 주세요.
                </p>

                <div
                    className="rise mt-6 rounded-[6px] bg-surface px-5 py-4"
                    style={{ animationDelay: "240ms" }}
                >
                    <div className="flex items-center justify-between gap-4">
                        <span className="t-small text-body">응모 기간</span>
                        <span className="t-small font-semibold text-fg">
                            {ENTRY_PERIOD_LABEL}
                        </span>
                    </div>
                    <div className="my-3 h-px bg-line" />
                    <div className="flex items-center justify-between gap-4">
                        <span className="t-small text-body">당첨 발표</span>
                        <span className="t-small font-semibold text-fg">
                            {REVEAL_DAY_LABEL}
                        </span>
                    </div>
                </div>

                <div
                    className="rise mt-4"
                    style={{ animationDelay: "300ms" }}
                >
                    {PRIZES.filter((prize) => prize.rank <= 3).map((prize) => (
                        <div
                            key={prize.rank}
                            className="flex items-baseline gap-3 border-b border-line py-2.5 last:border-b-0"
                        >
                            <span className="t-small w-8 shrink-0 font-semibold text-weak-fg">
                                {prize.rank}등
                            </span>
                            <span className="t-small text-fg">{prize.name}</span>
                        </div>
                    ))}
                    <p className="t-caption mt-2 text-body">
                        4등부터 {PRIZES.length}등까지 상품이 더 있어요.
                    </p>
                </div>

                {error && Object.hasOwn(LOGIN_ERROR_MESSAGES, error) && (
                    <p role="alert" className={ALERT}>
                        {LOGIN_ERROR_MESSAGES[error as LoginError]}
                    </p>
                )}

                <div className="mt-auto pt-8 sm:mt-8 sm:pt-0">
                    <LoginButton />
                </div>
            </Shell>
        );
    }

    return (
        <Suspense fallback={<Shell>불러오는 중…</Shell>}>
            <DrawStatus email={user.email} />
        </Suspense>
    );
}

// 로그인한 사용자를 응모시키고(이미 응모했으면 DB 함수가 그대로 둔다) 진행 상태를 보여준다.
async function DrawStatus({ email }: { email?: string }) {
    const supabase = await createClient();
    const { error: drawError } = await supabase.rpc("draw_christmas_prize");

    if (drawError) {
        console.error("Failed to ensure a prize assignment:", drawError.message);

        return (
            <Shell>
                <h1 className="t-h3 mt-4">상품 배정을 완료하지 못했습니다.</h1>
                <p role="alert" className={ALERT}>
                    재고가 부족하거나 추첨 처리 중 문제가 발생했습니다. 잠시 후
                    다시 시도해 주세요.
                </p>
                <SignOutButton />
            </Shell>
        );
    }

    if (!(await hasDatePassed(REVEAL_DATE))) {
        return (
            <Shell>
                <h1 className="t-h3 mt-4">자동 응모가 완료되었습니다.</h1>
                <p className="t-small mt-2 break-words text-body">{email}</p>

                <RevealDateCard />

                <p className="t-small mt-4 text-body">
                    {REVEAL_DATE_LABEL} 이후 다시 접속해 확인하세요.
                </p>
                <SignOutButton />
            </Shell>
        );
    }

    const { data: prizeName, error: resultError } = await supabase.rpc(
        "get_my_christmas_prize",
    );

    if (resultError || !prizeName) {
        console.error(
            "Failed to load the assigned prize:",
            resultError?.message ?? "No prize was assigned to the current user",
        );

        return (
            <Shell>
                <h1 className="t-h3 mt-4">상품 결과를 불러오지 못했습니다.</h1>
                <p role="alert" className={ALERT}>
                    {resultError
                        ? "결과를 조회할 수 없습니다. 관리자에게 권한 설정을 확인해 달라고 요청해 주세요."
                        : "배정된 상품을 찾을 수 없습니다. 관리자에게 문의해 주세요."}
                </p>
                <SignOutButton />
            </Shell>
        );
    }

    return (
        <Shell>
            <h1 className="t-h1 mt-4">축하합니다!</h1>
            <p className="t-small mt-2 break-words text-body">{email}</p>

            <div className="mt-6 rounded-[6px] bg-surface px-5 py-5">
                <p className="t-caption text-body">당첨 상품</p>
                <p className="mt-1 text-[1.375rem] leading-[1.36] font-semibold break-words text-fg">
                    {prizeName}
                </p>
            </div>

            <ReceiptUpload />
            <SignOutButton />
        </Shell>
    );
}

function Shell({ children }: { children: ReactNode }) {
    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-6 pt-10 pb-8">
            <p className="t-caption text-body">선린인터넷고 크리스마스 이벤트</p>
            {children}
        </main>
    );
}

function RevealDateCard() {
    return (
        <div className="mt-6 rounded-[6px] bg-surface px-5 py-4">
            <p className="t-caption text-body">결과 공개</p>
            <p className="mt-1 text-[1.0625rem] leading-[1.5] font-semibold text-fg">
                {REVEAL_DATE_LABEL}
            </p>
        </div>
    );
}

function SignOutButton() {
    return (
        <form action={signOut} className="mt-auto pt-10">
            <button
                type="submit"
                className="tds-focus t-small rounded-[6px] font-semibold text-body underline underline-offset-4 transition-colors hover:text-fg"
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
