const mongoose = require('mongoose');
module.exports = mongoose.model('Wanted', new mongoose.Schema({
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true }, description: String, category: { type: String, required: true },
    location: String, status: { type: String, enum: ['open','closed'], default: 'open' },
    responses: [{ owner: { type: mongoose.Schema.Types.ObjectId, ref:'User' }, listing: { type: mongoose.Schema.Types.ObjectId, ref:'Listing' } }],
    createdAt: { type: Date, default: Date.now }
}));
