const mongoose = require('mongoose');
const schema = new mongoose.Schema({
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    reason: { type: String, required: true, maxlength: 500 },
    resolved: { type: Boolean, default: false },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: Date,
    createdAt: { type: Date, default: Date.now }
});
schema.index({ reporter: 1, listing: 1 }, { unique: true });
module.exports = mongoose.model('Report', schema);
