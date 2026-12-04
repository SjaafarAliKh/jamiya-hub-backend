const mongoose = require('mongoose');
const JoinRequest = require('../models/JoinRequest');
const Jamiya = require('../models/Jamiya');
const Membership = require('../models/Membership');
const { withTransaction } = require('../utils/withTransaction');

class AppError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

const createJoinRequest = async (req, res) => {
    try {
        const { jamiyaId } = req.params;

        // Validate Jamiya ID
        if (!mongoose.isValidObjectId(jamiyaId)) {
            throw new AppError(400, 'Invalid Jamiya ID.');
        }

        // Check if Jamiya exists
        const jamiya = await Jamiya.findById(jamiyaId);
        if (!jamiya) {
            throw new AppError(404, 'Jamiya not found.')
        }

        // Only draft Jamiyas accept join requests
        if (jamiya.status !== 'draft') {
            throw new AppError(400, 'This Jamiya is no longer accepting join requests.')
        }

        // Check if user is already an active member
        const membership = await Membership.findOne({
            jamiya: jamiyaId,
            user: req.user._id,
            status: 'active'
        });

        if (membership) {
            throw new AppError(400, 'You are already a member of this jamiya.')
        }

        // Check for an existing join request
        const existingRequest = await JoinRequest.findOne({
            jamiya: jamiyaId,
            user: req.user._id,
            status: 'pending'
        });

        if (existingRequest) {
            throw new AppError(400, 'You have already submitted a join request.')
        }

        // Create join request
        const joinRequest = await JoinRequest.create({
            jamiya: jamiyaId,
            user: req.user._id
        });

        return res.status(201).json({
            message: 'Join request submitted successfully.',
            joinRequest
        });

    } catch (error) {
        console.error('Create join request error:', error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: 'You already have a pending join request.'
            });
        }

        const statusCode = error.statusCode || 500;
        const message = error.statusCode ? error.message : 'Failed to create join request.';
        return res.status(statusCode).json({ message });
    }
};


const getJamiyaJoinRequests = async (req, res) => {
    try {
        const { jamiyaId } = req.params;

        // Validate Jamiya ID
        if (!mongoose.isValidObjectId(jamiyaId)) {
            throw new AppError(400, 'Invalid Jamiya ID.')
        }

        // Check if Jamiya exists
        const jamiya = await Jamiya.findById(jamiyaId);

        if (!jamiya) {
            throw new AppError(404, 'Jamiya not found.')
        }

        // Only the organizer can view join requests
        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            throw new AppError(403, 'Only the organizer can view join requests.');
        }

        // Retrieve join requests
        const joinRequests = await JoinRequest.find({
            jamiya: jamiyaId
        })
            .populate('user', 'username fullName phone')
            .sort({ createdAt: -1 });

        return res.status(200).json(joinRequests);
    } catch (error) {
        console.error('Get Jamiya join requests error:', error);

        const statusCode = error.statusCode || 500;
        const message = error.statusCode ? error.message : 'Failed to retrieve join requests.';
        return res.status(statusCode).json({ message });
    }
};

const rejectJoinRequest = async (req, res) => {
    try {
        const { jamiyaId, requestId } = req.params;

        // Validate IDs
        if (
            !mongoose.isValidObjectId(jamiyaId) ||
            !mongoose.isValidObjectId(requestId)) {
            throw new AppError(400, 'Invalid Jamiya ID or Join Request ID.')
        }

        // Check if Jamiya exists
        const jamiya = await Jamiya.findById(jamiyaId);

        if (!jamiya) {
            throw new AppError(404, 'Jamiya not found.')
        }

        // Only the organizer can reject join requests
        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            throw new AppError(403, 'Only the organizer can reject join requests.')
        }

        // Join requests can only be rejected before the Jamiya starts
        if (jamiya.status !== 'draft') {
            throw new AppError(400, 'Join requests can only be rejected before the Jamiya starts.')
        }

        // Find the join request
        const joinRequest = await JoinRequest.findOne({
            _id: requestId,
            jamiya: jamiyaId
        });

        if (!joinRequest) {
            throw new AppError(404, 'Join request not found.')
        }

        // Only pending requests can be rejected
        if (joinRequest.status !== 'pending') {
            throw new AppError(400, 'Only pending requests can be rejected.')
        }

        joinRequest.status = 'rejected';
        await joinRequest.save();

        return res.status(200).json(joinRequest);
    } catch (error) {
        console.error('Reject join request error:', error);

        const statusCode = error.statusCode || 500;
        const message = error.statusCode ? error.message : 'Failed to reject join request.';
        return res.status(statusCode).json({ message });
    }
}


