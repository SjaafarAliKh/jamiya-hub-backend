const router = require('express').Router();

const verifyToken = require('../middleware/verifyToken');
const announcementController = require('../controllers/Announcment.controller');

router.post('/jamiyas/:jamiyaId/announcements',verifyToken,announcementController.createAnnouncement);
router.get('/jamiyas/:jamiyaId/announcments' , verifyToken , announcementController.getAnnouncement) ;
router.put('/jamiyas/:jamiyaId/announcements/:announcementId',verifyToken,announcementController.updateAnnouncment);
router.delete('/jamiyas/:jamiyaId/announcements/:announcmentId',verifyToken,announcementController.deleteAnnouncment);
module.exports = router;