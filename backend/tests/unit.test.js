'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('./support/harness');
const sec = require('../server/lib/security');
const U = require('../server/lib/util');

test('كلمات السر: تجزئة وتحقق', async () => {
  const h = await sec.hashPassword('Secret123');
  assert.ok(h.startsWith('scrypt$'));
  assert.equal(await sec.verifyPassword('Secret123', h), true);
  assert.equal(await sec.verifyPassword('Secret124', h), false);
  assert.equal(await sec.verifyPassword('x', null), false);
});
test('JWT: توقيع وتحقق وانتهاء وتلاعب', () => {
  const t = sec.signJwt({ sub: 5, role: 'admin' });
  assert.equal(sec.verifyJwt(t).sub, 5);
  const [a, b, c] = t.split('.');
  const forged = [a, Buffer.from(JSON.stringify({ sub: 1, role: 'admin', exp: 9999999999 })).toString('base64url'), c].join('.');
  assert.equal(sec.verifyJwt(forged), null);
  assert.equal(sec.verifyJwt(sec.signJwt({ sub: 1 }, -1)), null);
  assert.equal(sec.verifyJwt('garbage'), null);
});
test('كوكيز', () => {
  assert.deepEqual(sec.parseCookies('a=1; b=%D8%B9'), { a: '1', b: 'ع' });
});
test('أرقام الموبايل المصرية', () => {
  assert.equal(U.normalizePhone('01012345678'), '01012345678');
  assert.equal(U.normalizePhone('+201012345678'), '01012345678');
  assert.equal(U.normalizePhone('٠١٠١٢٣٤٥٦٧٨'), '01012345678');
  assert.equal(U.normalizePhone('0101234'), null);
  assert.equal(U.normalizePhone('01312345678'), null);
});
test('تحقق المدخلات', () => {
  assert.throws(() => U.str('', { required: true, name: 'الاسم' }), /مطلوب/);
  assert.throws(() => U.str('x'.repeat(300), { max: 10 }), /طويل/);
  assert.equal(U.num('٥٠'), 50);
  assert.throws(() => U.num('abc'), /غير صالح/);
  assert.equal(U.isEmail('a@b.co'), true);
  assert.equal(U.isEmail('a@b'), false);
  assert.equal(U.dt('2026-12-25T10:00:00Z'), '2026-12-25 10:00:00');
});
