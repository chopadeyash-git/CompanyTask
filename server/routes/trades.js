const express = require('express');
const router = express.Router();
const Trade = require('../models/Trade');
const Message = require('../models/Message');
const Notification = require('../models/Notification');
const Review = require('../models/Review');
const conversations = require('./conversations');
const Listing = require('../models/Listing');
const Joi = require('joi');
const { protect } = require('../middleware/auth');

const { side, all, involving } = require('../services/tradeItems');
const objectId = Joi.string().hex().length(24).required();
const tradeSchema = Joi.object({
    listingReceiverId: objectId.optional(),
    listingInitiatorId: objectId.optional(),
    receiverItems: Joi.array().items(objectId).min(1).max(10).unique(),
    initiatorItems: Joi.array().items(objectId).min(1).max(10).unique(),
    expiresAt: Joi.date().iso().greater('now'),
    message: Joi.string().trim().max(1000).allow('')
}).xor('listingReceiverId', 'receiverItems').xor('listingInitiatorId', 'initiatorItems').required();

router.use(protect);
router.use(async (req,res,next) => { await require('../services/expireTrades').expireTrades(); next(); });
router.use(conversations.router);
router.use(require("./tradeExtras"));

router.post('/', async (req, res) => {
    const { error, value } = tradeSchema.validate(req.body);
    if (error) return res.status(400).json({ success: false, error: error.details[0].message });

    const offeredIds = value.initiatorItems || [value.listingInitiatorId];
    const requestedIds = value.receiverItems || [value.listingReceiverId];
    const [requested, offered] = await Promise.all([
        Listing.find({ _id: { $in: requestedIds } }),
        Listing.find({ _id: { $in: offeredIds } })
    ]);
    if (requested.length !== requestedIds.length || offered.length !== offeredIds.length) return res.status(404).json({ error: 'Listing not found.' });
    const owner = requested[0].owner;
    if (offered.some(item => !item.owner.equals(req.user._id)) || owner.equals(req.user._id) ||
        requested.some(item => !item.owner.equals(owner))) return res.status(403).json({ error: 'Items must belong to the two trading businesses.' });
    if ([...offered, ...requested].some(item => item.hidden || item.status !== 'available') ||
        await Trade.exists({ ...involving([...offeredIds, ...requestedIds]), status: 'accepted' })) {
        return res.status(409).json({ error: 'Every item must be available.' });
    }
    const trade = await Trade.create({
        initiator: req.user._id, receiver: owner,
        listingInitiator: offeredIds[0], listingReceiver: requestedIds[0],
        initiatorItems: offeredIds, receiverItems: requestedIds, message: value.message, expiresAt: value.expiresAt
    });
    await Notification.send(owner, trade._id, 'New trade proposal received.');
    conversations.notify(owner);
    res.status(201).json({ success: true, data: trade });
});

router.post('/:id/counteroffer', async (req, res) => {
    const schema = Joi.object({
        listingId: objectId,
        message: Joi.string().trim().max(1000).allow('')
    }).required();
    const { error, value } = schema.validate(req.body);
    if (error || objectId.validate(req.params.id).error) return res.status(400).json({ error: 'Invalid counteroffer.' });
    const trade = await Trade.findById(req.params.id);
    if (!trade || !trade.receiver.equals(req.user._id)) return res.status(403).json({ error: 'Only the recipient can counter an offer.' });
    if (trade.status !== 'pending') return res.status(409).json({ error: 'Only pending offers can be countered.' });
    const [replacement, requested] = await Promise.all([
        Listing.findOne({ _id: value.listingId, owner: req.user._id, status: 'available', hidden: { $ne: true } }),
        Listing.find({ _id: { $in: side(trade, 'initiator') }, owner: trade.initiator, status: 'available', hidden: { $ne: true } })
    ]);
    if (!replacement || requested.length !== side(trade, 'initiator').length || replacement._id.equals(trade.listingReceiver)) {
        return res.status(409).json({ error: 'Choose a different available item. Both items must be available.' });
    }
    const data = await Trade.findOneAndUpdate({ _id: trade._id, status: 'pending', __v: trade.__v, $or: [{expiresAt:null},{expiresAt:{$gt:new Date()}}] }, {
        $set: {
            initiator: trade.receiver, receiver: trade.initiator,
            listingInitiator: replacement._id, listingReceiver: requested[0]._id,
            initiatorItems: [replacement._id], receiverItems: requested.map(item => item._id),
            message: value.message || '', updatedAt: new Date()
        },
        $inc: { __v: 1 },
        $push: { counteroffers: { author: req.user._id, offeredTitle: replacement.title, requestedTitle: requested.map(item => item.title).join(", "), message: value.message || '' } }
    }, { new: true });
    if (!data) return res.status(409).json({ error: 'This offer changed. Refresh before countering.' });
    await Notification.send(trade.initiator, trade._id, 'Your partner sent a counteroffer.');
    conversations.notify(trade.initiator);
    res.json({ success: true, data });
});

router.get('/summary', async (req, res) => {
    const id = req.user._id;
    const participant = { $or: [{ initiator: id }, { receiver: id }] };
    const [incoming, sent, accepted, completed] = await Promise.all([
        Trade.countDocuments({ receiver: id, status: 'pending' }),
        Trade.countDocuments({ initiator: id, status: 'pending' }),
        Trade.countDocuments({ ...participant, status: 'accepted' }),
        Trade.countDocuments({ ...participant, status: 'completed' })
    ]);
    res.json({ success: true, data: { incoming, sent, accepted, completed } });
});

