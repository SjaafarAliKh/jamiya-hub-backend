const mongoose = require('mongoose');
const Jamiya = require('../models/Jamiya');
const Membership = require('../models/Membership');
const Cycle = require('../models/Cycle');
const Payment = require('../models/Payment');
const { withTransaction } = require('../utils/withTransaction');


// Custom Error class to handle 4xx status codes properly
class AppError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

// Calculate the due date for a specific cycle
function CalcDate(startDate, frequency, cycleNumber) {
    const dueDate = new Date(startDate)

    if (Number.isNaN(dueDate.getTime()) || !Number.isInteger(cycleNumber) ||
        cycleNumber < 1) {
        throw new Error('Invalid cycle date or cycle number.')
    }
    if (frequency === 'weekly') {
        dueDate.setDate(dueDate.getDate() + 7 * (cycleNumber - 1))
    } else if (frequency === 'monthly') {
        const originalDay = dueDate.getDate()

        dueDate.setDate(1)
        dueDate.setMonth(dueDate.getMonth() + cycleNumber - 1)

        const lastDayOfMonth = new Date(dueDate.getFullYear(),
            dueDate.getMonth() + 1, 0
        ).getDate()

        dueDate.setDate(Math.min(originalDay, lastDayOfMonth))
    } else {
        throw new Error('Invalid jamiya frequency.')
    }

    return dueDate
}

// Find an active membership for a user in a jamiya
async function getActiveMembership(jamiyaId, userId, session) {
    return Membership.findOne({
        jamiya: jamiyaId,
        user: userId,
        status: 'active'
    }).session(session || null)
}

