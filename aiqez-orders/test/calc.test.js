import test from 'node:test';
import assert from 'node:assert/strict';
import {
  totals, debt, isOverdue, FILTERS, inMonth, matches, sortOrders, todayISO, formatMoney, parseMoney,
  cleanInstagram, toCSV, orderFromRequest, clientList, nextStatus, nextHolidays,
} from '../src/calc.js';
import { messagesFor } from '../src/messages.js';

const order = (o) => ({
  id: '1', client: 'Անի', instagram: '', order_type: 'AI երգ', price: 100, currency: 'AMD', paid: 0,
  status: 'new', order_date: '2027-01-10', due_date: null, notes: '', ...o,
});

test('արժույթները չեն գումարվում իրար, չեղարկվածը պարտք չէ', () => {
  const t = totals([
    order({ price: 50000, paid: 20000 }),
    order({ price: 30000, paid: 30000, status: 'delivered' }),
    order({ price: 10000, paid: 4000, status: 'cancelled' }),
    order({ price: 5000, paid: 1000, currency: 'RUB' }),
    order({ price: 0.3, paid: 0.1, currency: 'USD' }),
    order({ price: 0.2, paid: 0.2, currency: 'USD' }),
  ]);
  assert.deepEqual(t, {
    AMD: { received: 54000, due: 30000 },
    RUB: { received: 1000, due: 4000 },
    USD: { received: 0.3, due: 0.2 },
  });
});

test('պարտքը երբեք բացասական չէ', () => {
  assert.equal(debt(order({ price: 100, paid: 150 })), 0);
});

test('ուշացած՝ միայն բաց պատվերը, օրն անցնելուց հետո', () => {
  const due_date = '2027-01-15';
  assert.equal(isOverdue(order({ due_date }), '2027-01-15'), false);
  assert.equal(isOverdue(order({ due_date }), '2027-01-16'), true);
  assert.equal(isOverdue(order({ due_date, status: 'ready' }), '2027-01-16'), true);
  assert.equal(isOverdue(order({ due_date, status: 'delivered' }), '2027-01-16'), false);
  assert.equal(isOverdue(order({ due_date, status: 'cancelled' }), '2027-01-16'), false);
  assert.equal(isOverdue(order({}), '2027-01-16'), false);
});

test('զտիչներ, ամիս, փնտրում, դասավորում', () => {
  assert.equal(FILTERS.todo.test(order({ status: 'progress' })), true);
  assert.equal(FILTERS.todo.test(order({ status: 'ready' })), false);
  assert.equal(FILTERS.debt.test(order({ status: 'cancelled' })), false);
  assert.equal(FILTERS.debt.test(order({ status: 'delivered' })), true);
  assert.equal(inMonth(order({}), '2027-01'), true);
  assert.equal(inMonth(order({}), '2027-02'), false);
  assert.equal(matches(order({}), ' անի '), true);
  assert.equal(matches(order({ instagram: 'Ani_art' }), '@ani_'), true);
  assert.equal(matches(order({}), 'Գոռ'), false);
  const ids = sortOrders([
    order({ id: 'done', status: 'delivered' }), order({ id: 'nodate' }),
    order({ id: 'late', due_date: '2027-03-01' }), order({ id: 'soon', due_date: '2027-02-01' }),
  ]).map((o) => o.id);
  assert.deepEqual(ids, ['soon', 'late', 'nodate', 'done']);
});

test('մուտքագրում և ցուցադրում', () => {
  assert.equal(parseMoney('15 000,50'), 15000.5);
  assert.equal(parseMoney(''), 0);
  for (const bad of ['-5', 'abc', '1,2,3', '1.234']) assert.ok(Number.isNaN(parseMoney(bad)), bad);
  assert.equal(formatMoney(1250000, 'AMD'), '1\u00a0250\u00a0000\u00a0֏');
  assert.equal(formatMoney(12.5, 'USD'), '12,50\u00a0$');
  assert.equal(cleanInstagram('https://www.instagram.com/ani.art/?hl=ru'), 'ani.art');
  assert.equal(cleanInstagram(' @ani '), 'ani');
  assert.equal(todayISO(new Date(2027, 0, 5, 1)), '2027-01-05');
});

test('CSV՝ BOM, բաժանիչ, չակերտներ, բանաձևեր', () => {
  const o = order({ client: 'Անի "A"; B', price: 10.5, notes: '=1+1\nտող 2' });
  const hy = toCSV([o], true);
  assert.ok(hy.startsWith('\ufeff"Հաճախորդ";"Instagram"'));
  assert.ok(hy.includes('"Անի ""A""; B";"";"AI երգ";10,5;"֏";0;10,5;"Նոր";10.01.2027;;"\'=1+1\nտող 2"'));
  assert.ok(toCSV([o], false).includes(',10.5,"֏",0,10.5,'));
});

test('հայտից պատվեր', () => {
  const r = { name: 'Анна', contact: '+374 91 12-34-56', order_type: 'AI երգ', due_date: '2027-02-01', details: 'День рождения' };
  const o = orderFromRequest(r, '2027-01-05');
  assert.equal(o.instagram, '');
  assert.equal(o.notes, 'Հեռախոս՝ +374 91 12-34-56\nДень рождения');
  assert.equal(o.due_date, '2027-02-01');
  assert.equal(orderFromRequest({ ...r, contact: '@anna.art' }, '2027-03-01').instagram, 'anna.art');
  assert.equal(orderFromRequest(r, '2027-03-01').due_date, '', 'անցած օրը չի լրացվում');
});

test('հաճախորդներ, հաջորդ վիճակ, նամակներ', () => {
  const list = clientList([
    order({ instagram: 'Ani', paid: 10 }), order({ client: 'Անի Մ', instagram: 'ani', currency: 'USD', paid: 5 }),
    order({ client: 'Գոռ', status: 'cancelled' }),
  ]);
  assert.deepEqual(list.map((c) => [c.name, c.count]), [['Անի', 2], ['Գոռ', 0]]);
  assert.equal(list[0].totals.AMD.due, 90);
  assert.equal(list[0].totals.USD.received, 5);
  assert.equal(nextStatus(order({ status: 'ready' })), 'delivered');
  assert.equal(nextStatus(order({ status: 'cancelled' })), null);
  const o = order({ price: 15000, paid: 5000, due_date: '2027-02-01' });
  assert.equal(messagesFor(o, 'ru').length, 4);
  assert.match(messagesFor(o, 'ru')[1].text, /AI-песня.*10\u00a0000\u00a0֏/);
  assert.equal(messagesFor(order({ price: 5, paid: 5 }), 'hy').length, 3, 'առանց պարտքի հիշեցում չկա');
});

test('մոտակա տոները՝ նաև տարվա վերջում', () => {
  const list = (day) => nextHolidays(day, 2).map((h) => [h.name, h.days]);
  assert.deepEqual(list('2027-02-13'), [['Սիրահարների օր', 1], ['Մարտի 8', 23]]);
  assert.deepEqual(list('2027-12-31'), [['Նոր տարի', 0], ['Սուրբ Ծնունդ', 6]]);
});
