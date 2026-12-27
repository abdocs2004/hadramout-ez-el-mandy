'use strict';

class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}
const bad = (msg, extra) => new HttpError(400, msg, extra);

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
function toLatinDigits(s) {
  return String(s).replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
}

// موبايل مصري: 01XXXXXXXXX
function normalizePhone(raw) {
  if (raw == null) return null;
  let p = toLatinDigits(raw).replace(/[\s\-()]/g, '');
  if (p.startsWith('+20')) p = '0' + p.slice(3);
  else if (p.startsWith('0020')) p = '0' + p.slice(4);
  else if (p.startsWith('20') && p.length === 12) p = '0' + p.slice(2);
  return /^01[0125]\d{8}$/.test(p) ? p : null;
}
const isEmail = (s) => typeof s === 'string' && s.length <= 190 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

function str(v, { max = 255, min = 0, required = false, name = 'الحقل' } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) throw bad(`${name} مطلوب`);
    return null;
  }
  const s = String(v).trim().replace(/\s+/g, ' ');
  if (!s) { if (required) throw bad(`${name} مطلوب`); return null; }
  if (s.length < min) throw bad(`${name} قصير جدًا`);
  if (s.length > max) throw bad(`${name} طويل جدًا (الحد ${max})`);
  return s;
}
// يحافظ على الأسطر (للوصف والملاحظات)
function text(v, { max = 600, required = false, name = 'الحقل' } = {}) {
  if (v === undefined || v === null || String(v).trim() === '') { if (required) throw bad(`${name} مطلوب`); return null; }
  const s = String(v).trim();
  if (s.length > max) throw bad(`${name} طويل جدًا (الحد ${max})`);
  return s;
}
function num(v, { min = -Infinity, max = Infinity, required = false, name = 'الرقم', int = false } = {}) {
  if (v === undefined || v === null || v === '') { if (required) throw bad(`${name} مطلوب`); return null; }
  const n = Number(toLatinDigits(v));
  if (!Number.isFinite(n)) throw bad(`${name} غير صالح`);
  if (int && !Number.isInteger(n)) throw bad(`${name} لازم يكون رقم صحيح`);
  if (n < min || n > max) throw bad(`${name} خارج النطاق المسموح`);
  return n;
}
const bool = (v) => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);
function oneOf(v, list, name = 'القيمة') {
  if (!list.includes(v)) throw bad(`${name} غير صالحة`);
  return v;
}
function dt(v) { // 'YYYY-MM-DD HH:MM:SS' أو ISO → صيغة قاعدة البيانات
  if (!v) return null;
  const d = new Date(String(v).includes('T') || String(v).includes('Z') ? v : String(v).replace(' ', 'T') + 'Z');
  if (isNaN(d)) throw bad('تاريخ غير صالح');
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

const roundMoney = (x) => Math.round(x);
const slugify = (s) => String(s).trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'item';

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { HttpError, bad, normalizePhone, isEmail, str, text, num, bool, oneOf, dt, roundMoney, slugify, escapeHtml, asyncH, toLatinDigits };
