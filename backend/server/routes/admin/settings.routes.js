'use strict';
const express = require('express');
const settings = require('../../services/settings');
const U = require('../../lib/util');
const { asyncH, bad, HttpError } = U;
const { audit } = require('./shared');

const router = express.Router();

// ---------- الإعدادات ----------
router.get('/settings', asyncH(async (req, res) => res.json(await settings.getAll())));
router.put('/settings', asyncH(async (req, res) => {
  const b = req.body || {}, out = {};
  for (const [k, def] of Object.entries(settings.DEFAULTS)) {
    if (b[k] === undefined) continue;
    if (typeof def === 'boolean') out[k] = !!U.bool(b[k]);
    else if (typeof def === 'number') out[k] = U.num(b[k], { min: -1000, max: 1000000, name: k });
    else out[k] = U.str(b[k], { max: 1200 }) || '';
  }
  if (out.receipt_width !== undefined && ![58, 80].includes(out.receipt_width)) throw bad('عرض الفاتورة 58 أو 80 مم');
  const s = await settings.setMany(out);
  await audit(req, 'settings.update', 'settings', null, Object.keys(out).join(','));
  res.json(s);
}));

module.exports = router;
