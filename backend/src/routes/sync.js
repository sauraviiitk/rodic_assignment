const express = require('express');
const router = express.Router();
const syncController = require('../controllers/syncController');
const { protect, restrictTo } = require('../middleware/auth');

// Sync RFI changes from offline app
router.post('/:id', protect, restrictTo('engineer'), syncController.syncRFI);

module.exports = router;