const approveJoinRequest = async (req, res) => {
    try {
        const { jamiyaId, requestId } = req.params;

        // Validate IDs
        if (
            !mongoose.isValidObjectId(jamiyaId) ||
            !mongoose.isValidObjectId(requestId)) {
            throw new AppError(400, 'Invalid Jamiya ID or Join Request ID.')
        }

        await withTransaction(async (session) => {
            const opts = session ? { session } : {};


            // Check if Jamiya exists
            const jamiya = await Jamiya.findById(jamiyaId).session(session || null);
            if (!jamiya) {
                throw new AppError(404, 'Jamiya not found.')
            }

            // Only the organizer can approve join requests
            if (jamiya.organizer.toString() !== req.user._id.toString()) {
                throw new AppError(403, 'Only the organizer can approve join requests.')
            }

            // Join requests can only be approved before the Jamiya starts
            if (jamiya.status !== 'draft') {
                throw new AppError(400, 'Join requests can only be approved before the Jamiya starts.')
            }

            // Find the join request
            const joinRequest = await JoinRequest.findOne({
                _id: requestId,
                jamiya: jamiyaId
            }).session(session || null);

            if (!joinRequest) {
                throw new AppError(404, 'Join request not found.')
            }

            // Only pending requests can be approved
            if (joinRequest.status !== 'pending') {
                throw new AppError(400, 'Only pending requests can be approved.')
            }

            // Check if user is already an active member
            const existingMembership = await Membership.findOne({
                jamiya: jamiyaId,
                user: joinRequest.user
            }).session(session || null);

            // Prevent duplicate active membership
            if (existingMembership && existingMembership.status === 'active') {
                throw new AppError(400, 'User is already an active member.')
            }

            // Check maximum members
            const activeMembersCount = await Membership.countDocuments({
                jamiya: jamiyaId,
                status: 'active'
            }).session(session || null);

            if (activeMembersCount >= jamiya.maxMembers) {
                throw new AppError(400, 'Jamiya has reached its maximum number of members.')
            }

            // Find the next available payout position
            const activeMemberships = await Membership.find({
                jamiya: jamiyaId,
                status: 'active'
            }).select('payoutPosition').session(session || null);

            const usedPositions = activeMemberships.map(
                membership => membership.payoutPosition
            );

            let payoutPosition = 1;

            while (usedPositions.includes(payoutPosition)) {
                payoutPosition++;
            }

            let membership;

            // Reactivate previous inactive membership
            if (existingMembership) {
                existingMembership.status = 'active';
                existingMembership.payoutPosition = payoutPosition;
                await existingMembership.save(opts);
            } else {
                // Create a new membership
                await Membership.create([{
                    jamiya: jamiyaId,
                    user: joinRequest.user,
                    role: 'member',
                    payoutPosition,
                    status: 'active'
                }],opts);
    }

            // Update join request status
            joinRequest.status = 'approved';
            await joinRequest.save(opts);
});

    return res.status(200).json({
        message: 'Join request approved successfully.'
    });

} catch (error) {
      console.error('Approve join request error:', error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: 'This user already has a membership or position in this Jamiya.'
            });
        }

        const statusCode = error.statusCode || 500;
        const message = error.statusCode ? error.message : 'Failed to approve join request.';
        return res.status(statusCode).json({ message });
    }
};

module.exports = {
    createJoinRequest,
    getJamiyaJoinRequests,
    rejectJoinRequest,
    approveJoinRequest
};

