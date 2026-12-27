'use strict';
const db = require('../../db');

const audit = (req, action, entity, entityId, details) =>
  db.run('INSERT INTO audit_log (user_id, actor, action, entity, entity_id, details, created_at) VALUES (?,?,?,?,?,?,?)',
    [req.user.id, req.user.name, action, entity || null, entityId || null, details ? String(details).slice(0, 480) : null, db.now()]).catch(() => {});
const actor = (req) => req.user.name;
const pageOf = (q) => { const limit = Math.min(Math.max(Number(q.limit) || 30, 1), 100); const page = Math.max(Number(q.page) || 1, 1); return { limit, offset: (page - 1) * limit, page }; };

module.exports = { audit, actor, pageOf };
