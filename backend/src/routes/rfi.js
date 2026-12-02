const express = require('express');
const multer = require('multer');
const router = express.Router();
const rfiController = require('../controllers/rfiController');
const syncController = require('../controllers/syncController');
const { protect, restrictTo } = require('../middleware/auth');
const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!['image/jpeg', 'image/png'].includes(file.mimetype)) {
      const error = new Error('Only JPEG and PNG photos are supported');
      error.statusCode = 415;
      return callback(error);
    }
    callback(null, true);
  },
});

router.use(protect);
router.post('/', restrictTo('contractor'), rfiController.createRFI);

router.get('/', rfiController.getRFIs);
router.get('/:id', rfiController.getRFI);
router.patch('/:id', restrictTo('contractor'), rfiController.updateRFI);
router.post('/:id/submit', restrictTo('contractor'), rfiController.submitRFI);
router.post('/:id/resubmit', restrictTo('contractor'), rfiController.resubmitRFI);
router.post('/:id/inspect', restrictTo('engineer'), rfiController.markInspected);
router.post('/:id/photos', photoUpload.single('photo'), rfiController.uploadPhoto);
router.post('/:id/approve', restrictTo('engineer'), rfiController.approveRFI);
router.post('/:id/reject', restrictTo('engineer'), rfiController.rejectRFI);
router.post('/:id/sync', restrictTo('engineer'), syncController.syncRFI);

module.exports = router;