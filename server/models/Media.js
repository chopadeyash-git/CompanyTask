const mongoose = require('mongoose');
module.exports = mongoose.model('Media', new mongoose.Schema({
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    bytes: { type: Buffer, required: true },
    type: { type: String, required: true },
    private: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
}));
