// يشغّل الموقع كاملًا (واجهة + API) على SQLite في الذاكرة لاختبار المتصفح
const { start } = require('./support/harness');
start({ port: Number(process.env.PORT) || 4010 }).then((s) => { console.log('E2E server on', s.base); });
