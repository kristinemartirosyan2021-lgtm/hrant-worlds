-- Աշխատանքների հանրային էջ։ Գործարկել schema.sql-ից հետո։ Կրկին գործարկելն անվտանգ է։

create table if not exists public.works (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete restrict,
  title       text not null check (length(trim(title)) between 1 and 200),
  order_type  text not null check (length(order_type) <= 100),
  link        text check (link like 'https://%' and length(link) <= 500),
  cover       text, -- ֆայլի ուղին «works» պահոցում
  media       text,
  media_kind  text check (media_kind in ('audio', 'video')),
  created_at  timestamptz not null default now(),
  check (coalesce(link, cover, media) is not null),
  check ((media is null) = (media_kind is null))
);
create index if not exists works_user_id_idx on public.works (user_id);

alter table public.works enable row level security;

drop policy if exists "own works" on public.works;
create policy "own works" on public.works
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Միակ աղյուսակը, որ բոլորը կարող են կարդալ (միայն կարդալ, և առանց user_id-ի)
drop policy if exists "public read" on public.works;
create policy "public read" on public.works for select to anon using (true);

revoke all on public.works from anon, authenticated;
grant select, insert, update, delete on public.works to authenticated;
grant select (id, title, order_type, link, cover, media, media_kind, created_at) on public.works to anon;

-- Ֆայլերը՝ նկար, երգ, կարճ վիդեո, մինչև 20 ՄԲ
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('works', 'works', true, 20971520, array['image/jpeg', 'audio/*', 'video/*'])
on conflict (id) do update set
  public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "own work files" on storage.objects;
create policy "own work files" on storage.objects
  for all to authenticated
  using (bucket_id = 'works' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'works' and (storage.foldername(name))[1] = (select auth.uid())::text);
