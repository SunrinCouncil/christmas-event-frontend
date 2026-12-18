import type { ReactNode } from "react";
import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import LoginButton from "@/components/LoginButton";
import ReceiptUpload from "@/components/ReceiptUpload";
import {
    LOGIN_ERROR_MESSAGES,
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
                <h1 className="t-h1 mt-4">크리스마스 상품 추첨</h1>
                <p className="t-body mt-3 text-body">
                    학교 계정으로 로그인하면 즉시 자동 추첨됩니다.
                </p>

                <RevealDateCard />

                {error && Object.hasOwn(LOGIN_ERROR_MESSAGES, error) && (
                    <p role="alert" className={ALERT}>
                        {LOGIN_ERROR_MESSAGES[error as LoginError]}
                    </p>
                )}

                <div className="mt-auto pt-10 sm:mt-10 sm:pt-0">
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
