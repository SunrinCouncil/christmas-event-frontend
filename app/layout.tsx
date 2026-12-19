import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import { hand, sans } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
    title: "크리스마스 상품 추첨",
    description: "선린인터넷고 크리스마스 이벤트",
};

export default function RootLayout({
    children,
}: Readonly<{ children: ReactNode }>) {
    return (
        <html lang="ko" className={`${sans.variable} ${hand.variable}`}>
            <body>
                <div className="page-shell">{children}</div>
                <Analytics />
            </body>
        </html>
    );
}
