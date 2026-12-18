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

const ALERT_STYLE =
    "rounded-xl bg-berry-600/10 px-4 py-3 text-sm leading-relaxed text-berry-600";
const HEADING_STYLE =
    "mt-4 font-display text-2xl leading-snug font-bold text-pine-900";

type HomeProps = {
    searchParams: Promise<{ error?: string }>;
};

export default function Home({ searchParams }: HomeProps) {
    return (
        <main className="card-in rounded-3xl bg-cream-50 p-7 text-ink-900 shadow-2xl shadow-pine-950/60 ring-1 ring-cream-50/10 sm:p-9">
            <p className="mb-8 text-xs font-semibold tracking-[0.2em] text-pine-800 uppercase">
                선린인터넷고 · 크리스마스 이벤트
            </p>
            <Suspense fallback={<p className="text-ink-600">불러오는 중…</p>}>
                <HomeContent searchParams={searchParams} />
            </Suspense>
        </main>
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
                    <p role="alert" className={`mt-5 ${ALERT_STYLE}`}>
                        {LOGIN_ERROR_MESSAGES[error as LoginError]}
                    </p>
                )}
                <LoginButton />
            </>
        );
    }

    return (
        <>
            <DrawStatus email={user.email} />
            <form action={signOut} className="mt-8 border-t border-ink-900/10 pt-5">
                <button
                    type="submit"
                    className="text-sm font-semibold text-ink-600 underline underline-offset-4 hover:text-pine-900"
                >
                    로그아웃
                </button>
            </form>
        </>
    );
}

// 로그인한 사용자를 응모시키고(이미 응모했으면 DB 함수가 그대로 둔다) 진행 상태를 보여준다.
async function DrawStatus({ email }: { email?: string }) {
    const supabase = await createClient();
    const { error: drawError } = await supabase.rpc("draw_christmas_prize");

    if (drawError) {
        console.error("Failed to ensure a prize assignment:", drawError.message);

        return (
            <>
                <StatusMark tone="berry" />
                <h1 className={HEADING_STYLE}>
                    상품 배정을 완료하지 못했습니다.
                </h1>
                <p role="alert" className={`mt-3 ${ALERT_STYLE}`}>
                    재고가 부족하거나 추첨 처리 중 문제가 발생했습니다. 잠시 후
                    다시 시도해 주세요.
                </p>
            </>
        );
    }

    if (!(await hasDatePassed(REVEAL_DATE))) {
        return (
            <>
                <StatusMark tone="gold" />
                <h1 className={HEADING_STYLE}>자동 응모가 완료되었습니다.</h1>
                <p className="mt-3 text-sm break-words text-ink-600">
                    {email} 계정의 추첨 결과가 저장되었습니다.
                </p>
                <p className="mt-1 text-sm text-ink-600">
                    {REVEAL_DATE_LABEL} 이후 다시 접속해 확인하세요.
                </p>
            </>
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
            <>
                <StatusMark tone="berry" />
                <h1 className={HEADING_STYLE}>상품 결과를 불러오지 못했습니다.</h1>
                <p role="alert" className={`mt-3 ${ALERT_STYLE}`}>
                    {resultError
                        ? "결과를 조회할 수 없습니다. 관리자에게 권한 설정을 확인해 달라고 요청해 주세요."
                        : "배정된 상품을 찾을 수 없습니다. 관리자에게 문의해 주세요."}
                </p>
            </>
        );
    }

    return (
        <>
            <p className="text-xs break-words text-ink-600">{email}</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-pine-900">
                축하합니다!
            </h1>
            <div className="mt-5 rounded-2xl border border-gold-400/40 bg-white/60 px-5 py-6 text-center">
                <p className="text-xs font-semibold tracking-[0.18em] text-pine-800 uppercase">
                    당첨 상품
                </p>
                <p className="mt-2 font-display text-2xl leading-snug font-bold break-words text-pine-900">
                    {prizeName}
                </p>
            </div>
            <ReceiptUpload />
        </>
    );
}

async function signOut() {
    "use server";
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/");
}

function TreeMark() {
    return (
        <svg
            viewBox="0 0 64 64"
            aria-hidden
            className="h-14 w-14 text-pine-800"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M32 8 20 24h7L16 38h9L14 52h36l-11-14h9L37 24h7z" />
            <path d="M32 52v8" />
        </svg>
    );
}

function StatusMark({ tone }: { tone: "gold" | "berry" }) {
    const color =
        tone === "gold"
            ? "text-gold-500 bg-gold-400/15"
            : "text-berry-600 bg-berry-600/10";

    return (
        <span
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${color}`}
        >
            <svg
                viewBox="0 0 24 24"
                aria-hidden
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                {tone === "gold" ? (
                    <path d="m5 13 4 4L19 7" />
                ) : (
                    <path d="M12 8v5m0 3.5v.5M12 3l9 17H3z" />
                )}
            </svg>
        </span>
    );
}
