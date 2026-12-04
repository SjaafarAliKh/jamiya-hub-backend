const Jamiya = require('../models/Jamiya');
const Membership = require('../models/Membership');
const Cycle = require('../models/Cycle');
const JoinRequest = require('../models/JoinRequest');
const Announcement = require('../models/Announcement');
const { withTransaction } = require('../utils/withTransaction');


// POST /jamiyas
async function createJamiya(req, res) {
    try {
        const { namename, description, contributionAmount,
            frequency, startDate, maxMembers
        } = req.body;

        const newJamiya = await withTransaction(async (session) => {
            const opts = session ? { session } : {};

            const [jamiya] = await Jamiya.create([{
                name,
                description,
                contributionAmount,
                frequency,
                startDate,
                maxMembers,
                organizer: req.user._id
            }], opts);

            // Add creator as the organizer
            await Membership.create([{
                jamiya: jamiya._id,
                user: req.user._id,
                role: 'organizer',
                payoutPosition: 1
            }], opts);

            return jamiya;

        });

        res.status(201).json(newJamiya);

    } catch (error) {
        console.error(error)

        if (error.name === 'ValidationError') {
            return res.status(400).json({ error: error.message })
        }

        if (error.code === 11000) {
            return res.status(409).json({ error: 'Duplicate value already exists.' })
        }

        return res.status(500).json({ error: 'Internal Server Error' })
    }
}

// GET /jamiyas
async function getJamiyas(req, res) {
    try {
        const jamiyas = await Jamiya.find({ status: 'draft' })
            .populate('organizer', 'username fullName')
            .limit(50); // Added pagination limit

        return res.status(200).json(jamiyas)
    } catch (error) {
        console.error(error)
        return res.status(500).json({ error: 'Internal Server Error' })
    }
}

// GET /jamiyas/my
async function getMyJamiyas(req, res) {
    try {
        const memberships = await Membership.find({
            user: req.user._id,
            status: 'active'
        })
        const jamiyaIds = memberships.map(membership => membership.jamiya)

        const jamiyas = await Jamiya.find({ _id: { $in: jamiyaIds } })
        return res.status(200).json(jamiyas)

    } catch (error) {
        console.error(error)
        return res.status(500).json({ error: 'Internal Server Error' })
    }
}

// GET /jamiyas/:jamiyaId
async function getJamiyaById(req, res) {
    try {
        const jamiya = await Jamiya.findById(
            req.params.jamiyaId
        ).populate('organizer')

        if (!jamiya) {
            return res.status(404).json({ error: 'Jamiya not found.' })
        }

        // Check if the logged-in user is an active member
        const membership = await Membership.findOne({
            jamiya: req.params.jamiyaId,
            user: req.user._id,
            status: 'active'
        })

        if (!membership && jamiya.status !== 'draft') {
            return res.status(403).json({ error: 'You are not an active member of this Jamiya' })
        }

        return res.status(200).json(jamiya)

    } catch (error) {
        console.error(error)
        if (error.name === 'CastError') {
            return res.status(400).json({ error: 'Invalid Jamiya ID.' })
        }

        return res.status(500).json({ error: 'Internal Server Error' })
    }
}

// GET /jamiyas/by-invite/:code
async function getJamiyaByInviteCode(req, res) {
    try {
        const jamiya = await Jamiya.findOne({
            inviteCode: req.params.code.toUpperCase()
        })
            .select('name description contributionAmount frequency startDate maxMembers status')

        if (!jamiya) {
            return res.status(404).json({ error: 'Invalid invite code.' })
        }
        if (jamiya.status !== 'draft') {
            return res.status(400).json({ error: 'This Jamiya is no longer accepting members.' })
        }

        return res.status(200).json(jamiya);
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}

// PUT /jamiyas/:jamiyaId
async function updateJamiya(req, res) {
    try {
        const { name, description, contributionAmount, frequency, startDate, maxMembers
        } = req.body

        const existingJamiya = await Jamiya.findById(req.params.jamiyaId)

        if (!existingJamiya) {
            return res.status(404).json({
                error: 'Jamiya does not exist.'
            })
        }

        if (existingJamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                error: 'You are not authorized to update this Jamiya.'
            })
        }

        const updates = {}
        if (name !== undefined) {
            updates.name = name
        }
        if (description !== undefined) {
            updates.description = description
        }

        if (existingJamiya.status === 'draft') {
            if (contributionAmount !== undefined) updates.contributionAmount = contributionAmount
            if (frequency !== undefined) updates.frequency = frequency
            if (startDate !== undefined) updates.startDate = startDate
            if (maxMembers !== undefined) updates.maxMembers = maxMembers
        } else {
            const triesToModifyLockedFields =
                contributionAmount !== undefined ||
                frequency !== undefined ||
                startDate !== undefined ||
                maxMembers !== undefined

            if (triesToModifyLockedFields) {
                return res.status(400).json({
                    error: 'Cannot modify financial settings after Jamiya has started.'
                })
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                error: 'No valid fields to update.'
            })
        }

        const updatedJamiya = await Jamiya.findByIdAndUpdate(
            req.params.jamiyaId,
            updates,
            {
                returnDocument: 'after',
                runValidators: true
            }
        )

        return res.status(200).json(updatedJamiya)

    } catch (error) {
        console.error(error)

        if (error.name === 'ValidationError') {
            return res.status(400).json({
                error: error.message
            })
        }
        if (error.name === 'CastError') {
            return res.status(400).json({
                error: 'Invalid Jamiya ID.'
            })
        }

        return res.status(500).json({
            error: 'Internal Server Error'
        })
    }
}

// DELETE /jamiyas/:jamiyaId
async function deleteJamiya(req, res) {
    try {
        const jamiyaId = req.params.jamiyaId
        const jamiya = await Jamiya.findById(jamiyaId)

        if (!jamiya) {
            return res.status(404).json({
                error: 'Jamiya not found.'
            })
        }

        // Only the organizer can delete the Jamiya
        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                error: 'You are not authorized to delete this Jamiya.'
            })
        }

        // Prevent deletion if cycles already exist
        const existingCycle = await Cycle.findOne({
            jamiya: jamiyaId
        })

        if (existingCycle) {
            return res.status(400).json({
                error: 'Cannot delete a Jamiya that already has cycles.'
            })
        }

        // Delete related records
        await Membership.deleteMany({ jamiya: jamiyaId })
        await JoinRequest.deleteMany({ jamiya: jamiyaId })
        await Announcement.deleteMany({ jamiya: jamiyaId })
        await Jamiya.findByIdAndDelete(jamiyaId)

        return res.status(200).json({
            message: 'Jamiya deleted successfully.'
        })
    } catch (error) {
        console.error(error)

        if (error.name === 'CastError') {
            return res.status(400).json({
                error: 'Invalid Jamiya ID.'
            })
        }

        return res.status(500).json({
            error: 'Internal Server Error'
        })
    }
}


module.exports = {
    createJamiya,
    getJamiyas,
    getMyJamiyas,
    getJamiyaById,
    getJamiyaByInviteCode,
    updateJamiya,
    deleteJamiya
}
