// Պատրաստի նամակներ հաճախորդին՝ 3 լեզվով
import { debt, formatMoney, formatDate, TYPE_NAMES, TYPES } from './calc.js';

export const LANGS = { hy: 'Հայերեն', ru: 'Русский', en: 'English' };

const TEXTS = {
  hy: {
    accepted: (o) => `Բարև, ${o.client} 😊 Ձեր պատվերն ընդունված է՝ ${o.type}։ Գինը՝ ${o.price}։${o.due ? ` Պատրաստ կլինի մինչև ${o.due}։` : ''}`,
    ready: (o) => `Բարև, ${o.client} 🎉 Ձեր պատվերը պատրաստ է՝ ${o.type}։${o.left ? ` Մնացել է վճարել ${o.left}։` : ''}`,
    debt: (o) => `Բարև, ${o.client} 😊 Հիշեցնեմ, որ պատվերի համար մնացել է վճարել ${o.left}։ Շնորհակալություն։`,
    thanks: (o) => `Շնորհակալություն պատվերի համար, ${o.client} ❤️ Ուրախ կլինեմ, եթե կարծիք գրեք կամ նշեք ինձ ձեր story-ում։`,
  },
  ru: {
    accepted: (o) => `Здравствуйте, ${o.client} 😊 Ваш заказ принят: ${o.type}. Цена: ${o.price}.${o.due ? ` Будет готов до ${o.due}.` : ''}`,
    ready: (o) => `Здравствуйте, ${o.client} 🎉 Ваш заказ готов: ${o.type}.${o.left ? ` Осталось оплатить ${o.left}.` : ''}`,
    debt: (o) => `Здравствуйте, ${o.client} 😊 Напоминаю, что по заказу осталось оплатить ${o.left}. Спасибо!`,
    thanks: (o) => `Спасибо за заказ, ${o.client} ❤️ Отзыв или отметка в вашей истории мне очень помогут.`,
  },
  en: {
    accepted: (o) => `Hi ${o.client} 😊 Your order is confirmed: ${o.type}. Price: ${o.price}.${o.due ? ` It will be ready by ${o.due}.` : ''}`,
    ready: (o) => `Hi ${o.client} 🎉 Your order is ready: ${o.type}.${o.left ? ` Remaining payment: ${o.left}.` : ''}`,
    debt: (o) => `Hi ${o.client} 😊 A quick reminder that ${o.left} is still due for your order. Thank you!`,
    thanks: (o) => `Thank you for your order, ${o.client} ❤️ I would love a review or a mention in your story.`,
  },
};

const LABELS = {
  accepted: 'Պատվերն ընդունված է',
  ready: 'Պատրաստ է',
  debt: 'Հիշեցնել վճարման մասին',
  thanks: 'Շնորհակալություն',
};

/** Այս պատվերին հարմար նամակները։ Վճարման հիշեցումը՝ միայն եթե պարտք կա։ */
export function messagesFor(o, lang) {
  const left = debt(o);
  const i = TYPES.indexOf(o.order_type);
  const data = {
    client: o.client,
    type: i < 0 ? o.order_type : TYPE_NAMES[lang][i],
    price: formatMoney(o.price, o.currency),
    left: left ? formatMoney(left, o.currency) : '',
    due: formatDate(o.due_date),
  };
  return Object.keys(LABELS)
    .filter((k) => k !== 'debt' || left)
    .map((k) => ({ label: LABELS[k], text: TEXTS[lang][k](data) }));
}
