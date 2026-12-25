-- اتصال انتشار خودکار سایت به کانال ایتا
-- این فایل را یک بار در Supabase > SQL Editor اجرا کنید.
-- توکن ایتایار را در SQL ننویسید؛ آن را فقط در Edge Function Secrets ذخیره کنید.

alter table public.site_content
  add column if not exists eitaa_status text not null default 'pending',
  add column if not exists eitaa_sent_at timestamptz,
  add column if not exists eitaa_message_id bigint,
  add column if not exists eitaa_error text;

alter table public.site_banners
  add column if not exists eitaa_status text not null default 'pending',
  add column if not exists eitaa_sent_at timestamptz,
  add column if not exists eitaa_message_id bigint,
  add column if not exists eitaa_error text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'site_content_eitaa_status_check'
      and conrelid = 'public.site_content'::regclass
  ) then
    alter table public.site_content
      add constraint site_content_eitaa_status_check
      check (eitaa_status in ('pending','sending','sent','failed'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'site_banners_eitaa_status_check'
      and conrelid = 'public.site_banners'::regclass
  ) then
    alter table public.site_banners
      add constraint site_banners_eitaa_status_check
      check (eitaa_status in ('pending','sending','sent','failed'));
  end if;
end $$;

-- ستون‌های وضعیت فقط برای پیگیری ارسال هستند؛ پنل عمومی آن‌ها را نمایش نمی‌دهد.

alter table public.community_stories
  add column if not exists eitaa_status text not null default 'pending',
  add column if not exists eitaa_sent_at timestamptz,
  add column if not exists eitaa_message_id bigint,
  add column if not exists eitaa_error text;

alter table public.participation_campaigns
  add column if not exists eitaa_status text not null default 'pending',
  add column if not exists eitaa_sent_at timestamptz,
  add column if not exists eitaa_message_id bigint,
  add column if not exists eitaa_error text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'community_stories_eitaa_status_check' and conrelid = 'public.community_stories'::regclass) then
    alter table public.community_stories add constraint community_stories_eitaa_status_check check (eitaa_status in ('pending','sending','sent','failed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'participation_campaigns_eitaa_status_check' and conrelid = 'public.participation_campaigns'::regclass) then
    alter table public.participation_campaigns add constraint participation_campaigns_eitaa_status_check check (eitaa_status in ('pending','sending','sent','failed'));
  end if;
end $$;
