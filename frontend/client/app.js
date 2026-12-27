// نقطة بداية الموقع: الراوتر + الهيدر + الفوتر + السلة + نافذة الصنف
import { api } from './api.js';
import { state, cart, loadMenu, loadSettings, refreshUser, findItem } from './store.js';
import { $, $$, toast } from './ui.js';
import { notFoundPage, errorPage } from '@/components/fallbackPages';
import { renderChrome } from '@/components/chromeHost';
import { showCart, showDish } from '@/components/overlays';

const routes = [
  [/^\/$/, () => import('./pages/home.jsx')],
  [/^\/menu$/, () => import('./pages/menu.jsx')],
  [/^\/checkout$/, () => import('./pages/checkout.jsx')],
  [/^\/orders$/, () => import('./pages/orders.jsx')],
  [/^\/orders\/([A-Za-z0-9]+)$/, () => import('./pages/order.jsx')],
  [/^\/(login|register|forgot-password|reset-password|verify-email)$/, () => import('./pages/auth.jsx')],
  [/^\/account$/, () => import('./pages/account.jsx')],
  [/^\/book$/, () => import('./pages/book.jsx')],
  [/^\/(about|contact|privacy|terms)$/, () => import('./pages/info.jsx')],
];

let current = null, navToken = 0;
const appEl = () => $('#app');
export const navigate = (path, { replace = false } = {}) => {
  if (replace) history.replaceState({}, '', path); else history.pushState({}, '', path);
  return render();
};
window.__navigate = navigate;

export function requireLogin(next) {
  navigate('/login?next=' + encodeURIComponent(next || location.pathname + location.search), { replace: true });
}

async function render() {
  const token = ++navToken;
  $$('.modal,.overlay[data-m]').forEach((e) => e.remove()); document.body.style.overflow = '';
  const url = new URL(location.href);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (current && current.unmount) try { current.unmount(); } catch {}
  current = null;
  let mod = null, params = [];
  for (const [re, loader] of routes) { const m = re.exec(path); if (m) { params = m.slice(1); mod = await loader(); break; } }
  const root = appEl();
  root.innerHTML = '<div class="container page"><div class="skel" style="height:40px;width:40%;margin-bottom:1rem"></div><div class="skel" style="height:260px"></div></div>';
  let page;
  try {
    page = mod ? await mod.render({ params, query: url.searchParams, path, navigate, user: state.user }) : notFoundPage();
  } catch (e) {
    if (token !== navToken) return;
    console.error(e);
    page = errorPage(e.message);
  }
  if (token !== navToken) return;
  if (page && page.redirect) return navigate(page.redirect, { replace: true });
  root.innerHTML = '<div class="page-enter"></div>';
  document.title = page.title ? `${page.title} | حضرموت عز المندي` : 'حضرموت عز المندي — المندي والمشويات على أصولها | حدائق أكتوبر';
  const md = $('meta[name=description]'); if (md && page.desc) md.content = page.desc;
  current = page;
  if (page.mount) page.mount(root);
  if (!location.hash) window.scrollTo({ top: 0, behavior: 'instant' });
  else { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) setTimeout(() => t.scrollIntoView({ behavior: 'smooth' }), 100); }
  initReveal(root);
  drawChrome();
  closeCart();
}
// ---------- ظهور العناصر عند التمرير ----------
let io;
export function initReveal(root = document) {
  const els = $$('.rv:not(.in)', root);
  if (!('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('in'));
  io = io || new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  els.forEach((e) => io.observe(e));
}

// ---------- الهيدر والفوتر (مكوّنات React) ----------
function drawChrome() {
  renderChrome(location.pathname.replace(/\/+$/, '') || '/', state.settings);
  const s = state.settings;
  const bar = $('#announce');
  const msg = !s.accepting_orders ? '⛔ ' + (s.closed_message || 'الطلبات متوقفة مؤقتًا') : s.announcement;
  bar.hidden = !msg; bar.textContent = msg || '';
  $('#waBtn').href = `https://wa.me/${s.whatsapp || ''}`;
}

// ---------- سلة التسوق (مكوّن React) ----------
export const cartPayload = () => state.cart.map((l) => ({ itemId: l.itemId, variantId: l.variantId, extraIds: l.extraIds, qty: l.qty, note: l.note }));
export const quoteCart = async () => (state.cart.length ? api.post('/quote', { lines: cartPayload(), coupon: state.coupon }) : null);
export function openCart() { showCart(true); }
export function closeCart() { showCart(false); }

// ---------- حركة الإضافة للسلة ----------
export function flyToCart(fromEl) {
  const to = ($('#cartBtn') && $('#cartBtn').offsetParent ? $('#cartBtn') : $('#cartBtn2'));
  if (!fromEl || !to || !fromEl.animate) return;
  const a = fromEl.getBoundingClientRect(), b = to.getBoundingClientRect();
  const dot = document.createElement('div'); dot.className = 'fly'; document.body.append(dot);
  const sx = a.left + a.width / 2 - 13, sy = a.top + a.height / 2 - 13, ex = b.left + b.width / 2 - 13, ey = b.top + b.height / 2 - 13;
  const an = dot.animate([{ transform: `translate(${sx}px,${sy}px) scale(1)`, opacity: 1 }, { transform: `translate(${(sx + ex) / 2}px,${Math.min(sy, ey) - 80}px) scale(1.2)`, opacity: 1, offset: .5 }, { transform: `translate(${ex}px,${ey}px) scale(.3)`, opacity: .4 }], { duration: 750, easing: 'cubic-bezier(.4,0,.2,1)' });
  dot.style.left = 0; dot.style.top = 0;
  an.onfinish = () => dot.remove();
}

// ---------- نافذة اختيار الصنف ----------
export function openDish(itemId) {
  const f = findItem(itemId); if (!f) return;
  if (!state.settings.accepting_orders) return toast(state.settings.closed_message || 'الطلبات متوقفة مؤقتًا', 'err');
  if (!f.item.is_available) return toast('الصنف غير متاح حاليًا', 'err');
  showDish(f.item, f.cat);
}
// إضافة سريعة (أصناف بسيطة بدون أحجام/إضافات)
export function quickAdd(itemId, btn) {
  const f = findItem(itemId); if (!f) return;
  const it = f.item;
  if (!state.settings.accepting_orders) return toast(state.settings.closed_message || 'الطلبات متوقفة مؤقتًا', 'err');
  if (!it.is_available) return toast('الصنف غير متاح حاليًا', 'err');
  if (it.variants.length || it.extras.length) return openDish(itemId);
  cart.add({ itemId: it.id, variantId: null, extraIds: [], qty: 1, note: null });
  flyToCart(btn); toast(`تمت إضافة "${it.name}" للسلة`, 'ok');
}

// ---------- تشغيل ----------
function bindGlobal() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download') || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const href = a.getAttribute('href');
    if (!href || !href.startsWith('/') || href.startsWith('//') || /^\/(admin|api|dev)(\/|$)/.test(href) || /\.[a-z0-9]{2,5}($|\?)/i.test(href.split('#')[0])) return;
    e.preventDefault(); navigate(href);
  });
  window.addEventListener('popstate', render);
  window.addEventListener('scroll', () => $('#hdr').classList.toggle('scrolled', window.scrollY > 8), { passive: true });
}
async function boot() {
  try { await Promise.all([loadSettings(), refreshUser(), loadMenu()]); } catch (e) { console.error(e); }
  state.loaded = true;
  drawChrome(); bindGlobal();
  await render();
  $('#boot') && $('#boot').remove();
}
boot();
