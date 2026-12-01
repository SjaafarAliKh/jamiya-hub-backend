const router = require('express').Router();

const joinRequestController = require('../controllers/joinRequest.controller');
const verifyToken = require('../middleware/verifyToken');

// Create a join request
router.post('/jamiyas/:jamiyaId', verifyToken, joinRequestController.createJoinRequest);

// Get all join requests for a Jamiya (Organizer only)
router.get('/jamiyas/:jamiyaId', verifyToken, joinRequestController.getJamiyaJoinRequests);

// Approve a join request (Organizer only)
router.put('/jamiyas/:jamiyaId/:requestId/approve', verifyToken, joinRequestController.approveJoinRequest);

// Reject a join request (Organizer only)
router.put('/jamiyas/:jamiyaId/:requestId/reject', verifyToken, joinRequestController.rejectJoinRequest);

module.exports = router;
