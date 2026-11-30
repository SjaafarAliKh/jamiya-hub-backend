const mongoose = require('mongoose')

const Jamiya = require('../models/Jamiya')
const Membership = require('../models/Membership')
const Cycle = require('../models/Cycle')
const Payment = require('../models/Payment')


// Calculate the due date for a specific cycle
function CalcDate(startDate, frequency, cycleNumber) {
    const dueDate = new Date(startDate)

    if (
        Number.isNaN(dueDate.getTime()) ||
        !Number.isInteger(cycleNumber) ||
        cycleNumber < 1
    ) {
        throw new Error('Invalid cycle date or cycle number.')
    }

    if (frequency === 'weekly') {
        dueDate.setDate(dueDate.getDate() + 7 * (cycleNumber - 1))

    } else if (frequency === 'monthly') {

        const originalDay = dueDate.getDate()

        dueDate.setDate(1)
        dueDate.setMonth(dueDate.getMonth() + cycleNumber - 1)

        const lastDayOfMonth = new Date(
            dueDate.getFullYear(),
            dueDate.getMonth() + 1,
            0
        ).getDate()

        dueDate.setDate(Math.min(originalDay, lastDayOfMonth))
    } else {
        throw new Error('Invalid jamiya frequency.')
    }

    return dueDate
}

// Find an active membership for a user in a jamiya
async function getActiveMembership(jamiyaId, userId) {
    return Membership.findOne({
        jamiya: jamiyaId,
        user: userId,
        status: 'active'
    })
}

// Start a jamiya and generate its cycles and payments
async function startJamiya(req, res) {
    let createdCycleIds = []

    try {
        const { jamiyaId } = req.params

        if (!mongoose.isValidObjectId(jamiyaId)) {
            return res.status(400).json({
                message: 'Invalid jamiya ID.'
            })
        }

        const jamiya = await Jamiya.findById(jamiyaId)

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            })
        }
        // Only the organizer can start the jamiya
        const myMembership = await getActiveMembership(
            jamiyaId,
            req.user._id
        )

        if (!myMembership || myMembership.role !== 'organizer') {
            return res.status(403).json({
                message: 'Only the organizer can start jamiya.'
            })
        }
        // A jamiya can only be started once
        if (jamiya.status !== 'draft') {
            return res.status(409).json({
                message: 'This jamiya has already been started.'
            })
        }

        // Prevent generating duplicate cycles
        const existingCycles = await Cycle.exists({
            jamiya: jamiyaId
        })

        if (existingCycles) {
            return res.status(409).json({
                message: 'Cycles already exist for this jamiya.'
            })
        }

        const members = await Membership.find({
            jamiya: jamiyaId,
            status: 'active'
        }).sort({ payoutPosition: 1 })

        if (members.length > jamiya.maxMembers) {
            return res.status(400).json({
                message: 'Active members exceed the maximum allowed members.'
            })
        }

        if (members.length < 2) {
            return res.status(400).json({
                message: 'At least 2 active members are required to start the jamiya.'
            })
        }

        const positionsAreValid = members.every(
            (member, index) => member.payoutPosition === index + 1
        )

        if (!positionsAreValid) {
            return res.status(400).json({ message: 'payout positions are invalid' })
        }

        const cycles = []

        for (const [index, member] of members.entries()) {
            const cycle = await Cycle.create({
                jamiya: jamiyaId,
                cycleNumber: index + 1,
                dueDate: CalcDate(
                    jamiya.startDate,
                    jamiya.frequency,
                    index + 1
                ),
                recipient: member.user,
                status: index === 0 ? 'active' : 'upcoming'
            })

            cycles.push(cycle)
            createdCycleIds.push(cycle._id)
        }

        const payments = []

        for (const cycle of cycles) {
            for (const member of members) {
                const payerId = member.user
                const recipientId = cycle.recipient

                const isRecipient = payerId.equals
                    ? payerId.equals(recipientId)
                    : String(payerId) === String(recipientId)

                if (isRecipient) continue

                payments.push({
                    cycle: cycle._id,
                    payer: payerId,
                    amount: jamiya.contributionAmount
                })
            }
        }

        if (payments.length > 0) {
            await Payment.insertMany(payments)
        }

        jamiya.status = 'active'
        await jamiya.save()

        return res.status(200).json({ jamiya, cycles })
    } catch (error) {
        try {
            // Rollback created payments and cycles if the operation fails
            if (createdCycleIds.length > 0) {
                await Payment.deleteMany({
                    cycle: { $in: createdCycleIds }
                })

                await Cycle.deleteMany({
                    _id: { $in: createdCycleIds }
                })
            }
        } catch (rollbackError) {
            console.error('Rollback failed:', rollbackError)
        }

        if (error.name === 'CastError') {
            return res.status(400).json({
                message: 'Invalid jamiya ID.'
            })
        }

        console.error('Start jamiya error:', error)

        return res.status(500).json({
            message: 'Failed to start jamiya.'
        })
    }
}

async function getJamiyaCycles(req, res) {
    try {
        const { jamiyaId } = req.params

        if (!mongoose.isValidObjectId(jamiyaId)) {
            return res.status(400).json({
                message: 'Invalid jamiya ID.'
            })
        }

        const jamiya = await Jamiya.findById(jamiyaId)

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            })
        }

        // Only active members can view the cycles
        const myMembership = await getActiveMembership(
            jamiyaId,
            req.user._id)

        if (!myMembership) {
            return res.status(403).json({
                message: 'You are not an active member of this jamiya.'
            })
        }

        const cycles = await Cycle.find({
            jamiya: jamiyaId
        })
            .sort({ cycleNumber: 1 })
            .populate('recipient', 'username fullName')

        return res.status(200).json(cycles)


    } catch (error) {
        console.error('Get jamiya cycles error:', error)

        return res.status(500).json({
            message: 'Failed to retrieve jamiya cycles.'
        })
    }
}

// Get a specific cycle with its payments
async function getCycleById(req, res) {
    try {
        const { cycleId } = req.params

        if (!mongoose.isValidObjectId(cycleId)) {
            return res.status(400).json({
                message: 'Invalid cycle ID.'
            })
        }

        const cycle = await Cycle.findById(cycleId)
            .populate('recipient', 'username fullName')

        if (!cycle) {
            return res.status(404).json({
                message: 'Cycle not found'
            })
        }

        // Only active members of this jamiya can view cycle details
        const myMembership = await getActiveMembership(
            cycle.jamiya,
            req.user._id
        )

        if (!myMembership) {
            return res.status(403).json({
                message: 'You are not an active member of this jamiya.'
            })
        }

        const payments = await Payment.find({
            cycle: cycle._id
        })
            .populate('payer', 'username fullName')
            .populate('confirmedBy', 'username fullName')


        return res.status(200).json({
            cycle,
            payments
        })

    } catch (error) {
        console.error('Get cycle by ID error:', error)

        return res.status(500).json({
            message: 'Failed to retrieve cycle details.'
        })
    }
}


module.exports = {
    startJamiya,
    getJamiyaCycles,
    getCycleById
}
