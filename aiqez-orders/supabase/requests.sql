-- Հաճախորդների հայտեր և ծանուցումներ։ Գործարկել schema.sql-ից հետո։ Կրկին գործարկելն անվտանգ է։
--
-- Հաճախորդի ձևը բազային ուղիղ չի դիմում. գրում է միայն Netlify-ի ֆունկցիան՝ գաղտնի բառով
-- (REQUEST_SECRET)։ Այստեղ պահվում է միայն դրա sha256-ը, private.settings աղյուսակում (տես README)։

create table if not exists public.requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete restrict,
  name        text not null check (length(name) between 1 and 200),
  contact     text not null check (length(contact) between 1 and 200),
  order_type  text not null check (length(order_type) <= 100),
  due_date    date,
  details     text not null default '' check (length(details) <= 3000),
  lang        text not null check (lang in ('hy', 'ru', 'en')),
  created_at  timestamptz not null default now()
);
create index if not exists requests_user_id_idx on public.requests (user_id);

create table if not exists public.push_subscriptions (
  endpoint    text primary key check (endpoint like 'https://%'),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.requests enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "own requests" on public.requests;
create policy "own requests" on public.requests
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own subscriptions" on public.push_subscriptions;
create policy "own subscriptions" on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.requests, public.push_subscriptions from anon, authenticated;
grant select, delete on public.requests to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- private սխեման դրսից (API-ով) հասանելի չէ
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (
  only_row    boolean primary key default true check (only_row),
  owner_id    uuid not null references auth.users (id),
  secret_hash text not null
);

create or replace function private.owner_for(p_secret text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_owner uuid;
begin
  select owner_id into v_owner from private.settings
  where secret_hash = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');
  if v_owner is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_owner;
end $$;

create or replace function private.subscriptions(p_owner uuid) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
    'endpoint', endpoint, 'keys', json_build_object('p256dh', p256dh, 'auth', auth))), '[]'::json)
  from public.push_subscriptions where user_id = p_owner
$$;

-- Գրանցում է հայտը և վերադարձնում հեռախոսները, որոնց պետք է ծանուցել
create or replace function public.submit_request(
  p_secret text, p_name text, p_contact text, p_type text, p_due date, p_details text, p_lang text
) returns json
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid := private.owner_for(p_secret);
begin
  if (select count(*) from public.requests where user_id = v_owner) >= 300 then
    raise exception 'too many pending requests' using errcode = '54000';
  end if;
  insert into public.requests (user_id, name, contact, order_type, due_date, details, lang)
  values (v_owner, p_name, p_contact, p_type, p_due, p_details, p_lang);
  return private.subscriptions(v_owner);
end $$;

-- Առավոտյան հիշեցման տվյալները
create or replace function public.daily_digest(p_secret text, p_today date) returns json
language plpgsql stable security definer set search_path = '' as $$
declare v_owner uuid := private.owner_for(p_secret);
begin
  return (
    select json_build_object(
      'today', coalesce(json_agg(client) filter (where due_date = p_today), '[]'::json),
      'tomorrow', coalesce(json_agg(client) filter (where due_date = p_today + 1), '[]'::json),
      'overdue', count(*) filter (where due_date < p_today),
      'subscriptions', private.subscriptions(v_owner))
    from public.orders
    where user_id = v_owner and status not in ('delivered', 'cancelled') and due_date <= p_today + 1
  );
end $$;

-- Հեռախոսն այլևս ծանուցում չի ընդունում (հավելվածը ջնջված է և այլն)
create or replace function public.drop_subscription(p_secret text, p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid := private.owner_for(p_secret);
begin
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = v_owner;
end $$;

revoke all on function private.owner_for(text), private.subscriptions(uuid) from public, anon, authenticated;
revoke all on function
  public.submit_request(text, text, text, text, date, text, text),
  public.daily_digest(text, date),
  public.drop_subscription(text, text)
  from public, anon, authenticated;
grant execute on function
  public.submit_request(text, text, text, text, date, text, text),
  public.daily_digest(text, date),
  public.drop_subscription(text, text)
  to anon;
