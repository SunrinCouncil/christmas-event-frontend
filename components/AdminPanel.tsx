"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type Entry = {
    user_id: string;
    email: string;
    teacher_name: string;
    photo_path: string;
    created_at: string;
    is_valid: boolean | null;
    reviewed_at: string | null;
};

type Prize = {
    id: number;
    name: string;
    total_count: number;
    remaining_count: number;
};

type StatusFilter = "all" | "valid" | "invalid" | "pending";

export default function AdminPanel({
    entries,
    prizes,
    viewerEmail,
}: {
    entries: Entry[];
    prizes: Prize[];
    viewerEmail?: string;
}) {
    const router = useRouter();
    const [query, setQuery] = useState("");
    const [teacherFilter, setTeacherFilter] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
    const [photoUrl, setPhotoUrl] = useState<string | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const [busyUser, setBusyUser] = useState<string | null>(null);
    const [reviewError, setReviewError] = useState<string | null>(null);

    const counts = useMemo(
        () => ({
            all: entries.length,
            valid: entries.filter((e) => e.is_valid === true).length,
            invalid: entries.filter((e) => e.is_valid === false).length,
            pending: entries.filter((e) => e.is_valid === null).length,
        }),
        [entries],
    );

    const teachers = useMemo(() => {
        const map = new Map<string, number>();
        for (const entry of entries) {
            map.set(entry.teacher_name, (map.get(entry.teacher_name) ?? 0) + 1);
        }
        return [...map.entries()].sort((a, b) => b[1] - a[1]);
    }, [entries]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return entries.filter((entry) => {
            if (teacherFilter && entry.teacher_name !== teacherFilter) return false;
            if (statusFilter === "valid" && entry.is_valid !== true) return false;
            if (statusFilter === "invalid" && entry.is_valid !== false) return false;
            if (statusFilter === "pending" && entry.is_valid !== null) return false;
            if (!q) return true;
            return (
                entry.email.toLowerCase().includes(q) ||
                entry.teacher_name.toLowerCase().includes(q)
            );
        });
    }, [entries, query, teacherFilter, statusFilter]);

    const totalRemaining = prizes.reduce((sum, p) => sum + p.remaining_count, 0);
    const totalPrizes = prizes.reduce((sum, p) => sum + p.total_count, 0);

    const timeLabel = (iso: string) =>
        new Intl.DateTimeFormat("ko-KR", {
            timeZone: "Asia/Seoul",
            month: "numeric",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        }).format(new Date(iso));

    const openPhoto = async (path: string) => {
        setPhotoError(null);
        const { data, error } = await createClient()
            .storage.from("certificates")
            .createSignedUrl(path, 300);

        if (error || !data) {
            console.error("사진 서명 URL 실패:", error);
            setPhotoError(
                "사진을 불러오지 못했습니다. supabase/2026-12-20-admin.sql을 실행했는지 확인해 주세요.",
            );
            return;
        }
        setPhotoUrl(data.signedUrl);
    };

    const review = async (userId: string, isValid: boolean | null) => {
        setReviewError(null);
        setBusyUser(userId);
        try {
            const { error } = await createClient().rpc(
                "admin_set_entry_valid",
                { p_user_id: userId, p_is_valid: isValid },
            );
            if (error) throw error;
            router.refresh();
        } catch (error) {
            console.error("검수 저장 실패:", error);
            setReviewError(
                "검수 상태를 저장하지 못했습니다. supabase/2026-12-21-review.sql을 실행했는지 확인해 주세요.",
            );
        } finally {
            setBusyUser(null);
        }
    };

    const statusBadge = (entry: Entry) => {
        if (entry.is_valid === true)
            return { label: "통과", className: "bg-accent text-white" };
        if (entry.is_valid === false)
            return { label: "제외", className: "bg-danger text-white" };
        return { label: "미검수", className: "bg-white text-body" };
    };

    return (
        <div className="mt-6 flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {(
                    [
                        ["총 응모", counts.all],
                        ["통과", counts.valid],
                        ["제외", counts.invalid],
                        ["미검수", counts.pending],
                        ["상품 재고", `${totalRemaining}/${totalPrizes}`],
                    ] as const
                ).map(([label, value]) => (
                    <div key={label} className="rounded-[10px] bg-surface px-4 py-3">
                        <p className="t-caption text-body">{label}</p>
                        <p className="mt-0.5 text-[1.375rem] font-semibold text-fg">
                            {value}
                        </p>
                    </div>
                ))}
            </div>

            <section className="rounded-[10px] bg-surface px-4 py-4">
                <p className="t-caption text-body">선생님별 응모 (검수용)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => setTeacherFilter(null)}
                        className={`t-small rounded-full px-3 py-1 font-semibold ${
                            teacherFilter === null
                                ? "bg-action text-action-ink"
                                : "bg-white text-fg"
                        }`}
                    >
                        전체 {entries.length}
                    </button>
                    {teachers.map(([name, count]) => (
                        <button
                            key={name}
                            type="button"
                            onClick={() => setTeacherFilter(name)}
                            className={`t-small rounded-full px-3 py-1 ${
                                teacherFilter === name
                                    ? "bg-action font-semibold text-action-ink"
                                    : "bg-white text-fg"
                            }`}
                        >
                            {name} {count}
                        </button>
                    ))}
                </div>
            </section>

            <section className="rounded-[10px] bg-surface px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="t-small font-semibold text-fg">응모 목록</p>
                    <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="이메일 · 선생님 검색"
                        className="tds-focus t-small w-56 rounded-[8px] border border-line bg-white px-3 py-2 text-fg"
                    />
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                    {(
                        [
                            ["all", `전체 ${counts.all}`],
                            ["pending", `미검수 ${counts.pending}`],
                            ["valid", `통과 ${counts.valid}`],
                            ["invalid", `제외 ${counts.invalid}`],
                        ] as const
                    ).map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setStatusFilter(key)}
                            className={`t-caption rounded-full px-3 py-1 font-semibold ${
                                statusFilter === key
                                    ? "bg-action text-action-ink"
                                    : "bg-white text-fg"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {(photoError || reviewError) && (
                    <p role="alert" className="t-small mt-2 text-danger">
                        {photoError ?? reviewError}
                    </p>
                )}

                <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[720px] border-collapse text-left">
                        <thead>
                            <tr className="t-caption text-body">
                                <th className="py-2 pr-2 font-normal">제출 시각</th>
                                <th className="py-2 pr-2 font-normal">이메일</th>
                                <th className="py-2 pr-2 font-normal">선생님</th>
                                <th className="py-2 pr-2 font-normal">사진</th>
                                <th className="py-2 pr-2 font-normal">검수</th>
                                <th className="py-2 font-normal">검수 처리</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((entry) => {
                                const badge = statusBadge(entry);
                                const busy = busyUser === entry.user_id;
                                return (
                                    <tr key={entry.user_id} className="border-t border-line">
                                        <td className="t-small py-2 pr-2 whitespace-nowrap text-body">
                                            {timeLabel(entry.created_at)}
                                        </td>
                                        <td className="t-caption py-2 pr-2 break-all text-fg">
                                            {entry.email}
                                        </td>
                                        <td className="t-small py-2 pr-2 text-fg">
                                            {entry.teacher_name}
                                        </td>
                                        <td className="py-2 pr-2">
                                            <button
                                                type="button"
                                                onClick={() => openPhoto(entry.photo_path)}
                                                className="tds-focus t-caption rounded-[6px] bg-white px-3 py-1.5 font-semibold text-fg"
                                            >
                                                사진 보기
                                            </button>
                                        </td>
                                        <td className="py-2 pr-2">
                                            <span
                                                className={`t-caption inline-block rounded-full px-2.5 py-1 font-semibold ${badge.className}`}
                                            >
                                                {badge.label}
                                            </span>
                                        </td>
                                        <td className="py-2">
                                            <div className="flex gap-1.5">
                                                <button
                                                    type="button"
                                                    disabled={busy || entry.is_valid === true}
                                                    onClick={() => review(entry.user_id, true)}
                                                    className="tds-focus t-caption rounded-[6px] bg-accent px-2.5 py-1.5 font-semibold text-white disabled:opacity-40"
                                                >
                                                    통과
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={busy || entry.is_valid === false}
                                                    onClick={() => review(entry.user_id, false)}
                                                    className="tds-focus t-caption rounded-[6px] bg-danger px-2.5 py-1.5 font-semibold text-white disabled:opacity-40"
                                                >
                                                    제외
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={busy || entry.is_valid === null}
                                                    onClick={() => review(entry.user_id, null)}
                                                    className="tds-focus t-caption rounded-[6px] bg-white px-2.5 py-1.5 font-semibold text-body disabled:opacity-40"
                                                >
                                                    되돌리기
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {filtered.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="t-small py-6 text-center text-body">
                                        조건에 맞는 응모가 없습니다.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <p className="t-caption mt-3 text-body">
                    검수는 사람이 직접 합니다. 통과된 응모 중에서만 나중에 당첨자를 정해
                    `raffle_results`에 넣으면 됩니다. 지금은 자동 배정하지 않습니다.
                </p>
            </section>

            <section className="rounded-[10px] bg-surface px-4 py-4">
                <p className="t-small font-semibold text-fg">상품 재고</p>
                <div className="mt-2 flex flex-col gap-1">
                    {prizes.map((prize) => (
                        <div key={prize.id} className="t-small flex justify-between text-fg">
                            <span>{prize.name}</span>
                            <span className="text-body">
                                {prize.remaining_count}/{prize.total_count}
                            </span>
                        </div>
                    ))}
                </div>
            </section>

            <p className="t-caption text-white/50">
                로그인: {viewerEmail ?? "-"} · 이 화면은 admins 테이블에 등록된 계정만 볼 수 있습니다.
            </p>

            {photoUrl && (
                <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
                    onClick={() => setPhotoUrl(null)}
                >
                    <div
                        className="max-h-full max-w-full overflow-hidden rounded-[10px] bg-surface p-3"
                        onClick={(event) => event.stopPropagation()}
                    >
                        {/* 서명 URL은 5분 만료. 매번 새로 발급하므로 next/image를 쓰지 않는다. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={photoUrl}
                            alt="칭찬 인증서 사진"
                            className="max-h-[70dvh] max-w-full object-contain"
                        />
                        <div className="mt-2 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setPhotoUrl(null)}
                                className="tds-focus t-small rounded-[8px] bg-white px-4 py-2 font-semibold text-fg"
                            >
                                닫기
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
