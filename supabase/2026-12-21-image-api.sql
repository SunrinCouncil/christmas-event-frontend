-- 인증서 사진을 Supabase Storage 대신 이미지 저장 API(api.minjun.xyz)에 올린다.
-- entries.photo_path 에는 이미지 API가 돌려준 이미지 id가 저장된다.
-- Supabase SQL Editor에서 실행한다.

create or replace function public.submit_entry(p_teacher_name text, p_photo_path text)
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

    if length(trim(coalesce(p_teacher_name, ''))) < 2 then
        raise exception 'teacher name required';
    end if;

    -- 이미지 API의 이미지 id (예: 32자리 hex)
    if p_photo_path is null or p_photo_path !~ '^[a-zA-Z0-9_-]{8,64}$' then
        raise exception 'invalid photo id';
    end if;

    insert into public.entries (user_id, email, teacher_name, photo_path)
    values (v_uid, v_email, trim(p_teacher_name), p_photo_path)
    on conflict (user_id) do nothing;

    return (select teacher_name from public.entries where user_id = v_uid);
end;
$$;

revoke all on function public.submit_entry(text, text) from public;
grant execute on function public.submit_entry(text, text) to authenticated;

notify pgrst, 'reload schema';
