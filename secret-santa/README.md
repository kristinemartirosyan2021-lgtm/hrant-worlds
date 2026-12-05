# 🎅 Գաղտնի Ձմեռ Պապ

Վեբ հավելված 8 մասնակցի համար՝ Լիլիա, Գոռ, Անահիտ, Եվա, Հրանտ, Քրիստինե, Նարեկ, Արմիդա։

## 🌐 Կայքը

**https://gaghtni-dzmer-pap.netlify.app/**

Կայքը հրապարակված է Netlify-ում։ Ցանկությունները պահվում են Netlify Blobs-ում `netlify/functions/wishes.mjs` ֆունկցիայի միջոցով։ Supabase պետք չէ։ Ֆունկցիան ստուգում է կոդը և գրում միայն կոդի տիրոջ անունով։ Կոդերի հեշերը գտնվում են `netlify/lib/codes.mjs`-ում, որը ստեղծում է `generate.js`-ը։ Այդ ֆայլը `.gitignore`-ում է և GitHub-ում չի հայտնվում։

Supabase-ը (Քայլ 2) մնում է որպես այլընտրանք. եթե `config.js`-ում լրացնես նրա տվյալները, կօգտագործվի այն։

## 📁 Ֆայլեր

| Ֆայլ | Ինչ է |
|---|---|
| `generate.js` | Վիճակահանություն + ֆայլերի ստեղծում |
| `index.html` | Անհատական էջ (կոդով կամ `index.html#ԿՈԴ` հղումով) |
| `wishes.html` | «Բոլորի ցանկությունները» |
| `common.js`, `style.css` | Ընդհանուր կոդ և դիզայն |
| `config.js` | Supabase-ի հասցեն և բանալին |
| `schema.sql` | Supabase-ի աղյուսակներ և պաշտպանություն |
| `data.js` | *Ստեղծվում է* — գաղտնագրված արդյունքներ (հրապարակվում է) |
| `codes.sql`, `links.txt` | *Ստեղծվում են* — **ԳԱՂՏՆԻ, մի հրապարակիր** |

## 🔐 Ինչպես է աշխատում գաղտնիությունը

- Շրջանը՝ A→B→C→…→A, այնպես որ ոչ ոք իրեն չի ընկնում, և երկու հոգի իրար նվեր չեն տալիս։
- Յուրաքանչյուրին տրվում է 6 նիշանոց կոդ։ Նրա զույգի անունը և առաջադրանքը գաղտնագրվում են AES-GCM-ով, իսկ բանալին ստացվում է կոդից PBKDF2-ով (250 000 կրկնություն)։
- `data.js`-ում անուններ ու զույգեր բաց տեքստով չկան։ Ճիշտ կոդը բացում է միայն մեկ գրառում։
- Տերմինալում տպվում է միայն «անուն → հղում»։ Եթե վիճակահանությունը դու ես անում, դու էլ չես տեսնում, թե ով ում է նվեր տալիս։
- Supabase-ում պահվում են կոդերի միայն աղով հեշերը, և բրաուզերից դրանք կարդալ հնարավոր չէ։ Ցանկություն գրելը հնարավոր է միայն `save_wish` ֆունկցիայով, որը ստուգում է կոդը և գրում **միայն կոդի տիրոջ անունով**։

---

## Քայլ 1. Վիճակահանություն

