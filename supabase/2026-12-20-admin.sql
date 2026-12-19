-- 관리자 패널: 허용 목록 + 조회 RPC + 인증서 사진 열람 정책
-- Supabase SQL Editor에서 실행한다.

create table if not exists public.admins (
    email text primary key
);

alter table public.admins enable row level security;
-- 정책 없음: security definer 함수로만 읽는다. (service key/대시보드에서만 관리)

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.admins a
        where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    );
$$;

create or replace function public.admin_list_entries()
returns table (
    user_id uuid,
    email text,
    teacher_name text,
    photo_path text,
    created_at timestamptz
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
        select e.user_id, e.email, e.teacher_name, e.photo_path, e.created_at
        from public.entries e
        order by e.created_at asc;
end;
$$;

create or replace function public.admin_list_prizes()
returns table (id integer, name text, total_count integer, remaining_count integer)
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
        select p.id, p.name, p.total_count, p.remaining_count
        from public.prizes p
        order by p.id;
end;
$$;

-- 관리자는 모든 인증서 사진을 볼 수 있다
drop policy if exists "certificates read admin" on storage.objects;
create policy "certificates read admin" on storage.objects
    for select to authenticated
    using (bucket_id = 'certificates' and public.is_admin());

grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_list_entries() to authenticated;
grant execute on function public.admin_list_prizes() to authenticated;

notify pgrst, 'reload schema';
