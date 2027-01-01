-- AIQEZ Պատվերներ 2027 — բազայի կարգավորում
-- Supabase → SQL Editor → տեղադրել ամբողջը → Run։ Կրկին գործարկելն անվտանգ է։

create table if not exists public.orders (
  id          uuid primary key default gen_random_uuid(),
  -- restrict՝ որ մուտքի հաշիվը ջնջելիս պատվերները պատահաբար չկորչեն
  user_id     uuid not null default auth.uid() references auth.users (id) on delete restrict,
  client      text not null check (length(trim(client)) > 0),
  instagram   text not null default '',
  order_type  text not null,
  price       numeric(14,2) not null check (price >= 0),
  currency    text not null check (currency in ('AMD', 'RUB', 'USD')),
  paid        numeric(14,2) not null default 0 check (paid >= 0),
  status      text not null default 'new'
              check (status in ('new', 'progress', 'ready', 'delivered', 'cancelled')),
  order_date  date not null,
  due_date    date check (due_date >= order_date),
  notes       text not null default '',
  created_at  timestamptz not null default now()
);

create index if not exists orders_user_id_idx on public.orders (user_id);

-- Row Level Security. ամեն մուտք գործած մարդ տեսնում և փոխում է միայն իր պատվերները
alter table public.orders enable row level security;

drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Առանց մուտքի (anon) ոչ մի հասանելիություն
revoke all on public.orders from anon, authenticated;
grant select, insert, update, delete on public.orders to authenticated;