Պետք է [Node.js](https://nodejs.org) 18+ (ներբեռնիր LTS տարբերակը)։

```bash
cd secret-santa
node generate.js https://ՔՈ-ԿԱՅՔԻ-ՀԱՍՑԵՆ/
```

Օրինակ GitHub Pages-ի համար.

```bash
node generate.js https://kristinemartirosyan2021-lgtm.github.io/hrant-worlds/secret-santa/
```

Կտպվի մոտավորապես այսպես.

```
Լիլիա → https://.../index.html#K7M2QX
Գոռ   → https://.../index.html#P4WZ9A
...
```

Ամեն մեկին ուղարկիր **միայն իր** հղումը (WhatsApp, Telegram և այլն)։ Հղումները պահվում են նաև `links.txt`-ում։

> Նորից վիճակահանություն անելու համար պարզապես նորից գործարկիր սկրիպտը։ Բոլոր կոդերը կփոխվեն, ուստի կրկնիր նաև Քայլ 2.4-ը։

## Քայլ 2. Supabase (ցանկությունների բազա, անվճար)

1. Գնա [supabase.com](https://supabase.com) → **Start your project** → մուտք գործիր GitHub-ով։
2. **New project** → անուն՝ `secret-santa`, գրիր ցանկացած Database Password (պահիր), Region՝ **Central EU (Frankfurt)** → **Create new project**։ Սպասիր 1–2 րոպե։
3. Ձախ մենյուում բաց **SQL Editor** → **New query** → պատճենիր `schema.sql`-ի ամբողջ պարունակությունը → **Run**։ Պետք է գրվի «Success»։
4. Նորից **New query** → պատճենիր `codes.sql`-ի պարունակությունը (ստեղծվել է Քայլ 1-ում) → **Run**։
5. Բանալիներ. **Project Settings** (ատամնանիվ) →
   - **Data API** բաժնում պատճենիր **Project URL**-ը (`https://xxxx.supabase.co`)
   - **API Keys** բաժնում պատճենիր **publishable** բանալին (`sb_publishable_...`) կամ, հին ինտերֆեյսում, **anon public** բանալին (`eyJ...`)
6. Բաց `config.js`-ը և լրացրու.

```js
window.SANTA_CONFIG = {
  supabaseUrl: 'https://xxxx.supabase.co',
  supabaseKey: 'sb_publishable_xxxxxxxx',
};
```

> ⚠️ Երբեք մի դիր `service_role` կամ `secret` բանալին՝ այն տալիս է լիակատար հասանելիություն։ `anon`/`publishable` բանալին հրապարակային լինելու համար է, իսկ պաշտպանությունն ապահովում է `schema.sql`-ը։

> 💤 Անվճար նախագիծը «քնում» է, եթե 7 օր ոչ ոք չի օգտագործում։ Այդ դեպքում Supabase-ի վահանակում սեղմիր **Restore project**։

## Քայլ 3. Ստուգիր տեղում

```bash
cd secret-santa
python3 -m http.server 8000
```

Բաց `http://localhost:8000/index.html#ԿՈԴ` (կոդը վերցրու `links.txt`-ից)։

## Քայլ 4. Անվճար հրապարակում

Կայքը լրիվ ստատիկ է, ուստի ցանկացած ստատիկ հոսթինգ կաշխատի։ Պետք է հրապարակել `index.html`, `wishes.html`, `style.css`, `common.js`, `config.js`, `data.js`։ **`codes.sql`-ը և `links.txt`-ը մի հրապարակիր** (git-ում դրանք արդեն անտեսվում են `.gitignore`-ով)։

### Տարբերակ Ա. GitHub Pages

1. Commit և push արա `data.js`-ը և `config.js`-ը.
   ```bash
   git add secret-santa/data.js secret-santa/config.js
   git commit -m "Secret Santa draw"
   git push
   ```
2. GitHub-ում բաց repo-ն → **Settings** → **Pages** → **Source: Deploy from a branch** → Branch՝ `main`, folder՝ `/ (root)` → **Save**։
3. 1–2 րոպե անց կայքը կլինի `https://kristinemartirosyan2021-lgtm.github.io/hrant-worlds/secret-santa/` հասցեում։

> Անվճար GitHub-ով Pages-ը աշխատում է միայն **public** repo-ների համար։ Դա խնդիր չէ. `data.js`-ը գաղտնագրված է։

### Տարբերակ Բ. Netlify (ամենահեշտը)

1. Ստեղծիր նոր թղթապանակ և պատճենիր այնտեղ միայն 6 հրապարակային ֆայլերը (առանց `codes.sql`-ի և `links.txt`-ի)։
2. Գնա [app.netlify.com/drop](https://app.netlify.com/drop) և քաշիր թղթապանակը էջի վրա։
3. Կստանաս հասցե, օրինակ՝ `https://merry-santa-123.netlify.app/`։ **Site configuration → Change site name** բաժնում կարող ես անունը փոխել։
4. Եթե հասցեն տարբերվում է Քայլ 1-ում տվածից, նորից գործարկիր `node generate.js https://ՆՈՐ-ՀԱՍՑԵ/`, նորից կատարիր Քայլ 2.4-ը և նորից քաշիր ֆայլերը։

### Տարբերակ Գ. Vercel

1. [vercel.com](https://vercel.com) → **Add New → Project** → ընտրիր GitHub repo-ն։
2. **Root Directory**՝ `secret-santa`, **Framework Preset**՝ `Other` → **Deploy**։

> 💡 Խորհուրդ. նախ հրապարակիր, իմացիր վերջնական հասցեն, հետո գործարկիր `generate.js`-ը հենց այդ հասցեով, որ հղումները ճիշտ լինեն։

## ❓ Հաճախ տրվող հարցեր

- **Կարո՞ղ է մեկը տեսնել ուրիշի զույգը։** Միայն եթե ունի նրա կոդը։ Ով կոդ չունի, տեսնում է միայն գաղտնագրված տվյալներ։
- **Կոդը կորցրի։** Նայիր `links.txt`-ում (այն պահված է միայն քո համակարգչում)։
- **«Թաքցնել» կոճակը** փակում է արդյունքը և հասցեի տողից հեռացնում կոդը, որ կողքից նայողը չտեսնի։
