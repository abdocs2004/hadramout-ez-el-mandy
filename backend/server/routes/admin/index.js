'use strict';
const express = require('express');
const { requireAdmin } = require('../../middleware/auth');

const router = express.Router();
router.use(requireAdmin);
router.use(require('./stream.routes'));
router.use(require('./stats.routes'));
router.use(require('./orders.routes'));
router.use(require('./menu.routes'));
router.use(require('./content.routes'));
router.use(require('./reservations.routes'));
router.use(require('./customers.routes'));
router.use(require('./team.routes'));
router.use(require('./settings.routes'));
router.use(require('./uploads.routes'));
router.use(require('./messages.routes'));

module.exports = router;
