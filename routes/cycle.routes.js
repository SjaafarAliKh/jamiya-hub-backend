const router = require('express').Router()
const cycleController = require('../controllers/cycle.controller')
const verifyToken = require('../middleware/verifyToken')


// POST /cycles/jamiyas/:jamiyaId/start
router.post('/jamiyas/:jamiyaId/start', verifyToken, cycleController.startJamiya);

// PUT /cycles/:cycleId/complete
router.put('/:cycleId/complete', verifyToken, cycleController.completeCycle);

// GET /cycles/jamiyas/:jamiyaId/cycles
router.get('/jamiyas/:jamiyaId/cycles', verifyToken, cycleController.getJamiyaCycles);

// GET /cycles/:cycleId 
router.get('/:cycleId', verifyToken, cycleController.getCycleById);


module.exports = router;
