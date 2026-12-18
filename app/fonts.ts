import { Noto_Sans_KR } from "next/font/google";

// DESIGN.md의 안전한 대체 글꼴(Noto Sans KR). Toss Product Sans는 재배포 권리가 없어 쓰지 않는다.
export const sans = Noto_Sans_KR({
    weight: ["400", "600", "700"],
    preload: false,
    display: "swap",
    variable: "--font-noto",
});
