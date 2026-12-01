const router = require('express').Router();

const paymentController = require('../controllers/payment.controller');
const verifyToken = require('../middleware/verifyToken');

// Get my payments
router.get('/my', verifyToken, paymentController.getMyPayments);

// Mark payment as paid
router.put('/:paymentId/mark-paid', verifyToken, paymentController.markPaymentAsPaid);

// Confirm payment
router.put('/:paymentId/confirm', verifyToken, paymentController.confirmPayment);

// Get payments for a specific cycle
router.get('/cycles/:cycleId', verifyToken, paymentController.getCyclePayments);

// Get all payments for a specific Jamiya
router.get('/jamiyas/:jamiyaId', verifyToken, paymentController.getJamiyaPayments);

module.exports = router;
