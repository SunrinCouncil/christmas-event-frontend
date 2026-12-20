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
            // redirectTo는 쿼리 없는 경로여야 Supabase Redirect URL 허용 목록과 맞는다.
            // 돌아갈 경로는 콜백이 읽을 쿠키로 넘긴다.
            if (nextPath !== "/") {
                document.cookie = `login_next=${encodeURIComponent(nextPath)}; path=/; max-age=600; samesite=lax`;
            } else {
                document.cookie = "login_next=; path=/; max-age=0";
            }

            const { error } = await createClient().auth.signInWithOAuth({
                provider: "google",
                options: {
                    queryParams: { hd: SCHOOL_DOMAIN, prompt: "select_account" },
                    redirectTo: `${window.location.origin}/auth/callback`,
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
