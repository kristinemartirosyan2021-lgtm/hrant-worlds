# AIQEZ Պատվերներ 2027

Պատվերների հաշվառման վեբ հավելված (PWA)՝ Vite + Supabase, հրապարակումը՝ Netlify։

- `src/calc.js` — գումարների, զտիչների և CSV-ի հաշվարկները
- `src/db.js` — կապը Supabase-ի հետ
- `src/main.js`, `src/style.css`, `index.html` — էկրանը
- `supabase/schema.sql` — աղյուսակը և Row Level Security-ն
- `.env.example` — անհրաժեշտ երկու փոփոխականը (`.env`-ը GitHub չի գնում)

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

## Netlify

Base directory՝ `aiqez-orders`, մնացածը կարդացվում է `netlify.toml`-ից։ Environment variables՝
`VITE_SUPABASE_URL` և `VITE_SUPABASE_PUBLISHABLE_KEY`։ Դրանք փոխելուց հետո կայքը պետք է նորից հրապարակել։
