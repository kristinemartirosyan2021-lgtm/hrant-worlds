// Հանրային էջերի լեզվի ընտրությունը՝ ?lang=, հետո հեռախոսի լեզուն, հետո հայերեն
export const pageParams = new URLSearchParams(location.search);

/** Լրացնում է [data-t] տեքստերը և կանչում onChange(lang)՝ սկզբում և ամեն փոխելիս։ */
export function initLang(texts, onChange) {
  const buttons = document.querySelectorAll('[data-lang]');
  const set = (lang) => {
    document.documentElement.lang = lang;
    document.title = texts[lang].page;
    for (const node of document.querySelectorAll('[data-t]')) node.textContent = texts[lang][node.dataset.t];
    for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.lang === lang);
    onChange(lang);
  };
  for (const b of buttons) b.addEventListener('click', () => set(b.dataset.lang));
  set([pageParams.get('lang'), navigator.language.slice(0, 2)].find((l) => Object.hasOwn(texts, l ?? '')) ?? 'hy');
}
