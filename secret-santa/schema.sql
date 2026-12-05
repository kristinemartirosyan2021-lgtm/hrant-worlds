-- Գաղտնի Ձմեռ Պապ — Supabase-ի սխեմա
-- Գործարկիր մեկ անգամ՝ Supabase → SQL Editor → New query → Paste → Run

-- Ցանկություններ. բոլորը կարող են կարդալ, ուղղակի գրել ոչ ոք չի կարող
create table if not exists public.wishes (
  name       text primary key,
  wishes     text not null default '',
  updated_at timestamptz not null default now()
);

-- Կոդերի հեշեր. ոչ ոք չի կարող կարդալ բրաուզերից
create table if not exists public.santa_codes (
  name      text primary key,
  salt      text not null,
  code_hash text not null
);

alter table public.wishes      enable row level security;
alter table public.santa_codes enable row level security;

drop policy if exists "wishes are public" on public.wishes;
create policy "wishes are public" on public.wishes
  for select to anon, authenticated using (true);

-- santa_codes-ի համար policy չկա → anon-ը ոչինչ չի տեսնում
revoke all on public.santa_codes from anon, authenticated;
revoke insert, update, delete on public.wishes from anon, authenticated;
grant select on public.wishes to anon, authenticated;

-- Գրելու միակ ճանապարհը. ֆունկցիան ստուգում է կոդը և գրում ՄԻԱՅՆ
-- կոդի տիրոջ անունով (անունը չի վերցվում բրաուզերից)
create or replace function public.save_wish(p_code text, p_wishes text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
  v_name text;
begin
  if length(coalesce(p_wishes, '')) > 2000 then
    raise exception 'too long';
  end if;

  select c.name into v_name
  from public.santa_codes c
  where c.code_hash = encode(sha256(convert_to(c.salt || v_code, 'UTF8')), 'hex');

  if v_name is null then
    raise exception 'invalid code';
  end if;

  insert into public.wishes (name, wishes, updated_at)
  values (v_name, coalesce(p_wishes, ''), now())
  on conflict (name) do update
    set wishes = excluded.wishes, updated_at = now();

  return v_name;
end;
$$;

revoke all on function public.save_wish(text, text) from public;
grant execute on function public.save_wish(text, text) to anon, authenticated;
