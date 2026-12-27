'use strict';
const express = require('express');
const db = require('../../db');
const { T } = require('../../services/emailTemplates');
const { sendMail } = require('../../services/mailer');
const U = require('../../lib/util');
const { asyncH, bad, HttpError } = U;
const { audit, pageOf } = require('./shared');

const router = express.Router();

// ---------- الحجوزات ----------
router.get('/reservations', asyncH(async (req, res) => {
  const { limit, offset } = pageOf(req.query);
  const w = req.query.status ? 'WHERE status = ?' : '';
  const rows = await db.query(`SELECT * FROM reservations ${w} ORDER BY (status = 'new') DESC, res_date ASC, res_time ASC LIMIT ${limit} OFFSET ${offset}`, req.query.status ? [String(req.query.status)] : []);
  res.json({ rows });
}));
router.patch('/reservations/:id', asyncH(async (req, res) => {
  const id = Number(req.params.id), b = req.body || {};
  const r = (await db.query('SELECT * FROM reservations WHERE id = ?', [id]))[0];
  if (!r) throw new HttpError(404, 'الحجز غير موجود');
  const status = U.oneOf(b.status || r.status, ['new', 'confirmed', 'rejected', 'cancelled'], 'الحالة');
  const note = b.admin_note !== undefined ? U.str(b.admin_note, { max: 300 }) : r.admin_note;
  await db.run('UPDATE reservations SET status = ?, admin_note = ? WHERE id = ?', [status, note, id]);
  const row = { ...r, status, admin_note: note };
  if (status !== r.status && r.email) {
    if (status === 'confirmed') sendMail(T.reservation_confirmed(row), r.email, 'reservation_confirmed');
    if (status === 'rejected') sendMail(T.reservation_rejected(row), r.email, 'reservation_rejected');
  }
  await audit(req, 'reservation.update', 'reservation', id, status);
  res.json({ ok: true });
}));

module.exports = router;
