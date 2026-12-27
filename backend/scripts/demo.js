'use strict';
// تشغيل تجريبي سريع بدون MySQL (يحتاج Node 22.5 أو أحدث) — البيانات تُحفظ في demo.sqlite
process.env.DB_DRIVER = 'sqlite';
process.env.SQLITE_FILE = process.env.SQLITE_FILE || require('path').join(__dirname, '..', 'demo.sqlite');
require('../server/index.js');
