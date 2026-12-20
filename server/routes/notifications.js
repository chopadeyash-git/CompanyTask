const router = require('express').Router();
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');
router.use(protect);
router.get('/', async (req, res) => {
    const [data, unread] = await Promise.all([
        Notification.find({ user: req.user._id }).sort({ _id: -1 }).limit(50).lean(),
        Notification.countDocuments({ user: req.user._id, read: false })
    ]);
    res.json({ success: true, data, unread });
});
router.put('/read', async (req, res) => {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.json({ success: true });
});
router.put('/:id/read', async (req, res) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ error: 'Invalid notification.' });
    const data = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { read: true }, { new: true });
    if (!data) return res.status(404).json({ error: 'Notification not found.' });
    res.json({ success: true, data });
});
module.exports = router;
