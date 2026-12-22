"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { resubmitEntry, submitEntry } from "@/app/actions/entry";

const WARNING =
    "인증 사진이 잘못된 경우 당첨돼도 상품이 지급되지 않을 수 있습니다.";

// 인증서 사진 + 선생님 성함을 서버 액션으로 보내 이미지 API 업로드 + 응모 등록을 처리한다.
// 한 화면에 다 들어오도록 토스처럼 요소를 압축했다(작은 썸네일, 경고·동의 한 박스, 하단 버튼).
export default function EntryForm({
    mode = "submit",
    initialTeacherName = "",
}: {
    mode?: "submit" | "resubmit";
    initialTeacherName?: string;
}) {
    const isResubmit = mode === "resubmit";
    const router = useRouter();
    const fileRef = useRef<HTMLInputElement>(null);
    const previewUrlRef = useRef<string | null>(null);
    const [fileName, setFileName] = useState<string | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [teacherName, setTeacherName] = useState(initialTeacherName);
    const [agreed, setAgreed] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // 선택을 반복해도 이전 blob URL이 남지 않게 한다.
    useEffect(
        () => () => {
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        },
        [],
    );

    const handleFileChange = (file: File | undefined) => {
        if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = null;
        }

        if (!file || !file.type.startsWith("image/")) {
            setFileName(file?.name ?? null);
            setPreviewUrl(null);
            return;
        }

        const url = URL.createObjectURL(file);
        previewUrlRef.current = url;
        setFileName(file.name);
        setPreviewUrl(url);
    };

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

        // 서버 액션이 끝나면 Next가 자동으로 완료 화면을 그린다. 그때 RibbonIntro가
        // 인트로를 띄울 수 있게 미리 플래그만 세워 둔다. 페이지는 업로드하는 동안 그대로 보여준다.
        if (!isResubmit) {
            sessionStorage.setItem("christmas-intro-pending", "1");
        }

        try {
            const formData = new FormData();
            formData.set("photo", file);
            formData.set("teacherName", teacherName.trim());

            const result = isResubmit
                ? await resubmitEntry(formData)
                : await submitEntry(formData);

            if (result.error) {
                if (!isResubmit) {
                    sessionStorage.removeItem("christmas-intro-pending");
                }
                setError(result.error);
                setIsSubmitting(false);
                return;
            }

            if (isResubmit) {
                router.push("/");
                router.refresh();
            } else {
                router.refresh();
            }
        } catch (submitError) {
            if (!isResubmit) {
                sessionStorage.removeItem("christmas-intro-pending");
            }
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
            className="mt-3 flex flex-1 flex-col rounded-[16px] bg-surface p-4 text-fg"
        >
            <label
                className="tds-focus rise flex cursor-pointer items-center gap-3 rounded-[12px] border border-line bg-white p-2.5 transition-[background-color,transform] duration-150 hover:bg-[#f4f7ff] active:scale-[0.99]"
                style={{ animationDelay: "60ms" }}
            >
                {previewUrl ? (
                    // blob URL은 next/image 최적화 대상이 아니다.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={previewUrl}
                        alt="선택한 칭찬 인증서 미리보기"
                        className="h-16 w-16 shrink-0 rounded-[8px] border border-line object-cover"
                    />
                ) : (
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[8px] border border-dashed border-line bg-surface text-[1.5rem] text-body">
                        +
                    </span>
                )}
                <span className="min-w-0 flex-1">
                    <span className="t-small block font-semibold text-fg">
                        {fileName
                            ? "다른 사진으로 바꾸기"
                            : isResubmit
                              ? "새 사진 찍기 · 앨범에서 선택"
                              : "사진 찍기 · 앨범에서 선택"}
                    </span>
                    <span className="t-caption mt-0.5 block truncate text-body">
                        {fileName ?? "칭찬 인증서 · JPG/PNG · 8MB 이하"}
                    </span>
                </span>
                <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(event) =>
                        handleFileChange(event.target.files?.[0])
                    }
                />
            </label>

            <label
                htmlFor="teacher-name"
                className="t-small rise mt-3 font-semibold text-fg"
                style={{ animationDelay: "120ms" }}
            >
                싸인해 주신 선생님 성함
            </label>
            <input
                id="teacher-name"
                value={teacherName}
                onChange={(event) => setTeacherName(event.target.value)}
                placeholder="예) 김선린"
                autoComplete="off"
                className="tds-focus t-body rise mt-1.5 w-full rounded-[10px] border border-line bg-white px-3.5 py-2.5 text-fg transition-colors placeholder:text-muted focus:border-[#f66570]"
                style={{ animationDelay: "160ms" }}
            />

            <div
                className="rise mt-3 rounded-[10px] bg-[#fff4f4] px-3.5 py-2.5"
                style={{ animationDelay: "220ms" }}
            >
                {isResubmit && (
                    <p className="t-caption mb-1 text-body">
                        다시 제출하면 기존 사진이 새 사진으로 바뀌고 검수를 다시
                        받습니다.
                    </p>
                )}
                <p className="t-caption leading-relaxed text-danger">{WARNING}</p>
                <label className="mt-1.5 flex cursor-pointer items-center gap-2">
                    <input
                        type="checkbox"
                        checked={agreed}
                        onChange={(event) => setAgreed(event.target.checked)}
                        className="tds-focus h-5 w-5 shrink-0 accent-[#d22030]"
                    />
                    <span className="t-small text-fg">
                        위 안내를 확인했습니다.
                    </span>
                </label>
            </div>

            {error ? (
                <p role="alert" className="t-small rise mt-2 text-danger">
                    {error}
                </p>
            ) : null}

            <button
                type="submit"
                disabled={isSubmitting}
                className="tds-focus t-body rise mt-auto flex w-full items-center justify-center gap-2 rounded-[16px] bg-action px-5 font-bold text-action-ink transition-[transform,background-color] duration-150 hover:bg-action-hover active:scale-[0.96] disabled:opacity-60"
                style={{ height: 52, animationDelay: "280ms" }}
            >
                {isSubmitting ? (
                    <>
                        <span
                            aria-hidden
                            className="spin inline-block h-4 w-4 rounded-full border-2 border-action-ink/30 border-t-action-ink"
                        />
                        올리는 중…
                    </>
                ) : isResubmit ? (
                    "다시 제출하기"
                ) : (
                    "응모하기"
                )}
            </button>
        </form>
    );
}
