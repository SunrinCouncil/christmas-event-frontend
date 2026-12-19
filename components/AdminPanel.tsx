"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/utils/supabase/client";

type Entry = {
    user_id: string;
    email: string;
    teacher_name: string;
    photo_path: string;
    created_at: string;
};

type Prize = {
    id: number;
    name: string;
    total_count: number;
    remaining_count: number;
};

export default function AdminPanel({
    entries,
    prizes,
    viewerEmail,
}: {
    entries: Entry[];
    prizes: Prize[];
    viewerEmail?: string;
}) {
    const [query, setQuery] = useState("");
    const [teacherFilter, setTeacherFilter] = useState<string | null>(null);
    const [photoUrl, setPhotoUrl] = useState<string | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);

    const teachers = useMemo(() => {
        const counts = new Map<string, number>();
        for (const entry of entries) {
            counts.set(entry.teacher_name, (counts.get(entry.teacher_name) ?? 0) + 1);
        }
        return [...counts.entries()].sort((a, b) => b[1] - a[1]);
    }, [entries]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return entries.filter((entry) => {
            if (teacherFilter && entry.teacher_name !== teacherFilter) return false;
            if (!q) return true;
            return (
                entry.email.toLowerCase().includes(q) ||
                entry.teacher_name.toLowerCase().includes(q)
            );
        });
    }, [entries, query, teacherFilter]);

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
            setPhotoError("사진을 불러오지 못했습니다. 관리자 SQL을 실행했는지 확인해 주세요.");
            return;
        }
        setPhotoUrl(data.signedUrl);
    };

    return (
        <div className="mt-6 flex flex-col gap-5">
            <div className="grid grid-cols-3 gap-3">
                <div className="rounded-[10px] bg-surface px-4 py-3">
                    <p className="t-caption text-body">총 응모</p>
                    <p className="mt-0.5 text-[1.375rem] font-semibold text-fg">{entries.length}</p>
                </div>
                <div className="rounded-[10px] bg-surface px-4 py-3">
                    <p className="t-caption text-body">선생님</p>
                    <p className="mt-0.5 text-[1.375rem] font-semibold text-fg">{teachers.length}</p>
                </div>
                <div className="rounded-[10px] bg-surface px-4 py-3">
                    <p className="t-caption text-body">상품 재고</p>
                    <p className="mt-0.5 text-[1.375rem] font-semibold text-fg">
                        {totalRemaining}/{totalPrizes}
                    </p>
                </div>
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

                {photoError && (
                    <p role="alert" className="t-small mt-2 text-danger">
                        {photoError}
                    </p>
                )}

                <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[520px] border-collapse text-left">
                        <thead>
                            <tr className="t-caption text-body">
                                <th className="py-2 pr-2 font-normal">제출 시각</th>
                                <th className="py-2 pr-2 font-normal">이메일</th>
                                <th className="py-2 pr-2 font-normal">선생님</th>
                                <th className="py-2 font-normal">사진</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((entry) => (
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
                                    <td className="py-2">
                                        <button
                                            type="button"
                                            onClick={() => openPhoto(entry.photo_path)}
                                            className="tds-focus t-caption rounded-[6px] bg-white px-3 py-1.5 font-semibold text-fg"
                                        >
                                            사진 보기
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {filtered.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="t-small py-6 text-center text-body">
                                        응모가 없습니다.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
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
