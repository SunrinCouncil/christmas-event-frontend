// 서버와 클라이언트 공통 이벤트 설정값. 서버 전용 import는 넣지 말 것.

// 바꿀 때는 DB 함수 draw_christmas_prize의 도메인 검사도 같이 바꿔야함.
export const SCHOOL_DOMAIN = "sunrint.hs.kr";

// 응모 12/21~12/24, 발표 12/28 (2026년, 한국 시간)
export const ENTRY_CLOSE = new Date("2026-12-24T23:59:59+09:00");
export const REVEAL_DATE = new Date("2026-12-28T00:00:00+09:00");

// 공지된 당첨 규모: 1·2·3·3·4·5·7 = 25명. 금액은 사이트에 공개하지 않는다.
// (결제 내역은 4~6등이 각 1개씩 더 있어 28개지만, 발표 기준은 공지 수량을 따른다.)
export const PRIZES = [
    {
        rank: 1,
        count: 1,
        name: "빔프로젝터",
        product: "PYHO 4K 스마트 빔프로젝터 (MX10Ultra)",
        image: "/prizes/1.jpg",
    },
    {
        rank: 2,
        count: 2,
        name: "포토프린터",
        product: "샤오미 휴대용 포토 프린터 1S",
        image: "/prizes/2.jpg",
    },
    {
        rank: 3,
        count: 3,
        name: "인테리어용 오르골",
        product: "에이폼 크리스마스 오르골 트리 스노우볼 대형",
        image: "/prizes/3.jpg",
    },
    {
        rank: 4,
        count: 3,
        name: "랜턴 워터볼 무드등",
        product: "제이컴퍼니 사각 랜턴 워터볼 무드등 10.5×28cm",
        image: "/prizes/4.jpg",
    },
    {
        rank: 5,
        count: 4,
        name: "LED 라이트바",
        product: "비상 라이트바 게이밍 모니터 간접조명 LED바 세트",
        image: "/prizes/5.jpg",
    },
    {
        rank: 6,
        count: 5,
        name: "별빛 프로젝터 무드등",
        product: "디에스가추몰 USB 별빛 프로젝터 무드등 디스크 6종",
        image: "/prizes/6.jpg",
    },
    {
        rank: 7,
        count: 7,
        name: "LED 트리 블럭",
        product: "디폼블럭 8mm LED 크리스마스 트리 만들기 1인세트",
        image: "/prizes/7.jpg",
    },
] as const;

export const TOTAL_WINNERS = PRIZES.reduce(
    (sum, prize) => sum + prize.count,
    0,
);

export const LOGIN_ERROR_MESSAGES = {
    invalid_domain: "학교 이메일 계정으로만 참여할 수 있습니다.",
    account_creation_failed:
        "Supabase에서 계정을 저장하지 못했습니다. 학교 관리자에게 사용자 생성 트리거와 데이터베이스 로그 확인을 요청해 주세요.",
    auth_failed: "로그인에 실패했습니다. 다시 시도해 주세요.",
};

export type LoginError = keyof typeof LOGIN_ERROR_MESSAGES;
