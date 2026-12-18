import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
    title: "크리스마스 상품 추첨",
    description: "선린인터넷고 크리스마스 이벤트",
};

export default function RootLayout({
    children,
}: Readonly<{ children: ReactNode }>) {
    return (
        <html lang="ko">
            <body className="flex min-h-dvh items-center justify-center px-4 py-10">
            <div className="w-full max-w-md">{children}</div>
        </body>
        </html>
    );
}
