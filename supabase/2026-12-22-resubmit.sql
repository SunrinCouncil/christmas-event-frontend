-- 인증서 재제출: 기존 응모의 선생님 성함·사진을 교체하고 검수 상태를 초기화한다.
-- Supabase SQL Editor에서 실행한다.

create or replace function public.resubmit_entry(p_teacher_name text, p_photo_path text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_email text;
begin
    if v_uid is null then
        raise exception 'not authenticated';
    end if;

    select email into v_email from auth.users where id = v_uid;

    if v_email is null or v_email not like '%@sunrint.hs.kr' then
        raise exception 'invalid domain';
    end if;

    if now() >= timestamptz '2026-12-24 23:59:59+09' then
        raise exception 'entry closed';
    end if;

    if length(trim(coalesce(p_teacher_name, ''))) < 2 then
        raise exception 'teacher name required';
    end if;

    if p_photo_path is null or p_photo_path !~ '^[a-zA-Z0-9_-]{8,64}$' then
        raise exception 'invalid photo id';
    end if;

    update public.entries
    set teacher_name = trim(p_teacher_name),
        photo_path = p_photo_path,
        created_at = now(),
        -- 사진이 바뀌었으니 다시 사람이 검수한다
        is_valid = null,
        reviewed_at = null
    where user_id = v_uid;

    if not found then
        raise exception 'entry not found';
    end if;

    return trim(p_teacher_name);
end;
$$;

revoke all on function public.resubmit_entry(text, text) from public;
grant execute on function public.resubmit_entry(text, text) to authenticated;

notify pgrst, 'reload schema';
