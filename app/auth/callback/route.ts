import { NextResponse } from "next/server";
import { SCHOOL_DOMAIN, type LoginError } from "@/utils/event";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const home = new URL("/", origin);

    const redirectWithError = (error: LoginError) => {
        home.searchParams.set("error", error);
        return NextResponse.redirect(home);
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

    return NextResponse.redirect(home);
}
