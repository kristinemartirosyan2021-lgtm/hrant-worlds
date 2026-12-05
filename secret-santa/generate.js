#!/usr/bin/env node
/*
 * Գաղտնի Ձմեռ Պապ — վիճակահանություն և ֆայլերի գեներացիա
 *
 * Օգտագործում.
 *   node generate.js https://USERNAME.github.io/REPO/secret-santa/
 *
 * Արգումենտը կայքի հասցեն է (որտեղ կլինի index.html-ը)։ Եթե չտաս,
 * հղումները կլինեն «index.html#ԿՈԴ» տեսքով։
 *
 * Ստեղծում է.
 *   data.js    — գաղտնագրված արդյունքներ (կարելի է հրապարակել)
 *   codes.sql  — Supabase-ի համար կոդերի հեշերը (ՉՀՐԱՊԱՐԱԿԵԼ, .gitignore-ում է)
 *   links.txt  — անհատական հղումները (ՉՀՐԱՊԱՐԱԿԵԼ, .gitignore-ում է)
 *
 * Տերմինալում տպում է միայն «անուն → հղում», ոչ թե ով ում է նվեր տալիս։
 */
'use strict';

const fs = require('fs');
const path = require('path');
const nodeCrypto = require('crypto');
const { subtle } = globalThis.crypto; // նույն Web Crypto API-ն, ինչ բրաուզերում

const PARTICIPANTS = ['Լիլիա', 'Գոռ', 'Անահիտ', 'Եվա', 'Հրանտ', 'Քրիստինե', 'Նարեկ', 'Արմիդա'];

const TASKS = [
  'Նվերը փաթաթիր ամենաանսովոր ձևով՝ թերթով, քարտեզով կամ շարֆով',
  'Նվերին կցիր ձեռքով գրված 4 տողանոց բանաստեղծություն',
  'Նվերը պիտի լինի ինչ-որ կարմիր բան',
  'Նվերի հետ ուղարկիր հանելուկ, որ նա գուշակի, թե ով ես',
  'Նվերը պիտի սկսվի նրա անվան առաջին տառով',
  'Ինչ-որ բան ձեռքով պատրաստիր՝ քարտ, թխվածք կամ նկար',
  'Բուն նվերի կողքին թաքցրու մի ծիծաղելի նվեր',
  'Փաթաթիր տուփի մեջ տուփ, տուփի մեջ տուփ',
  'Կցիր նամակ Ձմեռ Պապի անունից',
  'Նվերը կապ ունենա նրա սիրած ֆիլմի, երգի կամ հոբբիի հետ',
  'Ուղարկիր 3 հուշում քո մասին, որոնցից մեկը սուտ է',
  'Կցիր «խոստման տոմս» (օրինակ՝ «մեկ սուրճ ինձանից»)',
  'Փաթեթավորիր առանց սովորական փաթեթավորման թղթի',
];

// Առանց շփոթելի նիշերի (0/O, 1/I/L)
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const PBKDF2_ITERATIONS = 250000;

const b64 = (buf) => Buffer.from(buf).toString('base64');

// Fisher–Yates՝ կրիպտոգրաֆիկ պատահականությամբ
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = nodeCrypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeCode() {
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++) s += CODE_ALPHABET[nodeCrypto.randomInt(CODE_ALPHABET.length)];
  return s;
}

function uniqueCodes(n) {
  const set = new Set();
  while (set.size < n) set.add(makeCode());
  return [...set];
}

