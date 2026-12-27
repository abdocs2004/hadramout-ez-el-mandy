'use strict';
const fs = require('fs');
const path = require('path');
const config = require('../config');
const db = require('../db');

const outbox = []; // للاختبارات: كل الإيميلات المرسلة
let smtp = null;

function getSmtp() {
  if (smtp) return smtp;
  const nodemailer = require('nodemailer');
  smtp = nodemailer.createTransport({
    host: config.mail.host, port: config.mail.port, secure: config.mail.secure,
    auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
  });
  return smtp;
}

const DEV_DIR = path.join(config.root, 'dev-emails');

async function deliver({ to, subject, html, text }) {
  const mode = config.mail.transport;
  if (mode === 'memory') { outbox.push({ to, subject, html, text, at: Date.now() }); return; }
  if (mode === 'file') {
    fs.mkdirSync(DEV_DIR, { recursive: true });
    const safe = subject.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 40);
    const name = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${safe}.html`;
    const meta = `<!--TO:${to}|SUBJECT:${encodeURIComponent(subject)}-->\n`;
    fs.writeFileSync(path.join(DEV_DIR, name), meta + html);
    return;
  }
  await getSmtp().sendMail({ from: config.mail.from, to, subject, html, text });
}

// إرسال بدون تعطيل الطلب: الأخطاء تتسجل ولا تكسر العملية
async function sendMail(tpl, to, template) {
  if (!to) return false;
  try {
    await deliver({ to, subject: tpl.subject, html: tpl.html, text: tpl.text });
    await db.run('INSERT INTO email_log (to_email, subject, template, status, created_at) VALUES (?,?,?,?,?)', [to, tpl.subject.slice(0, 300), template || null, 'sent', db.now()]);
    return true;
  } catch (e) {
    console.error('[mail] failed:', e.message);
    try { await db.run('INSERT INTO email_log (to_email, subject, template, status, error, created_at) VALUES (?,?,?,?,?,?)', [to, tpl.subject.slice(0, 300), template || null, 'failed', String(e.message).slice(0, 480), db.now()]); } catch {}
    return false;
  }
}

function listDevEmails() {
  if (!fs.existsSync(DEV_DIR)) return [];
  return fs.readdirSync(DEV_DIR).filter((f) => f.endsWith('.html')).sort().reverse().slice(0, 100).map((f) => {
    const head = fs.readFileSync(path.join(DEV_DIR, f), 'utf8').slice(0, 600);
    const m = head.match(/<!--TO:(.*?)\|SUBJECT:(.*?)-->/);
    return { file: f, to: m ? m[1] : '', subject: m ? decodeURIComponent(m[2]) : f };
  });
}
function readDevEmail(file) {
  if (!/^[\w\u0600-\u06FF\-.]+\.html$/u.test(file)) return null;
  const p = path.join(DEV_DIR, file);
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
}
module.exports = { sendMail, outbox, listDevEmails, readDevEmail };
