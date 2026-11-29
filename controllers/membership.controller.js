const Membership = require("../models/Membership");
const Jamiya = require('../models/Jamiya');
const User = require("../models/User");
const Cycle = require("../models/Cycle");
const Payment = require("../models/Payment");


// POST /memberships
async function createMembership(req, res) {
    try {
        const { jamiya, user, payoutPosition } = req.body;

        // Validate required fields
        if (!jamiya || !user || payoutPosition === undefined) {
            return res.status(400).json({
                message: 'Jamiya, user, and payoutPosition are required.'
            });
        }

        if (!Number.isInteger(payoutPosition) || payoutPosition < 1) {
            return res.status(400).json({
                message: 'payoutPosition must be a positive integer.'
            });
        }

        // Find the Jamiya
        const foundJamiya = await Jamiya.findById(jamiya)

        if (!foundJamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            })
        }

        // Check if the logged-in user is the organizer
        if (foundJamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'Only the organizer can add members.'
            })
        }


        // Check if the user is already a member
        const existingMembership = await Membership.findOne({
            jamiya,
            user
        })

        // If the membership is already active, prevent duplication
        if (existingMembership && existingMembership.status === 'active') {
            return res.status(409).json({
                message: 'This user is already an active member.'
            })
        }

        // Check available membership spaces
        const membershipCount = await Membership.countDocuments({
            jamiya,
            status: 'active'
        })

        if (membershipCount >= foundJamiya.maxMembers) {
            return res.status(400).json({
                message: 'Jamiya has reached its maximum number of members.'
            })
        }

        // Check if the payout position is already assigned
        const positionQuery = {
            jamiya,
            payoutPosition,
            status: 'active'
        };

        // Exclude the existing membership when reactivating it
        if (existingMembership) {
            positionQuery._id = { $ne: existingMembership._id };
        }

        const existingPosition = await Membership.findOne(positionQuery);

        if (existingPosition) {
            return res.status(409).json({
                message: 'This payout position is already assigned.'
            });
        }

        // Check if the user exists
        const foundUser = await User.findById(user);

        if (!foundUser) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        // Reactivate an existing inactive membership
        if (existingMembership) {
            existingMembership.status = 'active';
            existingMembership.payoutPosition = payoutPosition;

            await existingMembership.save();

            return res.status(200).json({
                message: 'Membership reactivated successfully.',
                membership: existingMembership
            });
        }

        // Create membership
        const createdMembership = await Membership.create({
            jamiya,
            user,
            role: 'member',
            payoutPosition
        });

        return res.status(201).json(createdMembership);

    } catch (error) {
        console.error(error)

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        if (error.name === 'CastError') {
            return res.status(400).json({
                message: 'Invalid ID.'
            })
        }

        if (error.code === 11000) {
            return res.status(409).json({
                message: "This user is already a member of this Jamiya."
            });
        }

        return res.status(500).json({
            message: 'Internal Server Error'
        });
    }
}

// GET /memberships
async function getAllMemberships(req, res) {
    try {
        // Find Jamiyas where the logged-in user is an active member
        const userMemberships = await Membership.find({
            user: req.user._id,
            status: 'active'
        })

        // Get the Jamiya IDs
        const jamiyaIds = userMemberships
            .map(membership => membership.jamiya)
            .filter(Boolean);

        // Find all memberships belonging to those Jamiyas
        const allMemberships = await Membership.find({
            jamiya: { $in: jamiyaIds }
        })
            .populate("user", "username fullName")
            .populate("jamiya", "name contributionAmount frequency");


        const validMemberships = allMemberships.filter(
            membership => membership.jamiya !== null
        );

        return res.status(200).json(validMemberships);

    } catch (error) {
        return res.status(500).json({
            message: 'Internal Server Error'
        });
    }
}

// GET /memberships/:membershipId
async function getMembershipById(req, res) {
    try {
        const foundMembership = await Membership.findById(
            req.params.membershipId
        )
            .populate("user", "username fullName")
            .populate("jamiya", "name contributionAmount frequency");

        if (!foundMembership) {
            return res.status(404).json({
                message: "Membership Not Found"
            });
        }

        if (!foundMembership.jamiya) {
            return res.status(404).json({
                message: "Jamiya not found for this membership."
            });
        }

        // Check whether the logged-in user is an active member
        // of the same Jamiya
        const userMembership = await Membership.findOne({
            jamiya: foundMembership.jamiya._id,
            user: req.user._id,
            status: "active"
        });

        if (!userMembership) {
            return res.status(403).json({
                message: "You are not authorized to view this membership."
            });
        }

        return res.status(200).json(foundMembership);

    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid membership ID."
            });
        }

        return res.status(500).json({
            message: "Internal Server Error"
        });
    }
}

