const mongoose = require('mongoose')

const cycleSchema = new mongoose.Schema({
    jamiya: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Jamiya',
        required: true
    },

    cycleNumber: {
        type: Number,
        required: true,
        min: 1
    },

    dueDate: {
        type: Date,
        required: true
    },

    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    status: {
        type: String,
        enum: ['upcoming', 'active', 'completed'],
        default: 'upcoming'
    },
    completedAt: {
        type: Date,
        default: null
    },

    completedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },

    payoutConfirmedAt: {
        type: Date,
        default: null
    },
}, { timestamps: true })

cycleSchema.index({ jamiya: 1, cycleNumber: 1 }, { unique: true })

const Cycle = mongoose.model("Cycle", cycleSchema);

module.exports = Cycle;
