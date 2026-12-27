'use strict';
const express = require('express');
const sse = require('../../lib/sse');

const router = express.Router();

// ---------- لحظي ----------
router.get('/stream', (req, res) => sse.add(res));

module.exports = router;
