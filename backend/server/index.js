'use strict';
const config = require('./config');
const db = require('./db');
const { createApp } = require('./app');
const { seedAll } = require('./db/seed');

async function main() {
  await db.init();
  await db.migrate();
  await seedAll();
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`\n🔥 حضرموت عز المندي يعمل على ${config.baseUrl}`);
    console.log(`   لوحة التحكم: ${config.baseUrl}/admin  (${config.admin.email})`);
    if (config.mail.transport === 'file') console.log(`   الإيميلات (وضع التجربة): ${config.baseUrl}/dev/emails`);
  });
}
main().catch((e) => { console.error('فشل التشغيل:', e.message); process.exit(1); });
