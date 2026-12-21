const router = require('express').Router();
const Joi = require('joi');
const Media = require('../models/Media');
const { protect } = require('../middleware/auth');
router.post('/', protect, async (req, res) => {
    const { error, value } = Joi.object({
        data: Joi.string().base64().max(2800000).required(),
        private: Joi.boolean().strict().default(false)
    }).required().validate(req.body);
    if (error) return res.status(400).json({ error: 'Choose a JPEG, PNG or WebP image under 2 MB.' });
    const bytes = Buffer.from(value.data, 'base64');
    let type;
    if (bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) type = 'image/png';
    else if (bytes[0]===255 && bytes[1]===216 && bytes[2]===255) type = 'image/jpeg';
    else if (bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP') type = 'image/webp';
    if (!type || bytes.length > 2*1024*1024) return res.status(400).json({ error: 'Unsupported image or file too large.' });
    const data = await Media.create({ owner: req.user._id, bytes, type, private: value.private });
    res.status(201).json({ success: true, id: data.id });
});
router.get('/:id', async (req, res, next) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(404).end();
    const media = await Media.findById(req.params.id);
    if (!media) return res.status(404).end();
    function send() {
        res.set({ 'Content-Type': media.type, 'X-Content-Type-Options': 'nosniff',
            'Cross-Origin-Resource-Policy': 'cross-origin', 'Cache-Control': media.private ? 'no-store' : 'public, max-age=86400' });
        res.send(media.bytes);
    }
    if (!media.private) return send();
    await protect(req, res, async () => {
        if (!media.owner.equals(req.user._id) && req.user.role !== 'admin') {
            const dispute=await require('../models/Dispute').findOne({evidence:media._id}).populate('trade','initiator receiver');
            if(!dispute?.trade || ![dispute.trade.initiator,dispute.trade.receiver].some(id=>id.equals(req.user._id)))return res.status(403).end();
        }
        send();
    });
});
module.exports = router;
