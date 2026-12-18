-- راه‌اندازی بخش مشارکت مردمی در مراسم‌های کمیته خادم‌الشهداء
create table if not exists public.participation_campaigns (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 description text,
 needs text[] not null default '{}',
 cash_enabled boolean not null default true,
 active boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.participation_campaigns enable row level security;
drop policy if exists "Public can read active participation campaigns" on public.participation_campaigns;
create policy "Public can read active participation campaigns" on public.participation_campaigns
 for select to anon, authenticated using (active = true);
drop policy if exists "Admins can read all participation campaigns" on public.participation_campaigns;
create policy "Admins can read all participation campaigns" on public.participation_campaigns
 for select to authenticated using (public.is_site_admin());
drop policy if exists "Admins can manage participation campaigns" on public.participation_campaigns;
create policy "Admins can manage participation campaigns" on public.participation_campaigns
 for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
grant select on public.participation_campaigns to anon, authenticated;
grant insert, update, delete on public.participation_campaigns to authenticated;

create table if not exists public.participation_requests (
 id uuid primary key default gen_random_uuid(),
 campaign_id uuid references public.participation_campaigns(id) on delete set null,
 support_type text not null check (support_type in ('item','cash')),
 item_name text,
 amount numeric(14,0),
 full_name text not null,
 phone text not null,
 note text,
 status text not null default 'pending' check (status in ('pending','approved','completed','rejected')),
 created_at timestamptz not null default now(),
 constraint participation_request_details check (
  (support_type = 'item' and item_name is not null and amount is null) or
  (support_type = 'cash' and amount > 0 and item_name is null)
 )
);
alter table public.participation_requests enable row level security;
drop policy if exists "Anyone can submit participation requests" on public.participation_requests;
create policy "Anyone can submit participation requests" on public.participation_requests
 for insert to anon, authenticated with check (
  exists (select 1 from public.participation_campaigns c where c.id = campaign_id and c.active = true)
 );
drop policy if exists "Admins can read participation requests" on public.participation_requests;
create policy "Admins can read participation requests" on public.participation_requests
 for select to authenticated using (public.is_site_admin());
drop policy if exists "Admins can update participation requests" on public.participation_requests;
create policy "Admins can update participation requests" on public.participation_requests
 for update to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
drop policy if exists "Admins can delete participation requests" on public.participation_requests;
create policy "Admins can delete participation requests" on public.participation_requests
 for delete to authenticated using (public.is_site_admin());
grant insert on public.participation_requests to anon, authenticated;
grant select, update, delete on public.participation_requests to authenticated;
