-- 아이디어 정리 맵: 노트 저장 표, 본인만 접근 규칙, 회원 탈퇴.
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여 넣고 Run 을 누르세요. 여러 번 실행해도 괜찮습니다.

-- 섹터, 아이디어, 블록을 각각 한 줄(item)로 저장합니다.
create table if not exists public.items (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('sector', 'idea', 'block')),
  id         text        not null check (char_length(id) between 1 and 80),
  data       jsonb       not null default '{}'::jsonb,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);

create index if not exists items_user_updated on public.items (user_id, updated_at);

-- 저장 시각은 서버가 찍습니다. 기기 시계가 틀려도 "나중에 도착한 쪽이 남는다"가 지켜집니다.
create or replace function public.items_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists items_touch on public.items;
create trigger items_touch
  before insert or update on public.items
  for each row execute function public.items_touch();

-- 본인 계정의 줄만 읽고 쓸 수 있습니다. 로그인하지 않은 접근은 전부 막힙니다.
alter table public.items enable row level security;

drop policy if exists "own items" on public.items;
create policy "own items" on public.items
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.items from anon;
grant select, insert, update, delete on public.items to authenticated;

-- 다른 기기에 바로 전달되도록 실시간 전달 목록에 넣습니다.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'items'
  ) then
    alter publication supabase_realtime add table public.items;
  end if;
end;
$$;

-- 회원 탈퇴: 로그인한 본인의 계정을 지웁니다. 노트는 위의 on delete cascade 로 함께 지워집니다.
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
