"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

const WARNING =
    "인증 사진이 잘못된 경우 당첨돼도 상품이 지급되지 않을 수 있습니다.";

// 인증서 사진 + 선생님 성함을 받아 Storage에 올리고 entries에 등록한다.
export default function EntryForm() {
    const router = useRouter();
    const fileRef = useRef<HTMLInputElement>(null);
    const [fileName, setFileName] = useState<string | null>(null);
    const [teacherName, setTeacherName] = useState("");
    const [agreed, setAgreed] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);

        const file = fileRef.current?.files?.[0];
        if (!file) {
            setError("칭찬 인증서 사진을 올려 주세요.");
            return;
        }
        if (!file.type.startsWith("image/")) {
            setError("이미지 파일만 올릴 수 있습니다.");
            return;
        }
        if (file.size > 8 * 1024 * 1024) {
            setError("사진은 8MB 이하만 올릴 수 있습니다.");
            return;
        }
        if (teacherName.trim().length < 2) {
            setError("싸인해 주신 선생님 성함을 입력해 주세요.");
            return;
        }
        if (!agreed) {
            setError("안내 문구를 확인하고 동의해 주세요.");
            return;
        }

        setIsSubmitting(true);

        try {
            const supabase = createClient();
            const {
                data: { user },
            } = await supabase.auth.getUser();

            if (!user) {
                setError("로그인이 만료됐습니다. 다시 로그인해 주세요.");
                setIsSubmitting(false);
                return;
            }

            const extension = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
            const path = `${user.id}/${crypto.randomUUID()}.${extension}`;

            const { error: uploadError } = await supabase.storage
                .from("certificates")
                .upload(path, file, { contentType: file.type });

            if (uploadError) throw uploadError;

            const { error: rpcError } = await supabase.rpc("submit_entry", {
                p_teacher_name: teacherName.trim(),
                p_photo_path: path,
            });

            if (rpcError) {
                // 저장에 실패하면 스토리지에 남은 사진도 지운다.
                await supabase.storage.from("certificates").remove([path]);
                throw rpcError;
            }

            // 응모가 끝났으니, 완료 화면에서 트리 불 켜기 인트로를 한 번 재생한다.
            // 완료 화면이 먼저 번쩍이지 않도록 새 화면이 그려지기 전에 페이지를 숨겨 둔다.
            sessionStorage.setItem("christmas-intro-pending", "1");
            document.documentElement.classList.add("intro-active");
            // 인트로가 끝내 뜨지 않더라도 페이지가 숨은 채로 남지 않게 한다.
            window.setTimeout(() => {
                document.documentElement.classList.remove("intro-active");
            }, 4000);
            router.refresh();
        } catch (submitError) {
            console.error("응모 등록에 실패했습니다:", submitError);
            setError(
                "응모를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요. 계속 실패하면 학생회에 알려 주세요.",
            );
            setIsSubmitting(false);
        }
    };

    return (
        <form
            onSubmit={handleSubmit}
            className="mt-4 flex flex-col rounded-[16px] bg-surface p-5 text-fg"
        >
            <h2
                className="t-body rise font-semibold text-fg"
                style={{ animationDelay: "40ms" }}
            >
                칭찬 인증서
            </h2>
            <p
                className="t-small rise mt-1 text-body"
                style={{ animationDelay: "90ms" }}
            >
                선생님 싸인이 보이게 사진을 찍어 올려 주세요.
            </p>

            <label
                className="tds-focus rise mt-3 flex cursor-pointer flex-col items-center justify-center rounded-[14px] border border-line bg-surface px-4 py-6 text-center transition-[background-color,transform] duration-150 hover:bg-[#eceff2] active:scale-[0.985]"
                style={{ animationDelay: "140ms" }}
            >
                <span className="t-small font-semibold text-fg">
                    {fileName ? "다른 사진으로 바꾸기" : "사진 찍기 · 앨범에서 선택"}
                </span>
                <span className="t-caption mt-1 break-all text-body">
                    {fileName ?? "JPG, PNG · 8MB 이하"}
                </span>
                <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(event) =>
                        setFileName(event.target.files?.[0]?.name ?? null)
                    }
                />
            </label>

            <label
                htmlFor="teacher-name"
                className="t-small rise mt-5 font-semibold text-fg"
                style={{ animationDelay: "190ms" }}
            >
                싸인해 주신 선생님 성함
            </label>
            <input
                id="teacher-name"
                value={teacherName}
                onChange={(event) => setTeacherName(event.target.value)}
                placeholder="예) 김선린"
                autoComplete="off"
                className="tds-focus t-body rise mt-2 w-full rounded-[10px] border border-line px-4 py-3 text-fg transition-colors placeholder:text-muted focus:border-[#f66570]"
                style={{ animationDelay: "230ms" }}
            />

            <div
                className="rise mt-5 rounded-[6px] bg-[#fff4f4] px-4 py-3"
                style={{ animationDelay: "280ms" }}
            >
                <p className="t-small leading-relaxed text-danger">{WARNING}</p>
            </div>

            <label
                className="rise mt-4 flex cursor-pointer items-start gap-3"
                style={{ animationDelay: "320ms" }}
            >
                <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(event) => setAgreed(event.target.checked)}
                    className="tds-focus mt-0.5 h-5 w-5 shrink-0 accent-[#d22030]"
                />
                <span className="t-small text-fg">위 안내를 확인했습니다.</span>
            </label>

            {error ? (
                <p role="alert" className="t-small rise mt-4 text-danger">
                    {error}
                </p>
            ) : null}

            <button
                type="submit"
                disabled={isSubmitting}
                className="tds-focus t-body rise mt-6 flex w-full items-center justify-center gap-2 rounded-[16px] bg-action px-5 font-bold text-action-ink transition-[transform,background-color] duration-150 hover:bg-action-hover active:scale-[0.96] disabled:opacity-60"
                style={{ height: 56, animationDelay: "370ms" }}
            >
                {isSubmitting ? (
                    <>
                        <span
                            aria-hidden
                            className="spin inline-block h-4 w-4 rounded-full border-2 border-action-ink/30 border-t-action-ink"
                        />
                        올리는 중…
                    </>
                ) : (
                    "응모하기"
                )}
            </button>
        </form>
    );
}