async function deriveKey(code, salt) {
  const base = await subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function main() {
  const baseUrl = process.argv[2] || 'index.html';
  const dir = __dirname;

  // 1. Վիճակահանություն. մեկ մեծ շրջան A→B→C→…→A
  //    Պատահական հերթականությամբ շարում ենք, ամեն մեկը նվեր է տալիս հաջորդին,
  //    վերջինը՝ առաջինին։ Այսպես ոչ ոք իրեն չի ընկնում, և (n>2 դեպքում)
  //    երկու հոգի իրար նվեր չեն տալիս։
  const circle = shuffle(PARTICIPANTS);
  const pairs = circle.map((giver, i) => ({ giver, receiver: circle[(i + 1) % circle.length] }));

  // Ստուգումներ
  for (const p of pairs) {
    if (p.giver === p.receiver) throw new Error('Ինքն իրեն ընկավ');
    const back = pairs.find((q) => q.giver === p.receiver);
    if (back.receiver === p.giver) throw new Error('Փոխադարձ զույգ');
  }

  // 2. Առաջադրանքներ՝ առանց կրկնության
  const tasks = shuffle(TASKS).slice(0, PARTICIPANTS.length);

  // 3. Կոդեր և գաղտնագրում
  const codes = uniqueCodes(PARTICIPANTS.length);
  const salt = nodeCrypto.randomBytes(16);
  const entries = [];
  const codeByName = {};

  for (let i = 0; i < pairs.length; i++) {
    const { giver, receiver } = pairs[i];
    const code = codes[i];
    codeByName[giver] = code;
    const key = await deriveKey(code, salt);
    const iv = nodeCrypto.randomBytes(12);
    const plain = new TextEncoder().encode(JSON.stringify({ me: giver, to: receiver, task: tasks[i] }));
    const ct = await subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
    entries.push({ iv: b64(iv), ct: b64(ct) });
  }

  // Ինքնաստուգում. ամեն կոդ պետք է բացի ճիշտ մեկ գրառում
  for (const name of PARTICIPANTS) {
    const key = await deriveKey(codeByName[name], salt);
    let ok = 0;
    for (const e of entries) {
      try {
        const out = await subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(e.iv, 'base64') }, key, Buffer.from(e.ct, 'base64'));
        if (JSON.parse(new TextDecoder().decode(out)).me === name) ok++;
      } catch (_) { /* սխալ բանալի — սպասելի է */ }
    }
    if (ok !== 1) throw new Error('Ինքնաստուգումը ձախողվեց');
  }

  // Գրառումները խառնում ենք, որ հերթականությունից ոչինչ չերևա
  const data = {
    version: 1,
    generatedAt: new Date().toISOString(),
    participants: PARTICIPANTS,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: PBKDF2_ITERATIONS, salt: b64(salt) },
    entries: shuffle(entries),
  };

  fs.writeFileSync(
    path.join(dir, 'data.js'),
    '// Ավտոմատ ստեղծված է generate.js-ով։ Բաց տեքստով արդյունքներ այստեղ չկան։\n' +
      'window.SANTA_DATA = ' + JSON.stringify(data, null, 2) + ';\n'
  );

  // 4. Supabase-ի համար. կոդերի աղով հեշեր (ով ում է նվեր տալիս՝ չկա)
  const sqlRows = PARTICIPANTS.map((name) => {
    const s = nodeCrypto.randomBytes(16).toString('hex');
    const h = nodeCrypto.createHash('sha256').update(s + codeByName[name], 'utf8').digest('hex');
    return `  ('${name}', '${s}', '${h}')`;
  });
  fs.writeFileSync(
    path.join(dir, 'codes.sql'),
    '-- ՉՀՐԱՊԱՐԱԿԵԼ։ Գործարկիր Supabase → SQL Editor-ում schema.sql-ից հետո։\n' +
      'delete from public.santa_codes;\n' +
      'insert into public.santa_codes (name, salt, code_hash) values\n' +
      sqlRows.join(',\n') +
      ';\n'
  );

  // Նույնը Netlify Function-ի համար (ՉՀՐԱՊԱՐԱԿԵԼ GitHub-ում, .gitignore-ում է)
  const codeRows = sqlRows.map((r) => {
    const [, name, s, h] = r.match(/\('([^']+)', '([0-9a-f]+)', '([0-9a-f]+)'\)/);
    return { name, salt: s, code_hash: h, code: codeByName[name] };
  });
  fs.mkdirSync(path.join(dir, 'netlify', 'lib'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'netlify', 'lib', 'codes.mjs'),
    '// ՉՀՐԱՊԱՐԱԿԵԼ GitHub-ում։ Ստեղծված է generate.js-ով։\nexport default ' + JSON.stringify(codeRows, null, 2) + ';\n'
  );

  // 5. Հղումներ
  const sep = baseUrl.endsWith('/') ? '' : baseUrl.endsWith('.html') ? '' : '/';
  const page = baseUrl.endsWith('.html') ? baseUrl : baseUrl + sep + 'index.html';
  const lines = PARTICIPANTS.map((name) => `${name} → ${page}#${codeByName[name]}`);
  fs.writeFileSync(path.join(dir, 'links.txt'), lines.join('\n') + '\n');

  console.log('\n🎅  Վիճակահանությունը պատրաստ է։ Անհատական հղումներ.\n');
  for (const l of lines) console.log('  ' + l);
  console.log('\n✅ Ստեղծվեցին՝ data.js, codes.sql, netlify/lib/codes.mjs, links.txt');
  console.log('👉 codes.sql-ի պարունակությունը գործարկիր Supabase-ի SQL Editor-ում։');
  console.log('⚠️  codes.sql-ը և links.txt-ը մի հրապարակիր։\n');
}

main().catch((err) => {
  console.error('Սխալ.', err.message);
  process.exit(1);
});
