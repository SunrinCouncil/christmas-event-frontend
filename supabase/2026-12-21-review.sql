-- 검수 단계: 응모별 통과/제외 표시. 당첨 배정은 하지 않는다.
-- Supabase SQL Editor에서 실행한다.

alter table public.entries
    add column if not exists is_valid boolean,
    add column if not exists reviewed_at timestamptz;

-- 응모 조회 RPC에 검수 컬럼 포함 (반환 타입이 바뀌므로 먼저 삭제)
drop function if exists public.admin_list_entries();

create function public.admin_list_entries()
returns table (
    user_id uuid,
    email text,
    teacher_name text,
    photo_path text,
    created_at timestamptz,
    is_valid boolean,
    reviewed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
    if not public.is_admin() then
        raise exception 'not admin';
    end if;

    return query
        select e.user_id, e.email, e.teacher_name, e.photo_path, e.created_at,
               e.is_valid, e.reviewed_at
        from public.entries e
        order by e.created_at asc;
end;
$$;

-- 검수 결과 저장. null이면 검수 취소.
create or replace function public.admin_set_entry_valid(
    p_user_id uuid,
    p_is_valid boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
    if not public.is_admin() then
        raise exception 'not admin';
    end if;

    update public.entries
    set is_valid = p_is_valid,
        reviewed_at = case when p_is_valid is null then null else now() end
    where user_id = p_user_id;

    if not found then
        raise exception 'entry not found';
    end if;
end;
$$;

-- 당첨 배정은 나중에 검수 통과자 중에서 한다. (지금은 실행하지 않음)
--   select u.email from public.entries e join auth.users u on u.id = e.user_id
--   where e.is_valid is true;

grant execute on function public.admin_list_entries() to authenticated;
grant execute on function public.admin_set_entry_valid(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
