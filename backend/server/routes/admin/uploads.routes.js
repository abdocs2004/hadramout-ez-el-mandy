'use strict';
const express = require('express');
const U = require('../../lib/util');
const crypto = require('crypto');
const config = require('../../config');
const { asyncH, bad, HttpError } = U;

const router = express.Router();

// ---------- رفع الصور (Cloudinary توقيع مباشر من المتصفح) ----------
router.post('/upload-signature', asyncH(async (req, res) => {
  const c = config.cloudinary;
  if (!c.cloudName || !c.apiKey || !c.apiSecret) throw new HttpError(501, 'Cloudinary غير مُعد. أضف بياناته في ملف .env');
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = c.folder;
  const signature = crypto.createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${c.apiSecret}`).digest('hex');
  res.json({ cloudName: c.cloudName, apiKey: c.apiKey, timestamp, folder, signature, uploadUrl: `https://api.cloudinary.com/v1_1/${c.cloudName}/image/upload` });
}));
router.get('/upload-status', (req, res) => res.json({ enabled: !!(config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret) }));

module.exports = router;
