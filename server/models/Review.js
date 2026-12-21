const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
    trade: { type: mongoose.Schema.Types.ObjectId, ref: 'Trade', required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    business: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    stars: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now }
});

ReviewSchema.index({ trade: 1, author: 1 }, { unique: true });
ReviewSchema.index({ business: 1, _id: -1 });

// Attach summaries to already-populated, lean user objects in one query.
ReviewSchema.statics.attachRatings = async function (users) {
    const businesses = users.filter(Boolean);
    if (!businesses.length) return;
    const summaries = await this.aggregate([
        { $match: { business: { $in: businesses.map(user => user._id) } } },
        { $group: { _id: '$business', average: { $avg: '$stars' }, count: { $sum: 1 } } }
    ]);
    const ratings = new Map(summaries.map(({ _id, average, count }) => [String(_id), { average, count }]));
    const verified = await require('./Verification').find({ owner: { $in: businesses.map(user => user._id) }, status: 'approved' }).select('owner').lean();
    const verifiedIds = new Set(verified.map(row => String(row.owner)));
    for (const user of businesses) {
        user.rating = ratings.get(String(user._id)) || null;
        user.verified = verifiedIds.has(String(user._id));
    }
};

module.exports = mongoose.model('Review', ReviewSchema);
