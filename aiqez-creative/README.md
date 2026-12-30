# Aiqez Creative կայք

Ստատիկ կայք՝ առանց build-ի։ Բացելու համար՝ `python3 -m http.server` այս թղթապանակում։

- `app.js`-ի վերևում են Instagram-ի անունը (`INSTAGRAM`) և աշխատանքների ցանկը (`WORKS`)։
- `img/`՝ պատկերներ։ Գլխավոր տեսարանները կոչվում են `վայր-առարկա-լույս.jpg`։
- `render/`՝ պատկերների աղբյուրը (GLSL)։ Նորից գեներացնել՝ `node render/render.cjs 1.6 [ֆիլտր]` (պետք են Playwright և Pillow)։
