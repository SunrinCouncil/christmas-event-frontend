"use client";

import { useState } from "react";
import { SCHOOL_DOMAIN } from "@/utils/event";
import { createClient } from "@/utils/supabase/client";

export default function LoginButton({
    nextPath = "/",
}: {
    nextPath?: string;
}) {
    const [hasFailed, setHasFailed] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const handleLogin = async () => {
        setHasFailed(false);
        setIsLoading(true);

        try {
            const callbackUrl = new URL("/auth/callback", window.location.origin);
            callbackUrl.searchParams.set("next", nextPath);

            const { error } = await createClient().auth.signInWithOAuth({
                provider: "google",
                options: {
                    queryParams: { hd: SCHOOL_DOMAIN, prompt: "select_account" },
                    redirectTo: callbackUrl.toString(),
                },
            });

            if (error) throw error;
        } catch (error) {
            console.error("Failed to start the Google login:", error);
            setHasFailed(true);
            setIsLoading(false);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={handleLogin}
                disabled={isLoading}
                className="tds-focus t-body w-full rounded-[16px] bg-action px-5 font-bold text-action-ink transition-[transform,background-color] duration-150 hover:bg-action-hover active:scale-[0.96] disabled:opacity-50"
                style={{ height: 56 }}
            >
                {isLoading ? "로그인 페이지로 이동 중…" : "Google 계정으로 로그인"}
            </button>
            {hasFailed && (
                <p role="alert" className="t-small mt-3 text-danger">
                    로그인을 시작하지 못했습니다. 잠시 후 다시 시도해 주세요.
                </p>
            )}
        </>
    );
}
