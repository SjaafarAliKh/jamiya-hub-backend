const Membership = require("../models/Membership");
const Jamiya = require('../models/Jamiya');


// POST /memberships
async function createMembership(req, res) {
    try {
        const { jamiya, user, payoutPosition } = req.body;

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

        // Check available membership spaces
        const membershipCount = await Membership.countDocuments({
            jamiya
        })

        if (membershipCount >= foundJamiya.maxMembers) {
            return res.status(400).json({
                message: 'Jamiya has reached its maximum number of members.'
            })
        }

        // Check if the user is already a member
        const existingMembership = await Membership.findOne({
            jamiya,
            user
        })

        if (existingMembership) {
            return res.status(409).json({
                message: 'This user is already a member of this Jamiya.'
            })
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
        const jamiyaIds = userMemberships.map(
            membership => membership.jamiya
        )

        // Find all memberships belonging to those Jamiyas
        const allMemberships = await Membership.find({
            jamiya: { $in: jamiyaIds }
        })
            .populate("user", "username fullName")
            .populate("jamiya", "name contributionAmount frequency");

        return res.status(200).json(allMemberships);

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

        return res.status(200).json(foundMembership);

    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid membership ID."
            });
        }

        return res.status(500).json({ message: error.message });
    }
}

// PUT /memberships/:membershipId
async function updateMembership(req, res) {
    try {
        const { payoutPosition, status } = req.body;

        const updatedMembership = await Membership.findByIdAndUpdate(
            req.params.membershipId,
            { payoutPosition, status },
            { new: true, runValidators: true },
        );

        if (!updatedMembership) {
            return res.status(404).json({
                message: "Membership Not Found"
            });
        }

        return res.status(200).json(updatedMembership);

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid membership ID."
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                message: "This user is already a member of this Jamiya."
            });
        }

        return res.status(500).json({
            message: error.message
        });
    }
}

module.exports = {
    createMembership,
    getAllMemberships,
    getMembershipById,
    updateMembership,
};