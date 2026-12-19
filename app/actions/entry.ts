"use server";

import { createClient } from "@/utils/supabase/server";

const IMAGE_API = "https://api.minjun.xyz";
const MAX_BYTES = 8 * 1024 * 1024;

export type SubmitEntryResult = { success?: boolean; error?: string };

async function deleteImage(imageId: string, apiKey: string) {
    try {
        await fetch(`${IMAGE_API}/images/${encodeURIComponent(imageId)}`, {
            method: "DELETE",
            headers: { "X-API-Key": apiKey },
        });
    } catch (error) {
        console.error("업로드한 이미지 정리 실패:", error);
    }
}

// 인증서 사진을 이미지 API에 올리고, 이미지 ID를 entries.photo_path에 저장한다.
export async function submitEntry(formData: FormData): Promise<SubmitEntryResult> {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return { error: "로그인이 만료됐습니다. 다시 로그인해 주세요." };
    }

    // 이미 응모한 계정이 사진 업로드를 반복해 저장소를 채우지 못하게 먼저 막는다.
    const { data: existing, error: existingError } = await supabase.rpc(
        "get_my_entry",
    );
    if (existingError) {
        console.error("기존 응모 조회 실패:", existingError.message);
        return { error: "응모 정보를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요." };
    }
    if (existing && existing.length > 0) {
        return { error: "이미 응모했습니다." };
    }

    const teacherName = String(formData.get("teacherName") ?? "").trim();
    const photo = formData.get("photo");

    if (!(photo instanceof File) || photo.size === 0) {
        return { error: "칭찬 인증서 사진을 올려 주세요." };
    }
    if (!photo.type.startsWith("image/")) {
        return { error: "이미지 파일만 올릴 수 있습니다." };
    }
    if (photo.size > MAX_BYTES) {
        return { error: "사진은 8MB 이하만 올릴 수 있습니다." };
    }
    if (teacherName.length < 2) {
        return { error: "싸인해 주신 선생님 성함을 입력해 주세요." };
    }

    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        console.error("API_KEY 환경 변수가 없습니다.");
        return { error: "사진 저장소 설정이 완료되지 않았습니다. 학생회에 알려 주세요." };
    }

    let imageId: string;
    try {
        const upload = new FormData();
        upload.set("file", photo, photo.name || "certificate.jpg");
        upload.set("metadata", JSON.stringify({ email: user.email ?? "" }));

        const response = await fetch(`${IMAGE_API}/images`, {
            method: "POST",
            headers: { "X-API-Key": apiKey },
            body: upload,
        });

        if (!response.ok) {
            console.error("이미지 API 업로드 실패:", response.status);
            return { error: "인증서 사진을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
        }

        const data = (await response.json()) as { id?: string };
        if (!data.id) {
            console.error("이미지 API 응답에 id가 없습니다.");
            return { error: "인증서 사진을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
        }
        imageId = data.id;
    } catch (error) {
        console.error("이미지 API 호출 실패:", error);
        return { error: "인증서 사진을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
    }

    const { error: rpcError } = await supabase.rpc("submit_entry", {
        p_teacher_name: teacherName,
        p_photo_path: imageId,
    });

    if (rpcError) {
        // 응모 저장에 실패하면 방금 올린 사진도 지운다.
        await deleteImage(imageId, apiKey);
        console.error("응모 저장 실패:", rpcError.code, rpcError.message);

        const detail = rpcError.message.toLowerCase();
        if (detail.includes("invalid photo")) {
            return {
                error: "사진 저장 설정이 아직 완료되지 않았습니다. 학생회에 알려 주세요.",
            };
        }
        if (detail.includes("invalid domain")) {
            return { error: "학교 이메일 계정으로만 참여할 수 있습니다." };
        }
        if (detail.includes("teacher name")) {
            return { error: "싸인해 주신 선생님 성함을 입력해 주세요." };
        }
        if (detail.includes("not authenticated")) {
            return { error: "로그인이 만료됐습니다. 다시 로그인해 주세요." };
        }
        return {
            error: "응모를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
        };
    }

    return { success: true };
}
