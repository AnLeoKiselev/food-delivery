(() => {
const app = document.getElementById('app');
const dishes = Object.fromEntries(RESTAURANTS.flatMap(r => r.dishes.map(d => [d.id, { ...d, restaurant: r.id }])));
let store = { cart: {}, order: null };
try { store = JSON.parse(sessionStorage.getItem('store')) || store; } catch (e) {}
const save = () => { try { sessionStorage.setItem('store', JSON.stringify(store)); } catch (e) {} };
let category = 'Все', query = '';

// A/B-тест оформления. A: как раньше; B: без имени, комментарий за ссылкой.
// Вариант закрепляется за браузером. Для проверки: ?variant=a или ?variant=b
const variant = (() => {
  const forced = (new URLSearchParams(location.search).get('variant') || '').toUpperCase();
  if (forced === 'A' || forced === 'B') return forced;
  let v = null;
  try { v = localStorage.getItem('ab_checkout'); } catch (e) {}
  if (v !== 'A' && v !== 'B') {
    v = Math.random() < 0.5 ? 'A' : 'B';
    try { localStorage.setItem('ab_checkout', v); } catch (e) {}
  }
  return v;
})();

const deliveryFee = window.PMLab?.fee(DELIVERY) ?? DELIVERY;
const count = () => Object.values(store.cart).reduce((a, b) => a + b, 0);
const subtotal = () => Object.entries(store.cart).reduce((a, [id, n]) => a + dishes[id].price * n, 0);
const cartRestaurant = () => { const id = Object.keys(store.cart)[0]; return id ? dishes[id].restaurant : null; };
const img = (key, cls, alt) => `<span class="ph ${cls}"><img src="${photo(PHOTOS[key].file)}" alt="${alt}" onerror="this.remove()"></span>`;
const foodIcons={home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',basket:'<path d="M3 9h18l-2 12H5zM8 9l4-6 4 6M9 13v4m6-4v4"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',pin:'<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',back:'<path d="m14 5-7 7 7 7M7 12h14"/>',check:'<path d="m5 12 4 4L19 6"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>'};
const ico=n=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${foodIcons[n]}</svg>`;
const categoryIcons={'Все':'✦','Италия':'🍕','Япония':'🍜','Боулы':'🥗'};
const head = (back, title) => `<header class="bar"><a class="back" href="${back}" aria-label="Назад">${ico('back')}</a><h1>${title}</h1></header>`;
const cta = (href, label, sum) => `<footer class="cta"><a href="${href}"><span>${label}</span><span>${sum}</span></a></footer>`;
const nav = (active='home') => `<nav aria-label="Навигация"><a class="${active==='home'?'on':''}" href="#/">${ico('home')}<span>Главная</span></a><a class="${active==='cart'?'on':''}" href="#/cart"><span class="nav-icon">${ico('basket')}${count()?`<em>${count()}</em>`:''}</span><span>Корзина</span></a><a class="${active==='credits'?'on':''}" href="#/credits">${ico('info')}<span>О проекте</span></a></nav>`;

function cards() {
  const q = query.trim().toLowerCase();
  const list = RESTAURANTS.filter(r => (category === 'Все' || r.category === category) &&
    (!q || [r.name, r.kitchen, ...r.dishes.map(d => d.name)].join(' ').toLowerCase().includes(q)));
  return list.map(r => `<a class="card rest" href="#/r/${r.id}"><div class="restaurant-photo">${img(r.photo,'wide',r.name)}<span class="eta">${ico('clock')} ${r.time}</span></div><div class="rest-copy"><div class="line"><b>${r.name}</b><span class="rest-arrow">${ico('arrow')}</span></div><small>${r.kitchen}</small><div class="line sep"><span>Доставка ${deliveryFee} €</span><strong>от ${Math.min(...r.dishes.map(d => d.price))} €</strong></div></div></a>`).join('')
    || '<p class="empty">Ничего не нашлось. Измените запрос или категорию.</p>';
}
function feed() {
  app.innerHTML = `<header class="top"><div class="line address-line"><div class="address">${ico('pin')}<div><small>Доставим по адресу</small><strong>Via Roma, 1</strong></div></div><button class="brand-mark" style="border:0;cursor:pointer;font-size:13px;letter-spacing:0" type="button" data-pm-lab aria-label="Открыть PM Lab">PM</button></div><h1>Что будем<br>есть сегодня?</h1><label class="search-box">${ico('search')}<input id="q" type="search" aria-label="Поиск" placeholder="Блюдо или ресторан"></label></header>
  <div class="chips">${['Все','Италия','Япония','Боулы'].map(c=>`<button data-cat="${c}" class="${c===category?'on':''}"><span aria-hidden="true">${categoryIcons[c]}</span>${c}</button>`).join('')}</div>
  <main><div class="feed-heading"><h2>Рестораны</h2><small>Выбирайте по вкусу</small></div><div id="list" class="restaurant-list">${cards()}</div></main>${nav()}`;
  const q = document.getElementById('q'); q.value = query;
  q.oninput = () => { query = q.value; document.getElementById('list').innerHTML = cards(); };
  q.onchange = () => { if (query) Analytics.track('search_used', { results: document.querySelectorAll('.rest').length }); };
}
const stepper = (id) => `<div class="step"><button data-remove="${id}" aria-label="Убрать: ${dishes[id].name}">−</button><span>${store.cart[id]}</span><button data-add="${id}" aria-label="Добавить: ${dishes[id].name}">+</button></div>`;
function menu(r) {
  app.innerHTML = head('#/',r.name)+`<main class="menu-main"><div class="menu-hero">${img(r.photo,'hero',r.name)}<span class="eta">${ico('clock')} ${r.time}</span></div><div class="restaurant-intro"><h2>${r.name}</h2><small>${r.kitchen} · Доставка ${deliveryFee} €</small></div><h2 class="section-title">Меню</h2><div class="dish-grid">${r.dishes.map(d=>`<div class="card dish">${img(d.photo,'thumb',d.name)}<div class="info"><b>${d.name}</b><small>${d.desc}</small><strong>${d.price} €</strong></div>${store.cart[d.id]?stepper(d.id):`<button class="plus" data-add="${d.id}" aria-label="Добавить: ${d.name}">+</button>`}</div>`).join('')}</div></main>`+
    (count()?cta('#/cart','Корзина · '+count(),subtotal()+' €'):'');

}
const totals = () => `<div class="card totals"><div class="line"><span>Блюда</span><span>${subtotal()} €</span></div><div class="line"><span>Доставка</span><span>${deliveryFee} €</span></div><div class="line total"><span>Итого</span><span>${subtotal() + deliveryFee} €</span></div></div>`;
function cart() {
  if (!count()) { app.innerHTML = head('#/', 'Корзина') + `<main class="empty-main"><div class="empty-state"><div class="empty-icon">${ico('basket')}</div><h2>Корзина пока пуста</h2><p>Выберите что-нибудь вкусное в меню ресторана.</p></div></main>` + cta('#/', 'К ресторанам', ''); return; }
  app.innerHTML = head('#/r/' + cartRestaurant(), 'Корзина') + `<main><div class="card">${Object.keys(store.cart).map(id => `<div class="row">${img(dishes[id].photo, 'mini', '')}<div class="info"><b>${dishes[id].name}</b><span>${dishes[id].price} €</span></div>${stepper(id)}</div>`).join('')}</div>${totals()}</main>` + cta('#/checkout', 'Оформить заказ', subtotal() + deliveryFee + ' €');
}
function checkout() {
  if (!count()) return location.replace('#/cart');
  const sum = subtotal() + deliveryFee;
  const noteField = '<label>Комментарий курьеру<input name="note" autocomplete="off" placeholder="Этаж, домофон"></label>';
  app.innerHTML = head('#/cart', 'Оформление') + `<form id="order" class="amp-mask"><main>
  <div class="card fields"><label>Адрес<input name="address" required autocomplete="off" placeholder="Можно вымышленный"></label>${variant === 'A'
    ? `<label>Имя<input name="name" required autocomplete="off" placeholder="Как к вам обращаться"></label>${noteField}`
    : '<button type="button" class="more">+ Комментарий курьеру</button>'}</div>
  <div class="card fields"><h2>Оплата</h2><label class="radio"><input type="radio" name="pay" value="card" checked>Карта (демо)</label><label class="radio"><input type="radio" name="pay" value="cash">Наличными курьеру</label><small>Учебный проект: деньги не списываются, настоящие данные не нужны.</small></div></main>
  <footer class="cta"><button type="submit"><span>Заказать</span><span>${sum} €</span></button></footer></form>`;
  const f = document.getElementById('order');
  const more = f.querySelector('.more');
  if (more) more.onclick = () => { more.outerHTML = noteField; f.elements.note.focus(); Analytics.track('comment_opened', { checkout_variant: variant }); };
  f.onsubmit = e => {
    e.preventDefault();
    const r = RESTAURANTS.find(x => x.id === cartRestaurant());
    store.order = { restaurant: r.name, time: r.time, sum };
    Analytics.track('order_completed', { transaction_id: String(Date.now()), restaurant_id: r.id, items_count: count(), value: sum, currency: 'EUR', delivery_fee: deliveryFee, payment_method: new FormData(f).get('pay'), checkout_variant: variant });
    store.cart = {}; save(); location.hash = '#/done';
  };
}
function done() {
  const o = store.order; if (!o) return location.replace('#/');
  app.innerHTML = `<header class="done"><span class="success-icon">${ico('check')}</span><h1>Заказ принят!</h1><p>${o.restaurant} · доставка ${o.time}</p></header><main><ol class="card status"><li class="on">Принят</li><li>Готовится</li><li>В пути</li><li>Доставлен</li></ol><div class="card line"><span>Сумма</span><strong>${o.sum} €</strong></div><small>Это демонстрация: еда не приедет.</small></main>` + cta('#/', 'К ресторанам', '');
}
function credits() {
  app.innerHTML = head('#/', 'О проекте') + `<main><button class="pm-entry" data-pm-lab>PM Lab · Аналитика и эксперименты</button><p>Учебный проект по продуктовой аналитике. Рестораны, цены и заказы вымышленные.</p><h2>Фото (Wikimedia Commons)</h2>${Object.values(PHOTOS).map(p => `<p class="card"><a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file)}">${p.file}</a><br><small>${p.author} · ${p.license} · при показе обрезано по размеру блока</small></p>`).join('')}</main>`;
}
function view() {
  const [, page, id] = location.hash.split('/');
  const r = RESTAURANTS.find(x => x.id === id);
  if (page === 'r' && r) menu(r); else if (page === 'cart') cart(); else if (page === 'checkout') checkout();
  else if (page === 'done') done(); else if (page === 'credits') credits(); else feed();
}
function trackView() {
  const [, page, id] = location.hash.split('/');
  const base = { items_count: count(), value: subtotal(), currency: 'EUR' };
  if (!page) Analytics.track('restaurant_list_viewed');
  else if (page === 'r') Analytics.track('restaurant_opened', { restaurant_id: id });
  else if (page === 'cart') Analytics.track('cart_viewed', { ...base, delivery_fee: deliveryFee });
  else if (page === 'checkout' && count()) Analytics.track('checkout_started', { ...base, checkout_variant: variant });
}
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const { add, remove, cat } = b.dataset;
  if (cat) { category = cat; Analytics.track('category_selected', { category: cat }); return feed(); }
  const id = add || remove; if (!id) return;
  const d = dishes[id];
  if (add) {
    if (cartRestaurant() && cartRestaurant() !== d.restaurant) {
      if (!window.confirm('В корзине блюда другого ресторана. Очистить корзину?')) return;
      store.cart = {};
    }
    store.cart[id] = (store.cart[id] || 0) + 1;
  } else if (--store.cart[id] <= 0) delete store.cart[id];
  Analytics.track(add ? 'item_added' : 'item_removed', { item_id: id, restaurant_id: d.restaurant, price: d.price, currency: 'EUR' });
  const y = document.querySelector('main')?.scrollTop || 0;
  save(); view();
  const m = document.querySelector('main'); if (m) m.scrollTop = y;
});
window.addEventListener('hashchange', () => { view(); trackView(); });
view();
const start = () => { Analytics.track('app_opened'); trackView(); };
Analytics.banner(start); // для уже давших согласие загружает аналитику
start();           // без согласия ничего не отправляется

})();
