const router = require('express').Router();

const verifyToken = require('../middleware/verifyToken');
const announcementController = require('../controllers/Announcment.controller');

router.post('/jamiyas/:jamiyaId/announcements',verifyToken,announcementController.createAnnouncement
);

module.exports = router;