router.get('/', async (req, res) => {
    const trades = await Trade.find({
        $or: [{ initiator: req.user.id }, { receiver: req.user.id }]
    })
        .populate('initiator receiver', 'username email')
        .populate('listingInitiator listingReceiver initiatorItems receiverItems', 'title images estimatedValue status')
        .sort({ updatedAt: -1, _id: -1 }).lean();

    const ids = trades.map(trade => trade._id);
    const [latest, reviews] = await Promise.all([
        Message.aggregate([
            { $match: { trade: { $in: ids } } },
            { $sort: { trade: 1, _id: -1 } },
            { $group: { _id: '$trade', message: { $first: '$$ROOT' } } }
        ]),
        Review.find({ trade: { $in: ids }, author: req.user._id }).select('trade stars comment').lean(),
        Review.attachRatings(trades.flatMap(trade => [trade.receiver, trade.initiator]))
    ]);
    const messagesByTrade = new Map(latest.map(row => [String(row._id), row.message]));
    const reviewsByTrade = new Map(reviews.map(review => [String(review.trade), review]));
    for (const trade of trades) {
        trade.lastMessage = messagesByTrade.get(String(trade._id));
        trade.myReview = reviewsByTrade.get(String(trade._id));
    }
    res.json({ success: true, data: trades });
});

// Conditional writes also work with the standalone MongoDB used for local development.
async function acceptTrade(trade) {
    const items = ['initiator', 'receiver'].flatMap(name =>
        side(trade, name).map(_id => ({ _id, owner: trade[name] })));
    // Older seed data left items available for already accepted trades.
    if (await Trade.exists({ ...involving(items.map(item => item._id)), status: 'accepted' })) return null;

    const claimed = [];
    let accepted;
    try {
        for (const item of items) {
            const result = await Listing.updateOne({ ...item, status: 'available', hidden: { $ne: true } }, { status: 'pending' });
            if (!result.modifiedCount) return null;
            claimed.push(item._id);
        }
        accepted = await Trade.findOneAndUpdate(
            { _id: trade._id, status: 'pending', __v: trade.__v, $or: [{expiresAt:null},{expiresAt:{$gt:new Date()}}] },
            { status: 'accepted', updatedAt: new Date() },
            { new: true }
        );
        return accepted;
    } finally {
        if (!accepted && claimed.length) {
            await Listing.updateMany({ _id: { $in: claimed }, status: 'pending' }, { status: 'available' });
        }
    }
}

async function confirmExchange(trade, userId) {
    // Record each participant once and decide completion in the same atomic write.
    const updated = await Trade.findOneAndUpdate(
        { _id: trade._id, status: 'accepted', confirmedBy: { $ne: userId } },
        [
            { $set: { confirmedBy: { $setUnion: [{ $ifNull: ['$confirmedBy', []] }, [userId]] } } },
            { $set: {
                status: { $cond: [{ $eq: [{ $size: '$confirmedBy' }, 2] }, 'completed', 'accepted'] },
                updatedAt: '$$NOW'
            } }
        ],
        { new: true, updatePipeline: true }
    );
    if (updated?.status === 'completed') {
        const ids = all(trade);
        await Listing.updateMany({ _id: { $in: ids } }, { status: 'traded' });
        await Trade.updateMany({ ...involving(ids), status: 'pending' }, {
            status: 'cancelled', updatedAt: new Date()
        });
    }
    return updated;
}

router.put('/:id', async (req, res) => {
    const status = req.body?.status;
    if (!['accepted', 'rejected', 'cancelled', 'completed'].includes(status) || objectId.validate(req.params.id).error) {
        return res.status(400).json({ success: false, error: 'Invalid trade ID or status' });
    }

    const trade = await Trade.findById(req.params.id);
    if (!trade) return res.status(404).json({ success: false, error: 'Trade not found' });
    const receiver = trade.receiver.equals(req.user._id);
    const initiator = trade.initiator.equals(req.user._id);
    if ((!receiver && !initiator) || (['accepted', 'rejected'].includes(status) && !receiver)
        || (status === 'cancelled' && trade.status === 'pending' && !initiator)) {
        return res.status(403).json({ success: false, error: 'You cannot perform this action.' });
    }

    let updated;
    if (status === 'accepted' && trade.status === 'pending') {
        updated = await acceptTrade(trade);
    } else if (status === 'completed' && trade.status === 'accepted') {
        updated = await confirmExchange(trade, req.user._id);
    } else if ((status === 'rejected' && trade.status === 'pending') ||
        (status === 'cancelled' && ['pending', 'accepted'].includes(trade.status))) {
        updated = await Trade.findOneAndUpdate(
            { _id: trade._id, status: trade.status, __v: trade.__v, 'confirmedBy.0': { $exists: false } },
            { status, updatedAt: new Date() },
            { new: true }
        );
        if (updated && trade.status === 'accepted') {
            await Listing.updateMany({
                _id: { $in: all(trade) }, status: 'pending'
            }, { status: 'available' });
        }
    }
    if (!updated) {
        return res.status(409).json({ success: false, error: 'The trade or its listings have changed. Refresh to see the latest status.' });
    }
    await Notification.send(receiver ? trade.initiator : trade.receiver, trade._id, status === 'completed' && updated.status === 'accepted' ? 'Your partner confirmed receipt.' : `Trade ${updated.status}.`);
    conversations.notify(receiver ? trade.initiator : trade.receiver);
    res.json({ success: true, data: updated });
});

router.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    console.error('Trade request failed', err);
    res.status(500).json({ success: false, error: 'Unable to process the trade. Please try again.' });
});

module.exports = router;
