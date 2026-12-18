-- راه‌اندازی بخش «روایت‌های شما» برای دریافت خاطرات و تصاویر مردم
create table if not exists public.community_stories (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(title) between 2 and 160),
 story text,
 sender_name text,
 image_url text,
 image_path text,
 status text not null default 'pending' check (status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 constraint community_story_has_content check (
  (story is not null and char_length(trim(story)) > 0) or
  (image_url is not null and image_path is not null)
 )
);

alter table public.community_stories enable row level security;
drop policy if exists "Public can read approved community stories" on public.community_stories;
create policy "Public can read approved community stories"
 on public.community_stories for select to anon, authenticated using (status = 'approved');
drop policy if exists "Public can submit pending community stories" on public.community_stories;
create policy "Public can submit pending community stories"
 on public.community_stories for insert to anon, authenticated
 with check (status = 'pending');
drop policy if exists "Admins can manage community stories" on public.community_stories;
create policy "Admins can manage community stories"
 on public.community_stories for all to authenticated
 using (public.is_site_admin()) with check (public.is_site_admin());
grant select, insert on public.community_stories to anon, authenticated;
grant update, delete on public.community_stories to authenticated;

-- مخزن عمومی فقط برای تصاویر؛ روایت‌ها تا تأیید مدیر در سایت نمایش داده نمی‌شوند.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-stories', 'community-stories', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
 allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Public can upload community story images" on storage.objects;
create policy "Public can upload community story images"
 on storage.objects for insert to anon, authenticated
 with check (bucket_id = 'community-stories' and (storage.foldername(name))[1] = 'stories');
drop policy if exists "Public can view community story images" on storage.objects;
create policy "Public can view community story images"
 on storage.objects for select to anon, authenticated
 using (bucket_id = 'community-stories');
drop policy if exists "Admins can delete community story images" on storage.objects;
create policy "Admins can delete community story images"
 on storage.objects for delete to authenticated
 using (bucket_id = 'community-stories' and public.is_site_admin());

