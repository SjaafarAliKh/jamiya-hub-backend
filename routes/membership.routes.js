const router = require('express').Router();
const verifyToken = require('../middleware/verifyToken');
const membershipController = require('../controllers/membership.controller');

router.get('/', verifyToken, membershipController.getAllMemberships);

// Get all memberships for a specific Jamiya (Organizer only)
router.get('/jamiyas/:jamiyaId', verifyToken, membershipController.getJamiyaMemberships);

router.get('/:membershipId', verifyToken, membershipController.getMembershipById);
router.put('/:membershipId', verifyToken, membershipController.updateMembership);
router.delete('/:membershipId', verifyToken, membershipController.deleteMembership);

module.exports = router;
