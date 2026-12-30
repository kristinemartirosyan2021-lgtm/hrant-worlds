{
// ---- Փոխելու տեղը ----
const INSTAGRAM = 'aiqezcreative';
// Քո աշխատանքը ավելացնելու համար նկարը դիր img/ թղթապանակում և գրիր այստեղ՝ [ֆայլ, վերնագիր, լա՞յն է]
const WORKS = [
  ['studio-knot.jpg', 'Աբստրակտ 3D'],
  ['ararat-mirror-dawn.jpg', 'Պաստառ', true],
  ['studio-bottle.jpg', 'Ապրանքի նկար'],
  ['desert-door-dusk.jpg', 'Reels-ի շապիկ'],
  ['studio-nur.jpg', 'Ապրանքի նկար'],
  ['sea-mirror-dusk.jpg', 'Պաստառ', true],
  ['desert-nur-night.jpg', 'Սթորի'],
];

const $ = id => document.getElementById(id);
const store = {get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}, set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};

document.querySelectorAll('[data-ig]').forEach(a => a.href = a.dataset.ig === 'dm' ? `https://ig.me/m/${INSTAGRAM}` : `https://www.instagram.com/${INSTAGRAM}/`);
document.querySelector('.big').textContent = '@' + INSTAGRAM;
$('yr').textContent = new Date().getFullYear();

// ---- Գլխավոր տեսարանը. ամեն համադրություն առանձին նկար է ----
const WORDS = {
  o: {nur: ['Նուռ', 'Հսկա նուռ'], mirror: ['Հայելի', 'Հայելային գունդ'], door: ['Դուռ', 'Կարմիր դուռ']},
  p: {ararat: ['Արարատ', 'Արարատի դիմաց'], desert: ['Անապատ', 'անապատում'], sea: ['Ծով', 'ծովի վրա']},
  l: {dawn: ['Առավոտ', 'առավոտյան'], dusk: ['Մայրամուտ', 'մայրամուտին'], night: ['Գիշեր', 'գիշերը']},
};
const pick = {o: 'nur', p: 'ararat', l: 'dusk'};
for (const k in WORDS) document.querySelector(`[data-k=${k}]`).innerHTML = Object.entries(WORDS[k]).map(([v, w]) =>
  `<label><input type="radio" name="${k}" id="${k}-${v}" value="${v}"${pick[k] === v ? ' checked' : ''}><span>${w[0]}</span></label>`).join('');
const file = () => `img/${pick.p}-${pick.o}-${pick.l}.jpg`;
const line = () => [WORDS.o[pick.o][1], WORDS.p[pick.p][1], WORDS.l[pick.l][1]].join(' ');
let ask = 0;
async function show() {
  const mine = ++ask, img = new Image(), text = line();
  img.src = file(); img.alt = text;
  try { await img.decode() } catch { if (mine === ask) $('cap').textContent = 'Պատկերը չբացվեց, փորձի՛ր նորից'; return }
  if (mine !== ask) return; // ավելի նոր ընտրություն կա
  img.className = 'in';
  $('frame').append(img);
  $('cap').textContent = text;
  setTimeout(() => { while ($('frame').children.length > 1 && $('frame').firstChild !== img) $('frame').firstChild.remove() }, 750);
}
$('prompt').addEventListener('change', e => { pick[e.target.name] = e.target.value; show() });
$('prompt').addEventListener('submit', e => e.preventDefault());
$('shuffle').addEventListener('click', () => {
  const was = file();
  do for (const k in WORDS) { const v = Object.keys(WORDS[k]); pick[k] = v[Math.random() * v.length | 0] } while (file() === was);
  for (const k in pick) $(`${k}-${pick[k]}`).checked = true;
  show();
});

// ---- Աշխատանքներ ----
$('grid').innerHTML = WORKS.map(([f, t, w], i) => `<button type="button" data-i="${i}"${w ? ' class="wide"' : ''}><img src="img/${f}" alt="" loading="lazy"><span>${t}</span></button>`).join('');
const box = $('box'); let at = 0;
const open = i => { at = (i + WORKS.length) % WORKS.length; const [f, t] = WORKS[at]; box.querySelector('img').src = 'img/' + f; box.querySelector('img').alt = t; box.querySelector('p').textContent = t; if (!box.open) box.showModal() };
$('grid').addEventListener('click', e => { const b = e.target.closest('button'); if (b) open(+b.dataset.i) });
$('prev').onclick = () => open(at - 1);
$('next').onclick = () => open(at + 1);
$('close').onclick = () => box.close();
box.addEventListener('click', e => { if (e.target === box) box.close() });
box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') open(at - 1); if (e.key === 'ArrowRight') open(at + 1) });

// ---- Պատվերի հաղորդագրություն ----
const F = ['who', 'what', 'idea', 'when'], draft = store.get('aiqez-brief') || {};
F.forEach(f => { if (draft[f]) $(f).value = draft[f] });
const message = () => { const v = f => $(f).value.trim();
  return ['Բարև, Aiqez Creative։', v('who') && `Ես՝ ${v('who')}`, `Պետք է՝ ${v('what')}`, v('idea') && `Գաղափարը՝ ${v('idea')}`, v('when') && `Ժամկետը՝ ${v('when')}`].filter(Boolean).join('\n') };
const draw = () => { $('out').textContent = message(); store.set('aiqez-brief', Object.fromEntries(F.map(f => [f, $(f).value]))) };
$('ask').addEventListener('input', () => { $('note').textContent = ''; draw() });
$('ask').addEventListener('submit', e => e.preventDefault());
draw();
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(message()); $('note').textContent = 'Պատճենված է։ Հիմա բացի՛ր Instagram-ը և տեղադրի՛ր։' }
  catch { getSelection().selectAllChildren($('out')); $('note').textContent = 'Տեքստը նշված է, պատճենի՛ր ձեռքով։' }
});
}
