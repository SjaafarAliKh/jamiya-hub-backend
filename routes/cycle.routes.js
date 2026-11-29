const router = require('express').Router();
const cycleController = require('../controllers/Cycle.controller')
const verifyToken = require('../middleware/verifyToken')


// POST /jamiyas/:jamiyaId/start
router.post('/:jamiyaId/start' , verifyToken , cycleController.startJamiya)

// GET /jamiyas/:jamiyaId/cycles
router.get('/:jamiyaId/cycles' , verifyToken , cycleController.getJamiyaCycles )

// GET /cycles/:cycleId 
router.get('/:cycleId' , verifyToken , cycleController.getCycleById)

module.exports = router;
