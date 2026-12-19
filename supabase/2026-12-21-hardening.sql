-- 보안 점검 후 하드닝 (Supabase SQL Editor에서 실행)

-- 1) admins 테이블은 security definer 함수로만 읽는다. 클라이언트 직접 접근 권한 제거.
revoke all on public.admins from anon, authenticated;

-- 2) 추첨 결과/상품 테이블: 클라이언트는 직접 읽지 않는다.
--    (결과는 get_my_christmas_prize, 관리자 조회는 admin_list_prizes definer RPC만 사용)
alter table public.raffle_results enable row level security;
alter table public.prizes enable row level security;

-- 3) 확인: 모두 true(RLS 켜짐)여야 함
select relname, relrowsecurity
from pg_class
where relnamespace = 'public'::regnamespace
  and relname in ('entries', 'admins', 'raffle_results', 'prizes')
order by relname;
