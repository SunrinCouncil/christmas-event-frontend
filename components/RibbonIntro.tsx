"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import GiftScene from "@/components/GiftScene";

const THRESHOLD = 0.65;
const KNOB = 56;
const PENDING_KEY = "christmas-intro-pending";

// 첫 접속 때 한 번: 리본을 옆으로 밀어 풀면 사이트로 들어간다.
export default function RibbonIntro() {
    const [isActive, setIsActive] = useState(false);
    const [pull, setPull] = useState(0);
    const [isReleased, setIsReleased] = useState(false);
    const [isLeaving, setIsLeaving] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [travel, setTravel] = useState(1);

    const trackRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<{ startX: number; startPull: number } | null>(null);

    useEffect(() => {
        // ?intro=off 는 QA·스크린샷용으로 인트로를 건너뛴다.
        if (new URLSearchParams(window.location.search).get("intro") === "off") {
            return;
        }

        // 응모를 막 마친 사람에게만 연다. 이미 응모한 사람이 다시 들어오면 열지 않는다.
        if (sessionStorage.getItem(PENDING_KEY) !== "1") return;

        const timer = window.setTimeout(() => setIsActive(true), 0);
        return () => window.clearTimeout(timer);
    }, []);

    // 인트로가 떠 있는 동안 페이지는 상자 뒤에 숨어 있다가, 뚜껑이 열리면 올라온다.
    useEffect(() => {
        const root = document.documentElement;
        if (!isActive) return;

        root.classList.add("intro-active");
        // 어떤 이유로 인트로가 끝나지 않아도 페이지가 영영 숨는 일이 없게 한다.
        const watchdog = window.setTimeout(
            () => root.classList.remove("intro-active"),
            6000,
        );
        return () => {
            window.clearTimeout(watchdog);
            root.classList.remove("intro-active");
        };
    }, [isActive]);

    useEffect(() => {
        if (!isReleased) return;
        const reveal = window.setTimeout(() => {
            document.documentElement.classList.remove("intro-active");
        }, 450);
        return () => window.clearTimeout(reveal);
    }, [isReleased]);

    useEffect(() => {
        if (isLeaving) {
            document.documentElement.classList.remove("intro-active");
        }
    }, [isLeaving]);

    useEffect(() => {
        const track = trackRef.current;
        if (!track) return;

        const measure = () =>
            setTravel(Math.max(track.clientWidth - KNOB - 8, 1));
        measure();

        const observer = new ResizeObserver(measure);
        observer.observe(track);
        return () => observer.disconnect();
    }, [isActive]);

    const finish = () => {
        setIsReleased(true);
        sessionStorage.removeItem(PENDING_KEY);
        window.setTimeout(() => setIsLeaving(true), 900);
        window.setTimeout(() => setIsActive(false), 1500);
    };

    const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (isReleased) return;
        // 합성 이벤트나 일부 브라우저에서는 pointer capture가 실패할 수 있다.
        try {
            event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
            /* 캡처 없이도 드래그는 동작한다 */
        }
        dragRef.current = { startX: event.clientX, startPull: pull };
        setIsDragging(true);
    };

    const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!dragRef.current || isReleased) return;
        const delta = (event.clientX - dragRef.current.startX) / travel;
        setPull(Math.min(Math.max(dragRef.current.startPull + delta, 0), 1));
    };

    const handlePointerUp = () => {
        if (isReleased) return;
        dragRef.current = null;
        setIsDragging(false);
        if (pull >= THRESHOLD) finish();
        else setPull(0);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (isReleased) return;
        if (
            event.key !== "ArrowRight" &&
            event.key !== "ArrowLeft" &&
            event.key !== "End"
        ) {
            return;
        }
        event.preventDefault();

        if (event.key === "ArrowLeft") {
            setPull((current) => Math.max(0, current - 0.2));
            return;
        }

        const next = event.key === "End" ? 1 : Math.min(1, pull + 0.25);
        if (next >= THRESHOLD) {
            setPull(1);
            finish();
        } else {
            setPull(next);
        }
    };

    if (!isActive) return null;

    // 페이지(.page-shell)가 인트로 동안 숨겨지므로, 오버레이는 body로 빼서 같이 숨지 않게 한다.
    return createPortal(
        <div
            className={`fixed inset-0 z-50 flex flex-col bg-canvas transition-opacity duration-500 ${
                isLeaving ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
        >
            <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col px-6 pt-10 pb-8">
                <p className="t-caption text-body">선린인터넷고 크리스마스 이벤트</p>

                <div
                    className={`relative flex-1 origin-top transition-all duration-500 ${
                        isLeaving
                            ? "-translate-y-[22vh] scale-[0.5] opacity-0"
                            : "translate-y-0 scale-100 opacity-100"
                    }`}
                >
                    <GiftScene ribbon={pull} open={isReleased} />
                </div>

                <h1 className="t-h3 text-center">선물 상자의 리본을 풀어 주세요</h1>
                <p className="t-small mt-2 text-center text-body">
                    {isReleased
                        ? "들어갑니다…"
                        : "손잡이를 오른쪽으로 밀면 시작합니다"}
                </p>

                <div
                    ref={trackRef}
                    role="slider"
                    tabIndex={0}
                    aria-label="선물 상자 리본 풀기"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(pull * 100)}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    onKeyDown={handleKeyDown}
                    className="tds-focus relative mt-6 h-14 touch-none rounded-full bg-surface select-none"
                >
                    <span className="t-small absolute inset-0 flex items-center justify-center font-semibold text-body">
                        밀어서 열기
                    </span>
                    <div
                        className={`absolute top-1 left-1 flex h-12 w-12 items-center justify-center rounded-full bg-action text-white shadow-[0_2px_6px_rgba(25,31,40,0.18)] ${
                            isReleased ? "" : "pulse-ring"
                        }`}
                        style={{
                            transform: `translateX(${pull * travel}px)`,
                            transition: isDragging
                                ? "none"
                                : "transform 260ms cubic-bezier(0.22,1,0.36,1)",
                        }}
                    >
                        <svg
                            viewBox="0 0 24 24"
                            className="h-5 w-5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden
                        >
                            <path d="M5 12h12m0 0-4-4m4 4-4 4" />
                        </svg>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={finish}
                    className="tds-focus t-small mx-auto mt-3 inline-flex min-h-11 items-center rounded-[6px] px-4 text-body underline underline-offset-4"
                >
                    건너뛰기
                </button>
            </div>
        </div>,
        document.body,
    );
}
