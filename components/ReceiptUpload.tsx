"use client";

import { useEffect, useRef, useState } from "react";

const PICK_BUTTON =
    "tds-focus t-small flex cursor-pointer items-center justify-center rounded-[14px] px-3 font-semibold transition-[transform,background-color] duration-150 active:scale-[0.96]";

export default function ReceiptUpload() {
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const previewUrlRef = useRef<string | null>(null);

    // 선택을 반복해도 이전 blob URL이 남지 않게 한다.
    useEffect(
        () => () => {
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        },
        [],
    );

    const handlePick = (file: File | undefined) => {
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setError("이미지 파일만 선택할 수 있습니다.");
            return;
        }

        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);

        const url = URL.createObjectURL(file);
        previewUrlRef.current = url;
        setPreviewUrl(url);
        setError(null);
        setIsSubmitted(false);
    };

    return (
        <section className="mt-6 rounded-[6px] bg-surface px-5 py-5">
            <h2 className="t-body font-semibold text-fg">수령 인증 사진</h2>
            <p className="t-small mt-1 text-body">
                상품을 받을 때 사인한 모습을 찍어 올려 주세요.
            </p>

            {previewUrl ? (
                // blob URL은 next/image 최적화 대상이 아니다.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={previewUrl}
                    alt="선택한 수령 인증 사진 미리보기"
                    className="rise mt-4 max-h-52 w-full rounded-[6px] border border-line object-cover"
                />
            ) : null}

            <div className="mt-4 flex gap-2">
                <label
                    className={`${PICK_BUTTON} flex-1 bg-green-weak text-accent`}
                    style={{ height: 48 }}
                >
                    사진 찍기
                    <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        onChange={(event) => handlePick(event.target.files?.[0])}
                    />
                </label>
                <label
                    className={`${PICK_BUTTON} flex-1 border border-line bg-canvas text-fg`}
                    style={{ height: 48 }}
                >
                    앨범에서 선택
                    <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(event) => handlePick(event.target.files?.[0])}
                    />
                </label>
            </div>

            {error ? (
                <p role="alert" className="t-small mt-3 text-danger">
                    {error}
                </p>
            ) : null}

            {previewUrl ? (
                <button
                    type="button"
                    onClick={() => setIsSubmitted(true)}
                    className="tds-focus t-small rise mt-2 w-full rounded-[14px] bg-action font-semibold text-action-ink transition-[transform,background-color] duration-150 hover:bg-action-hover active:scale-[0.96]"
                    style={{ height: 48 }}
                >
                    인증 사진 올리기
                </button>
            ) : null}

            {isSubmitted ? (
                // shortcut: 저장 미연결. Supabase Storage 업로드를 붙일 때 이 문구와 버튼 동작을 교체한다.
                <p role="status" className="t-small mt-3 text-body">
                    지금은 사진을 기기에만 띄워 봅니다. 저장 기능은 아직
                    연결되지 않았습니다.
                </p>
            ) : null}
        </section>
    );
}
