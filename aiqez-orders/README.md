# AIQEZ Պատվերներ 2027

Պատվերների հաշվառման վեբ հավելված (PWA) մեկ մարդու համար, առանց հանրային էջերի՝ Vite + Supabase, հրապարակումը՝ Netlify։

- `src/calc.js` — գումարների, զտիչների և CSV-ի հաշվարկները
- `src/db.js` — կապը Supabase-ի հետ
- `src/messages.js` — պատրաստի նամակները հաճախորդին
- `src/main.js`, `src/style.css`, `index.html` — էկրանը
- `supabase/schema.sql` — աղյուսակը և Row Level Security-ն
- `src/theme.css`, `src/art/` — գույներն ու նկարները
- `src/ideas.js`, `src/game.js` — գաղափարները և «Բռնիր նոտաները» խաղը
- `src/vault.js`, `supabase/vault.sql` — «AI պահոց» բաժինը և դրա աղյուսակը
- `netlify/functions/` — ամենօրյա հիշեցումը (10:03 Երևանի ժամով)
- `src/push.js`, `public/sw.js` — հեռախոսի ծանուցումները
- `supabase/requests.sql` — հայտերի և ծանուցումների աղյուսակները
- `.env.example` — անհրաժեշտ փոփոխականները (`.env`-ը GitHub չի գնում)

## Տեղային աշխատանք

```sh
cp .env.example .env   # լրացնել արժեքները
npm install
npm run dev
npm test
```

## Supabase

1. SQL Editor-ում գործարկել `supabase/schema.sql`-ը։
2. Authentication → Users → Add user՝ ստեղծել միակ օգտատիրոջը (Auto Confirm)։
3. Authentication → Sign In / Providers՝ անջատել «Allow new users to sign up»-ը։
4. Authentication → URL Configuration → Site URL՝ գրել կայքի հասցեն (պետք է գաղտնաբառի վերականգնման համար)։

5. Գործարկել `supabase/requests.sql`-ը, հետո կապել `REQUEST_SECRET`-ի հետ (գաղտնի բառն ինքը բազայում չի պահվում).

```sql
insert into private.settings (owner_id, secret_hash)
select id, '<REQUEST_SECRET-ի sha256-ը, hex>' from auth.users
on conflict (only_row) do update set secret_hash = excluded.secret_hash;
```

## Netlify

Base directory՝ `aiqez-orders`, մնացածը կարդացվում է `netlify.toml`-ից։ Environment variables՝
`.env.example`-ի բոլոր անունները։ Դրանք փոխելուց հետո կայքը պետք է նորից հրապարակել։
