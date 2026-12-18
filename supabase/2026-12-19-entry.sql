-- 칭찬 인증서 응모: 저장소 버킷 + 응모 테이블 + RPC
-- Supabase SQL Editor에서 한 번 실행한다. (기존 prizes / raffle_results 는 그대로 둔다)

-- 1) 비공개 버킷. 파일 경로는 '<user_id>/<파일명>' 규칙을 쓴다.
insert into storage.buckets (id, name, public)
values ('certificates', 'certificates', false)
on conflict (id) do nothing;

-- 2) 응모 1인 1건
create table if not exists public.entries (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    email text not null,
    teacher_name text not null,
    photo_path text not null,
    created_at timestamptz not null default now(),
    unique (user_id)
);

alter table public.entries enable row level security;

drop policy if exists "entries read own" on public.entries;
create policy "entries read own" on public.entries
    for select to authenticated
    using (auth.uid() = user_id);

-- 3) 본인 폴더에만 업로드/조회
drop policy if exists "certificates insert own" on storage.objects;
create policy "certificates insert own" on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'certificates'
        and (storage.foldername(name))[1] = auth.uid()::text
    );

drop policy if exists "certificates read own" on storage.objects;
create policy "certificates read own" on storage.objects
    for select to authenticated
    using (
        bucket_id = 'certificates'
        and (storage.foldername(name))[1] = auth.uid()::text
    );

-- 4) 응모 등록. 클라이언트는 이 함수만 호출한다(직접 insert 정책 없음).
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

    if p_photo_path not like v_uid::text || '/%' then
        raise exception 'invalid photo path';
    end if;

    insert into public.entries (user_id, email, teacher_name, photo_path)
    values (v_uid, v_email, trim(p_teacher_name), p_photo_path)
    on conflict (user_id) do nothing;

    return (select teacher_name from public.entries where user_id = v_uid);
end;
$$;

-- 5) 본인 응모 조회
create or replace function public.get_my_entry()
returns table (teacher_name text, photo_path text, created_at timestamptz)
language sql
security definer
set search_path = public
as $$
    select teacher_name, photo_path, created_at
    from public.entries
    where user_id = auth.uid();
$$;

revoke all on function public.submit_entry(text, text) from public;
revoke all on function public.get_my_entry() from public;
grant execute on function public.submit_entry(text, text) to authenticated;
grant execute on function public.get_my_entry() to authenticated;

-- 테이블 직접 접근 권한. 앱은 RPC만 쓰지만, 대시보드/디버깅에서 막히지 않게 둔다.
grant usage on schema public to authenticated;
grant select on public.entries to authenticated;

-- 검수는 관리자가 service key 또는 대시보드에서 한다.
-- select e.email, e.teacher_name, e.photo_path, e.created_at from public.entries e order by e.teacher_name;

-- 테이블을 만든 직후 PostgREST 스키마 캐시를 새로 고친다.
notify pgrst, 'reload schema';
