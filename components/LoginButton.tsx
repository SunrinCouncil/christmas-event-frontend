"use client";

import { useState } from "react";
import { SCHOOL_DOMAIN } from "@/utils/event";
import { createClient } from "@/utils/supabase/client";

export default function LoginButton() {
    const [hasFailed, setHasFailed] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const handleLogin = async () => {
        setHasFailed(false);
        setIsLoading(true);

        try {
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
                className="mt-8 w-full rounded-full bg-pine-900 px-6 py-3.5 text-[15px] font-semibold text-cream-50 transition-colors hover:bg-pine-800 focus-visible:ring-2 focus-visible:ring-gold-500 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50 focus-visible:outline-none disabled:opacity-60"
            >
                {isLoading ? "로그인 페이지로 이동 중…" : "Google 계정으로 로그인"}
            </button>
            {hasFailed && (
                <p role="alert" className="mt-3 text-sm text-berry-600">
                    로그인을 시작하지 못했습니다. 잠시 후 다시 시도해 주세요.
                </p>
            )}
        </>
    );
}