async function startJamiya(req, res) {
    try {
        const { jamiyaId } = req.params

        if (!mongoose.isValidObjectId(jamiyaId)) {
            throw new AppError(400, 'Invalid jamiya ID.')
        }

        await withTransaction(async (session) => {
            const opts = session ? { session } : {};

            const jamiya = await Jamiya.findById(jamiyaId).session(session || null)
            if (!jamiya) throw new AppError(404, 'Jamiya not found.')

            const myMembership = await getActiveMembership(jamiyaId, req.user._id, session)
            if (!myMembership || myMembership.role !== 'organizer') {
                throw new AppError(403, 'Only the organizer can start jamiya.')
            }

            if (jamiya.status !== 'draft') {
                throw new AppError(409, 'This jamiya has already been started.')
            }

            // Prevent generating duplicate cycles
            const existingCycles = await Cycle.exists({ jamiya: jamiyaId }).session(session || null)
            if (existingCycles) {
                throw new AppError(409, 'Cycles already exist for this jamiya.')
            }

            const members = await Membership.find({
                jamiya: jamiyaId,
                status: 'active'
            }).sort({ payoutPosition: 1 }).session(session || null)
            if (members.length > jamiya.maxMembers) {
                throw new AppError(400, 'Active members exceed the maximum allowed members.')
            }

            if (members.length < 2) {
                throw new AppError(400, 'At least 2 active members are required to start the jamiya.')
            }

            const positionsAreValid = members.every((member, index) => member.payoutPosition === index + 1)
            if (!positionsAreValid) {
                throw new AppError(400, 'payout positions are invalid')
            }

            const cyclesData = members.map((member, index) => ({
                jamiya: jamiyaId,
                cycleNumber: index + 1,
                dueDate: CalcDate(jamiya.startDate, jamiya.frequency, index + 1),
                recipient: member.user,
                status: index === 0 ? 'active' : 'upcoming'
            }))

            const createdCycles = await Cycle.insertMany(cyclesData, opts)

            const paymentsData = []
            for (const cycle of createdCycles) {
                for (const member of members) {
                    paymentsData.push({
                        cycle: cycle._id,
                        payer: member.user,
                        amount: jamiya.contributionAmount
                    })
                }
            }

            if (paymentsData.length > 0) {
                await Payment.insertMany(paymentsData, opts)
            }

            jamiya.status = 'active'
            await jamiya.save(opts)

            return { jamiya, cycles: createdCycles }

        })

        return res.status(200).json({ message: 'Jamiya started successfully.' })
    } catch (error) {
        console.error('Start jamiya error:', error)

        const statusCode = error.statusCode || 500
        const message = error.statusCode ? error.message : 'Internal Server Error'

        return res.status(statusCode).json({ message })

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

async function completeCycle(req, res) {
    try {
        const { cycleId } = req.params;
        const { payoutConfirmed } = req.body;

        // Validate Cycle ID
        if (!mongoose.isValidObjectId(cycleId)) {
            throw new AppError(400, 'Invalid cycle ID.');
        }

        // Require explicit payout confirmation
        if (payoutConfirmed !== true) {
            throw new AppError(400, 'You must confirm that the payout was delivered to the recipient.')
        }

        await withTransaction(async (session) => {
            const opts = session ? { session } : {};

            // Find the cycle
            const cycle = await Cycle.findById(cycleId).session(session || null);

            if (!cycle) {
                throw new AppError(404, 'Cycle not found.');
            }

            // Find the Jamiya
            const jamiya = await Jamiya.findById(cycle.jamiya).session(session || null);

            if (!jamiya) {
                throw new AppError(404, 'Jamiya not found.');
            }

            // Only the organizer can complete a cycle
            if (jamiya.organizer.toString() !== req.user._id.toString()) {
                throw new AppError(403, 'Only the organizer can complete cycles.');
            }

            // Only active cycles can be completed
            if (cycle.status !== 'active') {
                throw new AppError(400, 'Only active cycles can be completed.');
            }

            // Get all payments for this cycle
            const payments = await Payment.find({ cycle: cycle._id }).session(session || null);

            // Get active members
            const activeMembers = await Membership.find({
                jamiya: cycle.jamiya,
                status: 'active'
            }).select('user').session(session || null);

            // Expected payer IDs
            const expectedPayerIds = activeMembers.map(member =>
                member.user.toString()
            );
            // Actual payer IDs
            const actualPayerIds = payments.map(payment =>
                payment.payer.toString()
            );

            // Validate payment records
            const validPayments =
                actualPayerIds.length === expectedPayerIds.length &&
                new Set(actualPayerIds).size === actualPayerIds.length &&
                expectedPayerIds.every(id => actualPayerIds.includes(id));

            if (!validPayments) {
                throw new AppError(400, 'Payment records do not match the active Jamiya members.');
            }

            // All payments must be confirmed
            const allPaymentsConfirmed = payments.every(
                payment => payment.status === 'confirmed'
            );

            if (!allPaymentsConfirmed) {
                throw new AppError(400, 'All payments must be confirmed before completing the cycle.');
            }

            // Find the next cycle
            const nextCycle = await Cycle.findOne({
                jamiya: cycle.jamiya,
                cycleNumber: cycle.cycleNumber + 1
            }).session(session || null);

            // Validate the next cycle before making changes
            if (nextCycle && nextCycle.status !== 'upcoming') {
                throw new AppError(409, 'The next cycle is not in the upcoming status.');
            }



            // Complete the current cycle
            const completionDate = new Date();
            cycle.status = 'completed';
            cycle.completedAt = completionDate;
            cycle.completedBy = req.user._id;
            cycle.payoutConfirmedAt = completionDate;
            await cycle.save(opts);

            if (nextCycle) {
                // Activate the next cycle
                nextCycle.status = 'active';
                await nextCycle.save(opts);

            } else {
                // Complete the Jamiya if this is the final cycle
                jamiya.status = 'completed';
                await jamiya.save(opts);
            }
        })

        return res.status(200).json({ message: 'Cycle completed successfully.' });

    } catch (error) {
        console.error('Complete cycle error:', error);
        const statusCode = error.statusCode || 500;
        const message = error.statusCode ? error.message : 'Internal Server Error';
        return res.status(statusCode).json({ message });
    }
}



module.exports = {
    startJamiya,
    getJamiyaCycles,
    getCycleById,
    completeCycle
}
