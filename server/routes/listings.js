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
    estimatedValue: Joi.number().required(),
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
        const { page = 1, limit = 10, search, category, status } = req.query;

        // Build query
        const query = {};
        if (status) query.status = status;
        else query.status = 'available'; // Default to available only

        if (category) query.category = category;

        if (search) {
            query.$text = { $search: search };
        }

        const listings = await Listing.find(query)
            .populate('owner', 'username email')
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .sort({ createdAt: -1 }).lean();
        await Review.attachRatings(listings.map(item => item.owner));

        const count = await Listing.countDocuments(query);

        res.status(200).json({
            success: true,
            data: listings,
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
    const data = await Listing.find({ owner: req.user.id, status: 'available' })
        .select('title estimatedValue images condition')
        .sort({ createdAt: -1 });
    res.json({ success: true, data });
});

// @route   GET /api/listings/:id
// @desc    Get single listing
// @access  Public
router.get('/:id', async (req, res) => {
    try {
        const listing = await Listing.findById(req.params.id).populate('owner', 'username email').lean();
        if (listing) await Review.attachRatings([listing.owner]);

        if (!listing) {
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
