'use strict';
const express = require('express');
const db = require('../../db');
const U = require('../../lib/util');
const { asyncH, bad, HttpError } = U;

const router = express.Router();

// ---------- رسائل التواصل وسجلات ----------
router.get('/messages', asyncH(async (req, res) => res.json({ rows: await db.query('SELECT * FROM contact_messages ORDER BY id DESC LIMIT 200') })));
router.patch('/messages/:id', asyncH(async (req, res) => { await db.run('UPDATE contact_messages SET is_read = ? WHERE id = ?', [U.bool((req.body || {}).is_read), Number(req.params.id)]); res.json({ ok: true }); }));
router.delete('/messages/:id', asyncH(async (req, res) => { await db.run('DELETE FROM contact_messages WHERE id = ?', [Number(req.params.id)]); res.json({ ok: true }); }));
router.get('/audit', asyncH(async (req, res) => res.json({ rows: await db.query('SELECT * FROM audit_log ORDER BY id DESC LIMIT 200') })));
router.get('/emails', asyncH(async (req, res) => res.json({ rows: await db.query('SELECT * FROM email_log ORDER BY id DESC LIMIT 100') })));

module.exports = router;
