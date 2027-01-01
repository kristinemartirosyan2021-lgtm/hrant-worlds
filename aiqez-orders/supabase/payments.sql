-- Վճարման էջ։ Գործարկել requests.sql-ից հետո։ Կրկին գործարկելն անվտանգ է։
--
-- Հաճախորդը ստանում է պատահական հղում (token)։ Գումարն ու համարները գալիս են բազայից,
-- ոչ թե հղումից, որ ոչ ոք չկարողանա հղման մեջ ուրիշ համար դնել։

create table if not exists public.pay_methods (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete restrict,
  kind        text not null check (kind in ('idram', 'phone', 'card', 'telcell')),
  number      text not null check (number ~ '^\+?[0-9]{6,30}$'),
  note        text not null default '' check (length(note) <= 100),
  created_at  timestamptz not null default now()
);
create index if not exists pay_methods_user_id_idx on public.pay_methods (user_id);

-- QR. url-ը QR-ի պարունակությունն է (հաճախ՝ բանկի հղում), այդ դեպքում համար պետք չէ
alter table public.pay_methods add column if not exists url text;
alter table public.pay_methods alter column number set default '';
alter table public.pay_methods drop constraint if exists pay_methods_kind_check;
alter table public.pay_methods drop constraint if exists pay_methods_number_check;
alter table public.pay_methods drop constraint if exists pay_methods_content_check;
alter table public.pay_methods add constraint pay_methods_content_check check (
  (kind in ('idram', 'phone', 'card', 'telcell') and number ~ '^\+?[0-9]{6,30}$' and url is null)
  or (kind = 'qr' and number = '' and url is not null and length(url) between 1 and 500));

create table if not exists public.pay_links (
  token          uuid primary key default gen_random_uuid(),
  order_id       uuid not null unique references public.orders (id) on delete cascade,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete restrict,
  claimed_at     timestamptz, -- հաճախորդը սեղմել է «Վճարեցի», տերը դեռ չի ստուգել
  claimed_amount numeric(14,2),
  check ((claimed_at is null) = (claimed_amount is null))
);
create index if not exists pay_links_user_id_idx on public.pay_links (user_id);

alter table public.pay_methods enable row level security;
alter table public.pay_links enable row level security;

drop policy if exists "own pay methods" on public.pay_methods;
create policy "own pay methods" on public.pay_methods
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- orders-ի հարցումը ենթարկվում է իր RLS-ին, ուստի ուրիշի պատվերին հղում չի ստեղծվի
drop policy if exists "own pay links" on public.pay_links;
create policy "own pay links" on public.pay_links
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (select 1 from public.orders o where o.id = order_id));

revoke all on public.pay_methods, public.pay_links from anon, authenticated;
grant select, insert, delete on public.pay_methods to authenticated;
grant select, insert, update, delete on public.pay_links to authenticated;

-- Ինչ տեսնում է հղումն ունեցողը։ Հաճախորդի անուն և նշումներ չկան։
create or replace function public.pay_info(p_token uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'type', o.order_type,
    'left', greatest(o.price - o.paid, 0),
    'currency', o.currency,
    'claimed', l.claimed_at is not null,
    'methods', case when o.price > o.paid then (
      select coalesce(json_agg(json_build_object('kind', m.kind, 'number', m.number, 'note', m.note, 'url', m.url)
        order by m.created_at), '[]'::json)
      from public.pay_methods m where m.user_id = l.user_id) else '[]'::json end)
  from public.pay_links l join public.orders o on o.id = l.order_id
  where l.token = p_token and o.status <> 'cancelled'
$$;

-- «Վճարեցի»։ Պատվերը չի փոխում, միայն նշում է, որ տերը ստուգի։ null՝ եթե նոր նշելու բան չկա։
create or replace function public.claim_payment(p_secret text, p_token uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid := private.owner_for(p_secret); v_order public.orders;
begin
  select o.* into v_order from public.pay_links l join public.orders o on o.id = l.order_id
  where l.token = p_token and l.user_id = v_owner and o.status <> 'cancelled' and o.price > o.paid;
  if not found then return null; end if;
  update public.pay_links set claimed_at = now(), claimed_amount = v_order.price - v_order.paid
  where token = p_token and claimed_at is null;
  if not found then return null; end if;
  return json_build_object('client', v_order.client, 'left', v_order.price - v_order.paid,
    'currency', v_order.currency, 'subscriptions', private.subscriptions(v_owner));
end $$;

revoke all on function public.pay_info(uuid), public.claim_payment(text, uuid) from public, anon, authenticated;
grant execute on function public.pay_info(uuid), public.claim_payment(text, uuid) to anon;
