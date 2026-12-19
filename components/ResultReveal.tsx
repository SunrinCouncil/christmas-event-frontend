"use client";

import { useEffect, useState, type ReactNode } from "react";
import TreeScene from "@/components/TreeScene";

const SUSPENSE_MS = 1900;

// 결과를 보여주기 전에 잠깐 두근거리는 시간을 둔다.
export default function ResultReveal({ children }: { children: ReactNode }) {
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        const reduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;

        const timer = window.setTimeout(
            () => setIsReady(true),
            reduced ? 0 : SUSPENSE_MS,
        );
        return () => window.clearTimeout(timer);
    }, []);

    if (isReady) return <>{children}</>;

    return (
        <div
            role="status"
            aria-live="polite"
            className="flex flex-1 flex-col items-center justify-center text-center"
        >
            <div className="h-[150px] w-full">
                <TreeScene />
            </div>
            <p className="t-h3 throb mt-4 text-white">두근두근…</p>
            <p className="t-small mt-2 text-white/75">
                당첨 결과를 확인하고 있어요
            </p>
        </div>
    );
}
