// 서버와 클라이언트 공통 이벤트 설정값. 서버 전용 import는 넣지 말 것.

// 바꿀 때는 DB 함수 draw_christmas_prize의 도메인 검사도 같이 바꿔야함.
export const SCHOOL_DOMAIN = "sunrint.hs.kr";

export const REVEAL_DATE = new Date("2026-12-13T00:00:00+09:00");

export const LOGIN_ERROR_MESSAGES = {
    invalid_domain: "학교 이메일 계정으로만 참여할 수 있습니다.",
    account_creation_failed:
        "Supabase에서 계정을 저장하지 못했습니다. 학교 관리자에게 사용자 생성 트리거와 데이터베이스 로그 확인을 요청해 주세요.",
    auth_failed: "로그인에 실패했습니다. 다시 시도해 주세요.",
};

export type LoginError = keyof typeof LOGIN_ERROR_MESSAGES;
