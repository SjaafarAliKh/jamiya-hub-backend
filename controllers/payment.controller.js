const mongoose = require('mongoose');
const Payment = require('../models/Payment');
const Cycle = require('../models/Cycle');
const Jamiya = require('../models/Jamiya');
const Membership = require('../models/Membership');


const getMyPayments = async (req, res) => {
    try {
        // Get payments belonging to the logged-in user
        const payments = await Payment.find({
            payer: req.user._id
        })
            .populate({
                path: 'cycle',
                select: 'cycleNumber dueDate status jamiya',
                populate: {
                    path: 'jamiya',
                    select: 'name frequency contributionAmount'
                }
            })
            .sort({ createdAt: -1 });

        return res.status(200).json(payments);

    } catch (error) {
        console.error('Get my payments error:', error);

        return res.status(500).json({
            message: 'Failed to retrieve your payments.'
        });
    }
};


const markPaymentAsPaid = async (req, res) => {
    try {
        const { paymentId } = req.params;

        // Validate Payment ID
        if (!mongoose.isValidObjectId(paymentId)) {
            return res.status(400).json({
                message: 'Invalid Payment ID.'
            });
        }

        // Find payment
        const payment = await Payment.findById(paymentId);

        if (!payment) {
            return res.status(404).json({
                message: 'Payment not found.'
            });
        }

        // Only the payer can mark their payment as paid
        if (payment.payer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'You can only update your own payments.'
            });
        }

        // Payment must be pending
        if (payment.status !== 'pending') {
            return res.status(400).json({
                message: 'Only pending payments can be marked as paid.'
            });
        }

        // Update payment status
        payment.status = 'paid';
        payment.paidAt = new Date();

        await payment.save();

        return res.status(200).json(payment);

    } catch (error) {
        console.error('Mark payment as paid error:', error);

        return res.status(500).json({
            message: 'Failed to update payment.'
        });
    }
};


const confirmPayment = async (req, res) => {
    try {
        const { paymentId } = req.params;

        // Validate Payment ID
        if (!mongoose.isValidObjectId(paymentId)) {
            return res.status(400).json({
                message: 'Invalid Payment ID.'
            });
        }

        // Find payment and its cycle
        const payment = await Payment.findById(paymentId)
            .populate('cycle');

        if (!payment) {
            return res.status(404).json({
                message: 'Payment not found.'
            });
        }

        if (!payment.cycle) {
            return res.status(404).json({
                message: 'Cycle not found.'
            });
        }

        // Find the Jamiya
        const jamiya = await Jamiya.findById(payment.cycle.jamiya);

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            });
        }

        // Only the organizer can confirm payments
        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'Only the organizer can confirm payments.'
            });
        }

        // Payment must be marked as paid first
        if (payment.status !== 'paid') {
            return res.status(400).json({
                message: 'Only paid payments can be confirmed.'
            });
        }

        // Confirm payment
        payment.status = 'confirmed';
        payment.confirmedBy = req.user._id;

        await payment.save();

        return res.status(200).json(payment);

    } catch (error) {
        console.error('Confirm payment error:', error);

        return res.status(500).json({
            message: 'Failed to confirm payment.'
        });
    }
};


const getCyclePayments = async (req, res) => {
    try {
        const { cycleId } = req.params;

        // Validate Cycle ID
        if (!mongoose.isValidObjectId(cycleId)) {
            return res.status(400).json({
                message: 'Invalid Cycle ID.'
            });
        }

        // Find cycle
        const cycle = await Cycle.findById(cycleId);

        if (!cycle) {
            return res.status(404).json({
                message: 'Cycle not found.'
            });
        }

        // Check if user is an active member of this Jamiya
        const membership = await Membership.findOne({
            jamiya: cycle.jamiya,
            user: req.user._id,
            status: 'active'
        });

        if (!membership) {
            return res.status(403).json({
                message: 'You are not an active member of this jamiya.'
            });
        }

        // Get all payments for this cycle
        const payments = await Payment.find({
            cycle: cycleId
        })
            .populate('payer', 'username fullName')
            .populate('confirmedBy', 'username fullName')
            .sort({ createdAt: 1 });

        return res.status(200).json(payments);

    } catch (error) {
        console.error('Get cycle payments error:', error);

        return res.status(500).json({
            message: 'Failed to retrieve cycle payments.'
        });
    }
};


const getJamiyaPayments = async (req, res) => {
    try {
        const { jamiyaId } = req.params;

        // Validate Jamiya ID
        if (!mongoose.isValidObjectId(jamiyaId)) {
            return res.status(400).json({
                message: 'Invalid Jamiya ID.'
            });
        }

        // Check if Jamiya exists
        const jamiya = await Jamiya.findById(jamiyaId);

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            });
        }

        // Check if user is an active member
        const membership = await Membership.findOne({
            jamiya: jamiyaId,
            user: req.user._id,
            status: 'active'
        });

        if (!membership) {
            return res.status(403).json({
                message: 'You are not an active member of this jamiya.'
            });
        }

        // Find all cycles belonging to this Jamiya
        const cycles = await Cycle.find({
            jamiya: jamiyaId
        }).select('_id');

        const cycleIds = cycles.map(cycle => cycle._id);

        // Get all payments for these cycles
        const payments = await Payment.find({
            cycle: { $in: cycleIds }
        })
            .populate('payer', 'username fullName')
            .populate('confirmedBy', 'username fullName')
            .populate('cycle', 'cycleNumber dueDate status')
            .sort({ createdAt: 1 });

        return res.status(200).json(payments);

    } catch (error) {
        console.error('Get Jamiya payments error:', error);

        return res.status(500).json({
            message: 'Failed to retrieve Jamiya payments.'
        });
    }
};



module.exports = {
    getMyPayments,
    markPaymentAsPaid,
    confirmPayment,
    getCyclePayments,
    getJamiyaPayments
};

