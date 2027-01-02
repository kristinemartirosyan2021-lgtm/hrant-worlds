-- AIQEZ — «AI պահոց»․ պրոմպտներ, երգերի տեքստեր, գաղափարներ
-- Supabase → SQL Editor → տեղադրել ամբողջը → Run։ Կրկին գործարկելն անվտանգ է։

create table if not exists public.vault (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete restrict,
  title       text not null check (length(trim(title)) > 0 and length(title) <= 200),
  kind        text not null check (length(kind) <= 50),
  body        text not null check (length(trim(body)) > 0 and length(body) <= 20000),
  starred     boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists vault_user_id_idx on public.vault (user_id);

-- Row Level Security. ամեն մարդ տեսնում և փոխում է միայն իր գրածը
alter table public.vault enable row level security;

drop policy if exists "own vault" on public.vault;
create policy "own vault" on public.vault
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Առանց մուտքի (anon) ոչ մի հասանելիություն
revoke all on public.vault from anon, authenticated;
grant select, insert, update, delete on public.vault to authenticated;
