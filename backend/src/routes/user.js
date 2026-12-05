const express = require('express');
const router = express.Router();
const userController = require('../controllers/UserController');
const { protect } = require('../middleware/auth');

router.post('/register', userController.register);
router.post('/login', userController.login);
router.get('/me', protect, userController.getMe);
router.post('/push-token', protect, userController.registerPushToken);
router.delete('/push-token', protect, userController.unregisterPushToken);
router.post('/time-proof', protect, userController.createTimeProof);

module.exports = router;