"use client";

import { useEffect, useRef, useState } from "react";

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
        <section className="mt-6 rounded-2xl border border-dashed border-ink-900/25 px-4 py-5">
            <h2 className="text-sm font-bold text-pine-900">수령 인증 사진</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
                상품을 받을 때 사인한 모습을 찍어 올려 주세요.
            </p>

            {previewUrl ? (
                // blob URL은 next/image 최적화 대상이 아니다.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={previewUrl}
                    alt="선택한 수령 인증 사진 미리보기"
                    className="mt-4 max-h-56 w-full rounded-xl object-cover"
                />
            ) : null}

            <div className="mt-4 flex gap-2">
                <label className="flex-1 cursor-pointer rounded-full bg-pine-900 px-4 py-2.5 text-center text-sm font-semibold text-cream-50 transition-colors hover:bg-pine-800 focus-within:ring-2 focus-within:ring-gold-500 focus-within:ring-offset-2 focus-within:ring-offset-cream-50">
                    사진 찍기
                    <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        onChange={(event) => handlePick(event.target.files?.[0])}
                    />
                </label>
                <label className="flex-1 cursor-pointer rounded-full border border-ink-900/20 px-4 py-2.5 text-center text-sm font-semibold text-pine-900 transition-colors hover:bg-cream-100 focus-within:ring-2 focus-within:ring-gold-500 focus-within:ring-offset-2 focus-within:ring-offset-cream-50">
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
                <p role="alert" className="mt-3 text-xs text-berry-600">
                    {error}
                </p>
            ) : null}

            {previewUrl ? (
                <button
                    type="button"
                    onClick={() => setIsSubmitted(true)}
                    className="mt-3 w-full rounded-full border border-gold-400 bg-gold-400/20 px-4 py-2.5 text-sm font-bold text-pine-900 transition-colors hover:bg-gold-400/35 focus-visible:ring-2 focus-visible:ring-gold-500 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50 focus-visible:outline-none"
                >
                    인증 사진 올리기
                </button>
            ) : null}

            {isSubmitted ? (
                // shortcut: 저장 미연결. Supabase Storage 업로드를 붙일 때 이 문구와 버튼 동작을 교체한다.
                <p className="mt-3 rounded-xl bg-cream-100 px-3 py-2.5 text-xs leading-relaxed text-ink-600">
                    지금은 사진을 기기에만 띄워 봅니다. 저장 기능은 아직
                    연결되지 않았습니다.
                </p>
            ) : null}
        </section>
    );
}
