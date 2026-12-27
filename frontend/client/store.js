// الحالة العامة: المستخدم، الإعدادات، المنيو، السلة
import { api } from './api.js';

const listeners = new Set();
export const state = { user: null, settings: {}, menu: null, banners: [], cart: [], coupon: null, loaded: false };
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (what) => listeners.forEach((fn) => fn(what));

// ---------- السلة (محفوظة في المتصفح) ----------
const KEY = 'hz_cart_v1';
function loadCart() { try { const c = JSON.parse(localStorage.getItem(KEY) || '{}'); state.cart = Array.isArray(c.lines) ? c.lines : []; state.coupon = c.coupon || null; } catch { state.cart = []; } }
function saveCart() { try { localStorage.setItem(KEY, JSON.stringify({ lines: state.cart, coupon: state.coupon })); } catch {} emit('cart'); }
const lineKey = (l) => [l.itemId, l.variantId || 0, (l.extraIds || []).slice().sort().join('.'), l.note || ''].join('|');

export const cart = {
  count: () => state.cart.reduce((s, l) => s + l.qty, 0),
  add(line) {
    const k = lineKey(line);
    const ex = state.cart.find((l) => lineKey(l) === k);
    if (ex) ex.qty = Math.min(50, ex.qty + line.qty); else state.cart.push({ ...line });
    saveCart();
  },
  setQty(i, q) { if (q <= 0) state.cart.splice(i, 1); else state.cart[i].qty = Math.min(50, q); saveCart(); },
  remove(i) { state.cart.splice(i, 1); saveCart(); },
  clear() { state.cart = []; state.coupon = null; saveCart(); },
  setCoupon(c) { state.coupon = c || null; saveCart(); },
};

// ---------- بيانات المنيو ----------
export function findItem(id) {
  if (!state.menu) return null;
  for (const c of state.menu) for (const it of c.items) if (it.id === id) return { item: it, cat: c };
  return null;
}
export function findItemByName(name) {
  if (!state.menu) return null;
  for (const c of state.menu) for (const it of c.items) if (it.name === name) return it;
  return null;
}
export async function loadMenu(force = false) {
  if (state.menu && !force) return state.menu;
  const d = await api.get('/menu');
  state.menu = d.categories; state.banners = d.banners;
  return state.menu;
}
export async function loadSettings() { state.settings = await api.get('/settings'); return state.settings; }
export async function refreshUser() {
  try { state.user = (await api.get('/auth/me')).user; } catch { state.user = null; }
  emit('user'); return state.user;
}
export function setUser(u) { state.user = u; emit('user'); }

// سعر سطر في السلة (للعرض فقط — السيرفر يعيد الحساب عند الطلب)
export function lineView(l) {
  const f = findItem(l.itemId); if (!f) return null;
  const it = f.item;
  let unit, orig, variant = null;
  if (it.variants.length) { variant = it.variants.find((v) => v.id === l.variantId); if (!variant) return null; unit = variant.price; orig = variant.original; }
  else if (it.base_price) { unit = it.base_price.price; orig = it.base_price.original; } else return null;
  const extras = (l.extraIds || []).map((id) => it.extras.find((e) => e.id === id)).filter(Boolean);
  const ex = extras.reduce((s, e) => s + e.price, 0);
  return { item: it, cat: f.cat, variant, extras, unit: unit + ex, orig: orig + ex, total: (unit + ex) * l.qty, origTotal: (orig + ex) * l.qty };
}
export function cartTotals() {
  let subtotal = 0, discount = 0;
  state.cart = state.cart.filter((l) => lineView(l));
  for (const l of state.cart) { const v = lineView(l); subtotal += v.origTotal; discount += v.origTotal - v.total; }
  return { subtotal, discount, net: subtotal - discount };
}
loadCart();
