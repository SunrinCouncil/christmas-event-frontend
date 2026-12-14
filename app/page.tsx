import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import LoginButton from "@/components/LoginButton";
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

type HomeProps = {
    searchParams: Promise<{ error?: string }>;
};

export default function Home({ searchParams }: HomeProps) {
    return (
        <Suspense fallback={<main><p>불러오는 중...</p></main>}>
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
            <main>
                <h1>크리스마스 상품 추첨</h1>
                <p>학교 계정으로 로그인하면 즉시 자동 추첨됩니다.</p>
                <p>당첨 결과는 {REVEAL_DATE_LABEL}에 공개됩니다.</p>
                {error && Object.hasOwn(LOGIN_ERROR_MESSAGES, error) && (
                    <p role="alert">{LOGIN_ERROR_MESSAGES[error as LoginError]}</p>
                )}
                <LoginButton />
            </main>
        );
    }

    return (
        <main>
            <DrawStatus email={user.email} />
            <form action={signOut}>
                <button type="submit">로그아웃</button>
            </form>
        </main>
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
                <h1>상품 배정을 완료하지 못했습니다.</h1>
                <p role="alert">
                    재고가 부족하거나 추첨 처리 중 문제가 발생했습니다. 잠시 후
                    다시 시도해 주세요.
                </p>
            </>
        );
    }

    if (!(await hasDatePassed(REVEAL_DATE))) {
        return (
            <>
                <h1>자동 응모가 완료되었습니다.</h1>
                <p>{email} 계정의 추첨 결과가 저장되었습니다.</p>
                <p>{REVEAL_DATE_LABEL} 이후 다시 접속해 확인하세요.</p>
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
                <h1>상품 결과를 불러오지 못했습니다.</h1>
                <p role="alert">
                    {resultError
                        ? "결과를 조회할 수 없습니다. 관리자에게 권한 설정을 확인해 달라고 요청해 주세요."
                        : "배정된 상품을 찾을 수 없습니다. 관리자에게 문의해 주세요."}
                </p>
            </>
        );
    }

    return (
        <>
            <p>{email}</p>
            <h1>크리스마스 추첨 결과</h1>
            <div>
                <p>축하합니다!</p>
                <p>{prizeName}</p>
            </div>
        </>
    );
}

async function signOut() {
    "use server";
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/");
}
