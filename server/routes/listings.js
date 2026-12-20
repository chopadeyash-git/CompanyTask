const express = require('express');
const router = express.Router();
const Listing = require('../models/Listing');
const Review = require('../models/Review');
const Joi = require('joi');
const { protect } = require('../middleware/auth');

// Validation Schema
const listingSchema = Joi.object({
    title: Joi.string().required(),
    description: Joi.string().required(),
    category: Joi.string().valid('Electronics', 'Furniture', 'Clothing', 'Services', 'Vehicles', 'Other').required(),
    estimatedValue: Joi.number().min(0).required(),
    location: Joi.string().trim().max(100).allow(''),
    condition: Joi.string().valid('New', 'Like New', 'Good', 'Fair', 'Poor'),
    images: Joi.array().items(Joi.string().uri())
});

const editSchema = listingSchema.fork(['title', 'description', 'category', 'estimatedValue'],
    field => field.optional()).min(1).required();

// @route   POST /api/listings
// @desc    Create a new listing
// @access  Private
router.post('/', protect, async (req, res) => {
    try {
        const { error } = listingSchema.validate(req.body);
        if (error) return res.status(400).json({ success: false, error: error.details[0].message });

        const listing = await Listing.create({
            ...req.body,
            owner: req.user.id
        });

        res.status(201).json({
            success: true,
            data: listing
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// @route   GET /api/listings
// @desc    Get all listings (with pagination and search)
// @access  Public
router.get('/', async (req, res) => {
    try {
        const schema = Joi.object({
            page: Joi.number().integer().min(1).max(100000).default(1),
            limit: Joi.number().integer().min(1).max(100).default(12),
            search: Joi.string().trim().max(100).allow(''),
            category: Joi.string().valid('Electronics', 'Furniture', 'Clothing', 'Services', 'Vehicles', 'Other', ''),
            condition: Joi.string().valid('New', 'Like New', 'Good', 'Fair', 'Poor', ''),
            status: Joi.string().valid('available', 'pending', 'traded').default('available'),
            location: Joi.string().trim().max(100).allow(''),
            minValue: Joi.number().min(0),
            maxValue: Joi.number().min(Joi.ref('minValue', { adjust: value => value ?? 0 })),
            sort: Joi.string().valid('newest', 'oldest', 'valueAsc', 'valueDesc').default('newest')
        });
        const { error, value } = schema.validate(req.query);
        if (error) return res.status(400).json({ error: error.details[0].message });
        const { page, limit, search, category, condition, status, location, minValue, maxValue, sort } = value;
        const escape = text => Array.from(text, char => '^$.*+?()[]{}|\\'.includes(char) ? '\\' + char : char).join('');
        const query = { status, hidden: { $ne: true } };
        if (category) query.category = category;
        if (condition) query.condition = condition;
        if (search) query.$or = ['title', 'description'].map(field => ({ [field]: { $regex: escape(search), $options: 'i' } }));
        if (location) query.location = { $regex: escape(location), $options: 'i' };
        if (minValue !== undefined || maxValue !== undefined) {
            query.estimatedValue = {};
            if (minValue !== undefined) query.estimatedValue.$gte = minValue;
            if (maxValue !== undefined) query.estimatedValue.$lte = maxValue;
        }
        const order = {
            newest: { createdAt: -1, _id: -1 }, oldest: { createdAt: 1, _id: 1 },
            valueAsc: { estimatedValue: 1, _id: 1 }, valueDesc: { estimatedValue: -1, _id: -1 }
        }[sort];

        const listings = await Listing.find(query)
            .populate('owner', 'username email')
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .sort(order).lean();
        await Review.attachRatings(listings.map(item => item.owner));

        const count = await Listing.countDocuments(query);

        res.status(200).json({
            success: true,
            data: listings,
            total: count,
            totalPages: Math.ceil(count / limit),
            currentPage: page
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.get('/mine', protect, async (req, res) => {
    const listings = await Listing.find({ owner: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: listings });
});

// Proposal picker needs the signed-in business's inventory across all marketplace pages.
router.get('/mine/available', protect, async (req, res) => {
    const data = await Listing.find({ owner: req.user.id, status: 'available', hidden: { $ne: true } })
        .select('title estimatedValue images condition')
        .sort({ createdAt: -1 });
    res.json({ success: true, data });
});

router.post('/:id/report', protect, async (req, res) => {
    const { error, value } = Joi.object({ reason: Joi.string().trim().min(5).max(500).required() }).required().validate(req.body);
    if (error || !/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ error: 'Provide a reason between 5 and 500 characters.' });
    const listing = await Listing.findById(req.params.id);
    if (!listing || listing.hidden) return res.status(404).json({ error: 'Listing not found.' });
    if (listing.owner.equals(req.user._id)) return res.status(400).json({ error: 'You cannot report your own listing.' });
    const Report = require('../models/Report');
    try {
        await Report.create({ listing: listing._id, reporter: req.user._id, reason: value.reason });
        res.status(201).json({ success: true });
    } catch (err) {
        if (err.code !== 11000) throw err;
        res.status(409).json({ error: 'You have already reported this listing.' });
    }
});

// @route   GET /api/listings/:id
// @desc    Get single listing
// @access  Public
router.get('/:id', async (req, res) => {
    try {
        const listing = await Listing.findById(req.params.id).populate('owner', 'username email').lean();
        if (listing) await Review.attachRatings([listing.owner]);

        if (!listing || listing.hidden) {
            return res.status(404).json({ success: false, error: 'Listing not found' });
        }

        res.status(200).json({
            success: true,
            data: listing
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// @route   PUT /api/listings/:id
// @desc    Update listing
// @access  Private (Owner only)
router.put('/:id', protect, async (req, res) => {
    try {
        let listing = await Listing.findById(req.params.id);

        if (!listing) {
            return res.status(404).json({ success: false, error: 'Listing not found' });
        }

        // Check ownership
        if (listing.owner.toString() !== req.user.id) {
            return res.status(401).json({ success: false, error: 'Not authorized to update this listing' });
        }

        const { error, value } = editSchema.validate(req.body);
        if (error) return res.status(400).json({ success: false, error: error.details[0].message });

        listing = await Listing.findOneAndUpdate({ _id: listing._id, status: 'available' }, value, {
            new: true,
            runValidators: true
        });
        if (!listing) {
            return res.status(409).json({ success: false, error: 'Only available listings can be edited' });
        }

        res.status(200).json({
            success: true,
            data: listing
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// @route   DELETE /api/listings/:id
// @desc    Delete listing
// @access  Private (Owner only)
router.delete('/:id', protect, async (req, res) => {
    try {
        const listing = await Listing.findById(req.params.id);

        if (!listing) {
            return res.status(404).json({ success: false, error: 'Listing not found' });
        }

        // Check ownership
        if (listing.owner.toString() !== req.user.id) {
            return res.status(401).json({ success: false, error: 'Not authorized to delete this listing' });
        }

        const result = await Listing.deleteOne({ _id: listing._id, status: 'available' });
        if (!result.deletedCount) {
            return res.status(409).json({ success: false, error: 'Only available listings can be deleted' });
        }

        res.status(200).json({
            success: true,
            data: {}
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
