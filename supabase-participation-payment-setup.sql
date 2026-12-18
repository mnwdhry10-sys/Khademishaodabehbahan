-- راه‌اندازی تنظیمات شماره کارت برای مشارکت نقدی
create table if not exists public.participation_payment_settings (
 id boolean primary key default true check (id = true),
 account_holder text not null,
 card_number text not null check (card_number ~ '^[0-9]{16}$'),
 bank_name text,
 updated_at timestamptz not null default now()
);
alter table public.participation_payment_settings enable row level security;
drop policy if exists "Public can read participation payment details" on public.participation_payment_settings;
create policy "Public can read participation payment details"
 on public.participation_payment_settings for select to anon, authenticated using (true);
drop policy if exists "Admins can manage participation payment details" on public.participation_payment_settings;
create policy "Admins can manage participation payment details"
 on public.participation_payment_settings for all to authenticated
 using (public.is_site_admin()) with check (public.is_site_admin());
grant select on public.participation_payment_settings to anon, authenticated;
grant insert, update on public.participation_payment_settings to authenticated;
