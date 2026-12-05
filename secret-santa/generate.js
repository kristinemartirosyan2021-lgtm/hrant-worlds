#!/usr/bin/env node
/*
 * «Գաղտնի Ձմեռ Պապ» — գեներատոր
 *
 * Օգտագործում.
 *   node generate.js                          → ստեղծում է index.html, տպում կոդերը
 *   node generate.js https://my-site.netlify.app/   → նույնը, բայց տպում է ամբողջական հղումներ
 *
 * Տերմինալում տպվում է ՄԻԱՅՆ «անուն → հղում/կոդ» ցուցակը։
 * Թե ով ում է նվեր տալիս, ոչ մի տեղ բաց տեքստով չի պահվում։
 */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PARTICIPANTS = ['Լիլիա', 'Գոռ', 'Անահիտ', 'Եվա', 'Հրանտ', 'Քրիստինե', 'Նարեկ', 'Արմիդա'];

const CODE_LENGTH = 6;
// Առանց շփոթելի նիշերի (0/O, 1/I/L)
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PBKDF2_ITERATIONS = 250000;

// ---------- 1. Վիճակահանություն՝ մեկ մեծ շրջան ----------
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1); // կրիպտոգրաֆիկ պատահականություն
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function drawSingleCycle(names) {
  if (new Set(names).size !== names.length) throw new Error('Անունները պետք է եզակի լինեն');
  if (names.length < 3) throw new Error('Պետք է առնվազն 3 մասնակից');
  const order = shuffle(names);
  // order[0] → order[1] → … → order[n-1] → order[0]
  const pairs = order.map((giver, i) => ({ giver, receiver: order[(i + 1) % order.length] }));
  // Ստուգումներ (անվտանգության համար)
  for (const p of pairs) if (p.giver === p.receiver) throw new Error('Ինքն իրեն');
  const map = new Map(pairs.map((p) => [p.giver, p.receiver]));
  let cur = names[0], steps = 0;
  do { cur = map.get(cur); steps++; } while (cur !== names[0]);
  if (steps !== names.length) throw new Error('Շրջանը մեկ չէ');
  return pairs;
}

// ---------- 2. Կոդեր ----------
function makeCode() {
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++) s += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return s;
}

// ---------- 3. Գաղտնագրում (համատեղելի Web Crypto-ի հետ) ----------
// PBKDF2-SHA256 → AES-256-GCM, ciphertext||tag (ինչպես WebCrypto-ն է սպասում)
function encrypt(code, plaintext) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(code, salt, PBKDF2_ITERATIONS, 32, 'sha256');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final(), cipher.getAuthTag()]);
  return { s: salt.toString('base64'), i: iv.toString('base64'), c: ct.toString('base64') };
}

// ---------- main ----------
const baseUrl = process.argv[2] || 'index.html';
const pairs = drawSingleCycle(PARTICIPANTS);

const codes = new Map();
const used = new Set();
for (const name of PARTICIPANTS) {
  let c;
  do { c = makeCode(); } while (used.has(c));
  used.add(c);
  codes.set(name, c);
}

// Գրառումները խառնում ենք, որ հերթականությունից ոչինչ չերևա
const entries = shuffle(pairs.map((p) =>
  encrypt(codes.get(p.giver), JSON.stringify({ g: p.giver, r: p.receiver }))
));

const template = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const data = JSON.stringify({ iter: PBKDF2_ITERATIONS, entries });
if (!template.includes('/*__DATA__*/null')) throw new Error('template.html-ում չկա /*__DATA__*/null նշիչը');
const html = template.replace('/*__DATA__*/null', data);
fs.writeFileSync(path.join(__dirname, 'index.html'), html);

console.log('\n🎄 index.html-ը պատրաստ է։ Ուղարկիր յուրաքանչյուրին իր հղումը.\n');
const width = Math.max(...PARTICIPANTS.map((n) => n.length));
for (const name of PARTICIPANTS) {
  const code = codes.get(name);
  console.log(`  ${name.padEnd(width)}  →  ${baseUrl}#${code}   (կոդ՝ ${code})`);
}
console.log('\n⚠️  Եթե նորից գործարկես սկրիպտը, նոր վիճակահանություն կլինի, և հին կոդերն այլևս չեն աշխատի։\n');
