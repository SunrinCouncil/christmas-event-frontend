import { createClient } from "@/utils/supabase/server";

const IMAGE_API = "https://api.minjun.xyz";

// 관리자만 인증서 사진을 볼 수 있게 이미지 API를 서버에서 대신 호출한다.
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const { id } = await params;

    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(id)) {
        return new Response("bad id", { status: 400 });
    }

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return new Response("unauthorized", { status: 401 });
    }

    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (!isAdmin) {
        return new Response("forbidden", { status: 403 });
    }

    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        console.error("API_KEY 환경 변수가 없습니다.");
        return new Response("not configured", { status: 500 });
    }

    const upstream = await fetch(`${IMAGE_API}/images/${encodeURIComponent(id)}`, {
        headers: { "X-API-Key": apiKey },
        cache: "no-store",
    });

    if (!upstream.ok) {
        return new Response("not found", { status: 404 });
    }

    const body = await upstream.arrayBuffer();

    return new Response(body, {
        headers: {
            "Content-Type":
                upstream.headers.get("content-type") ?? "application/octet-stream",
            "Cache-Control": "private, no-store",
        },
    });
}
