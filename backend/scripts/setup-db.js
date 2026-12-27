'use strict';
// ينشئ قاعدة البيانات (لو مش موجودة) والجداول والبيانات الأولية
const config = require('../server/config');
(async () => {
  if (config.db.driver === 'mysql') {
    const mysql = require('mysql2/promise');
    const c = await mysql.createConnection({ host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password });
    await c.query(`CREATE DATABASE IF NOT EXISTS \`${config.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await c.end();
    console.log(`✔ قاعدة البيانات "${config.db.database}" جاهزة`);
  }
  const db = require('../server/db');
  const { seedAll } = require('../server/db/seed');
  await db.init(); await db.migrate(); await seedAll();
  console.log('✔ الجداول والبيانات الأولية جاهزة');
  await db.close();
})().catch((e) => { console.error('✘', e.message); process.exit(1); });
