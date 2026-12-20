import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SCHOOL_DOMAIN, type LoginError } from "@/utils/event";
import { createClient } from "@/utils/supabase/server";

function resolveNextUrl(requestUrl: URL, rawNext: string | null) {
    // 같은 사이트 경로만 허용한다 (//evil.com, https://evil.com 차단).
    if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
        return new URL("/", requestUrl.origin);
    }

    const nextUrl = new URL(rawNext, requestUrl.origin);
    return nextUrl.origin === requestUrl.origin
        ? nextUrl
        : new URL("/", requestUrl.origin);
}

// redirectTo를 쿼리 없는 /auth/callback으로 유지하기 위해(허용 목록 매칭),
// 돌아갈 경로는 로그인 시작 때 심어 둔 login_next 쿠키에서 읽는다.
export async function GET(request: Request) {
    const requestUrl = new URL(request.url);
    const { searchParams } = requestUrl;

    const cookieStore = await cookies();
    const rawNext = cookieStore.get("login_next")?.value ?? null;
    let nextPath: string | null = null;
    if (rawNext) {
        try {
            nextPath = decodeURIComponent(rawNext);
        } catch {
            nextPath = null;
        }
    }

    const home = resolveNextUrl(requestUrl, nextPath);

    const finish = (response: NextResponse) => {
        response.cookies.set("login_next", "", { path: "/", maxAge: 0 });
        return response;
    };

    const redirectWithError = (error: LoginError) => {
        home.searchParams.set("error", error);
        return finish(NextResponse.redirect(home));
    };

    if (searchParams.has("error")) {
        const description = searchParams.get("error_description")?.toLowerCase();

        return redirectWithError(
            description?.includes("database error saving new user")
                ? "account_creation_failed"
                : "auth_failed",
        );
    }

    const code = searchParams.get("code");

    if (!code) {
        return redirectWithError("auth_failed");
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
        return redirectWithError("auth_failed");
    }

    if (!data.user.email?.toLowerCase().endsWith(`@${SCHOOL_DOMAIN}`)) {
        await supabase.auth.signOut();
        return redirectWithError("invalid_domain");
    }

    return finish(NextResponse.redirect(home));
}
