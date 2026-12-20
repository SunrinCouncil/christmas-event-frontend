import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
    // Supabase가 redirectTo를 허용 목록에서 못 찾아 Site URL("/")로 폴백한 경우,
    // ?code=...가 루트에 떨어진다. 세션 교환은 /auth/callback만 하므로 그쪽으로 넘긴다.
    if (request.nextUrl.pathname === "/") {
        const code = request.nextUrl.searchParams.get("code");
        const error = request.nextUrl.searchParams.get("error");
        if (code && !error) {
            const callbackUrl = request.nextUrl.clone();
            callbackUrl.pathname = "/auth/callback";
            callbackUrl.search = "";
            callbackUrl.searchParams.set("code", code);
            return NextResponse.redirect(callbackUrl);
        }
    }

    let response = NextResponse.next({ request });

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet, headers) {
                    for (const { name, value } of cookiesToSet) {
                        request.cookies.set(name, value);
                    }

                    response = NextResponse.next({ request });

                    for (const { name, value, options } of cookiesToSet) {
                        response.cookies.set(name, value, options);
                    }

                    for (const [name, value] of Object.entries(headers)) {
                        response.headers.set(name, value);
                    }
                },
            },
        },
    );

    await supabase.auth.getClaims();

    return response;
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon.ico|auth/callback).*)"],
};
