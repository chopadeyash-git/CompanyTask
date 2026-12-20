const express = require('express');
const Joi = require('joi');
const Trade = require('../models/Trade');
const Message = require('../models/Message');
const Review = require('../models/Review');
const Notification = require('../models/Notification');

const router = express.Router();
const objectId = Joi.string().hex().length(24).required();
const messageSchema = Joi.object({ text: Joi.string().trim().max(1000).required() }).required();
const reviewSchema = Joi.object({
    stars: Joi.number().strict().integer().min(1).max(5).required(),
    comment: Joi.string().trim().max(500).allow('')
}).required();

// This router is mounted after the trade router's authentication middleware.
// Events only invalidate the recipient's inbox. Content always goes through the
// participant checks below, including when a client reconnects.
const subscribers = new Map();

function notify(userId) {
    for (const stream of subscribers.get(String(userId)) || []) {
        stream.write('data: refresh\n\n');
    }
}

router.get('/events', (req, res) => {
    const id = req.user.id;
    res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no'
    });
    const streams = subscribers.get(id) || new Set();
    subscribers.set(id, streams);
    streams.add(res);
    res.write('data: refresh\n\n');
    const heartbeat = setInterval(() => res.write(': keepalive\n\n'), 20000);
    const expiry = setTimeout(() => res.end(), 15 * 60 * 1000);
    res.on('close', () => {
        clearInterval(heartbeat);
        clearTimeout(expiry);
        streams.delete(res);
        if (!streams.size) subscribers.delete(id);
    });
});

async function participant(req, res, next) {
    if (objectId.validate(req.params.id).error) {
        return res.status(400).json({ success: false, error: 'Invalid trade ID.' });
    }
    const trade = await Trade.findOne({
        _id: req.params.id,
        $or: [{ receiver: req.user._id }, { initiator: req.user._id }]
    });
    if (!trade) return res.status(404).json({ success: false, error: 'Trade not found.' });
    req.trade = trade;
    req.partner = trade.initiator.equals(req.user._id) ? trade.receiver : trade.initiator;
    next();
}

async function page(req, res, query, limit) {
    const { before } = req.query;
    if (before !== undefined) {
        if (objectId.validate(before).error) {
            return res.status(400).json({ success: false, error: 'Invalid page cursor.' });
        }
        query.where('_id').lt(before);
    }
    const rows = await query.sort({ _id: -1 }).limit(limit + 1).lean();
    res.json({ success: true, data: rows.slice(0, limit), hasMore: rows.length > limit });
}

router.get('/:id/messages', participant, (req, res) =>
    page(req, res, Message.find({ trade: req.trade._id }).select('sender text createdAt'), 40));

router.post('/:id/messages', participant, async (req, res) => {
    const { error, value } = messageSchema.validate(req.body);
    if (error) return res.status(400).json({ success: false, error: error.details[0].message });
    if (!['pending', 'accepted'].includes(req.trade.status)) {
        return res.status(409).json({ success: false, error: 'This conversation is closed.' });
    }
    const message = await Message.create({ trade: req.trade._id, sender: req.user._id, text: value.text });
    await Notification.send(req.partner, req.trade._id, 'New message from your trade partner.');
    notify(req.partner);
    notify(req.user._id);
    res.status(201).json({ success: true, data: message });
});

router.get('/reviews/:business', (req, res) => {
    if (objectId.validate(req.params.business).error) {
        return res.status(400).json({ success: false, error: 'Invalid business ID.' });
    }
    const reviews = Review.find({ business: req.params.business })
        .select('author stars comment createdAt').populate('author', 'username');
    return page(req, res, reviews, 10);
});

router.post('/:id/reviews', participant, async (req, res) => {
    const { error, value } = reviewSchema.validate(req.body);
    if (error) return res.status(400).json({ success: false, error: error.details[0].message });
    if (req.trade.status !== 'completed' || req.partner.equals(req.user._id)) {
        return res.status(409).json({ success: false, error: 'Complete the exchange before reviewing your partner.' });
    }
    try {
        const review = await Review.create({
            trade: req.trade._id, author: req.user._id, business: req.partner, ...value
        });
        notify(req.partner);
        res.status(201).json({ success: true, data: review });
    } catch (err) {
        if (err.code !== 11000) throw err;
        res.status(409).json({ success: false, error: 'You already reviewed this trade.' });
    }
});

module.exports = { router, notify };
