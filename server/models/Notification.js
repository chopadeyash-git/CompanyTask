const mongoose = require('mongoose');
const schema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    trade: { type: mongoose.Schema.Types.ObjectId, ref: 'Trade', required: true },
    text: { type: String, required: true },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});
schema.index({ user: 1, read: 1, _id: -1 });
schema.statics.send = function (user, trade, text) {
    return this.create({ user, trade, text });
};
module.exports = mongoose.model('Notification', schema);
