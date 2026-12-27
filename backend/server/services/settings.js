'use strict';
const db = require('../db');

const DEFAULTS = {
  restaurant_name: 'حضرموت عز المندي',
  tagline: 'المندي والمشويات على أصولها',
  phone_primary: '01039694806',
  phone_secondary: '01039694808',
  phone_complaints: '01065222227',
  whatsapp: '201039694806',
  address: 'مول صن جيت – حدائق أكتوبر',
  delivery_area: 'حدائق أكتوبر',
  hours_text: 'مفتوح 24 ساعة',
  maps_url: 'https://maps.app.goo.gl/iT1XC28kTw2X8fWM9',
  maps_embed: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2481.6907819226044!2d31.066000173814555!3d29.891556825801473!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x1458530050995503%3A0x9726f287ea360b3c!2z2K3Yttix2YXZiNiqINi52LIg2KfZhNmF2YbYr9mJ!5e1!3m2!1sen!2seg!4v1797717698081!5m2!1sen!2seg',
  facebook_url: 'https://www.facebook.com/HadramoutEzzElMandy/',
  instagram_url: '',
  tiktok_url: '',
  accepting_orders: true,
  closed_message: 'نستقبل الطلبات مرة أخرى قريبًا، شكرًا لتفهمك.',
  min_order: 0,
  receipt_width: 80,
  google_rating: '',
  google_reviews_count: '',
  announcement: '',
  hero_video_url: '',
  about_video_url: '',
  lat: 29.8915522,
  lng: 31.0685751,
};

let cache = null;
async function load() {
  const rows = await db.query('SELECT skey, svalue FROM settings');
  const out = { ...DEFAULTS };
  for (const r of rows) {
    try { out[r.skey] = JSON.parse(r.svalue); } catch { out[r.skey] = r.svalue; }
  }
  cache = out;
  return out;
}
async function getAll() { return cache || load(); }
async function get(key) { return (await getAll())[key]; }
async function setMany(obj) {
  for (const [k, v] of Object.entries(obj)) {
    if (!(k in DEFAULTS)) continue;
    const val = JSON.stringify(v);
    const ex = await db.query('SELECT skey FROM settings WHERE skey = ?', [k]);
    if (ex.length) await db.run('UPDATE settings SET svalue = ? WHERE skey = ?', [val, k]);
    else await db.run('INSERT INTO settings (skey, svalue) VALUES (?, ?)', [k, val]);
  }
  cache = null;
  return getAll();
}
const invalidate = () => { cache = null; };
module.exports = { DEFAULTS, getAll, get, setMany, invalidate };
