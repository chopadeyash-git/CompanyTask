const router = require('express').Router();
const Saved = require('../models/SavedListing');
const Listing = require('../models/Listing');
const Review = require('../models/Review');
const { protect } = require('../middleware/auth');
router.use(protect);
router.get('/', async (req, res) => {
    const rows = await Saved.find({ user: req.user._id }).sort({ _id: -1 })
        .populate({ path: 'listing', populate: { path: 'owner', select: 'username' } }).lean();
    const data = rows.map(row => row.listing).filter(item => item && !item.hidden);
    await Review.attachRatings(data.map(item => item.owner));
    res.json({ success: true, data });
});
router.use('/:id', (req, res, next) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ error: 'Invalid listing ID.' });
    next();
});
router.put('/:id', async (req, res) => {
    const listing = await Listing.findById(req.params.id);
    if (!listing || listing.hidden) return res.status(404).json({ error: 'Listing not found.' });
    if (listing.owner.equals(req.user._id)) return res.status(400).json({ error: 'You already own this listing.' });
    await Saved.updateOne({ user: req.user._id, listing: listing._id }, { $setOnInsert: { createdAt: new Date() } }, { upsert: true });
    res.json({ success: true });
});
router.delete('/:id', async (req, res) => {
    await Saved.deleteOne({ user: req.user._id, listing: req.params.id });
    res.json({ success: true });
});
module.exports = router;
