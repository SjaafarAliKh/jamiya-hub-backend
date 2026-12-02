const mongoose = require('mongoose');
const JoinRequest = require('../models/JoinRequest');
const Jamiya = require('../models/Jamiya');
const Membership = require('../models/Membership');

const createJoinRequest = async (req, res) => {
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

        // Only draft Jamiyas accept join requests
        if (jamiya.status !== 'draft') {
            return res.status(400).json({
                message: 'This Jamiya is no longer accepting join requests.'
            });
        }

        // Check if user is already an active member
        const membership = await Membership.findOne({
            jamiya: jamiyaId,
            user: req.user._id,
            status: 'active'
        });

        if (membership) {
            return res.status(400).json({
                message: 'You are already a member of this jamiya.'
            });
        }

        // Check for an existing join request
        const existingRequest = await JoinRequest.findOne({
            jamiya: jamiyaId,
            user: req.user._id,
            status: 'pending'
        });

        if (existingRequest) {
            return res.status(400).json({
                message: 'You have already submitted a join request.'
            });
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

        return res.status(500).json({
            message: 'Failed to create join request.'
        });
    }
};


const getJamiyaJoinRequests = async (req, res) => {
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

        // Only the organizer can view join requests
        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'Only the organizer can view join requests.'
            });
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

        return res.status(500).json({
            message: 'Failed to retrieve join requests.'
        });
    }
};

const rejectJoinRequest = async (req, res) => {
    try {
        const { jamiyaId, requestId } = req.params;

        // Validate IDs
        if (
            !mongoose.isValidObjectId(jamiyaId) ||
            !mongoose.isValidObjectId(requestId)
        ) {
            return res.status(400).json({
                message: 'Invalid Jamiya ID or Join Request ID.'
            });
        }

        // Check if Jamiya exists
        const jamiya = await Jamiya.findById(jamiyaId);

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            });
        }

        // Only the organizer can reject join requests
        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'Only the organizer can reject join requests.'
            });
        }

        // Join requests can only be rejected before the Jamiya starts
        if (jamiya.status !== 'draft') {
            return res.status(400).json({
                message: 'Join requests can only be rejected before the Jamiya starts.'
            });
        }

        // Find the join request
        const joinRequest = await JoinRequest.findOne({
            _id: requestId,
            jamiya: jamiyaId
        });

        if (!joinRequest) {
            return res.status(404).json({
                message: 'Join request not found.'
            });
        }

        // Only pending requests can be rejected
        if (joinRequest.status !== 'pending') {
            return res.status(400).json({
                message: 'Only pending requests can be rejected.'
            });
        }

        joinRequest.status = 'rejected';
        await joinRequest.save();

        return res.status(200).json(joinRequest);

    } catch (error) {
        console.error('Reject join request error:', error);

        return res.status(500).json({
            message: 'Failed to reject join request.'
        });
    }
};


const approveJoinRequest = async (req, res) => {
    try {
        const { jamiyaId, requestId } = req.params;

        // Validate IDs
        if (
            !mongoose.isValidObjectId(jamiyaId) ||
            !mongoose.isValidObjectId(requestId)
        ) {
            return res.status(400).json({
                message: 'Invalid Jamiya ID or Join Request ID.'
            });
        }

        // Check if Jamiya exists
        const jamiya = await Jamiya.findById(jamiyaId);

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            });
        }

        // Only the organizer can approve join requests
        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'Only the organizer can approve join requests.'
            });
        }

        // Join requests can only be approved before the Jamiya starts
        if (jamiya.status !== 'draft') {
            return res.status(400).json({
                message: 'Join requests can only be approved before the Jamiya starts.'
            });
        }

        // Find the join request
        const joinRequest = await JoinRequest.findOne({
            _id: requestId,
            jamiya: jamiyaId
        });

        if (!joinRequest) {
            return res.status(404).json({
                message: 'Join request not found.'
            });
        }

        // Only pending requests can be approved
        if (joinRequest.status !== 'pending') {
            return res.status(400).json({
                message: 'Only pending requests can be approved.'
            });
        }

        // Check if user is already an active member
        const existingMembership = await Membership.findOne({
            jamiya: jamiyaId,
            user: joinRequest.user
        });

        // Prevent duplicate active membership
        if (existingMembership && existingMembership.status === 'active') {
            return res.status(400).json({
                message: 'User is already an active member.'
            });
        }

        // Check maximum members
        const activeMembersCount = await Membership.countDocuments({
            jamiya: jamiyaId,
            status: 'active'
        });

        if (activeMembersCount >= jamiya.maxMembers) {
            return res.status(400).json({
                message: 'Jamiya has reached its maximum number of members.'
            });
        }

        // Find the next available payout position
        const activeMemberships = await Membership.find({
            jamiya: jamiyaId,
            status: 'active'
        }).select('payoutPosition');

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

            membership = await existingMembership.save();
        } else {

            // Create a new membership
            membership = await Membership.create({
                jamiya: jamiyaId,
                user: joinRequest.user,
                role: 'member',
                payoutPosition,
                status: 'active'
            });
        }

        // Update join request status
        joinRequest.status = 'approved';
        await joinRequest.save();

        return res.status(200).json({
            message: 'Join request approved successfully.',
            membership,
            joinRequest
        });

    } catch (error) {
        console.error('Approve join request error:', error);

        if (error.name === 'ValidationError') {
            return res.status(400).json({
                message: error.message
            });
        }

        if (error.name === 'CastError') {
            return res.status(400).json({
                message: 'Invalid ID.'
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                message: 'This user is already a member of this Jamiya.'
            });
        }

        return res.status(500).json({
            message: 'Failed to approve join request.'
        });
    }
};



module.exports = {
    createJoinRequest,
    getJamiyaJoinRequests,
    rejectJoinRequest,
    approveJoinRequest
};

