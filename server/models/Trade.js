const mongoose = require('mongoose');

const TradeSchema = new mongoose.Schema({
    initiator: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    receiver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    listingInitiator: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Listing',
        required: true
    },
    schedule: {
        at: Date, method: String, address: String, notes: String,
        proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        confirmed: Boolean, revision: String
    },
    initiatorItems: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Listing' }],
    receiverItems: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Listing' }],
    counteroffers: [{
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        offeredTitle: String,
        requestedTitle: String,
        message: String,
        createdAt: { type: Date, default: Date.now }
    }],
    confirmedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    listingReceiver: { // Item requested from receiver
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Listing',
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'accepted', 'rejected', 'completed', 'cancelled', 'expired'],
        default: 'pending'
    },
    expiresAt: Date,
    message: {
        type: String,
        trim: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

TradeSchema.index({ status: 1, expiresAt: 1 });
TradeSchema.index({ receiver: 1, status: 1 });
TradeSchema.index({ initiator: 1, status: 1 });
TradeSchema.index({ listingInitiator: 1, status: 1 });
TradeSchema.index({ listingReceiver: 1, status: 1 });

module.exports = mongoose.model('Trade', TradeSchema);
