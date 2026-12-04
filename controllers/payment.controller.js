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
            })
        }

        const payment = await Payment.findById(paymentId);
        if (!payment) {
            return res.status(404).json({
                message: 'Payment not found.'
            })
        }
        if (payment.payer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'You can only update your own payments.'
            })
        }

        const cycle = await Cycle.findById(payment.cycle);
        if (!cycle) {
            return res.status(404).json({
                message: 'Cycle not found.'
            })
        }
        if (cycle.status !== 'active') {
            return res.status(400).json({
                message: 'Payments are only allowed for active cycles.'
            })
        }

        // Atomic update to prevent race conditions
        const updatedPayment = await Payment.findOneAndUpdate(
            { _id: paymentId, status: 'pending' },
            { $set: { status: 'paid', paidAt: new Date() } },
            { new: true }
        );

        if (!updatedPayment) return res.status(409).json({
            message: 'Payment is already processed.'
        })

        return res.status(200).json(updatedPayment)
    } catch (error) {
        console.error('Mark payment as paid error:', error)
        return res.status(500).json({
            message: 'Failed to update payment.'
        })
    }
}

const confirmPayment = async (req, res) => {
    try {
        const { paymentId } = req.params;
        if (!mongoose.isValidObjectId(paymentId)) {
            return res.status(400).json({
                message: 'Invalid Payment ID.'
            });
        }

        const payment = await Payment.findById(paymentId)
            .populate('cycle');
        if (!payment || !payment.cycle) {
            return res.status(404).json({
                message: 'Payment or Cycle not found.'
            })
        }

        if (payment.cycle.status !== 'active') {
            return res.status(400).json({
                message: 'Only payments for active cycles can be confirmed.'
            })
        }

        const jamiya = await Jamiya.findById(payment.cycle.jamiya);
        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            })
        }
        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'Only the organizer can confirm payments.'
            })
        }

        // Atomic update
        const updatedPayment = await Payment.findOneAndUpdate(
            { _id: paymentId, status: 'paid' },
            { $set: { status: 'confirmed', confirmedBy: req.user._id, confirmedAt: new Date() } },
            { new: true }
        );

        if (!updatedPayment) return res.status(409).json({ 
            message: 'Payment must be marked as paid first, or is already confirmed.' 
        })

        return res.status(200).json(updatedPayment)
    } catch (error) {
        console.error('Confirm payment error:', error)

        return res.status(500).json({
            message: 'Failed to confirm payment.'
        })
    }
}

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

