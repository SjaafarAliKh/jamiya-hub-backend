const Jamiya = require('../models/Jamiya')
const Membership = require('../models/Membership')
const Cycle = require('../models/Cycle')
const Payment = require('../models/Payment')
/// routes
// Setup the Jamiya cycle date
function CalcDate(startDate, frequency, cycleNumber) {
    try {
        const dueDate = new Date(startDate)

        if (frequency === 'weekly') {
            dueDate.setDate(dueDate.getDate() + 7 * (cycleNumber - 1))
        } else {
            dueDate.setMonth(dueDate.getMonth() + (cycleNumber - 1))
        }

        return dueDate
    } catch (error) {
        return null
    }
}

async function getActiveMembership(jamiyaId, userId) {
    return Membership.findOne({
        jamiya: jamiyaId,
        user: userId,
        status: 'active'
    })
}

async function startJamiya(req, res) {
    try {
        const { jamiyaId } = req.params
        const jamiya = await Jamiya.findById(jamiyaId)

        if (!jamiya) {
            return res.status(404).json({ message: 'jamiya not found' })
        }

        const myMembership = await getActiveMembership(jamiyaId, req.user._id)

        if (!myMembership || myMembership.role !== 'organizer') {
            return res.status(403).json({ message: 'only the organizer can start jamiya' })
        }

        if (jamiya.status !== 'draft') {
            return res.status(403).json({ message: 'this jamiya already started' })
        }


        const members = await Membership.find({
            jamiya: jamiyaId,
            status: 'active'
        }).sort({ payoutPosition: 1 })


        if (members.length < 2) {
            return res.status(403).json({ message: 'you need at least 2 members to start jamiya' })
        }

        const positionsAreValid = members.every(
            (member, index) => member.payoutPosition === index + 1
        )

        if (!positionsAreValid) {
            return res.status(400).json({ message: 'payout positions are invalid' })
        }

        const cycles = await Cycle.insertMany(
            members.map((member, index) => ({
                jamiya: jamiyaId,
                cycleNumber: index + 1,
                dueDate: CalcDate(jamiya.startDate, jamiya.frequency, index + 1),
                recipient: member.user,
                status: index === 0 ? 'active' : 'upcoming'
            }))
        )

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
        if (error.name === 'CastError') {
            return res.status(400).json({ message: 'Invalid jamiya ID.' })
        }
        return res.status(500).json({ message: error.message })
    }
}

async function getJamiyaCycles(req, res) {
    try {
        const { jamiyaId } = req.params
        const myMembership = await getActiveMembership(jamiyaId, req.user._id)

        if (!myMembership) {
            return res.status(403).json({ message: 'you are not member of this jamiya' })
        }

        const cycles = await Cycle.find({ jamiya: jamiyaId })
            .sort({ cycleNumber: 1 })
            .populate('recipient', 'username fullName')

        return res.status(200).json(cycles)
    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(400).json({ message: 'invalid jamiya id' })
        }

        return res.status(500).json({ message: error.message })
    }
}

async function getCycleById(req, res) {
    try {
        const cycle = await Cycle.findById(req.params.cycleId)
            .populate('recipient', 'username fullName')

        if (!cycle) {
            return res.status(404).json({ message: 'cycle not found' })
        }

        const payments = await Payment.find({ cycle: cycle._id })
            .populate('payer', 'username fullName')

        return res.status(200).json({ cycle, payments })
    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(400).json({ message: 'invalid cycle id' })
        }

        return res.status(500).json({ message: error.message })
    }
}

module.exports = {
    startJamiya,
    getJamiyaCycles,
    getCycleById
}


