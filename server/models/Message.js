const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
    trade: { type: mongoose.Schema.Types.ObjectId, ref: 'Trade', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, trim: true, required: true, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now }
});

MessageSchema.index({ trade: 1, _id: -1 });

module.exports = mongoose.model('Message', MessageSchema);
