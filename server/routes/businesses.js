const router = require('express').Router();
const Joi = require('joi');
const User = require('../models/User');
const Listing = require('../models/Listing');
const Review = require('../models/Review');
const { protect } = require('../middleware/auth');
const fields = 'username company industry location bio website createdAt';
router.use(protect);
router.put('/me', async (req, res) => {
    const schema = Joi.object({
        company: Joi.string().trim().max(100).allow(''),
        industry: Joi.string().trim().max(100).allow(''),
        location: Joi.string().trim().max(100).allow(''),
        bio: Joi.string().trim().max(1000).allow(''),
        website: Joi.string().uri({ scheme: ['http', 'https'] }).max(300).allow('')
    }).min(1).required();
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });
    const data = await User.findByIdAndUpdate(req.user._id, value, { new: true, runValidators: true }).select(fields).lean();
    await Review.attachRatings([data]);
    res.json({ success: true, data });
});
router.get('/:id', async (req, res) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ error: 'Invalid business ID.' });
    const data = await User.findById(req.params.id).select(fields).lean();
    if (!data) return res.status(404).json({ error: 'Business not found.' });
    await Review.attachRatings([data]);
    const listings = await Listing.find({ owner: data._id, status: 'available', hidden: { $ne: true } }).sort({ createdAt: -1 }).lean();
    for (const listing of listings) listing.owner = data;
    res.json({ success: true, data, listings });
});
module.exports = router;
