const router = require('express').Router();

const verifyToken = require('../middleware/verifyToken');
const announcementController = require('../controllers/announcement.controller');

// Create announcement
router.post('/jamiyas/:jamiyaId/announcements',verifyToken,announcementController.createAnnouncement);

// Get all announcements
router.get('/jamiyas/:jamiyaId/announcements' , verifyToken , announcementController.getAnnouncement) ;

// Update announcement
router.put('/jamiyas/:jamiyaId/announcements/:announcementId',verifyToken,announcementController.updateAnnouncement);

// Delete announcement
router.delete('/jamiyas/:jamiyaId/announcements/:announcementId',verifyToken,announcementController.deleteAnnouncement);

module.exports = router;