const router = require('express').Router();
const cycleController = require('../controllers/Cycle.controller')
const verifyToken = require('../middleware/verifyToken')


// POST /jamiyas/:jamiyaId/start
router.post('/jamiyas/:jamiyaId/start' , verifyToken , cycleController.startJamiya)

// GET /jamiyas/:jamiyaId/cycles
router.get('/jamiyas/:jamiyaId/cycles' , verifyToken , cycleController.getJamiyaCycles )

// GET /cycles/:cycleId 
router.get('/cycles/:cycleId' , verifyToken , cycleController.getCycleById)

module.exports = router;
