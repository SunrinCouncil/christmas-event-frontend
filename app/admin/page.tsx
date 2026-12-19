import type { ReactNode } from "react";
import { Suspense } from "react";
import { io } from "next/cache";
import AdminPanel from "@/components/AdminPanel";
import LoginButton from "@/components/LoginButton";
import { createClient } from "@/utils/supabase/server";

function Shell({ children }: { children: ReactNode }) {
    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-[920px] flex-col px-5 pt-8 pb-10">
            <p className="t-caption text-white/70">선린인터넷고 학생회 · 관리자</p>
            {children}
        </main>
    );
}

export default function AdminPage() {
    return (
        <Suspense fallback={<Shell>불러오는 중…</Shell>}>
            <AdminContent />
        </Suspense>
    );
}

async function AdminContent() {
    // 인증/시간은 요청 시점 값이므로 프리렌더에서 뺀다.
    await io();
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return (
            <Shell>
                <h1 className="t-h3 mt-4 text-white">관리자 로그인</h1>
                <p className="t-small mt-2 text-white/70">
                    허용된 관리자 계정으로 로그인해 주세요.
                </p>
                <div className="mt-6">
                    <LoginButton nextPath="/admin" />
                </div>
            </Shell>
        );
    }

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin");

    if (adminError) {
        console.error("관리자 확인 실패:", adminError.message);
    }

    if (adminError || !isAdmin) {
        return (
            <Shell>
                <h1 className="t-h3 mt-4 text-white">접근 권한이 없습니다.</h1>
                <p className="t-small mt-2 break-words text-white/70">
                    {user.email} 계정은 관리자로 등록되어 있지 않습니다.
                </p>
                {adminError && (
                    <p className="t-caption mt-2 break-words text-white/50">
                        오류: {adminError.code ?? "알 수 없음"} · {adminError.message}
                    </p>
                )}
            </Shell>
        );
    }

    const { data: entries, error: entriesError } = await supabase.rpc(
        "admin_list_entries",
    );
    const { data: prizes, error: prizesError } = await supabase.rpc(
        "admin_list_prizes",
    );

    if (entriesError || prizesError) {
        console.error(
            "관리자 데이터 로드 실패:",
            entriesError?.message ?? prizesError?.message,
        );
    }

    return (
        <Shell>
            <h1 className="t-h3 mt-4 text-white">응모 현황</h1>
            {entriesError || prizesError ? (
                <p role="alert" className="t-small mt-3 rounded-[6px] bg-[#ffeeee] px-4 py-3 text-danger">
                    데이터를 불러오지 못했습니다. supabase/2026-12-20-admin.sql을
                    실행했는지 확인해 주세요.
                </p>
            ) : (
                <AdminPanel
                    entries={entries ?? []}
                    prizes={prizes ?? []}
                    viewerEmail={user.email}
                />
            )}
        </Shell>
    );
}