// PUT /memberships/:membershipId
async function updateMembership(req, res) {
    try {
        const { payoutPosition, status } = req.body;

        // Find the membership
        const foundMembership = await Membership.findById(
            req.params.membershipId
        );

        if (!foundMembership) {
            return res.status(404).json({
                message: "Membership Not Found"
            });
        }

        // Find the Jamiya
        const foundJamiya = await Jamiya.findById(
            foundMembership.jamiya
        );

        if (!foundJamiya) {
            return res.status(404).json({
                message: "Jamiya Not Found"
            });
        }

        // Check if the logged-in user is the organizer
        if (
            foundJamiya.organizer.toString() !==
            req.user._id.toString()
        ) {
            return res.status(403).json({
                message: "Only the organizer can update memberships."
            });
        }

        // Build the update object
        const updates = {};

        if (payoutPosition !== undefined) {
            updates.payoutPosition = payoutPosition;
        }

        if (status !== undefined) {
            updates.status = status;
        }

        // Check whether there is anything to update
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "Please provide payoutPosition or status to update."
            });
        }

        const targetStatus = status ?? foundMembership.status;
        const targetPosition = payoutPosition ?? foundMembership.payoutPosition;

        if (targetStatus === 'active') {
            if (!Number.isInteger(targetPosition) || targetPosition < 1) {
                return res.status(400).json({
                    message: "payoutPosition must be a positive integer."
                });
            }

            if (foundMembership.status !== 'active' &&
                targetStatus === 'active'
            ) {
                const membershipCount = await Membership.countDocuments({
                    jamiya: foundMembership.jamiya,
                    status: 'active'
                });

                if (membershipCount >= foundJamiya.maxMembers) {
                    return res.status(400).json({
                        message: 'Jamiya has reached its maximum number of members.'

                    });
                }
            }

            const existingPosition = await Membership.findOne({
                jamiya: foundMembership.jamiya,
                payoutPosition: targetPosition,
                status: 'active',
                _id: { $ne: foundMembership._id }
            });

            if (existingPosition) {
                return res.status(409).json({
                    message: "This payout position is already assigned."
                });
            }
        }

        // Update membership
        const updatedMembership = await Membership.findByIdAndUpdate(
            req.params.membershipId, updates, { new: true, runValidators: true }
        );

        return res.status(200).json(updatedMembership);

    } catch (error) {
        console.error(error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid ID or value."
            });
        }

        return res.status(500).json({
            message: "Internal Server Error"
        });
    }
}

// DELETE /memberships/:membershipId
async function deleteMembership(req, res) {
    try {
        //Find the membership
        const foundMembership = await Membership.findById(
            req.params.membershipId
        );

        if (!foundMembership) {
            return res.status(404).json({
                message: "Membership Not Found"
            });
        }

        // Find the Jamiya
        const foundJamiya = await Jamiya.findById(
            foundMembership.jamiya
        );

        if (!foundJamiya) {
            return res.status(404).json({
                message: "Jamiya Not Found"
            });
        }

        // Check if the logged-in user is the organizer
        if (
            foundJamiya.organizer.toString() !==
            req.user._id.toString()
        ) {
            return res.status(403).json({
                message: "Only the organizer can remove members."
            });
        }

        // Prevent removing the organizer
        if (
            foundMembership.role === 'organizer' ||
            foundMembership.user.toString() ===
            foundJamiya.organizer.toString()
        ) {
            return res.status(400).json({
                message: "The organizer cannot be removed."
            });
        }

        // Check if the membership is already inactive
        if (foundMembership.status === 'inactive') {
            return res.status(400).json({
                message: "Membership is already inactive."
            });
        }

        // Find upcoming or active cycles in this Jamiya
        const activeCycles = await Cycle.find({
            jamiya: foundMembership.jamiya,
            status: { $in: ['upcoming', 'active'] }
        }).select('_id recipient');


        // Check whether the member is a recipient
        const isRecipient = activeCycles.some(
            cycle =>
                cycle.recipient &&
                cycle.recipient.toString() ===
                foundMembership.user.toString()
        );

        if (isRecipient) {
            return res.status(400).json({
                message: "Cannot remove a member who is assigned to an upcoming or active cycle."
            });
        }

        // Get all cycle IDs belonging to this Jamiya
        const jamiyaCycles = await Cycle.find({
            jamiya: foundMembership.jamiya
        }).select('_id');

        const jamiyaCycleIds = jamiyaCycles.map(cycle => cycle._id);

        // Check for any pending payments in this Jamiya
        const pendingPayment = await Payment.findOne({
            payer: foundMembership.user,
            cycle: { $in: jamiyaCycleIds },
            status: 'pending'
        });

        if (pendingPayment) {
            return res.status(400).json({
                message: "Cannot remove a member with pending payments."
            });
        }

        // Soft delete: change membership status to inactive
        foundMembership.status = 'inactive';

        await foundMembership.save();

        return res.status(200).json({
            message: "Membership deactivated successfully.",
            membership: foundMembership
        });

    } catch (error) {
        console.error(error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid membership ID."
            });
        }

        return res.status(500).json({
            message: "Internal Server Error"
        });
    }
}


module.exports = {
    createMembership,
    getAllMemberships,
    getMembershipById,
    updateMembership,
    deleteMembership
};